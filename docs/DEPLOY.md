# 上线部署指南（ai-learn）

> 目标：让这个站在公网上跑起来，用 `git push` 就能更新。
> 当前状态：**生产构建已通过**（`pnpm build` 成功），缺的是三个账号。

---

## 0. 为什么是这三个服务

| 服务 | 干什么 | 免费吗 |
|---|---|---|
| **GitHub** | 存代码，Vercel 从它自动拉取 | 免费 |
| **Vercel** | 跑网站（Next.js 官方平台，零配置） | 免费档够用 |
| **Neon** | 云 PostgreSQL 数据库 | 免费档 0.5GB，够用很久 |

国内直连 Vercel 有时慢，但**能用**。如果以后要面向国内用户加速，再考虑备案 + 国内服务器（那是另一条路，见文末）。

---

## 1. GitHub（10 分钟）

1. 打开 https://github.com → 注册（邮箱 + 密码 + 验证）
2. 右上角 `+` → **New repository**
   - Repository name：`ai-learn`
   - 选 **Private**（还没写完，别公开）
   - **不要**勾 "Add a README"（本地已有内容，勾了会冲突）
3. 创建后会看到一个空仓库页面，记下 HTTPS 地址：
   ```
   https://github.com/你的用户名/ai-learn.git
   ```

**认证怎么弄（这一步最容易卡）**：

Push 时 Git 会要求用户名密码。**密码要填「Personal Access Token」而不是登录密码**：

1. GitHub → 右上头像 → **Settings** → 左下 **Developer settings**
2. **Personal access tokens** → **Tokens (classic)** → **Generate new token**
3. 勾选 **`repo`** 权限，有效期选 90 天
4. 生成后**立刻复制**（只显示一次），形如 `ghp_xxxxxxxx`

然后在本项目目录执行（把地址和 token 换成自己的）：

```powershell
cd E:\ai-learn
git remote add origin https://github.com/你的用户名/ai-learn.git
git push -u origin main
```

用户名填 GitHub 用户名，密码填 `ghp_` 开头那串。

> ⚠️ token 等同于密码，**不要贴到任何聊天窗口**（包括我）。粘贴时输错就重新生成一个。

---

## 2. Neon 数据库（5 分钟）

1. 打开 https://neon.tech → 用 GitHub 账号登录（最省事）
2. 创建项目：Project name 填 `ai-learn`，Region 选 **Singapore**（离国内最近）
3. 创建后进入 **Connection Details**，你会看到两种连接串：

| 类型 | 特征 | 用途 |
|---|---|---|
| **Pooled** | 主机名带 `-pooler` | 网站运行时用 |
| **Direct** | 主机名不带 `-pooler` | 跑数据库迁移用 |

4. 两条都复制下来，形如：
   ```
   postgresql://user:pass@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

> ⚠️ 为什么必须用 pooled：Vercel 是 serverless，每个请求可能开一个新连接。
> 不用池化连接，几十个并发就能把数据库连接数打满。
> 迁移则必须用 direct（池化连接不支持 DDL 事务）。

---

## 3. 切换到 Postgres（我来做，你只需给连接串）

现在项目用的是 MySQL，provider 写死在 `prisma/schema.prisma` 里，所以要切一次：

1. `provider = "mysql"` → `"postgresql"`
2. `.env` 的 `DATABASE_URL` 换成 **Pooled**
3. 新增 `DIRECT_URL` = **Direct**（迁移用）
4. `schema.prisma` 里 `shadowDatabaseUrl` 改成 `env("DIRECT_URL")` 或删掉（Neon 允许自动建影子库）
5. 删掉旧的 MySQL 迁移记录，重新生成一份 Postgres 的
6. `prisma migrate dev` + `pnpm db:seed`

**这一步之后本地开发也连 Neon**（需要联网）。好处是本地和线上同构，不会出现"本地好使线上崩"。

---

## 4. Vercel（5 分钟）

1. https://vercel.com → **Continue with GitHub** 登录
2. **Add New → Project** → 选 `ai-learn` 仓库 → **Import**
3. Framework 会自动识别成 Next.js，**不要改构建命令**（`package.json` 里已配好 `prisma generate && next build`）
4. 展开 **Environment Variables**，逐个添加：

| 变量 | 值 |
|---|---|
| `DATABASE_URL` | Neon 的 **Pooled** 连接串 |
| `DIRECT_URL` | Neon 的 **Direct** 连接串 |
| `DEEPSEEK_API_KEY` | 你的 `sk-...` |
| `AI_BASE_URL` | `https://api.deepseek.com` |
| `AI_MODEL` | `deepseek-chat` |
| `AI_DAILY_LIMIT` | `10` |

