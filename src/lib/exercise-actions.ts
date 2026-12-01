"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/** 统一大小写、去首尾空格、把连续空格压成一个 */
function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function submitExerciseAction(formData: FormData): Promise<void> {
  const exerciseId = String(formData.get("exerciseId") ?? "");
  const answer = String(formData.get("answer") ?? "").trim();

  // backTo 由表单带回来，必须校验，否则就是开放重定向漏洞
  // （别人可以构造 backTo=https://evil.com 让你的站点把人送去钓鱼页）
  const rawBackTo = String(formData.get("backTo") ?? "/");
  const backTo = /^\/courses\/[a-z0-9-]+\/[a-z0-9-]+$/.test(rawBackTo)
    ? rawBackTo
    : "/";

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?error=${encodeURIComponent("登录后才能做题")}`);
  }

  const exercise = await prisma.exercise.findUnique({ where: { id: exerciseId } });
  if (!exercise || answer === "") {
    redirect(backTo);
  }

  let isCorrect: boolean;
  if (exercise.type === "choice") {
    // 选择题：answer 存的是正确选项的下标
    isCorrect = answer === exercise.answer;
  } else {
    // 填空题：支持多个可接受答案，用 | 分隔
    const accepted = exercise.answer.split("|").map(normalize);
    isCorrect = accepted.includes(normalize(answer));
  }

  await prisma.attempt.create({
    data: { userId: user.id, exerciseId: exercise.id, answer, isCorrect },
  });

  redirect(`${backTo}?answered=${exercise.id}`);
}
