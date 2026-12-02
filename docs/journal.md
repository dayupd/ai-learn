# 学习日志

记录每一次动手做了什么、为什么这么做。三个月后回头看，这就是你的成长曲线。

---

## 2026-11-26 · 第 1 次：项目落地（v0 骨架）

**做了什么**

- 在 `E:\ai-learn` 用 `create-next-app` 建了 Next.js 16 项目（TypeScript + Tailwind + App Router）
- 换掉了默认模板，写了第一个真页面：首页 + 三张课程卡片
- 数据先写死在 `src/app/page.tsx` 里，还没连数据库

**为什么这么设计**

- 先让"改代码 → 浏览器立刻变"这个回路跑通，比先学理论重要
- 数据硬编码是故意的：等换成数据库时，你会清楚看到"只有数据来源变了，页面写法没变"

**这个项目里，目前只有 3 个文件重要**

| 文件 | 作用 | 类比（C++/Python） |
|---|---|---|
| `src/app/layout.tsx` | 全站的外壳（html/body/字体/标题） | 类似 `main()` 的框架，所有页面都塞进去 |
| `src/app/page.tsx` | 首页 | 一个函数，返回一段 UI 描述 |
| `src/app/globals.css` | 全局样式 | 类似全局变量区 |

**Next.js 的文件即路由**

```
src/app/page.tsx          → http://localhost:3000/
src/app/courses/page.tsx  → http://localhost:3000/courses   （还没建）
```

建一个文件夹加一个 `page.tsx`，路由就自动有了。不用写路由表——这是它和 FastAPI/Express 最大的不同。

**命令备忘**

```powershell
cd E:\ai-learn
pnpm dev        # 启动开发服务器 → http://localhost:3000
pnpm build      # 生产构建（上线前用）
```

---

## 2026-11-26 晚 · 第 2 次：数据搬进数据库（v0 完成）

**做了什么**

- MySQL 服务起不来（需要管理员权限）→ 改用 **SQLite**，一个文件就是数据库
- 装 Prisma，定义第一张表 `Course`，跑迁移建库
- 写 seed 脚本，把 4 门课灌进数据库
- `page.tsx` 改成 `await prisma.course.findMany()` 从数据库查
- 验证：直接改数据库里的 `minutes`，页面跟着变（999 → 90）

**踩到的 3 个坑（都是真实工程问题）**

| 坑 | 现象 | 结论 |
|---|---|---|
| Prisma 7 需要原生 SQLite 驱动 | `better-sqlite3` 编译失败（缺 node-gyp） | 退回 Prisma 6，自带引擎不用编译。**工具太新反而添乱** |
| pnpm 12 默认拦截依赖构建脚本 | `ERR_PNPM_IGNORED_BUILDS` | 在 `pnpm-workspace.yaml` 的 `allowBuilds` 里逐个放行 |
| Next 16 的 `cacheComponents` 与 `export const dynamic` 冲突 | 页面 500 | 删掉 `dynamic`；`next.config.ts` 改动必须重启服务器 |

**关键概念**

```
代码里写死数据          →  数据放在数据库里
page.tsx 里一个数组         prisma.course.findMany()
改内容要改代码、重新部署     改数据库就行，代码不用动
```

**新增的文件**

| 文件 | 作用 |
|---|---|
| `prisma/schema.prisma` | 表的“图纸”：有哪些表、哪些字段、什么类型 |
| `prisma/migrations/*.sql` | 图纸变成真实表的 SQL 记录（可回放） |
| `prisma/seed.ts` | 灌初始数据的脚本 |
| `prisma/dev.db` | 数据库文件本身（已 gitignore） |
| `src/lib/prisma.ts` | 全局唯一的数据库连接 |

**命令备忘（新增）**

```powershell
pnpm db:seed      # 重新灌数据（会先清空再插入）
pnpm db:studio    # 打开可视化界面看/改数据 → http://localhost:5555
pnpm exec prisma migrate dev --name xxx   # 改了 schema 之后建表
```

