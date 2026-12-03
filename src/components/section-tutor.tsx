"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import CodeBlock from "@/components/code-block";
import type { PreviewLesson } from "@/lib/lesson-examples";

type Turn = { role: "user" | "assistant"; content: string };
type Props = {
  course: string; chapter: string; id: string; title: string; identity: string;
  configured: boolean; loggedIn: boolean; example?: PreviewLesson;
};
const explain = "请完整详解当前知识点：先建立直觉，再讲清核心概念和原理，用正文没有的新例子逐步推演，补充一个不同场景的应用，解释常见错误、边界情况与相关扩展，最后总结要点。如果是代码或动手任务，请给出可操作的步骤、关键代码和验证方法。";
const quiz = "请基于这个知识点出一道应用题，先不给答案；等我作答后，点评理由并解释。";
const another = "请举个具体例子，让我看看这个知识点怎么用。";

export default function SectionTutor(p: Props) {
  const [visible, setVisible] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const loaded = useRef(false);
  const key = ["knowledge-v2", p.identity, p.configured ? "live" : "preview", p.course, p.chapter, p.id].join(":");
  const allowed = !p.configured || p.loggedIn;

  useEffect(() => {
    if (visible && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [visible]);
  useEffect(() => {
    if (visible && feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [visible, turns, busy]);

  function open() {
    setVisible(true);
    if (loaded.current) return;
    loaded.current = true;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "[]");
      if (Array.isArray(saved) && saved.length && saved.every(t => t && ["user", "assistant"].includes(t.role) && typeof t.content === "string")) {
        if (!p.configured && p.example && saved[0].role === "user" && saved[1]?.role === "assistant") {
          saved[0].content = explain;
          saved[1].content = p.example[0] + "\n\n**举个例子**\n\n" + p.example[1];
        }
        setTurns(saved);
        return;
      }
    } catch { /* In-memory chat also works if storage is unavailable. */ }
    if (allowed) void send(explain, []);
  }

  async function send(question: string, previous = turns) {
    const q = question.trim();
    if (!q || !allowed || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setDraft("");
    const next: Turn[] = [...previous, { role: "user", content: q }];
    setTurns(next);
    try {
      let answer: string;
      if (p.configured) {
        const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseSlug: p.course, chapterSlug: p.chapter, sectionId: p.id, question: q, history: previous.slice(-6) }) });
        if (!response.ok) throw new Error((await response.json()).error || "请求失败，请重试。");
        if (!response.body) throw new Error("浏览器未收到回答，请重试。");

        answer = "";
        setTurns([...next, { role: "assistant", content: "" }]);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const append = (piece: string) => {
          if (!piece) return;
          answer += piece;
          setTurns(current => {
            const last = current.at(-1);
            if (last?.role !== "assistant") return current;
            return [...current.slice(0, -1), { ...last, content: last.content + piece }];
          });
        };

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            append(decoder.decode(value, { stream: true }));
          }
          append(decoder.decode());
        } finally {
          reader.releaseLock();
        }
        if (!answer.trim()) throw new Error("未收到完整回答，请重试。");
      } else {
        if (!p.example) throw new Error("本知识点尚未配置本地示例。");
        const [summary, example, problem, correct] = p.example;
        if (q === explain) answer = summary + "\n\n**举个例子**\n\n" + example;
        else if (q === quiz) answer = problem + "\n\n请选择「是」或「否」。";
        else if (previous.at(-2)?.content === quiz && ["是", "否"].includes(q)) {
          answer = ((q === "是") === correct ? "答对了。" : "这道题应选「" + (correct ? "是" : "否") + "」。") + summary;
        } else if (q === another) answer = example;
        else answer = "本地示例可演示讲解与判断题，自由追问需连接模型。\n\n这个知识点可以从这里理解：" + summary;
      }
      const completed: Turn[] = [...next, { role: "assistant", content: answer }];
      setTurns(completed);
      try { sessionStorage.setItem(key, JSON.stringify(completed)); } catch { /* Keep the current conversation in memory. */ }
    } catch (e) { setTurns(previous); setDraft(q); setError(e instanceof Error ? e.message : "连接失败，请重试。"); }
    finally { pending.current = false; setBusy(false); }
  }
  function close() {
    dialog.current?.close();
    setVisible(false);
    trigger.current?.focus();
  }
  return <>
    <button ref={trigger} type="button" className="detail-trigger" aria-haspopup="dialog" onClick={open}>AI详解</button>
    {visible && createPortal(<dialog ref={dialog} className="detail-dialog" aria-label={"AI详解 · " + p.title}
      onCancel={e => { e.preventDefault(); close(); }}>
      <header><div><small>{p.configured ? "AI详解" : "AI详解 · 本地示例"}</small><h2>{p.title}</h2></div>
        <button type="button" onClick={close} aria-label="关闭详解">×</button></header>
      <div ref={feed} className="detail-feed" aria-live="polite">
        {turns.map((t,i) => i===0 && t.role==="user" && (t.content===explain || t.content.startsWith("请用初学者能懂的话详解这个知识点") || t.content.startsWith("请完整详解当前知识点")) ? null : <div className={"detail-turn "+t.role} key={i}>
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeHighlight]}
            components={{ pre: ({ children }) => <CodeBlock>{children}</CodeBlock> }}
          >{t.content}</ReactMarkdown></div>)}
        {!allowed && <a href="/login">登录后查看详解和提问 →</a>}
        {busy && <p className="detail-status">{turns.at(-1)?.role === "assistant" && turns.at(-1)?.content ? "正在继续讲解…" : "助教正在读这一段…"}</p>}
      </div>
      <footer>
        {error && <p role="alert">{error}</p>}
        <div className="detail-actions">{(!p.configured && turns.at(-2)?.content===quiz ? ["是","否"] : []).map(choice=><button key={choice} disabled={busy} onClick={()=>send(choice)}>{choice}</button>)}
          {p.configured && <button disabled={!allowed || busy} onClick={()=>send(another)}>再举个例子</button>}
          <button disabled={!allowed || busy} onClick={()=>send(quiz)}>考考我</button></div>
        <form onSubmit={e=>{e.preventDefault();void send(draft)}}><input maxLength={500} aria-label="追问或作答" placeholder="输入追问或你的答案…" value={draft} onChange={e=>setDraft(e.target.value)}/>
          <button disabled={!allowed || busy || !draft.trim()}>发送</button></form>
      </footer>
    </dialog>, document.body)}
  </>;
}
