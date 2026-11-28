# 项目交接说明 · ai-learn

> 这份文档写给**接手协助的 AI 助手**（GLM 5.4）。
> 读完它你应该能无缝接手，不需要再问用户环境细节。
> 文档最后更新：2026-11-28

---

## 1. 一句话说清这个项目

一个「AI 学习站」：**官方课程 + 用户上传自己的资料 + 一个能同时读这两边的 AI 教练（Agent）**，
最终部署到公网。

但**真正的目标是"过程"**：项目拥有者想通过亲手造这个站，学会
**① agent 开发 ② 全栈开发 ③ 部署上线**。

所以：**能跑但学习者没理解的代码，等于没写。**

---

## 2. 项目拥有者画像 ⚠️ 最重要的一节

| 项 | 情况 |
|---|---|
| 编程基础 | 只会 **C++ 和 Python**，且自评"不咋熟练" |
| 没接触过 | JavaScript / TypeScript / React / HTML / CSS / SQL / 任何部署 |
| 年龄/身份 | 在校学生（人工智能专业），有课程压力 |
| 时间投入 | 每天 1~2 小时（实际常被打断，节奏必须慢） |
| 工作语言 | **中文**（代码注释也用中文） |
| 工具 | VS Code（英文界面，用户主动选择"顺便学英文"）、DSH 图形界面 |

### 必须遵守的教学约定

1. **每个概念都要回答"为什么"，不能只给"怎么做"。**
2. **单个小目标控制在 15~30 分钟**，能立刻看到结果。
3. **不要一次性给整段成品代码。** 留 `// TODO(你): ...` 让他写，写完你 review（指出问题，不要直接重写）。
4. **类比要用 C++/Python**。例如：
   - `type Course = {...}` ↔ `struct`
   - `courses.map(f)` ↔ Python 列表推导式 / `std::transform`
   - `=>` ↔ C++ lambda
   - JS 的 `const` ↔ **指针常量 `Course* const p`**（锁绑定，不锁内容）
5. **报错要教他读**，而不是立刻替他改。
6. 每次结束：更新 `docs/journal.md`，并 `git commit`（**中文** commit message）。

### 绝对不能做的事

- ❌ 不要把 Prisma 升到 7.x（原因见 §8）
- ❌ 不要引入 SQLite / MongoDB（已确定 MySQL → 上线 Postgres）
- ❌ 不要重写 `page.tsx` 的整体结构（那是他熟悉的地基）
- ❌ 不要为了"更现代"而换框架、加状态管理库、上 monorepo
- ❌ 不要跳步骤直接做 AI 功能——他现在连外键都还没学

---

## 3. 环境事实（已确认，不要再猜）

| 项 | 值 |
|---|---|
| 操作系统 | Windows 11，单显示器 2560×1600 |
| 项目路径 | **`E:\ai-learn`**（独立于任何工作区，用户特意要求放 E 盘） |
| 权限 | **非管理员**（装系统服务需用户点 UAC；用户愿意配合） |
| Node | v24.20.0 |
| 包管理 | pnpm **12.11.2**（注意：12 默认拦截依赖构建脚本，见 §9） |
| 编辑器 | VS Code 1.148.0 + 扩展：Tailwind IntelliSense、ESLint、Error Lens；文件夹已 Trust |
| 数据库 | **MySQL 8.4.9**，服务名 `MySQL84`，已设 `Automatic` 开机自启，当前 Running |
| DB 账号 | `root` / `Root@1234`，库名 **`ai_learn`** |
| 其他库 | `school_db`、`myschool`（用户自己的学习库，**不要动**） |
| Docker | 未安装 |
| 端口 | 网站 `3000`；Prisma Studio `5555` **或 `5556`**（端口会漂，以终端打印为准） |
| Git | 已初始化，5 次提交，工作区干净 |

---

## 4. 技术栈（版本已锁定，别升）

```
Next.js      16.4.6      App Router + Turbopack
React        19.3.0
TypeScript   5.9.3
Tailwind     4.3.3       （v4，配置方式和 v3 不同，没有 tailwind.config.js）
Prisma       6.19.3      ⚠️ 客户端 + CLI 必须同版本
MySQL        8.4.9
tsx          4.23.15     跑 .ts 脚本用
```

`next.config.ts` 关键项：

```ts
cacheComponents: true,      // Next 16 新缓存机制，默认开
partialPrefetching: true,
allowedDevOrigins: ["127.0.0.1"],
```

---

## 5. 目录结构（当前真实状态）

