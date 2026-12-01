import Link from "next/link";
import type { Attempt, Exercise } from "@prisma/client";
import { submitExerciseAction } from "@/lib/exercise-actions";

type Props = {
  exercises: Exercise[];
  latestAttempts: Map<string, Attempt>;
  isLoggedIn: boolean;
  backTo: string;
};

export default function ExerciseList({
  exercises,
  latestAttempts,
  isLoggedIn,
  backTo,
}: Props) {
  if (exercises.length === 0) {
    return (
      <p className="mt-6 text-sm text-zinc-500">这一章还没有练习。</p>
    );
  }

  return (
    <div className="mt-6 space-y-5">
      {exercises.map((exercise, index) => {
        const attempt = latestAttempts.get(exercise.id);
        const options = Array.isArray(exercise.options)
          ? (exercise.options as string[])
          : null;

        return (
          <div
            key={exercise.id}
            className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"
          >
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-zinc-400">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="flex-1 text-sm leading-6 font-medium">{exercise.question}</p>
            </div>

            <form action={submitExerciseAction} className="mt-4 space-y-3 pl-8">
              <input type="hidden" name="exerciseId" value={exercise.id} />
              <input type="hidden" name="backTo" value={backTo} />

              {options ? (
                <div className="space-y-2">
                  {options.map((option, optionIndex) => (
                    <label
                      key={optionIndex}
                      className="flex cursor-pointer items-start gap-3 text-sm text-zinc-600 dark:text-zinc-400"
                    >
                      <input
                        type="radio"
                        name="answer"
                        value={String(optionIndex)}
                        required
                        disabled={!isLoggedIn}
                        className="mt-1"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  name="answer"
                  type="text"
                  required
                  disabled={!isLoggedIn}
                  placeholder="输入答案"
                  className="w-full max-w-sm rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700"
                />
              )}

              {isLoggedIn ? (
                <button
                  type="submit"
                  className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                >
                  提交答案
                </button>
              ) : (
                <Link
                  href={`/login?error=${encodeURIComponent("登录后才能做题")}`}
                  className="inline-block rounded-lg border border-zinc-300 px-4 py-1.5 text-xs dark:border-zinc-700"
                >
                  登录后作答
                </Link>
              )}
            </form>

            {attempt ? (
              <div
                className={
                  attempt.isCorrect
                    ? "mt-4 ml-8 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm dark:border-emerald-900 dark:bg-emerald-950"
                    : "mt-4 ml-8 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-900 dark:bg-amber-950"
                }
              >
                <p className="font-medium">
                  {attempt.isCorrect ? "✓ 答对了" : "✗ 答错了"}
                </p>
                <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">
                  你的答案：<span className="font-mono">{attempt.answer}</span>
                  {exercise.type === "choice" && options ? (
                    <>（{options[Number(attempt.answer)] ?? "—"}）</>
                  ) : null}
                </p>
                {!attempt.isCorrect ? (
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                    正确答案：
                    {exercise.type === "choice" && options
                      ? options[Number(exercise.answer)]
                      : exercise.answer.split("|")[0]}
                  </p>
                ) : null}
                <p className="mt-2 text-zinc-600 dark:text-zinc-400">
                  {exercise.explanation}
                </p>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
