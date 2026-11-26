type Course = {
  slug: string;
  title: string;
  description: string;
  level: "入门" | "进阶";
  chapters: number;
};

// v0 先把数据写死在代码里，等数据库接上之后，
// 这个数组会换成从数据库查出来的结果，页面的写法几乎不用改。
const courses: Course[] = [
  {
    slug: "llm-basics",
    title: "大模型基础",
    description: "从 token、上下文窗口到采样参数，搞懂你每天在调的到底是什么东西。",
    level: "入门",
    chapters: 6,
  },
  {
    slug: "prompt-engineering",
    title: "提示词工程",
    description: "不是玄学：用结构、示例和约束，让模型稳定输出你要的结果。",
    level: "入门",
    chapters: 5,
  },
  {
    slug: "agent-from-scratch",
    title: "从零手写 Agent",
    description: "不依赖任何框架，用两百行 TypeScript 写一个会自己调工具的循环。",
    level: "进阶",
    chapters: 8,
  },
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-14">
      {/* 顶部 */}
      <header className="flex items-center justify-between">
        <span className="font-mono text-sm font-semibold tracking-[0.2em] text-zinc-500 uppercase">
          ai-learn
        </span>
        <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          v0 · 骨架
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
            <article
              key={course.slug}
              className="group flex flex-col rounded-xl border border-zinc-200 bg-white p-6 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-600"
            >
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <span className="rounded bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
                  {course.level}
                </span>
                <span>{course.chapters} 章</span>
              </div>

              <h3 className="mt-4 text-lg font-semibold group-hover:text-blue-600 dark:group-hover:text-blue-400">
                {course.title}
              </h3>

              <p className="mt-2 flex-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                {course.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="mt-24 border-t border-zinc-200 pt-6 text-xs text-zinc-400 dark:border-zinc-800">
        数据暂时写死在 page.tsx 里 · 下一步接数据库
      </footer>
    </div>
  );
}
