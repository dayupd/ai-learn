// seed = 种子数据：把 content/ 目录下的 Markdown 文件新增或更新到数据库
// 运行方式：pnpm db:seed
//
// 设计说明：内容文件是新增、更新课程内容的来源，可以进 git，谁改了什么一目了然。
// 写内容的人只需要往目录里丢 .md 文件，不用碰页面代码。
//
// 这里绝不能先清空 Course / Chapter：Exercise 和 Attempt 都有级联删除，
// 删章节会连同用户的作答记录、错题本和学习进度一起删掉。
// 因此统一按稳定的 slug / 题号 upsert（存在就更新，不存在就创建）。
// 另外，文件里消失的内容也不会自动从数据库删除，避免改 slug 时误删学习记录；
// 如果确实要下线课程或章节，应另外走带确认的删除流程。

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const CONTENT_DIR = join(process.cwd(), "content");

type SeedExercise = {
  type: "choice" | "fill";
  question: string;
  options?: string[];
  answer: string;
  explanation: string;
};

type SeedChapter = {
  slug: string;
  title: string;
  order: number;
  content: string;
  exercises: SeedExercise[];
};

// 文件名约定：01-what-is-a-token.md
//   → order = 1，slug = "what-is-a-token"
// 标题取正文第一行的 "# xxx"（单一事实来源：标题只写在 markdown 里）
function loadChapters(courseSlug: string): SeedChapter[] {
  const dir = join(CONTENT_DIR, courseSlug);

  return readdirSync(dir)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .map((file) => {
      const matched = /^(\d+)-(.+)\.md$/.exec(file);
      if (!matched) {
        throw new Error(
          `文件名必须是「序号-短名.md」的形式，例如 01-intro.md，实际是：${file}`,
        );
      }

      const order = Number(matched[1]);
      const slug = matched[2];
      // ⚠️ Windows 上的记事本 / PowerShell 会给文件加 UTF-8 BOM，
      // 它会让 ^# 匹配不到第一行标题，这里统一剥掉
      const content = readFileSync(join(dir, file), "utf8").replace(/^\uFEFF/, "");
      const titleLine = /^#\s+(.+)$/m.exec(content);

      // 练习题放在同名文件旁边：01-what-is-a-token.exercises.json
      // 没有就当作"本章暂无练习"，不报错
      const exerciseFile = join(dir, file.replace(/\.md$/, ".exercises.json"));
      const exercises: SeedExercise[] = existsSync(exerciseFile)
        ? (JSON.parse(readFileSync(exerciseFile, "utf8").replace(/^\uFEFF/, "")) as SeedExercise[])
        : [];

      return {
        slug,
        title: titleLine ? titleLine[1].trim() : slug,
        order,
        content,
        exercises,
      };
    });
}

