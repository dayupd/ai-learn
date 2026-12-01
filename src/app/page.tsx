import Link from "next/link";
import { prisma } from "@/lib/prisma";

// Next 16 默认希望每个页面都能"预渲染"（提前生成好 HTML 缓存起来）。
// 但首页每次都要查数据库拿最新数据，没法预渲染。
// 这一行就是明确告诉框架："这页允许阻塞渲染，别提示我"。
export const instant = false;

export default async function Home() {
  // 这就是"从数据库查数据"。
  // include._count 的意思是：顺便帮我数一下每门课有几章（由数据库 COUNT 出来，不是我写死的数字）
  const courses = await prisma.course.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { chapters: true } },
    },
  });

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-14">
      {/* 顶部 */}
      <header className="flex items-center justify-between">
        <span className="font-mono text-sm font-semibold tracking-[0.2em] text-zinc-500 uppercase">
          ai-learn
        </span>
        <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          v0 · 数据库
        </span>
      </header>

      {/* 首屏 */}
      <section className="mt-24">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          一边做，一边学会 AI
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
          这里既有一门门写好的课，也能把你自己的资料丢进来。
          AI 教练会同时读这两边的内容来回答你。
        </p>
      </section>

      {/* 课程列表 */}
      <section className="mt-20">
        <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
          课程
        </h2>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <Link
              key={course.slug}
              href={`/courses/${course.slug}`}
              className="block"
            >
              <article className="group flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-6 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <span className="rounded bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
                  {course.level}
                </span>
                <span>
                  {course._count.chapters} 章 · {course.minutes} 分钟
                </span>
              </div>

              <h3 className="mt-4 text-lg font-semibold group-hover:text-blue-600 dark:group-hover:text-blue-400">
                {course.title}
              </h3>

              <p className="mt-2 flex-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                {course.description}
              </p>
              </article>
            </Link>
          ))}
        </div>
      </section>

      <footer className="mt-24 border-t border-zinc-200 pt-6 text-xs text-zinc-400 dark:border-zinc-800">
        数据来自 MySQL（库 ai_learn · 表 Course） · 共 {courses.length} 门课
      </footer>
    </div>
  );
}