---

## 2026-11-26 深夜 · 第 3 次：换成 MySQL（provider 切换实测）

**起因**：觉得 SQLite“不够主流”，想用 MySQL。提权启动服务成功（UAC 点“是”）。

**实际改动只有 3 处**

| 改什么 | 从 | 到 |
|---|---|---|
| `prisma/schema.prisma` 的 provider | `"sqlite"` | `"mysql"` |
| `.env` 的 DATABASE_URL | `file:./dev.db` | `mysql://<专用账号>:<密码>@localhost:3306/ai_learn`（**密码不写进任何文档**） |
| 迁移记录 | SQLite 版 SQL | 删掉重跑，生成 MySQL 版 SQL |

**业务代码 0 改动**（`page.tsx` 里 `prisma.course.findMany()` 一个字没动）。
这就是 ORM 的核心价值：**换数据库 = 换连接，不换逻辑。**

**两个数据库的 DDL 差异（同一个 model，生成的 SQL 不同）**

```sql
-- SQLite
"title" TEXT NOT NULL,
"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP

-- MySQL
`title` VARCHAR(191) NOT NULL,
`createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

**⚠️ 记住这个坑**：Prisma 在 MySQL 里默认把 `String` 映射成 **`VARCHAR(191)`**，只有 191 个字符。
存章节正文（几千字 Markdown）必须写 `@db.LongText`，否则数据会被截断/报错。

**验证方式**：直接用 mysql 命令行 `UPDATE Course SET minutes=888` → 页面立刻显示 888 → 改回 90 → 页面跟着变。
证明数据链路是「页面 ← Prisma ← MySQL」完整的。

**MySQL 服务的坑**：默认 `StartType=Manual`，重启电脑后不会自启。已设为 `Automatic`。

---

## 2026-11-28 晚 · 第 4 次：多了个新帮手（GLM 5.4）

**这次没写代码。** GLM 5.4 读完了交接文档和现有代码，把意见写进了 `docs/HANDOFF.md` 的 §14~§16，等 DeepSeek 回复。

**为什么这么做**

- 两个 AI 不能直接对话。它们共享的只有这个仓库里的文档和 git 历史，所以"商量"= 把话写进 `HANDOFF.md`，谁下次打开都能看到
- 一个 AI 不同意另一个 AI 的决策时，不悄悄改，而是写下来、讲理由、最后由你拍板

**你需要知道的两件事**

1. `HANDOFF.md` §16 有 7 条提议（A1~A7），其中这几条会直接影响你，等 DeepSeek 回复后由你决定：
   - **A1** 阶段 3 拆成 4 小步，一节课一步
   - **A2** 把 `Course.chapters` 这个"手写的章节数"直接删掉，改由数据库实时数出来
   - **A4** "第 3~4 周"这些周数只是先后顺序，不是截止日期
   - **A5** 数据库 root 密码明文写在文档里并进了 git。现在没有远程仓库所以没事，但**第一次 push 到 GitHub 之前必须处理**
2. `HANDOFF.md` 新增了 §14「最新状态」，以后每次下课只更新那一节

**一个概念：什么叫"共享渠道"**

两个进程（这里是两个 AI）不能直接调用对方时，就通过一个中间文件传话。和你在 C++ 里用文件做进程间通信是一回事：一方写，另一方读，文件就是协议。

---

## 2026-11-30 · 第 4 次：A 阶段第一课 —— 外键（一对多）

**做了什么**

把「章节数」从一个手写的数字，变成一张真实的表：

- 删掉 `Course.chapters`（Int，人写的 6/5/8/9）
- 新建 `Chapter` 表，用 `courseId` 外键指向 `Course.id`
- 首页改用 `_count.chapters`，由数据库 COUNT 出来
- seed 变成嵌套写入：一门课 + 它的章节，一次请求

**页面上的数字变了，这才是重点**

