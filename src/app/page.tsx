import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCourseProgress } from "@/lib/progress";

const levels = ["全部", "入门", "进阶"];
const labels: Record<string, string> = {
  "llm-basics": "LLM",
  "prompt-engineering": "PROMPT",
  "agent-from-scratch": "AGENT",
  "cpp-basics": "C++",
};

export default async function Home({ searchParams }: {
  searchParams: Promise<{ level?: string }>;
}) {
  const requestedLevel = (await searchParams).level;
  const level = requestedLevel && levels.includes(requestedLevel) ? requestedLevel : "全部";
  const user = await getCurrentUser();
  const courses = await prisma.course.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { chapters: true } } },
  });
  const progress = user ? await getCourseProgress(user.id) : null;
  const nextCourse = courses.find(course => progress?.get(course.slug)?.nextChapter);
  const nextChapter = nextCourse && progress?.get(nextCourse.slug)?.nextChapter;

  return (
    <div className="academy-wrap academy-home">
      {nextCourse && nextChapter && (
        <Link className="resume-link" href={`/courses/${nextCourse.slug}/${nextChapter.slug}`}>
          继续学习 · {nextCourse.title} / {nextChapter.title}
        </Link>
      )}
      <section aria-labelledby="courses">
        <div className="catalog-bar">
          <h1 id="courses">课程目录</h1>
          <nav aria-label="按课程难度筛选" className="catalog-filter">
            {levels.map(item => <Link key={item} href={item === "全部" ? "/" : { pathname: "/", query: { level: item } }} scroll={false} aria-current={item === level ? "page" : undefined}>{item}</Link>)}
          </nav>
        </div>
        <div className="course-grid">
          {courses.filter(course => level === "全部" || course.level === level || course.level === "入门到进阶").map(course => {
            const stat = progress?.get(course.slug);
            return (
              <Link key={course.id} href={`/courses/${course.slug}`} className="course-card" data-course={course.slug}>
                <div className="course-art" aria-hidden="true" style={labels[course.slug] ? { backgroundImage: `url(/course-art/${course.slug}.svg)` } : undefined}>
                  <span>{labels[course.slug] ?? (course.slug.startsWith("python-") ? "PYTHON" : course.title)}</span>
                </div>
                <div className="course-copy">
                  <h2>{course.title}</h2><p>{course.description}</p>
                  <div className="course-meta"><span>{course.level}</span> {course._count.chapters} 章 · {course.minutes} 分钟</div>
                  {stat && stat.trackable > 0 && <div className="course-progress">已完成 {stat.done} / {stat.trackable} 章<progress value={stat.done} max={stat.trackable}/></div>}
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
