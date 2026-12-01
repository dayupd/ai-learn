import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const user = await getCurrentUser();
  // URL 里的中文必须编码，否则塞进 Location 响应头会报
  // "Invalid character in header content"
  if (!user) redirect(`/login?error=${encodeURIComponent("请先登录")}`);

  // 学习数据：全部由 Attempt 表算出来，不额外存"统计字段"
  const attempts = await prisma.attempt.findMany({
    where: { userId: user.id },
    select: { exerciseId: true, isCorrect: true },
  });

  const answered = new Set(attempts.map((attempt) => attempt.exerciseId));
  const correct = new Set(
    attempts.filter((attempt) => attempt.isCorrect).map((attempt) => attempt.exerciseId),
  );

  // "已掌握" = 这一章的每道题都答对过至少一次
  const chapters = await prisma.chapter.findMany({
    select: { id: true, exercises: { select: { id: true } } },
  });
  const chaptersWithExercises = chapters.filter((chapter) => chapter.exercises.length > 0);
  const masteredChapters = chaptersWithExercises.filter((chapter) =>
    chapter.exercises.every((exercise) => correct.has(exercise.id)),
  ).length;

  const accuracy =
    attempts.length > 0
      ? Math.round((attempts.filter((attempt) => attempt.isCorrect).length / attempts.length) * 100)
      : 0;

  const stats = [
    { label: "做过题目", value: `${answered.size} 道` },
    { label: "作答次数", value: `${attempts.length} 次` },
    { label: "正确率", value: `${accuracy}%` },
    { label: "已掌握章节", value: `${masteredChapters} / ${chaptersWithExercises.length}` },
  ];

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

      <section className="mt-10">
        <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
          学习数据
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-zinc-200 p-4 text-center dark:border-zinc-800"
            >
              <p className="text-xl font-semibold">{stat.value}</p>
              <p className="mt-1 text-xs text-zinc-500">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-8 text-sm text-zinc-500">
        继续学习：
        <Link href="/courses/llm-basics" className="mx-1 underline underline-offset-2">
          大模型基础
        </Link>
        ·
        <Link href="/courses/agent-from-scratch" className="mx-1 underline underline-offset-2">
          从零手写 Agent
        </Link>
      </p>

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
