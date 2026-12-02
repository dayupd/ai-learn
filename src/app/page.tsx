import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getCourseProgress } from "@/lib/progress";

export const dynamic = "force-dynamic";

const LEVEL_STYLE: Record<string, string> = {
  入门: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-900",
  进阶: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
};

export default async function Home() {
  const user = await getCurrentUser();

  const courses = await prisma.course.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      chapters: { orderBy: { order: "asc" }, select: { slug: true, title: true } },
    },
  });

  const progress = await getCourseProgress(user?.id ?? null);

  // "继续学习"指向：第一门还有未完成章节的课
  const nextUp = courses
    .map((course) => ({ course, stat: progress.get(course.slug) }))
    .find((item) => item.stat && item.stat.nextChapter);

  return (
    <div className="mx-auto w-full max-w-5xl px-6">
      {/* 首屏 */}
      <section className="pt-16 pb-10 sm:pt-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-800">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          AI 学习站 · 从概念到上线
        </span>

        <h1 className="mt-6 max-w-3xl text-4xl leading-[1.15] font-bold tracking-tight sm:text-5xl">
          一边做，<br className="sm:hidden" />一边学会 AI
        </h1>

        <p className="mt-6 max-w-xl text-base leading-8 text-zinc-600 sm:text-lg dark:text-zinc-400">
          不是又一个 AI 聊天站。这里是一条有先后顺序的路径：
          每章讲透一件事，配三道题，答错有讲解，卡住了问助教。
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-3">
          <Link
            href="#courses"
            className="rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            开始学习
          </Link>
          <Link
            href={user ? "/me" : "/register"}
            className="rounded-full border border-zinc-300 px-6 py-2.5 text-sm font-medium transition-colors hover:border-zinc-500 dark:border-zinc-700 dark:hover:border-zinc-500"
          >
            {user ? "看我的进度" : "免费注册"}
          </Link>
        </div>
      </section>

      {/* 继续学习 */}
      {user && nextUp && nextUp.stat?.nextChapter ? (
        <section className="pb-4">
          <Link
            href={`/courses/${nextUp.course.slug}/${nextUp.stat.nextChapter.slug}`}
            className="group flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 transition-colors hover:border-zinc-400 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-600"
          >
            <div className="min-w-0">
              <p className="text-xs text-zinc-500">继续学习</p>
              <p className="mt-1 truncate text-sm font-medium">
                {nextUp.course.title}
                <span className="mx-2 text-zinc-400">/</span>
                {nextUp.stat.nextChapter.title}
              </p>
            </div>
            <span className="shrink-0 text-sm text-zinc-500 transition-transform group-hover:translate-x-0.5">
              接着读 →
            </span>
          </Link>
        </section>
      ) : null}

      {/* 课程 */}
      <section id="courses" className="scroll-mt-20 pt-12">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
            课程
          </h2>
          <span className="text-xs text-zinc-400">{courses.length} 门</span>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const stat = progress.get(course.slug);
            const percent =
              stat && stat.trackable > 0
                ? Math.round((stat.done / stat.trackable) * 100)
                : 0;

            return (
              <Link key={course.slug} href={`/courses/${course.slug}`} className="block">
                <article className="group flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-6 transition-all hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`rounded-md border px-2 py-0.5 ${LEVEL_STYLE[course.level] ?? LEVEL_STYLE["入门"]}`}
                    >
                      {course.level}
                    </span>
                    <span className="text-zinc-500">
                      {course.chapters.length} 章 · {course.minutes} 分钟
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-semibold tracking-tight transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                    {course.title}
                  </h3>

                  <p className="mt-2 flex-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    {course.description}
                  </p>

                  {stat && stat.trackable > 0 ? (
                    <div className="mt-5">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>
                          {stat.done} / {stat.trackable} 章完成
                        </span>
                        <span>{percent}%</span>
                      </div>
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="mt-5 text-xs text-zinc-400">暂未开放练习</p>
                  )}
                </article>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 价值说明 */}
      <section className="mt-20 grid gap-8 border-t border-zinc-200 py-12 sm:grid-cols-3 dark:border-zinc-800">
        {[
          {
            title: "路径清晰",
            body: "不给你一堆文章，给你一条从 token 到上线的顺序。每章开头都写清「学完你能做什么」。",
          },
          {
            title: "边学边练",
            body: "每章三道题，答完立刻判对错给讲解；答错的自动进错题本，回头再练。",
          },
          {
            title: "助教只讲本课",
            body: "助教只回答当前这一章的内容，章节里没有的会直说，不会编。",
          },
        ].map((item) => (
          <div key={item.title}>
            <h3 className="text-sm font-semibold">{item.title}</h3>
            <p className="mt-2 text-sm leading-6 text-zinc-500">{item.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
