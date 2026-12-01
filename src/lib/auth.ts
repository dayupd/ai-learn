import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";

const SESSION_COOKIE = "session_token";
const SESSION_DAYS = 30;

// 密码相关的能力从这里再导出一次，调用方只需要 import "@/lib/auth"
export { hashPassword, verifyPassword };

// ---------------------------------------------------------------------------
// 会话：登录成功后生成随机 token，同时写进数据库和 httpOnly cookie
//
// 为什么不把 userId 直接放 cookie：cookie 是明文、用户可改，
// 把 "1" 改成 "2" 就变成别人了。token 是 32 字节随机数，猜不出来。
// ---------------------------------------------------------------------------

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({ data: { token, userId, expiresAt } });

  // secure=true 时浏览器只在 HTTPS 下保存这个 cookie。
  // 部署早期常用「IP + HTTP」访问（还没配域名和证书），那时必须设 COOKIE_SECURE=false，
  // 否则登录成功但 cookie 存不下来，表现为「登录后又变回未登录」。
  const secureCookie =
    (process.env.COOKIE_SECURE ??
      (process.env.NODE_ENV === "production" ? "true" : "false")) === "true";

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true, // JS 读不到，防 XSS 偷 token
    sameSite: "lax", // 防 CSRF，同时不影响从外站点点链接进来
    path: "/",
    secure: secureCookie,
    expires: expiresAt,
  });
}

/** 读当前登录用户；没登录或会话过期都返回 null */
export async function getCurrentUser() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!session) {
    return null;
  }

  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return session.user;
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;

  if (token) {
    // 连数据库记录一起删 —— 这一步让"远程踢下线"成为可能
    await prisma.session.deleteMany({ where: { token } });
  }

  jar.delete(SESSION_COOKIE);
}
