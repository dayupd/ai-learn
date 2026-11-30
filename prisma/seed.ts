// seed = 种子数据：往空数据库里灌入初始内容
// 运行方式：pnpm db:seed

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// 注意：这里和 page.tsx 里原来那个数组几乎一模一样，
// 区别是：它现在会被"写进数据库"，而不是"留在内存里"
const courses = [
  {
    slug: "llm-basics",
    title: "大模型基础",
    description: "从 token、上下文窗口到采样参数，搞懂你每天在调的到底是什么东西。",
    level: "入门",
    minutes: 90,
    chapters: [
      {
        slug: "what-is-a-token",
        title: "一个 token 到底是什么",
        order: 1,
        content: "# 一个 token 到底是什么\n\n模型不是按「字」处理文本的，而是按 **token**。\n\n（正文待内容线补写）",
      },
      {
        slug: "context-window",
        title: "上下文窗口：模型的短期记忆",
        order: 2,
        content: "# 上下文窗口\n\n它决定模型一次能「看见」多少内容。\n\n（正文待内容线补写）",
      },
      {
        slug: "temperature",
        title: "温度到底在调什么",
        order: 3,
        content: "# 温度\n\n温度越高，输出越随机。\n\n（正文待内容线补写）",
      },
    ],
  },
  {
    slug: "prompt-engineering",
    title: "提示词工程",
    description: "不是玄学：用结构、示例和约束，让模型稳定输出你要的结果。",
    level: "入门",
    minutes: 90,
    chapters: [
      {
        slug: "structure",
        title: "把提示词拆成四块",
        order: 1,
        content: "# 提示词的四块结构\n\n角色 / 任务 / 约束 / 输入。\n\n（正文待内容线补写）",
      },
      {
        slug: "few-shot",
        title: "给例子比讲道理有用",
        order: 2,
        content: "# 少样本示例\n\n一个例子胜过三句描述。\n\n（正文待内容线补写）",
      },
    ],
  },
  {
    slug: "agent-from-scratch",
    title: "从零手写 Agent",
    description: "不依赖任何框架，用两百行 TypeScript 写一个会自己调工具的循环。",
    level: "进阶",
    minutes: 90,
    chapters: [
      {
        slug: "what-is-a-loop",
        title: "所谓 Agent，就是一个循环",
        order: 1,
        content: "# Agent 的本质\n\n模型输出 → 执行工具 → 结果塞回上下文 → 再问一次。\n\n（正文待内容线补写）",
      },
      {
        slug: "tool-schema",
        title: "工具的定义长什么样",
        order: 2,
        content: "# 工具定义\n\n名字、说明、参数 schema。\n\n（正文待内容线补写）",
      },
    ],
  },
  {
    slug: "cpp-basics",
    title: "C++ 语言",
    description: "从零开始学 C++。",
    level: "入门",
    minutes: 90,
    chapters: [
      {
        slug: "hello-world",
        title: "第一个程序",
        order: 1,
        content: "# 第一个程序\n\n（正文待内容线补写）",
      },
    ],
  },
];

async function main() {
  // 先删干净，这样反复运行也不会插入重复数据
  // 注意：Chapter 被外键约束挂着，删 Course 时会连带删掉它的章节（onDelete: Cascade）
  await prisma.chapter.deleteMany();
  await prisma.course.deleteMany();

  for (const { chapters, ...course } of courses) {
    // 嵌套写入：一门课 + 它的章节，一次请求搞定
    await prisma.course.create({
      data: {
        ...course,
        chapters: { create: chapters },
      },
    });
  }

  const totalCourses = await prisma.course.count();
  const totalChapters = await prisma.chapter.count();
  console.log(`✅ 已写入 ${totalCourses} 门课程、${totalChapters} 个章节`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
