import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";

export const instant = false;

export default async function MePage() {
  const user = await getCurrentUser();
  // URL 里的中文必须编码，否则塞进 Location 响应头会报
  // "Invalid character in header content"
  if (!user) redirect(`/login?error=${encodeURIComponent("请先登录")}`);

  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-bold tracking-tight">我的</h1>

      <div className="mt-8 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
        <dl className="space-y-4 text-sm">
          <div className="flex justify-between gap-6">
            <dt className="text-zinc-500">昵称</dt>
            <dd className="font-medium">{user.name}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt className="text-zinc-500">邮箱</dt>
            <dd className="font-mono text-xs">{user.email}</dd>
          </div>
          <div className="flex justify-between gap-6">
            <dt className="text-zinc-500">加入时间</dt>
            <dd>{user.createdAt.toLocaleDateString("zh-CN")}</dd>
          </div>
        </dl>
      </div>

      {/* 学习进度、错题本会在这里展开（C 阶段） */}
      <div className="mt-6 rounded-xl border border-dashed border-zinc-300 p-6 text-sm text-zinc-500 dark:border-zinc-700">
        学习进度和错题本正在建设中。现在可以先
        <Link href="/courses/llm-basics" className="mx-1 underline underline-offset-2">
          去读一章
        </Link>
        。
      </div>

      <form action={logoutAction} className="mt-10">
        <button
          type="submit"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm transition-colors hover:border-zinc-500 dark:border-zinc-700"
        >
          退出登录
        </button>
      </form>
    </div>
  );
}
