import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AI 学习站 · 一边做，一边学会 AI",
    template: "%s · AI 学习站",
  },
  description: "有顺序的 AI 课程：每章讲透一件事，配练习和讲解，卡住了问助教。",
  openGraph: {
    title: "AI 学习站",
    description: "有顺序的 AI 课程：每章讲透一件事，配练习和讲解，卡住了问助教。",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-white text-zinc-900 dark:bg-[#0a0a0a] dark:text-zinc-100">
        {/*
          顶栏要读 cookie 判断登录态，属于"动态数据"。
          用 Suspense 包起来之后：
           - 页面外壳（含 404 页）可以先静态生成，首屏更快
           - 顶栏的数据就绪后再流式补进来
          如果不包，Next 每次构建都会因为 /_not-found 没法预渲染而失败。
        */}
        <Suspense
          fallback={
            <div className="h-[57px] border-b border-zinc-200 dark:border-zinc-800" />
          }
        >
          <SiteHeader />
        </Suspense>

        <main className="flex-1">{children}</main>

        <SiteFooter />
      </body>
    </html>
  );
}
