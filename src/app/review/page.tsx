import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?error=${encodeURIComponent("请先登录")}`);

  // 取该用户的全部作答（新的在前），每道题只留最近一次
  const attempts = await prisma.attempt.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      exercise: {
        include: {
          chapter: { include: { course: true } },
        },
      },
    },
  });

  const latestByExercise = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    if (!latestByExercise.has(attempt.exerciseId)) {
      latestByExercise.set(attempt.exerciseId, attempt);
    }
  }

  const wrong = [...latestByExercise.values()].filter((attempt) => !attempt.isCorrect);

  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-bold tracking-tight">错题本</h1>
      <p className="mt-2 text-sm text-zinc-500">
        只剩摘你最近一次还答错的题。答对之后它会自动消失。
      </p>

      {wrong.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
          目前没有错题。
          <Link href="/courses/llm-basics" className="mx-1 underline underline-offset-2">
            去练几道
          </Link>
        </div>
      ) : (
        <ol className="mt-8 space-y-4">
          {wrong.map((attempt) => {
            const { exercise } = attempt;
            const options = Array.isArray(exercise.options)
              ? (exercise.options as string[])
              : null;

            return (
              <li
                key={attempt.id}
                className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"
              >
                <p className="text-xs text-zinc-400">
                  {exercise.chapter.course.title} · {exercise.chapter.title}
                </p>
                <p className="mt-2 text-sm leading-6 font-medium">{exercise.question}</p>

                <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                  你的答案：<span className="font-mono">{attempt.answer}</span>
                  {exercise.type === "choice" && options
                    ? `（${options[Number(attempt.answer)] ?? "—"}）`
                    : null}
                </p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  正确答案：
                  {exercise.type === "choice" && options
                    ? options[Number(exercise.answer)]
                    : exercise.answer.split("|")[0]}
                </p>
                <p className="mt-2 text-sm text-zinc-500">{exercise.explanation}</p>

                <Link
                  href={`/courses/${exercise.chapter.course.slug}/${exercise.chapter.slug}`}
                  className="mt-4 inline-block text-xs underline underline-offset-2"
                >
                  回这一章重做 →
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
