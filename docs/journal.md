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