// 课程本身的元信息（标题、简介、难度）仍然写在这里。
// 将来如果需要非技术同学维护，也可以挪成 content/<课程>/_course.json
const courseMeta = [
  {
    slug: "llm-basics",
    title: "大模型基础",
    description: "从 token、上下文窗口到采样参数，搞懂你每天在调的到底是什么东西。",
    level: "入门",
    minutes: 90,
  },
  {
    slug: "prompt-engineering",
    title: "提示词工程",
    description: "不是玄学：用结构、示例和约束，让模型稳定输出你要的结果。",
    level: "入门",
    minutes: 75,
  },
  {
    slug: "agent-from-scratch",
    title: "AI Agent 工程实战",
    description: "从手写 Agent Loop 到工具、RAG、MCP、LangChain/LangGraph、评估、安全与生产部署，完成可审计的研究与任务执行 Agent。",
    level: "进阶",
    minutes: 2700,
  },
  {
    slug: "cpp-basics",
    title: "C++ 语言",
    description: "从基础语法到现代 C++、STL、内存管理和多线程，用练习与项目完成一次系统学习。",
    level: "入门到进阶",
    minutes: 3600,
  },
  {
    slug: "python-basics",
    title: "Python 系统学习",
    description: "从语法、数据结构和函数，到文件、测试与项目发布，用完整项目建立独立开发能力。",
    level: "入门",
    minutes: 1800,
  },
  {
    slug: "python-data-analysis",
    title: "Python 数据分析",
    description: "以 Python 系统学习为基础，掌握 NumPy、pandas、数据清洗、可视化、统计与 SQL，完成销售分析项目。",
    level: "进阶",
    minutes: 1500,
  },
  {
    slug: "python-web-backend",
    title: "Python Web 后端",
    description: "从 HTTP 与 FastAPI 到数据库、认证、安全、测试和部署，完成可上线的后端服务。",
    level: "进阶",
    minutes: 2100,
  },
  {
    slug: "python-automation",
    title: "Python 自动化与爬虫",
    description: "学习文件与 Excel、API、合规采集、浏览器自动化、调度重试和报告流水线，解决真实办公任务。",
    level: "进阶",
    minutes: 1500,
  },
  {
    slug: "python-machine-learning",
    title: "Python 机器学习",
    description: "从数据拆分、监督学习和评估，到 Pipeline、PyTorch 与可复现项目，建立严谨的机器学习工作流。",
    level: "进阶",
    minutes: 2100,
  },
  {
    slug: "ai-fullstack",
    title: "AI 全栈工程实战",
    description: "贯穿 React/Next.js、LoRA/QLoRA/DPO、vLLM、FastAPI、Docker/Kubernetes、评估与高可用，完成垂直领域知识助手。",
    level: "进阶",
    minutes: 3600,
  },
  {
    slug: "java-backend",
    title: "Java 零基础到后端工程实战",
    description: "从 JDK、语法、面向对象和集合，到 JVM、并发、Spring Boot、MySQL、中间件与云原生，完成订单库存后端。",
    level: "入门到进阶",
    minutes: 4800,
  },
];

async function main() {
  for (const meta of courseMeta) {
    const chapters = loadChapters(meta.slug);

    // slug 是课程的稳定身份。重复执行只更新课程信息，不会新建重复课程。
    const course = await prisma.course.upsert({
      where: { slug: meta.slug },
      update: {
        title: meta.title,
        description: meta.description,
        level: meta.level,
        minutes: meta.minutes,
      },
      create: meta,
    });

    for (const chapter of chapters) {
      // 同一门课内用 slug 识别章节，正文更新不会影响其练习和作答记录。
      const savedChapter = await prisma.chapter.upsert({
        where: {
          courseId_slug: {
            courseId: course.id,
            slug: chapter.slug,
          },
        },
        update: {
          title: chapter.title,
          order: chapter.order,
          content: chapter.content,
        },
        create: {
          courseId: course.id,
          slug: chapter.slug,
          title: chapter.title,
          order: chapter.order,
          content: chapter.content,
        },
      });

      // 练习目前以「章节 + 题号」为稳定身份；已有章节的新题请追加到末尾，
      // 不要插入或调换旧题顺序，否则旧作答会对应到另一道题。
      for (const [index, exercise] of chapter.exercises.entries()) {
        const exerciseData = {
          type: exercise.type,
          question: exercise.question,
          options: exercise.options ?? Prisma.DbNull,
          answer: exercise.answer,
          explanation: exercise.explanation,
        };

        await prisma.exercise.upsert({
          where: {
            chapterId_order: {
              chapterId: savedChapter.id,
              order: index + 1,
            },
          },
          update: exerciseData,
          create: {
            chapterId: savedChapter.id,
            order: index + 1,
            ...exerciseData,
          },
        });
      }
    }
  }

  const totalCourses = await prisma.course.count();
  const totalChapters = await prisma.chapter.count();
  const totalExercises = await prisma.exercise.count();
  console.log(
    `✅ 已写入 ${totalCourses} 门课程、${totalChapters} 个章节、${totalExercises} 道练习`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
