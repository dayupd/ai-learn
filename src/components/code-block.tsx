"use client";

import { useRef, useState, type ReactNode } from "react";

/**
 * 代码块 + 复制按钮。
 * 为什么需要客户端组件：读剪贴板/写剪贴板只能在浏览器里做。
 * 复制的内容从 <pre> 的 innerText 取，所以不用把源码再传一遍。
 */
export default function CodeBlock({ children }: { children: ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    const text = preRef.current?.innerText ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // 很老的浏览器或非 https 环境可能没有 clipboard，静默失败即可
    }
  }

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={copy}
        aria-label="复制代码"
        className="absolute top-2.5 right-2.5 z-10 rounded-md border border-zinc-700 bg-zinc-800/90 px-2 py-1 text-[11px] text-zinc-300 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      >
        {copied ? "已复制" : "复制"}
      </button>
      <pre ref={preRef}>{children}</pre>
    </div>
  );
}