```
E:\ai-learn\
├── src\
│   ├── app\
│   │   ├── layout.tsx      全站外壳（html/body/字体/metadata），lang="zh-CN"
│   │   ├── page.tsx        首页：查数据库 → 渲染 4 张课程卡片
│   │   └── globals.css     全局样式（含中文字体回退）
│   └── lib\
│       └── prisma.ts       PrismaClient 单例（防热重载耗尽连接）
├── prisma\
│   ├── schema.prisma       数据模型（Course）
│   ├── seed.ts             灌初始数据脚本
│   └── migrations\
│       └── 20261126134920_init\migration.sql
├── docs\
│   ├── journal.md          学习日志（含每次踩坑记录）★ 必读
│   └── HANDOFF.md          本文件
├── .env                    DATABASE_URL（已 gitignore）
├── pnpm-workspace.yaml     allowBuilds 白名单（关键！见 §9）
└── package.json            含 db:seed / db:studio 脚本
```

`package.json` 里的自定义脚本：

```json
"db:seed":   "tsx prisma/seed.ts",
"db:studio": "prisma studio",
"prisma":    { "seed": "tsx prisma/seed.ts" }
```

---

## 6. 数据模型（现状）

```prisma
model Course {
  id          String   @id @default(cuid())
  slug        String   @unique      // 将来会变成网址段：/courses/llm-basics
  title       String
  description String
  level       String                // "入门" / "进阶"（SQLite/MySQL 都不支持 enum）
  chapters    Int                   // ⚠️ 临时冗余字段，第三阶段由 Chapter 表取代
  minutes     Int
  createdAt   DateTime @default(now())
}
```

MySQL 库 `ai_learn` 里现有 4 行数据：

| slug | title | level | chapters | minutes |
|---|---|---|---|---|
| llm-basics | 大模型基础 | 入门 | 6 | 90 |
| prompt-engineering | 提示词工程 | 入门 | 5 | 90 |
| agent-from-scratch | 从零手写 Agent | 进阶 | 8 | 90 |
| cpp-basics | C++ 语言 | 入门 | 9 | 90 |

---

## 7. 进度：已完成 ✅ / 未开始 ⬜

### 阶段 1 · 静态页面 ✅
- [x] Next.js 项目搭建，跑通 `pnpm dev`
- [x] 首页 + 课程卡片（深色主题，Tailwind）

### 阶段 2 · 接入数据库 ✅
- [x] Prisma + MySQL 接入，`Course` 表建好
- [x] seed 脚本灌 4 门课
- [x] `page.tsx` 改为 `await prisma.course.findMany()`
- [x] **已实测验证**：直接 `UPDATE` 数据库 → 刷新页面立即生效（999 → 90）

### 阶段 3 · 第二个页面 ⬜（下一步就做这个）
- [ ] `Chapter` 表 + **外键**（第一次接触表关联）
- [ ] 动态路由 `src/app/courses/[slug]/page.tsx`
- [ ] 章节页渲染 Markdown
- [ ] 首页卡片可点击跳转

### 阶段 4 · 搜索 + 向量（第 3~4 周）
- [ ] 站内搜索
- [ ] 文本分块（chunk）
- [ ] embedding 计算 + 相似度检索
- [ ] ⚠️ 向量先存 MySQL 的 JSON 字段 + 应用层算余弦，**不要**上 pgvector/专用向量库

### 阶段 5 · AI 教练（第 5~6 周）
- [ ] 调通一次大模型 API（未选定供应商，中文场景优先）
- [ ] 流式输出（SSE）
- [ ] 检索结果注入 prompt（RAG）
- [ ] 侧边栏对话界面
- [ ] 这里会第一次用 `<Suspense>`（Next 16 的正确流式姿势）

### 阶段 6 · Agent + 上传 + 上线（第 7~9 周）
- [ ] tool calling 循环（**不依赖框架，手写一遍**）
- [ ] PDF/Markdown 上传解析（**只支持文本型 PDF**，扫描件不支持）
- [ ] 部署（Vercel + Neon Postgres）
- [ ] 域名 / 监控 / 限流 / 成本控制

---

## 8. 关键决策与理由（**不要推翻**）

### ① 数据库：MySQL，不是 SQLite
一开始因 MySQL 服务起不来（非管理员）而用 SQLite，跑通后用户明确要求换 MySQL。
已通过 UAC 提权成功，`MySQL84` 设为开机自启。
**上线时计划换 Postgres（Neon 免费档）**，迁移成本 = 改 2 行 + 重建迁移。

### ② Prisma 锁 6.19.3，**禁止升 7**
Prisma 7 要求用查询编译器 + 驱动适配器，SQLite 需 `better-sqlite3`，
而它在本机**编译失败**（无预编译包、缺 node-gyp）。
Prisma 6 自带引擎二进制（`query_engine-windows.dll.node`），零编译，已稳定运行。

### ③ pnpm 12 的白名单
pnpm 12 默认**阻止依赖执行安装脚本**，需要显式放行。
`pnpm-workspace.yaml` 当前内容：

```yaml
allowBuilds:
  sharp: false
  unrs-resolver: false
  prisma: true
  "@prisma/engines": true
  "@prisma/client": true
  esbuild: true
```

