import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-sm tracking-[0.3em] text-zinc-400">404</p>

      <h1 className="mt-6 text-3xl font-bold tracking-tight">这页不存在</h1>

      <p className="mt-4 max-w-sm text-sm leading-6 text-zinc-500">
        可能是网址打错了，也可能是这一章还没写。
      </p>

      <div className="mt-10 flex gap-3">
        <Link
          href="/"
          className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          回到首页
        </Link>
        <Link
          href="/courses/llm-basics"
          className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium transition-colors hover:border-zinc-500 dark:border-zinc-700"
        >
          看看大模型基础
        </Link>
      </div>
    </div>
  );
}
