import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";
import ExerciseList from "@/components/exercise-list";
import ChapterTutor from "@/components/chapter-tutor";
import { getCurrentUser } from "@/lib/auth";
import { getQuota, isAiConfigured } from "@/lib/ai";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// 两级动态路由：/courses/[slug]/[chapterSlug]
// 例：/courses/llm-basics/what-is-a-token
export default async function ChapterPage({
  params,
}: {
  params: Promise<{ slug: string; chapterSlug: string }>;
}) {
  const { slug, chapterSlug } = await params;

  const course = await prisma.course.findUnique({
    where: { slug },
    include: { chapters: { orderBy: { order: "asc" } } },
  });

  if (!course) {
    notFound();
  }

  const index = course.chapters.findIndex((c) => c.slug === chapterSlug);
  if (index === -1) {
    notFound();
  }

  const chapter = course.chapters[index];
  const prev = index > 0 ? course.chapters[index - 1] : null;
  const next = index < course.chapters.length - 1 ? course.chapters[index + 1] : null;

  // 正文第一行是 "# 章节标题"，而标题已经在上面的 header 里显示了，
  // 这里把它去掉，避免同一个标题出现两次
  const body = chapter.content.replace(/^\s*#\s+.*\r?\n/, "").trimStart();

  // 练习题 + 当前用户每道题的"最近一次作答"
  const user = await getCurrentUser();

  const exercises = await prisma.exercise.findMany({
    where: { chapterId: chapter.id },
    orderBy: { order: "asc" },
  });

  const attempts =
    user && exercises.length > 0
      ? await prisma.attempt.findMany({
          where: {
            userId: user.id,
            exerciseId: { in: exercises.map((exercise) => exercise.id) },
          },
          orderBy: { createdAt: "desc" },
        })
      : [];

  const latestAttempts = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    if (!latestAttempts.has(attempt.exerciseId)) {
      latestAttempts.set(attempt.exerciseId, attempt);
    }
  }

  // AI 助教：额度 + 是否已配置 key
  const quota = user ? await getQuota(user.id) : null;
  const aiReady = isAiConfigured();

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-14">
      {/* 面包屑 */}
      <nav className="flex flex-wrap items-center gap-2 text-sm text-zinc-500">
        <Link href="/" className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-100">
          全部课程
        </Link>
        <span>/</span>
        <Link
          href={`/courses/${course.slug}`}
          className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          {course.title}
        </Link>
        <span>/</span>
        <span className="text-zinc-400">第 {index + 1} 章</span>
      </nav>

      {/* 标题 */}
      <header className="mt-8 border-b border-zinc-200 pb-8 dark:border-zinc-800">
        <p className="font-mono text-xs tracking-widest text-zinc-400 uppercase">
          Chapter {String(index + 1).padStart(2, "0")}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">{chapter.title}</h1>
      </header>

      {/* 正文：数据库里的 Markdown 渲染成 HTML */}
      <article className="markdown-body mt-10">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeHighlight]}
        >
          {body}
        </ReactMarkdown>
      </article>

      {/* AI 助教 */}
      <ChapterTutor
        courseSlug={course.slug}
        chapterSlug={chapter.slug}
        chapterTitle={chapter.title}
        initialRemaining={quota?.remaining ?? 0}
        enabled={Boolean(user) && aiReady}
        disabledReason={
          !user
            ? "登录后可以向助教提问。"
            : "助教还没配置 API Key（在 .env 里填 DEEPSEEK_API_KEY）。"
        }
      />

      {/* 练习 */}
      <section className="mt-16">
        <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
          练习
        </h2>
        <ExerciseList
          exercises={exercises}
          latestAttempts={latestAttempts}
          isLoggedIn={Boolean(user)}
          backTo={`/courses/${course.slug}/${chapter.slug}`}
        />
      </section>

      {/* 上一篇 / 下一篇 */}
      <nav className="mt-16 grid gap-4 border-t border-zinc-200 pt-8 sm:grid-cols-2 dark:border-zinc-800">
        {prev ? (
          <Link
            href={`/courses/${course.slug}/${prev.slug}`}
            className="group rounded-xl border border-zinc-200 p-4 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
          >
            <span className="text-xs text-zinc-400">← 上一章</span>
            <p className="mt-1 text-sm font-medium">{prev.title}</p>
          </Link>
        ) : (
          <div />
        )}

        {next ? (
          <Link
            href={`/courses/${course.slug}/${next.slug}`}
            className="group rounded-xl border border-zinc-200 p-4 text-right transition-colors hover:border-zinc-400 sm:col-start-2 dark:border-zinc-800 dark:hover:border-zinc-600"
          >
            <span className="text-xs text-zinc-400">下一章 →</span>
            <p className="mt-1 text-sm font-medium">{next.title}</p>
          </Link>
        ) : (
          <Link
            href={`/courses/${course.slug}`}
            className="rounded-xl border border-dashed border-zinc-300 p-4 text-right text-sm text-zinc-500 transition-colors hover:border-zinc-500 sm:col-start-2 dark:border-zinc-700"
          >
            已是最后一章 · 回到目录
          </Link>
        )}
      </nav>
    </div>
  );
}