任何新依赖报 `ERR_PNPM_IGNORED_BUILDS`，就到这里加白名单再 `pnpm install`。

### ④ Next 16 不能用 `export const dynamic`
项目开了 `cacheComponents: true`，它与 `export const dynamic = "force-dynamic"` **冲突**（页面 500）。
现在的写法是：

```ts
// page.tsx 顶部
export const instant = false;   // 明确"本页允许阻塞渲染"
```

### ⑤ 数据从硬编码迁到数据库，本身是教学步骤
先硬编码（阶段 1）→ 再搬进数据库（阶段 2），是为了让他亲身体会
"页面写法不变，只是数据来源变了"。不要跳过。

---

## 9. 已知的坑（踩过的，别再踩）

| 坑 | 现象 | 对策 |
|---|---|---|
| **VARCHAR(191)** | Prisma 在 MySQL 里把 `String` 默认映射成 `VARCHAR(191)`，只存 191 字符 | 存章节正文必须写 `@db.LongText`，否则截断/报错 |
| 改 `next.config.ts` | 不生效 | **必须重启** dev server（改页面代码才用热更新） |
| 改 `schema.prisma` | 数据库没变 | 必须跑 `pnpm exec prisma migrate dev --name xxx` |
| Prisma Studio 端口 | 打开 5555 显示 `Unable to run script` / 空表 | 实际可能是 5556，**以终端打印的 URL 为准** |
| Prisma 引擎被锁 | `EPERM: rename query_engine-windows.dll.node` | dev server 正在占用 → 先停服务器再 `prisma generate` |
| `tsx` 顶层 await | `Top-level await is currently not supported with cjs` | 项目非 ESM，用 `async function main(){...} main()` 包裹 |
| MySQL 服务不自启 | 重启电脑后连不上 | 已设 `Automatic`；若失效需 UAC 提权重设 |
| PowerShell 中文乱码 | mysql 输出问号 | 加 `--default-character-set=utf8mb4` |
| 密码含 `@` | 连接串解析错位 | URL 编码成 `%40` |

---

## 10. 命令速查

```powershell
cd E:\ai-learn

pnpm dev                  # 开发服务器 → http://localhost:3000
pnpm db:seed              # 重新灌数据（先删后插）
pnpm db:studio            # 数据可视化界面（端口看终端输出）
pnpm exec prisma migrate dev --name xxx   # 改 schema 后建表
pnpm exec prisma generate                 # 重新生成客户端
pnpm exec tsc --noEmit                    # 类型检查（提交前必跑）

# 直接查库（不用开 GUI）
& "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe" -u root "-pRoot@1234" `
  --default-character-set=utf8mb4 -e "USE ai_learn; SELECT * FROM Course;"
```

---

## 11. 下一步的具体任务（阶段 3.1）

**目标**：给课程加「章节」，让用户第一次理解**外键**。

1. `schema.prisma` 加：

```prisma
model Chapter {
  id       String @id @default(cuid())
  courseId String
  course   Course @relation(fields: [courseId], references: [id], onDelete: Cascade)
  slug     String
  title    String
  order    Int
  content  String @db.LongText      // ⚠️ 必须 LongText
  @@unique([courseId, slug])
}

// Course 里要加反向关系：
// chapters Chapter[]   ← 注意：与现有 Int 字段 chapters 冲突，需先改名/删除
```

2. 跑迁移、写 seed（给「大模型基础」造 3 章示例内容）
3. 建 `src/app/courses/[slug]/page.tsx`，用 `notFound()` 处理不存在的 slug
4. 首页卡片包一层 `<Link>`

> 注意：现有 `Course.chapters` 是 `Int` 冗余字段，加关系字段会**命名冲突**。
> 建议：先改名为 `chapterCount`（或直接删除），这是很好的"迁移既有数据"教学点，
> 但**必须先跟用户讲清楚再做**。

---

## 12. 用户原始需求（原话）

> "我想用你跟我一起做一个 ai 学习的网站，在开发这个网站的过程中学习 agent、部署网站、强化自己的全栈能力。
> 我的基础只有 Python、C++。"
>
> "我希望你在 E 盘里单独建这个项目，方便我选择。我们可以开始做，一点点做。
> 你可以做一点，然后我边学边做。你要按照我的基础，我只会 C++ 和 Python，所以节奏尽量慢点。"

---

## 13. 怎么判断"做对了"

每次交付前自查：

- [ ] 用户能在 30 分钟内独立完成其中至少一个动作？
- [ ] 有没有解释"为什么这么做"，而不只是"这么做"？
- [ ] 有没有引入他没学过的新概念？如果必须，是不是用了 C++/Python 类比？
- [ ] `pnpm exec tsc --noEmit` 通过？页面能打开？
- [ ] `docs/journal.md` 更新了？`git commit` 了？
