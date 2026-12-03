import { hasSectionTutor, lessonSections } from "@/lib/lesson-sections";
import { getCurrentUser } from "@/lib/auth";
import { askTutor, reserveQuota, refundQuota, AI_DAILY_LIMIT, isAiConfigured, type TutorMessage } from "@/lib/ai";
import { prisma } from "@/lib/prisma";

// 注意：不能写 export const dynamic = "force-dynamic"，
// 本项目开了 cacheComponents，两者冲突（页面会直接 500）。
// POST 路由本身就永远是动态的，不需要声明。

type Body = {
  courseSlug?: string;
  chapterSlug?: string;
  question?: string;
  excerpt?: string;
  sectionId?: string;
  guided?: boolean;
  pdfPage?: { page: number; text: string };
  history?: TutorMessage[];
};

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError("请先登录再提问", 401);
  }

  if (!isAiConfigured()) {
    return jsonError("助教尚未启用，请稍后再试", 503);
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch (error) {
    console.error("解析请求体失败", error);
    return jsonError("请求格式不对", 400);
  }

  if (!body || typeof body !== "object" || typeof body.question !== "string") return jsonError("请求格式不对",400);
  const page = body.pdfPage;
  if (page !== undefined && (!page || !Number.isSafeInteger(page.page) || page.page < 1 || typeof page.text !== "string" || !page.text.trim() || page.text.length > 6000)) return jsonError("资料页无效",400);
  if (body.sectionId !== undefined && (typeof body.sectionId !== "string" || page)) return jsonError("无效的知识点", 400);
  const question = body.question.trim();
  if (question.length === 0) return jsonError("问题不能为空", 400);
  if (question.length > 500) return jsonError("问题太长了，请控制在 500 字以内", 400);

  let materialTitle: string;
  let materialText: string;
  if (page) {
    materialTitle = "自选 PDF 第 "+page.page+" 页";
    materialText = page.text;
  } else {
    if (typeof body.courseSlug !== "string" || typeof body.chapterSlug !== "string") {
      return jsonError("请选择资料或章节", 400);
    }
    const chapter = await prisma.chapter.findFirst({
      where: { slug: body.chapterSlug, course: { slug: body.courseSlug } },
      select: { title: true, content: true, order: true, course: {select:{title:true}} },
    });
    if (!chapter) return jsonError("找不到这个章节", 404);
    materialTitle = chapter.title;
    materialText = chapter.content;
    if (body.sectionId !== undefined) {
      if (!hasSectionTutor(body.courseSlug, chapter.order)) return jsonError("本章尚未开放知识点详解", 404);
      const section = lessonSections(chapter.content).find(s => s.id === body.sectionId);
      if (!section) return jsonError("找不到这个知识点", 404);
      materialTitle = chapter.course.title + " / " + chapter.title + " / " + section.title;
      materialText = section.text;
    }
  }

  const date = await reserveQuota(user.id);
  if (!date) return jsonError(`今天的 ${AI_DAILY_LIMIT} 次额度用完了，明天再来`, 429);

  // 详解比简答更长，追问时也要保留完整讲解，避免截断题目或推理过程。
  const historyLimit = body.sectionId !== undefined ? 6000 : 2000;
  const history = Array.isArray(body.history) ? body.history.slice(-6).filter(
    turn => turn && (turn.role === "user" || turn.role === "assistant") && typeof turn.content === "string"
  ).map(turn => ({ role: turn.role, content: turn.content.slice(0, historyLimit) })) : [];

  let upstream: Response;
  try {
    upstream = await askTutor({
      detail: body.sectionId !== undefined,
      guided: body.sectionId === undefined && body.guided === true,
      chapterTitle: materialTitle, chapterContent: materialText, history, question: !page && typeof body.excerpt === "string" ? "学生选中的段落："+body.excerpt.slice(0,450)+"\n问题："+question : question,
    });
  } catch {
    await refundQuota(user.id, date);
    return jsonError("助教连接超时或服务不可达，请稍后再试", 503);
  }
  if (!upstream.ok || !upstream.body) {
    await refundQuota(user.id, date);
    await upstream.body?.cancel();
    console.error("助教上游状态", upstream.status);
    return jsonError(upstream.status === 429 ? "助教服务繁忙，请稍后再试" : "助教暂时不可用，请稍后再试", 503);
  }
  // 把上游的 SSE 转成「纯文本流」给浏览器。
  // 为什么要转：SSE 解析逻辑放在前端会让客户端代码变复杂，
  // 而这里只需要把增量文本一块块吐出去。
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      let buffer = "";
      let answered = false;
      let finished = false;

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() ?? "";

          for (const event of events) {
            for (const line of event.split("\n")) {
              if (!line.startsWith("data:")) continue;
              const payload = line.slice(5).trim();
              if (payload === "[DONE]") { finished = true; continue; }

              try {
                const parsed = JSON.parse(payload) as {
                  choices?: { delta?: { content?: string } }[];
                };
                const piece = parsed.choices?.[0]?.delta?.content;
                if (piece) {
                  controller.enqueue(encoder.encode(piece));
                  answered = true;
                }
              } catch {
                // 半个 JSON（跨包断开）就丢掉，下一轮会补齐
              }
            }
          }
        }
        if (!answered || !finished) throw new Error("上游回答未完成");
        controller.close();
      } catch (error) {
        await refundQuota(user.id, date);
        controller.error(error);
      } finally {
        reader.releaseLock();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      // 关掉反向代理的缓冲，否则流式效果会被攒成一坨
      "X-Accel-Buffering": "no",
    },
  });
}
