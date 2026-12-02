import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
    这里之前开着 `cacheComponents: true`（create-next-app 的默认值），
    但它带来一串副作用，对这个站不划算：
      1. 任何页面都不能写 `export const dynamic = "force-dynamic"`（会 500）
      2. 外壳先以 200 流式发出，之后的 redirect() / notFound() 改不了状态码
         → /me 未登录返回 200 而不是 307
         → 不存在的课程返回 200 而不是 404（内容站的硬伤：搜索引擎会收录）
      3. 每个动态页面都要额外声明 `export const instant = false`

    关掉之后回到经典模式：所有读数据库 / 读 cookie 的页面显式声明 force-dynamic，
    状态码就恢复正常。本站没有需要静态缓存的公开页面，所以没有损失。
  */
  cacheComponents: false,
  outputFileTracingIncludes: { "/api/chat": ["./skills/ai-socratic-tutor/SKILL.md"] },
  // 允许用 127.0.0.1 访问（否则开发时会报跨域警告）
  allowedDevOrigins: ["127.0.0.1"],

  /*
    小内存服务器（2G）上，`next build` 里的 TypeScript 检查会吃满内存、
    慢到看起来像卡死。本地提交前已经跑过 `pnpm exec tsc --noEmit`，
    所以服务器构建时可以跳过它：SKIP_TYPECHECK=1 pnpm build
    （不设这个环境变量时行为完全不变，检查照做。）
  */
  typescript: {
    ignoreBuildErrors: process.env.SKIP_TYPECHECK === "1",
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
