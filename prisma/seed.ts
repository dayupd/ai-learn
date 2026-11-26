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
    chapters: 6,
    minutes: 90,
  },
  {
    slug: "prompt-engineering",
    title: "提示词工程",
    description: "不是玄学：用结构、示例和约束，让模型稳定输出你要的结果。",
    level: "入门",
    chapters: 5,
    minutes: 90,
  },
  {
    slug: "agent-from-scratch",
    title: "从零手写 Agent",
    description: "不依赖任何框架，用两百行 TypeScript 写一个会自己调工具的循环。",
    level: "进阶",
    chapters: 8,
    minutes: 90,
  },
  {
    slug: "cpp-basics",
    title: "C++ 语言",
    description: "从零开始学 C++。",
    level: "入门",
    chapters: 9,
    minutes: 90,
  },
];

async function main() {
  // 先删干净，这样反复运行也不会插入重复数据
  await prisma.course.deleteMany();

  // 一条一条插入（你现在可以把 create 想成 INSERT INTO Course VALUES (...)
  for (const course of courses) {
    await prisma.course.create({ data: course });
  }

  const total = await prisma.course.count();
  console.log(`✅ 已写入 ${total} 门课程`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
