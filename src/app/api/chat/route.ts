import { getCurrentUser } from "@/lib/auth";
import { askTutor, consumeQuota, getQuota, isAiConfigured, type TutorMessage } from "@/lib/ai";
import { prisma } from "@/lib/prisma";

// 注意：不能写 export const dynamic = "force-dynamic"，
// 本项目开了 cacheComponents，两者冲突（页面会直接 500）。
// POST 路由本身就永远是动态的，不需要声明。

type Body = {
  courseSlug?: string;
  chapterSlug?: string;
  question?: string;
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
    return jsonError("助教还没配置 API Key，请在 .env 里填 DEEPSEEK_API_KEY", 503);
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch (error) {
    console.error("解析请求体失败", error);
    return jsonError("请求格式不对", 400);
  }

  const question = (body.question ?? "").trim();
  if (question.length === 0) return jsonError("问题不能为空", 400);
  if (question.length > 500) return jsonError("问题太长了，请控制在 500 字以内", 400);

  // 从数据库取章节内容，而不是信任前端传来的正文
  // （否则用户可以让模型读任意内容，等于免费拿到一个通用 ChatGPT）
  const chapter = await prisma.chapter.findFirst({
    where: {
      slug: body.chapterSlug ?? "",
      course: { slug: body.courseSlug ?? "" },
    },
    include: { course: true },
  });

  if (!chapter) {
    return jsonError("找不到这个章节", 404);
  }

  const quota = await getQuota(user.id);
  if (quota.remaining <= 0) {
    return jsonError(`今天的 ${quota.limit} 次额度用完了，明天再来`, 429);
  }

  await consumeQuota(user.id);

  const upstream = await askTutor({
    chapterTitle: chapter.title,
    chapterContent: chapter.content,
    history: Array.isArray(body.history) ? body.history.slice(-6) : [],
    question,
  });

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    console.error("AI 上游报错", upstream.status, detail.slice(0, 300));
    return jsonError(
      upstream.status === 401 ? "API Key 无效，请检查 .env" : "助教暂时不可用，请稍后再试",
      502,
    );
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

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const event of events) {
            for (const line of event.split("\n")) {
              if (!line.startsWith("data:")) continue;
              const payload = line.slice(5).trim();
              if (payload === "[DONE]") continue;

              try {
                const parsed = JSON.parse(payload) as {
                  choices?: { delta?: { content?: string } }[];
                };
                const piece = parsed.choices?.[0]?.delta?.content;
                if (piece) controller.enqueue(encoder.encode(piece));
              } catch {
                // 半个 JSON（跨包断开）就丢掉，下一轮会补齐
              }
            }
          }
        }
      } catch (error) {
        console.error("流式转发中断", error);
      } finally {
        controller.close();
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
