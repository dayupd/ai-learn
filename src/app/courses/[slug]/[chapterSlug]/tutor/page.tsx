import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { isAiConfigured } from "@/lib/ai";
import TutorStudio from "@/components/tutor-studio";

export default async function TutorPage({params,searchParams}:{
  params:Promise<{slug:string;chapterSlug:string}>;
  searchParams:Promise<{excerpt?:string;mode?:string}>;
}) {
  const {slug,chapterSlug}=await params;
  const query=await searchParams;
  const chapter=await prisma.chapter.findFirst({where:{slug:chapterSlug,course:{slug}},include:{course:true}});
  if(!chapter) notFound();
  const base="/courses/"+slug+"/"+chapterSlug;
  const user=await getCurrentUser();
  return <main className="studio"><Link href={base} className="studio-back">← 返回章节</Link>
    <header className="studio-head"><div className="studio-symbol" aria-hidden="true">✦</div><div><small>{chapter.course.title} / 第 {chapter.order} 章</small><h1>学习助教</h1></div></header>
    <TutorStudio key={base} course={slug} chapter={chapterSlug} title={chapter.title} content={chapter.content}
      excerpt={typeof query.excerpt==="string"?query.excerpt.slice(0,450):""} initialMode={query.mode || ""}
      configured={isAiConfigured()} loggedIn={Boolean(user)}/>
  </main>;
}