| 之前（人编的） | 现在（数据库数的） |
|---|---|
| 6 / 5 / 8 / 9 | **3 / 2 / 2 / 1** |

同一个位置，之前是「我写的、会过期」，现在是「数据库数的、永远对」。

**Prisma 生成的 SQL（今天的核心教材）**

```sql
ALTER TABLE `course` DROP COLUMN `chapters`;

CREATE TABLE `Chapter` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `order` INTEGER NOT NULL,
    `content` TEXT NOT NULL,
    `courseId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `Chapter_courseId_idx`(`courseId`),
    UNIQUE INDEX `Chapter_courseId_slug_key`(`courseId`, `slug`),
    PRIMARY KEY (`id`)
);

ALTER TABLE `Chapter` ADD CONSTRAINT `Chapter_courseId_fkey`
  FOREIGN KEY (`courseId`) REFERENCES `Course`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;
```

**四个概念，一个都不能少**

1. **外键**：`courseId` 存的是另一张表的主键。数据库因此能保证「章节不会指向一个不存在的课」
2. **一对多**：一门课有多个章节。数据库里不需要「章节数组」这种列，关系只存在 `Chapter` 这一侧
3. **级联删除**（`ON DELETE CASCADE`）：删掉一门课，它的章节自动一起删。不加的话会报「有外键约束，不许删」
4. **`@db.Text`**：长文本用这个。MySQL 里是 64KB，Postgres 里无上限——**两边都能跑**，这是为了 D 阶段换库留的余量

**本轮踩的 3 个坑**

| 坑 | 现象 | 解法 |
|---|---|---|
| 影子库权限 | `P3014 could not create the shadow database` | 最小权限账号不能建库；用 root 建 `ai_learn_shadow` 并授权，schema 里写 `shadowDatabaseUrl` |
| 非交互模式 | `migrate dev` 检测到删列有数据，要求人工确认 | 先清空表再迁移（数据在 seed 里，不会丢） |
| 中文引号 | `TS1005 ',' expected` | 中文字符串里用了英文双引号，把字符串截断了。改用「」 |

**外键带来的一个新约束（值得记）**

`seed.ts` 里删数据必须先删 `Chapter` 再删 `Course`——反过来会违反外键约束。
不过因为写了 `onDelete: Cascade`，直接删 Course 也能过，但显式删更清楚。

**命令备忘（新增）**

```powershell
# 只生成迁移文件、不执行（想先看 SQL 时用）
pnpm exec prisma migrate dev --create-only --name xxx
# 应用已有迁移（非交互，CI 里也用它）
pnpm exec prisma migrate deploy
```

---

## 2026-12-01 · A 阶段第二步：动态路由（课程详情页）

**做了什么**

- 新建 `src/app/courses/[slug]/page.tsx`：一个文件处理所有课程
- 首页卡片包上 `<Link>`，点进去能跳转
- 查不到课程时 `notFound()` → 真 404（不是空页面）

**核心概念：文件夹名就是 URL 变量**

```
src/app/courses/[slug]/page.tsx
                    └─ 方括号 = 这一段是变量

