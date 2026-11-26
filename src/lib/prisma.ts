import { PrismaClient } from "@prisma/client";

// 开发模式下 Next.js 会不断热重载（改一行代码就重跑一次）。
// 如果每次重载都 new 一个 PrismaClient，数据库连接会越堆越多直到耗尽。
// 所以用一个全局变量把实例存起来，重复使用。
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
