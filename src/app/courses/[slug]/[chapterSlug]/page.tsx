import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github.css";
import ExerciseList from "@/components/exercise-list";

import SectionTutor from "@/components/section-tutor";
import { hasSectionTutor, lessonSections } from "@/lib/lesson-sections";
import { engineeringExample } from "@/lib/engineering-lesson-examples";
import { previewLessons, type PreviewLesson } from "@/lib/lesson-examples";
import { isAiConfigured } from "@/lib/ai";
import CodeBlock from "@/components/code-block";
import { getCurrentUser } from "@/lib/auth";

import { prisma } from "@/lib/prisma";
import { extractHeadings, flattenText, slugifyHeading } from "@/lib/markdown";

export const dynamic = "force-dynamic";

type HeadingProps = { children?: React.ReactNode };

function makeHeading(level: 2 | 3, tutor?: { examples: Record<string, PreviewLesson | undefined>; course:string; chapter: string; identity: string; configured: boolean; loggedIn: boolean }) {
  const Tag = (level === 2 ? "h2" : "h3") as "h2" | "h3";
  return function Heading({ children }: HeadingProps) {
    const id = slugifyHeading(flattenText(children));
    return (
      <Tag id={id} className="scroll-mt-24">
        {children}{tutor && Object.hasOwn(tutor.examples, id) && (tutor.configured || tutor.examples[id]) && <SectionTutor key={tutor.identity+tutor.chapter+id} course={tutor.course} chapter={tutor.chapter} identity={tutor.identity} configured={tutor.configured} loggedIn={tutor.loggedIn} id={id} title={flattenText(children)} example={tutor.configured ? undefined : tutor.examples[id]} />}
      </Tag>
    );
  };
}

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

  // 正文第一行是 "# 章节标题"，而标题已经在上面的 header 里显示了
  const body = chapter.content.replace(/^\s*#\s+.*\r?\n/, "").trimStart();
  const headings = extractHeadings(body);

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

  const enabled = hasSectionTutor(slug, chapter.order);
  const configured = isAiConfigured();
  const examples: Record<string, PreviewLesson | undefined> = {};
  if (enabled) {
    for (const section of lessonSections(chapter.content)) {
      examples[section.id] = configured ? undefined : slug === "llm-basics"
        ? previewLessons[chapter.slug]?.[section.id]
        : engineeringExample(section);
    }
  }
  const detail = enabled ? {examples, course:slug, chapter:chapter.slug, identity:user?.id ?? "guest", configured, loggedIn:Boolean(user)} : undefined;
  const tutorUrl = "/courses/"+course.slug+"/"+chapter.slug+"/tutor";

  const doneCount = exercises.length
    ? new Set(
        attempts.filter((attempt) => attempt.isCorrect).map((attempt) => attempt.exerciseId),
      ).size
    : 0;

  return (
    <div className="mx-auto flex w-full max-w-7xl gap-8 px-6 py-12">
      <nav aria-label="课程章节" className="hidden w-48 shrink-0 self-start border-r border-emerald-100 pr-3 lg:block">
        <h2 className="mb-3 font-semibold">章节目录</h2>
        {course.chapters.map((item, position) => (
          <Link key={item.id} href={`/courses/${course.slug}/${item.slug}`}
            aria-current={item.id === chapter.id ? "page" : undefined}
            className="block rounded-md px-2 py-2 text-sm hover:bg-emerald-50 aria-[current=page]:bg-emerald-50 aria-[current=page]:font-semibold">
            {position + 1}. {item.title}
          </Link>
        ))}
      </nav>
      <div className="min-w-0 flex-1 lg:max-w-[46rem]">
        {/* 面包屑 */}
        <nav className="flex flex-wrap items-center gap-2 text-sm text-zinc-500">
          <Link href="/" className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-100">
            全部课程
          </Link>
          <span className="text-zinc-300 dark:text-zinc-700">/</span>
          <Link
            href={`/courses/${course.slug}`}
            className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
          >
            {course.title}
          </Link>
        </nav>

        {/* 标题 */}
        <header className="mt-7 border-b border-zinc-200 pb-7 dark:border-zinc-800">
          <div className="flex items-center gap-3 font-mono text-xs tracking-widest text-zinc-400 uppercase">
            <span>Chapter {String(index + 1).padStart(2, "0")}</span>
            <span className="h-3 w-px bg-zinc-200 dark:bg-zinc-800" />
            <span>
              {index + 1} / {course.chapters.length}
            </span>
          </div>

          <h1 className="mt-3 text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
            {chapter.title}
          </h1>
          {slug === "llm-basics" && <div className="chapter-actions"><Link href={tutorUrl+"?mode=explain"}>这段没懂</Link><Link href={tutorUrl+"?mode=quiz"}>考考我 →</Link></div>}
        </header>

        {/* 正文 */}
        <article className="markdown-body mt-9">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeHighlight]}
            components={{
              h2: makeHeading(2, detail),
              h3: makeHeading(3, detail),
              pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
            }}
          >
            {body}
          </ReactMarkdown>
        </article>

        {/* AI 助教 */}
        <Link href={tutorUrl} className="tutor-orb" aria-label="打开独立学习助教"><span aria-hidden="true">✦</span>助教</Link>

        {/* 练习 */}
        <section className="mt-14">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
              练习
            </h2>
            {exercises.length > 0 && user ? (
              <span className="text-xs text-zinc-400">
                答对 {doneCount} / {exercises.length}
              </span>
            ) : null}
          </div>

          <ExerciseList
            exercises={exercises}
            latestAttempts={latestAttempts}
            isLoggedIn={Boolean(user)}
            backTo={`/courses/${course.slug}/${chapter.slug}`}
          />
        </section>

        {/* 上一篇 / 下一篇 */}
        <nav className="mt-14 grid gap-3 border-t border-zinc-200 pt-8 sm:grid-cols-2 dark:border-zinc-800">
          {prev ? (
            <Link
              href={`/courses/${course.slug}/${prev.slug}`}
              className="rounded-xl border border-zinc-200 p-4 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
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
              className="rounded-xl border border-zinc-200 p-4 text-right transition-colors hover:border-zinc-400 sm:col-start-2 dark:border-zinc-800 dark:hover:border-zinc-600"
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

      {/* 右栏目录（只在宽屏显示） */}
      {headings.length >= 3 ? (
        <aside className="hidden w-52 shrink-0 lg:block">
          <div className="sticky top-20">
            <p className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              本页目录
            </p>
            <ul className="mt-3 space-y-2 border-l border-zinc-200 dark:border-zinc-800">
              {headings.map((heading) => (
                <li key={heading.id}>
                  <a
                    href={`#${heading.id}`}
                    className={`block border-l-2 border-transparent py-0.5 text-[13px] leading-5 text-zinc-500 transition-colors hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 ${
                      heading.level === 3 ? "pl-5" : "pl-3"
                    }`}
                  >
                    {heading.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      ) : null}
    </div>
  );
}
