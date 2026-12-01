import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { registerAction } from "@/lib/auth-actions";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; name?: string; email?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/me");

  const { error, name, email } = await searchParams;

  return (
    <div className="mx-auto w-full max-w-sm px-6 py-20">
      <h1 className="text-2xl font-bold tracking-tight">注册</h1>
      <p className="mt-2 text-sm text-zinc-500">
        已经有账号？
        <Link href="/login" className="ml-1 underline underline-offset-2">
          直接登录
        </Link>
      </p>

      {error ? (
        <p className="mt-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      ) : null}

      <form action={registerAction} className="mt-8 space-y-5">
        <div>
          <label htmlFor="name" className="block text-sm font-medium">
            昵称
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            maxLength={20}
            defaultValue={name ?? ""}
            className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700"
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium">
            邮箱
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            defaultValue={email ?? ""}
            className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium">
            密码
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            className="mt-2 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700"
          />
          <p className="mt-2 text-xs text-zinc-400">至少 8 位。我们不存明文，只存哈希。</p>
        </div>

        <button
          type="submit"
          className="w-full rounded-lg bg-zinc-900 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          创建账号
        </button>
      </form>
    </div>
  );
}
