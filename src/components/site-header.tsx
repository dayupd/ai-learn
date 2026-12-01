import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";

// 全站顶栏。因为要读 cookie 判断登录态，它天然是"动态"的。
export default async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-black/70">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-3">
        <Link
          href="/"
          className="font-mono text-sm font-semibold tracking-[0.2em] text-zinc-500 uppercase transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          ai-learn
        </Link>

        <nav className="flex items-center gap-6 text-sm">
          <Link
            href="/courses/llm-basics"
            className="text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            课程
          </Link>

          {user ? (
            <>
              <Link
                href="/review"
                className="text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                错题本
              </Link>
              <Link
                href="/me"
                className="text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                {user.name}
              </Link>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="text-zinc-400 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  退出
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                登录
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-zinc-900 px-4 py-1.5 text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
              >
                注册
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
