import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-6 py-8 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-mono tracking-[0.2em] text-zinc-400 uppercase">
            ai-learn
          </span>
          <span className="mx-2">·</span>
          一边做，一边学会 AI
        </p>

        <nav className="flex items-center gap-5">
          <Link href="/" className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-200">
            课程
          </Link>
          <Link href="/review" className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-200">
            错题本
          </Link>
          <Link href="/me" className="transition-colors hover:text-zinc-900 dark:hover:text-zinc-200">
            我的
          </Link>
        </nav>
      </div>
    </footer>
  );
}
