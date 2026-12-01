"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword, signOut, verifyPassword } from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 登录失败限流：同一邮箱 10 分钟内最多失败 5 次。
// 内存版，单实例够用；上线多实例时要换成 Redis。
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function isBlocked(key: string): boolean {
  const record = attempts.get(key);
  if (!record) return false;
  if (Date.now() > record.resetAt) {
    attempts.delete(key);
    return false;
  }
  return record.count >= MAX_ATTEMPTS;
}

function recordFailure(key: string): void {
  const record = attempts.get(key);
  if (!record || Date.now() > record.resetAt) {
    attempts.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  } else {
    record.count += 1;
  }
}

// ---------------------------------------------------------------------------
// 注册
// ---------------------------------------------------------------------------
export async function registerAction(formData: FormData): Promise<void> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  // redirect 会抛异常，所以这些校验不能包在 try/catch 里
  const fail = (message: string): never =>
    redirect(
      `/register?error=${encodeURIComponent(message)}&name=${encodeURIComponent(name)}&email=${encodeURIComponent(email)}`,
    );

  if (name.length < 1 || name.length > 20) fail("名字请填 1~20 个字");
  if (!EMAIL_RE.test(email)) fail("邮箱格式不对");
  if (password.length < 8) fail("密码至少 8 位");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) fail("这个邮箱已经注册过了，直接登录吧");

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword(password),
    },
  });

  await createSession(user.id);
  redirect("/me");
}

// ---------------------------------------------------------------------------
// 登录
// ---------------------------------------------------------------------------
export async function loginAction(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const fail = (message: string): never =>
    redirect(`/login?error=${encodeURIComponent(message)}&email=${encodeURIComponent(email)}`);

  if (!email || !password) fail("邮箱和密码都要填");

  if (isBlocked(email)) {
    fail("尝试次数太多，请 10 分钟后再试");
  }

  const user = await prisma.user.findUnique({ where: { email } });

  // 注意：这里对"用户不存在"和"密码错误"给同一个提示，
  // 否则攻击者可以靠提示文案探出哪些邮箱注册过。
  const ok = user ? await verifyPassword(password, user.passwordHash) : false;

  if (!ok) {
    recordFailure(email);
    fail("邮箱或密码不正确");
  }

  // 登录成功，清掉失败计数
  attempts.delete(email);

  await createSession(user!.id);
  redirect("/me");
}

// ---------------------------------------------------------------------------
// 退出
// ---------------------------------------------------------------------------
export async function logoutAction(): Promise<void> {
  await signOut();
  redirect("/");
}
