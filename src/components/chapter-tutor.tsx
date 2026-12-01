"use client";

import { useRef, useState } from "react";

type Props = {
  courseSlug: string;
  chapterSlug: string;
  chapterTitle: string;
  initialRemaining: number;
  enabled: boolean;
  disabledReason?: string;
};

type Turn = { question: string; answer: string };

export default function ChapterTutor({
  courseSlug,
  chapterSlug,
  chapterTitle,
  initialRemaining,
  enabled,
  disabledReason,
}: Props) {
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);
  const abortRef = useRef<AbortController | null>(null);

  async function ask() {
    const text = question.trim();
    if (!text || streaming) return;

    setError(null);
    setQuestion("");
    setStreaming(true);
    setTurns((prev) => [...prev, { question: text, answer: "" }]);

    const history = turns.flatMap((turn) => [
      { role: "user" as const, content: turn.question },
      { role: "assistant" as const, content: turn.answer },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseSlug,
          chapterSlug,
          question: text,
          history,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "请求失败");
        setTurns((prev) => prev.slice(0, -1));
        return;
      }

      setRemaining((value) => Math.max(0, value - 1));

      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const piece = decoder.decode(value, { stream: true });
        setTurns((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = { ...last, answer: last.answer + piece };
          return next;
        });
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError("网络出错了，请重试");
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  return (
    <section className="mt-16">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold tracking-wider text-zinc-500 uppercase">
          问助教
        </h2>
        {enabled ? (
          <span className="text-xs text-zinc-400">今日剩余 {remaining} 次</span>
        ) : null}
      </div>

      <p className="mt-2 text-xs text-zinc-400">
        助教只回答「{chapterTitle}」这一章里的内容，答不上来会直说。
      </p>

      {!enabled ? (
        <div className="mt-4 rounded-xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-500 dark:border-zinc-700">
          {disabledReason ?? "登录后可以向助教提问。"}
        </div>
      ) : (
        <>
          {turns.length > 0 ? (
            <div className="mt-4 space-y-4">
              {turns.map((turn, index) => (
                <div key={index} className="space-y-2">
                  <p className="rounded-xl bg-zinc-100 px-4 py-2.5 text-sm dark:bg-zinc-800">
                    {turn.question}
                  </p>
                  <div className="rounded-xl border border-zinc-200 px-4 py-3 text-sm leading-6 dark:border-zinc-800">
                    {turn.answer ? (
                      <p className="whitespace-pre-wrap">{turn.answer}</p>
                    ) : (
                      <p className="text-zinc-400">正在思考…</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {error ? (
            <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {error}
            </p>
          ) : null}

          <div className="mt-4 flex gap-2">
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void ask();
                }
              }}
              maxLength={500}
              placeholder="比如：token 和字有什么区别？"
              className="flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700"
            />
            <button
              type="button"
              onClick={() => void ask()}
              disabled={streaming || remaining <= 0}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
            >
              {streaming ? "回答中…" : "提问"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