5. 点 **Deploy**，等 1~2 分钟

---

## 5. 首次建表和灌数据（在我这边执行一次）

线上库是空的，要跑一次迁移 + seed：

```powershell
cd E:\ai-learn
# .env 已经指向 Neon，直接跑
pnpm db:deploy     # = prisma migrate deploy（非交互，适合线上）
pnpm db:seed       # 灌 4 门课 8 章 9 题
```

> ⚠️ `db:seed` 会先清空再插入。**上线后有了真实用户数据就绝对不能再跑**，否则会删掉用户的答题记录
> （用户表不受影响，但课程会被重建、章节 id 会变）。

---

## 6. 上线验收清单

打开 Vercel 给的域名（形如 `https://ai-learn-xxx.vercel.app`），逐项确认：

- [ ] 首页能看到 4 门课程，章节数正确（3/2/2/1）
- [ ] 点进去能读章节正文，代码高亮正常
- [ ] 能注册新账号
- [ ] 能登录，顶栏显示昵称
- [ ] 能做练习题，答完显示对错和讲解
- [ ] `/me` 有学习数据
- [ ] `/review` 错题本正常
- [ ] 能向 AI 助教提问，回答是流式的
- [ ] 访问不存在的地址显示自定义 404

---

## 7. 以后怎么更新

```powershell
cd E:\ai-learn
git add -A
git commit -m "改了什么"
git push
```

Vercel 会自动重新部署，大约 1 分钟。**不需要手动操作 Vercel**。

如果改了 `schema.prisma`，还要多跑一步（本地即可，会作用到 Neon）：

```powershell
pnpm exec prisma migrate dev --name 改了什么
```

---

## 8. 常见坑

| 现象 | 原因 | 解法 |
|---|---|---|
| 构建失败 `Prisma Client not generated` | 没跑 `prisma generate` | 已在 `build` 和 `postinstall` 里配好 |
| 运行时 `Too many connections` | 用了 direct 连接串 | 换成 pooled，并加 `?pgbouncer=true&connection_limit=1` |
| 迁移报 "cannot run inside a transaction" | 用了 pooled 连接串跑迁移 | 迁移要用 direct |
| 页面 500，日志里有 `SSL required` | 连接串缺参数 | 末尾加 `?sslmode=require` |
| 中文乱码 | 库的编码 | Neon 默认 UTF-8，不用管 |
| 改了 `.env` 没生效 | 环境变量在构建时注入 | Vercel 上改完要 **Redeploy** |

---

## 9. 上线前必须做的三件事（安全）

1. **删掉开发用账号** `demo@ai-learn.test`（数据库里执行 `DELETE FROM "User" WHERE email='demo@ai-learn.test'`）
2. **确认 `.env` 没有进仓库**：`git ls-files | Select-String "\.env$"` 应该没有输出
3. **GitHub 仓库设成 Private**（除非你确定要开源）

---

## 10. 以后想搬到国内服务器（可选）

需要：一台云服务器（阿里云/腾讯云，学生机很便宜）+ 域名 + **ICP 备案**（国内必须，约 2 周）。
技术上是：服务器装 Node + PM2 + Nginx，代码 `git pull` 后 `pnpm build && pm2 restart`。
数据库可以继续用 Neon（跨境访问，稍慢）或买云数据库。

**这不是必须的**，先用 Vercel 跑起来验证价值，有真实用户了再考虑。