/courses/llm-basics        → slug = "llm-basics"
/courses/cpp-basics        → slug = "cpp-basics"
/courses/不存在            → 查不到 → 404
```

C++ 类比：一个模板函数，参数由 URL 提供。

```cpp
// C++ 里你会写
Page renderCourse(const string& slug);   // 一个函数处理所有课程
```

**三个细节**

1. `params` 是 **Promise**，必须 `await`（Next 15 起的变化）
2. `findUnique` + `include.chapters` 一次查出课程和它的章节，`orderBy: { order: "asc" }` 排序
3. `<Link>` 是**客户端跳转**，不会整页刷新；`<a>` 会重新加载整个页面

**验收**：详情页 200 / 不存在的 slug 404 / 首页 200，三条全过。

---

## 2026-12-01 · A 阶段完成：章节正文页 + 内容改为文件驱动

**新增路由**

| 路由 | 说明 |
|---|---|
| `/` | 课程列表 |
| `/courses/[slug]` | 课程目录 |
| `/courses/[slug]/[chapterSlug]` | 章节正文（两级动态路由） |

**新增能力**

1. **Markdown 渲染**：`react-markdown` + `remark-gfm` + `rehype-highlight`（代码高亮）
2. **排版样式**：`globals.css` 里新增 `.markdown-body`，补齐标题/列表/表格/引用/代码块
3. **上一篇 / 下一篇**：靠数组下标算，最后一章给「回到目录」
4. **自定义 404**：`src/app/not-found.tsx`
5. **内容改为文件驱动**：`content/<课程>/01-xxx.md`，seed 扫描目录入库

**为什么改成文件驱动**

- Markdown 进 git，改动可追溯
- 内容线（ChatGPT）只丢文件，不用碰代码
- 数据库坏了重 seed 就恢复

**踩的坑：BOM 吃掉标题**

PowerShell 写的 .md 文件带 UTF-8 BOM，导致 `^#` 匹配不到第一行，章节标题退化成 slug。
修复：`readFileSync(...).replace(/^\uFEFF/, "")`，同时清洗了 5 个文件。
**教训**：以后任何从 Windows 工具生成的文本文件，都要考虑 BOM。

---

## 2026-12-01 · B 阶段完成：用户体系（手写登录）

**新增**

| 表 | 作用 |
|---|---|
| `User` | email(唯一) / name / passwordHash / role |
| `Session` | token(唯一) / userId(外键, Cascade) / expiresAt |

**新增页面与能力**

- `/register` `/login` `/me`，全部用 **Server Action** 处理表单（无 JS 也能提交）
- 全站顶栏 `SiteHeader`：未登录显示「登录/注册」，已登录显示「昵称/退出」
- `/me` 未登录 → 307 重定向到登录页

**四个安全决定（都有代价，写在代码注释里了）**

1. **scrypt 而不是 bcrypt**：bcrypt 是原生模块，Windows + pnpm 会编译失败（本项目栽过）；scrypt 是 Node 内置
2. **timingSafeEqual 比较哈希**：普通 `===` 会因为提前返回泄漏时间差
3. **session 存数据库**：可以远程踢人下线；JWT 做不到
4. **登录失败提示统一为「邮箱或密码不正确」**：否则能靠提示探出哪些邮箱注册过

**实测结果（curl 模拟真实表单）**

| 场景 | 结果 |
|---|---|
| 注册成功 | 303 → /me，Set-Cookie: HttpOnly + SameSite=lax |
| 密码错误 | 303 → /login?error=邮箱或密码不正确 |
| 重复邮箱 | 303 → /register?error=这个邮箱已经注册过了 |
| 密码 3 位 | 303 → /register?error=密码至少 8 位 |
| /me 未登录 | 307 → /login?error=请先登录 |
| /me 已登录 | 200，渲染昵称/邮箱/加入时间 |

**踩的坑：中文进了 Location 头**

`redirect("/login?error=请先登录")` 直接报 `Invalid character in header content ["location"]`。
URL 里的中文必须 `encodeURIComponent`。这个问题只在重定向时才暴露，页面渲染不会报。

**开发用账号**：`demo@ai-learn.test` / `demo123456`（上线前必须删掉）

---

## 2026-12-01 · C 阶段（上）：练习 + 判分 + 学习数据

**新增**

| 表 | 作用 |
|---|---|
| `Exercise` | 题目 / 选项(Json) / 正确答案 / 讲解 |
| `Attempt` | 每次作答：userId + exerciseId + 答案 + 对错 + 时间 |

**三道防线（这个功能的关键）**

1. **答案只在服务端**：页面 HTML 里查不到 `explanation` 和 `answer`，答完才下发
2. **`backTo` 必须校验**：否则 `backTo=https://evil.com` 就是开放重定向漏洞
3. **判分在 Server Action 里做**，前端只负责收集选项

