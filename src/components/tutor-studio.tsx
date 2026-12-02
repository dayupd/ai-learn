"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import type {PDFDocumentProxy} from "pdfjs-dist";

type Turn={role:"user"|"assistant";content:string};
type Props={course?:string;chapter?:string;title?:string;content?:string;excerpt?:string;initialMode?:string;configured:boolean;loggedIn:boolean};
const explain="请用直白的话讲解当前材料，再举一个例子。";
const guideStart="请根据这份材料，一步一步引导我理解。";
const quiz="请根据当前材料出一道能检验理解的问题。先只给题目，等我作答后再点评。";
const examples:Record<string,[string,string,string]>={
 "what-is-a-token":["token 是模型切分文字后处理的单位。相同字数的两段文字，切出来的 token 数可能不同。","两段中文的字数完全相同，为什么调用同一模型的输入费用仍可能不同？","看分词后的 token 数。字数相同也可能切出不同数量的 token，因此费用可能不同。"],
 "context-window":["上下文窗口像一张有限的书桌。历史消息、当前问题和要生成的回答都要在桌面上占位置。","为什么对话越长，模型越可能用不上最早的消息？","总 token 预算有限，超过窗口时，早期内容可能被截断或压缩。"],
 "temperature":["温度影响模型挑选下一个 token 的随机程度。调低后，高概率选项更容易被选中。","做需要稳定格式的信息提取时，你会怎样调整温度？","通常调低温度，使高概率选项更集中，但仍需验证结果。"],
 "sampling":["采样决定从哪些候选 token 中挑下一个。top-p 会依概率累积到门槛，再从保留的候选中抽取。","使用 top-p 时，每一步保留的候选数量会一样吗？","不一定。概率分布越集中，达到同一累计概率所需的候选通常越少。"],
 "message-roles":["角色标记帮助模型区分应用给的规则、用户的请求以及助教过去的回答。","要让助教在多轮对话中遵守同一教学规则，规则适合放在哪类消息里？","通常放在系统消息里，用户消息负责当前请求。"]
};
export default function TutorStudio(p:Props){
 const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null),[fileName,setFileName]=useState(""),[page,setPage]=useState(1),[pdfText,setPdfText]=useState("");
 const [guided,setGuided]=useState(false);
 const [excerpt,setExcerpt]=useState(p.excerpt ?? "");
 const [turns,setTurns]=useState<Turn[]>([]),[draft,setDraft]=useState(p.initialMode==="quiz"?quiz:p.initialMode==="explain"?explain:"");
 const [busy,setBusy]=useState(false),[reading,setReading]=useState(false),[error,setError]=useState("");
 const file=useRef<HTMLInputElement>(null),bottom=useRef<HTMLDivElement>(null),pending=useRef(false);
 useEffect(()=>()=>{if(pdf)void pdf.destroy()},[pdf]);
 useEffect(()=>{bottom.current?.scrollIntoView({block:"nearest"})},[turns]);
 const clear=()=>{setGuided(false);setTurns([]);setDraft("");setError("")};
 async function readPage(doc:PDFDocumentProxy,n:number){
  const sheet=await doc.getPage(n);
  try{const items=await sheet.getTextContent();return items.items.map(i=>"str" in i?i.str:"").join(" ").trim()}finally{sheet.cleanup()}
 }
 async function openFile(f?:File){
  if(!f)return;
  if(f.size>15*1024*1024){setError("请选择 15 MB 以内的 PDF。");return}
  let opened:PDFDocumentProxy|null=null;
  setReading(true);setError("");
  try{
   const js=await import("pdfjs-dist");js.GlobalWorkerOptions.workerSrc="/pdf-assets/worker.mjs";
   opened=await js.getDocument({data:await f.arrayBuffer(),cMapUrl:"/pdf-assets/",cMapPacked:true,isEvalSupported:false}).promise;
   const text=await readPage(opened,1);
   clear();setPdf(opened);setFileName(f.name);setPage(1);setPdfText(text);opened=null;
  }catch{setError("无法读取 PDF。请检查文件是否损坏或受密码保护。")}finally{if(opened)void opened.destroy();setReading(false)}
 }
 async function changePage(n:number){
  if(!pdf)return;setReading(true);
  try{const text=await readPage(pdf,n);clear();setPage(n);setPdfText(text)}catch{setError("这一页读取失败，请重试。")}finally{setReading(false)}
 }
 const context=pdf?pdfText:excerpt||(p.content ?? "").replace(/^# .+\r?\n/,"").trim();
 const locked=busy||reading;
 const canSend=!locked && !!context.trim() && (!p.configured || p.loggedIn);
 async function send(q:string, useGuide=guided){
  q=q.trim();if(!q||!canSend||pending.current)return;
  pending.current=true;setBusy(true);setDraft("");setError("");
  const old=turns, next:Turn[]=[...old,{role:"user",content:q}];setTurns(next);
  try{
   let answer:string;
   if(!p.configured){
    const entry=(!pdf&&p.chapter&&examples[p.chapter])||null;
    const sentence=context.split(/(?<=[。！？.!?])\s*/).find(x=>x.trim().length>8)?.slice(0,160)||context.slice(0,160);
    if(useGuide){
     const source=pdf?"第 "+page+" 页":"当前章节";
     if(q===guideStart)answer="读一读"+source+"这段话：\n\n> "+sentence+"\n\n你会怎样用自己的话描述它的核心意思？";
     else answer="在"+source+"中，哪一句话能支持你刚才的解释？";
    }
    else if(q===quiz)answer=entry?entry[1]:"阅读这句话，然后用自己的话概括它的核心意思：\n\n> "+sentence;
    else if(old.at(-2)?.content===quiz)answer="对照参考要点，自查你的回答：\n\n"+(entry?entry[2]:sentence);
    else answer=q===explain&&entry&&!excerpt?entry[0]:"当前材料摘录：\n\n> "+sentence+"\n\n试着找出这里描述的概念，以及它与前一句的关系。";
   }else{
    const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
     courseSlug:p.course,chapterSlug:p.chapter,history:old.slice(-6),question:q,guided:useGuide,
     ...(!pdf&&excerpt?{excerpt}:{}),...(pdf?{pdfPage:{page,text:pdfText.slice(0,6000)}}:{})
    })});
    if(!response.ok){const data=await response.json();throw Error(data.error||"请求失败，请重试。")}
    answer=await response.text();if(!answer.trim())throw Error("助教没有返回内容，请重试。");
   }
   setGuided(useGuide);
   setTurns([...next,{role:"assistant",content:answer}]);
  }catch(e){setTurns(old);setDraft(q);setError(e instanceof Error?e.message:"连接失败，请重试。")}
  finally{pending.current=false;setBusy(false)}
 }
 const picker=<input hidden ref={file} type="file" accept="application/pdf,.pdf" onChange={e=>{void openFile(e.target.files?.[0]);e.target.value=""}}/>;
 if(!p.course && !pdf) return <section className="material-welcome">
   <div aria-hidden="true" className="paper-icon">PDF</div>
   <h2>从一份资料开始</h2><p>选择有文字的 PDF，最大 15 MB。提问时会将当前页文字发给模型。</p>
   {p.configured && !p.loggedIn && <p><Link href="/login">登录后可使用 AI 讲解和出题 →</Link></p>}
   <button disabled={reading} onClick={()=>file.current?.click()}>{reading?"正在读取…":"选择 PDF"}</button>
   {picker}{error && <p role="alert">{error}</p>}
 </section>;
 return <div className="studio-layout">
 <aside className="material"><small>学习材料</small><h2>{pdf?fileName:p.title}</h2>
 <p className="material-meta">{pdf?"PDF · 第 "+page+" / "+pdf.numPages+" 页":excerpt?"选中的段落":"当前章节"}</p>
 <blockquote>{context.slice(0,320)||"本页没有可提取文字，可切换到有文字的页面。"}</blockquote>
 {pdf&&<div className="pager"><button disabled={locked||page<=1} onClick={()=>changePage(page-1)}>上一页</button><button disabled={locked||page>=pdf.numPages} onClick={()=>changePage(page+1)}>下一页</button></div>}
 {pdf&&pdfText.length>6000&&<p>本页较长，讲解使用前 6000 字。</p>}
 {(pdf||excerpt)&&<button className="return-source" disabled={locked} onClick={()=>{clear();setPdf(null);setExcerpt("")}}>{p.course?"返回章节材料":"关闭资料"}</button>}
 <div className="pdf-upload"><button disabled={locked} onClick={()=>file.current?.click()}>{reading?"正在读取…":"＋ 选择自己的 PDF"}</button><p>支持文字版 PDF，最大 15 MB。提问时会将当前页文字发给模型。</p>
 {picker}</div>
 </aside><section className="study-dialog"><div className="dialog-head"><small>{guided?"引导教学 · 每次一步":pdf?"资料对话":"章节对话"}</small><span>{p.configured?"AI 助教":"本地演示 · 示例反馈"}</span></div>
 <div className="dialog-feed" aria-live="polite">{turns.length===0&&<div className="study-start"><span aria-hidden="true">✦</span><h2>从哪里开始？</h2><p>可以先听讲解，也可以直接做一道题。</p></div>}
 {turns.map((m,i)=><div className={"study-turn "+m.role} key={i}><small>{m.role==="user"?"我":p.configured?"学习助教":"示例反馈"}</small><ReactMarkdown>{m.content}</ReactMarkdown></div>)}{busy&&<p>助教正在思考…</p>}<div ref={bottom}/></div>
 <div className="dialog-controls"><div className="study-chips"><button disabled={!canSend} onClick={()=>send(explain,false)}>这段没懂</button><button disabled={!canSend} onClick={()=>send(quiz,false)}>考考我</button>{guided ? <button disabled={locked} onClick={()=>setGuided(false)}>结束引导</button> : <button disabled={!canSend} onClick={()=>send(guideStart,true)}>逐步引导</button>}</div>
 {p.configured&&!p.loggedIn&&<p><Link href={"/login?next="+encodeURIComponent(p.course?"/courses/"+p.course+"/"+p.chapter+"/tutor":"/materials")}>登录后向助教提问 →</Link></p>}
 {error&&<p role="alert">{error}</p>}
 <form onSubmit={e=>{e.preventDefault();void send(draft)}}><textarea aria-label="问题或答案" maxLength={500} rows={2} placeholder="写下你的问题或答案…" value={draft} onChange={e=>setDraft(e.target.value)}/><button disabled={!canSend||!draft.trim()}>发送 ↑</button></form></div>
 </section></div>
}
