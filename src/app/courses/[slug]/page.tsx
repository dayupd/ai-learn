import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

// 和首页一样：这页每次都要查数据库，明确告诉 Next"允许阻塞渲染"
export const dynamic = "force-dynamic";

// ★ 动态路由的关键：文件夹名带方括号 [slug]，URL 里那一段就会当成参数传进来
//
//   /courses/llm-basics   →  params.slug = "llm-basics"
//   /courses/agent-from-scratch → params.slug = "agent-from-scratch"
//
// Next 15 起 params 是一个 Promise（为了让框架能提前准备），所以必须 await。
export default async function CoursePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  // 按 slug 查一门课，顺便把它的章节一起带出来，并按 order 升序排列
  const course = await prisma.course.findUnique({
    where: { slug },
    include: {
      chapters: { orderBy: { order: "asc" } },
    },
  });

  // 查不到就交给 Next 的 404 页面（不是"渲染一个空页面"，是真的返回 404 状态码）
  if (!course) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-14">
      {/* 返回 */}
      <Link
        href="/"
        className="text-sm text-zinc-500 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
      >
        ← 全部课程
      </Link>

      {/* 课程信息 */}
      <header className="mt-8">
        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span className="rounded bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
            {course.level}
          </span>
          <span>
            {course.chapters.length} 章 · {course.minutes} 分钟
          </span>
        </div>

        <h1 className="mt-4 text-3xl font-bold tracking-tight">{course.title}</h1>

        <p className="mt-4 text-base leading-7 text-zinc-600 dark:text-zinc-400">
          {course.description}
        </p>
      </header>

      {/* 章节列表 */}
      <section className="mt-12">
        <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
          目录
        </h2>

        {course.chapters.length === 0 ? (
          <p className="mt-6 text-sm text-zinc-500">这门课还没有章节。</p>
        ) : (
          <ol className="mt-6 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {course.chapters.map((chapter, index) => (
              <li key={chapter.id}>
                <Link
                  href={`/courses/${course.slug}/${chapter.slug}`}
                  className="group flex items-baseline gap-4 py-4 transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                >
                  <span className="w-6 shrink-0 font-mono text-sm text-zinc-400">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1 text-base">{chapter.title}</span>
                  <span className="text-xs text-zinc-400">阅读 →</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <footer className="mt-16 border-t border-zinc-200 pt-6 text-xs text-zinc-400 dark:border-zinc-800">
        点任意一章开始阅读
      </footer>
    </div>
  );
}