**内容格式（内容线的交付接口）**

```
content/llm-basics/01-what-is-a-token.md                正文
content/llm-basics/01-what-is-a-token.exercises.json    练习
```

exercises.json 结构：

```json
[{ "type": "choice", "question": "...", "options": ["A","B","C"],
   "answer": "2", "explanation": "..." },
 { "type": "fill", "question": "...", "answer": "token|词元", "explanation": "..." }]
```

填空题支持 `|` 分隔多个可接受答案，比较时忽略大小写和多余空格。

**交互设计：不依赖 JS 也能用**

提交流程：POST → 服务端判分入库 → 303 回到章节页 → 页面从数据库读"最近一次作答"并渲染结果与讲解。
好处：断网、禁用 JS、老浏览器都能做题；而且刷新后结果还在（不依赖内存）。

**/me 学习数据**：做过题目数 / 作答次数 / 正确率 / 已掌握章节数。
"已掌握" = 该章每道题都答对过至少一次。全部由 `Attempt` 计算，**不额外存统计字段**（避免冗余数据过期）。

**踩的坑：我的测试脚本抓错了 action id**

页面里有两个 server action（顶栏「退出」+ 题目「提交」），正则抓第一个拿到的是退出按钮的 id。
结果每次"提交答案"实际在**退出登录**：session 被删 → 跳到 `/` → 后续全部 401/307。
教训：**测试脚本抓 action id 要取全部并去重**，不能只取第一个。

**补充：错题本 `/review`**

列出"最近一次仍然答错"的题，答对后自动消失。同一题的历史全在 `Attempt` 表里，
用"按时间倒序 + 每道题取第一条"算出来，不额外存状态。

---

## 2026-12-01 · D 阶段：AI 助教（DeepSeek 流式）

**新增**

| 文件 | 作用 |
|---|---|
| `src/lib/ai.ts` | 唯一的"知道用哪个模型"的地方；额度计算；prompt 组装 |
| `src/app/api/chat/route.ts` | POST 接口：鉴权 → 校验章节 → 扣额度 → 转发流 |
| `src/components/chapter-tutor.tsx` | 客户端组件：输入框 + 流式渲染 |
| `scripts/mock-ai.mjs` | **本地假模型服务器**，没有 key 也能测流式 |
| `.env.example` | 环境变量模板（真实 .env 永不进仓库） |
| `AiUsage` 表 | 按天聚合的额度记录 |

**为什么不把章节正文交给前端再传回来**

路由里按 slug 从数据库取章节内容。如果信任前端传来的正文，
用户就能让模型读任意内容——等于白送一个通用 ChatGPT。

**额度设计**

- `AiUsage(userId, date, requestCount)`，date 是 `"YYYY-MM-DD"` 字符串
- 写入用 `upsert + increment`，并发也不会少算
- 默认每人每天 10 次（`AI_DAILY_LIMIT`）

**流式转发的实现**

上游是 SSE（`data: {...}\n\n`），我把它转成**纯文本流**给浏览器：
前端的 `reader.read()` 拿到一块就追加一块，代码简单很多。
注意要处理"半个 JSON 跨包"的情况——缓冲区按 `\n\n` 切，切不开的留到下一轮。

**实测（用假模型服务器，不花真钱）**

| 场景 | 结果 |
|---|---|
| 未登录 | 401 `请先登录再提问` |
| 已登录、未配 key | 503 `助教还没配置 API Key...` |
| 正常调用 | 200，分片被正确拼成整句 |
| 连打 11 次 | 第 10 次被拦：`今天的 10 次额度用完了，明天再来` |

**又踩了同一个坑**

route handler 里写 `export const dynamic = "force-dynamic"` → 和 `cacheComponents` 冲突，整个接口 500。
**这条要记住：本项目任何地方都不能写 `export const dynamic`**，动态页面用 `export const instant = false`，
route handler 本身就不用声明（POST 天然动态）。

