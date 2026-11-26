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
