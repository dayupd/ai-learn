// seed = 种子数据：把 content/ 目录下的 Markdown 文件灌进数据库
// 运行方式：pnpm db:seed
//
// 设计说明：内容以「文件」为准，数据库只是它的投影。
// 为什么这么做：
//   1. Markdown 文件可以进 git，谁改了什么一目了然
//   2. 写内容的人（内容线）只需要往目录里丢 .md 文件，不用碰代码
//   3. 数据库坏了、换库了，重新 seed 一次就恢复

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";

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
    title: "从零手写 Agent",
    description: "不依赖任何框架，用两百行 TypeScript 写一个会自己调工具的 Agent 循环。",
    level: "进阶",
    minutes: 120,
  },
  {
    slug: "cpp-basics",
    title: "C++ 语言",
    description: "从零开始学 C++。",
    level: "入门",
    minutes: 60,
  },
];

async function main() {
  // 先删干净，反复运行也不会插入重复数据。
  // 注意：Chapter 被外键挂着，所以先删子表再删父表。
  await prisma.chapter.deleteMany();
  await prisma.course.deleteMany();

  for (const meta of courseMeta) {
    const chapters = loadChapters(meta.slug);

    await prisma.course.create({
      data: {
        ...meta,
        chapters: {
          create: chapters.map((chapter) => ({
            slug: chapter.slug,
            title: chapter.title,
            order: chapter.order,
            content: chapter.content,
            exercises: {
              create: chapter.exercises.map((exercise, index) => ({
                order: index + 1,
                type: exercise.type,
                question: exercise.question,
                options: exercise.options ?? undefined,
                answer: exercise.answer,
                explanation: exercise.explanation,
              })),
            },
          })),
        },
      },
    });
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