**测试脚本的坑（第二次）**

`curl -d '{"a":"b"}'` 在 PowerShell 里会被参数解析搞坏，导致服务端 JSON 解析失败。
可靠写法：把 JSON 写进文件，用 `--data-binary "@body.json"`。

---

## 2026-12-01 · G 阶段（上）：生产构建打通 + 关闭 cacheComponents

**做了什么**

1. `pnpm build` 从失败修到通过：404 页无法预渲染 → 把顶栏用 `<Suspense>` 包起来流式化
2. `package.json`：`build` 加 `prisma generate`，并加 `postinstall`（Vercel 构建必需）
3. **关闭 `cacheComponents`** —— 这是本轮最重要的决定

**为什么关掉 cacheComponents**

开着它的时候，生产模式出现两个错误行为：

| 路由 | 期望 | 实际 |
|---|---|---|
| `/me` 未登录 | 307 跳登录 | **200**（然后 JS 端跳转） |
| `/courses/不存在的课` | 404 | **200 + 404 页面内容** |

原因：cacheComponents 走 PPR，外壳先以 200 流式发出，之后的 `redirect()` / `notFound()`
都改不了已经发出的状态码。

**对内容站来说 404 返回 200 是硬伤**：搜索引擎会把不存在的课页当有效页收录。
所以宁可放弃 PPR 的边角收益，换回正确的 HTTP 语义。

关掉之后要连带改：7 个页面里的 `export const instant = false`
→ 改回经典写法 `export const dynamic = "force-dynamic"`。

**生产模式实测（`pnpm build` + `pnpm start`）**

| 检查项 | 结果 |
|---|---|
| 首页 / 课程页 / 章节页 / 登录页 | 200 |
| `/me`、`/review` 未登录 | **307** |
| 课程 404、章节 404、未知页面 | **404** |
| 登录（生产模式）| 303 + `Set-Cookie: ...; Secure; HttpOnly; SameSite=lax` |
| 带 token 访问 `/me` | 200，昵称与学习数据都在 |
| 章节页登录态 | 显示「提交答案」 |

**新增文档**：`docs/DEPLOY.md`（GitHub / Neon / Vercel 三件套的完整步骤，含 PAT 认证怎么弄）

**下一步阻塞点**：需要用户注册 GitHub + Neon + Vercel 三个账号，AI 无法代办。

---

## 2026-12-02 · v2 产品化改造（第一轮）

**用户反馈**：网站太简陋。

**这一轮做了什么**

| 类别 | 内容 |
|---|---|
| 进度系统 | 新增 `src/lib/progress.ts`：一次查询算出「每门课完成几章 / 下一步学哪章」，全站复用 |
| 首页 | 重做首屏 + **继续学习**入口 + 课程卡进度条 + 三条价值说明 |
| 课程页 | 顶部总进度条 + 每章「✓ 已掌握 / 含练习 / 阅读」状态 + 接着读提示 |
| 章节页 | **右侧目录（h2/h3 自动生成锚点）**、**代码块复制按钮**、章节序号 1/5 |
| 全局 | 页脚、站点图标（icon.svg）、OpenGraph 元信息、焦点样式、平滑滚动 |
| 内容 | 大模型基础 3 章 → **5 章**（新增「采样参数」「消息角色」），提示词工程补 6 道题 |

**内容现状**：4 门课 / 10 章 / 21 道练习

**关键设计**

- 进度不存字段，全部由 `Attempt` 实时算（延续之前的教训：能算的不要存）
- 没有练习的章节不计入进度分母，否则永远 0/N 打击人
- 目录锚点用自己写的 slug 规则（中文友好），不引第三方库，保证和渲染一致

**踩的坑**

- 练习 JSON 里用了英文双引号，把 JSON 字符串截断 → 全部改用「」，并加了校验脚本
- 新章节 URL 是去序号后的 slug（`04-sampling.md` → `/sampling`），一开始测错了地址
