import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getCourseProgress } from "@/lib/progress";

export const dynamic = "force-dynamic";

export default async function CoursePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const course = await prisma.course.findUnique({
    where: { slug },
    include: { chapters: { orderBy: { order: "asc" } } },
  });

  if (!course) {
    notFound();
  }

  const user = await getCurrentUser();
  const progress = await getCourseProgress(user?.id ?? null);
  const stat = progress.get(course.slug);

  const doneByChapter = new Map(
    (stat?.chapters ?? []).map((chapter) => [chapter.slug, chapter]),
  );

  const percent =
    stat && stat.trackable > 0 ? Math.round((stat.done / stat.trackable) * 100) : 0;

  const firstChapter = course.chapters[0];
  const targetChapter = stat?.nextChapter
    ? course.chapters.find((chapter) => chapter.slug === stat.nextChapter?.slug)
    : firstChapter;

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-12">
      <nav className="flex items-center gap-2 text-sm text-zinc-500">
        <Link href="/" className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-100">
          全部课程
        </Link>
        <span className="text-zinc-300 dark:text-zinc-700">/</span>
        <span className="text-zinc-400">{course.title}</span>
      </nav>

      <header data-course={course.slug} className="course-banner mt-8">
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <span className="rounded-md border border-zinc-200 px-2 py-0.5 dark:border-zinc-800">
            {course.level}
          </span>
          <span>
            {course.chapters.length} 章 · 约 {course.minutes} 分钟
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {course.title}
        </h1>

        <p className="mt-4 text-base leading-7 text-zinc-600 dark:text-zinc-400">
          {course.description}
        </p>

        {stat && stat.trackable > 0 ? (
          <div className="mt-7">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span>
                已完成 {stat.done} / {stat.trackable} 章
              </span>
              <span>{percent}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        ) : null}

        {targetChapter ? (
          <Link
            href={`/courses/${course.slug}/${targetChapter.slug}`}
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            {stat && stat.done > 0 ? "继续学习" : "从第一章开始"}
            <span aria-hidden>→</span>
          </Link>
        ) : null}
      </header>

      <section className="mt-14">
        <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
          目录
        </h2>

        {course.chapters.length === 0 ? (
          <p className="mt-6 text-sm text-zinc-500">这门课还没有章节。</p>
        ) : (
          <ol className="mt-5 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {course.chapters.map((chapter, index) => {
              const info = doneByChapter.get(chapter.slug);
              const isNext = stat?.nextChapter?.slug === chapter.slug;

              return (
                <li key={chapter.id}>
                  <Link
                    href={`/courses/${course.slug}/${chapter.slug}`}
                    className="group flex items-center gap-4 py-4"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium ${
                        info?.done
                          ? "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400"
                          : "border-zinc-200 text-zinc-400 dark:border-zinc-800"
                      }`}
                    >
                      {info?.done ? "✓" : String(index + 1).padStart(2, "0")}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-base transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400 ${
                          info?.done ? "text-zinc-500 dark:text-zinc-400" : ""
                        }`}
                      >
                        {chapter.title}
                      </span>
                      {isNext ? (
                        <span className="mt-0.5 block text-xs text-indigo-600 dark:text-indigo-400">
                          接着读这里
                        </span>
                      ) : null}
                    </span>

                    <span className="shrink-0 text-xs text-zinc-400">
                      {info?.hasExercises ? (info.done ? "已掌握" : "含练习") : "阅读"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
