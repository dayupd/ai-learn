# 上线部署指南（服务器版）

> ⚠️ 之前写的 Vercel + Neon 方案**已作废**：
> `*.vercel.app` 在国内基本打不开，Vercel + 自定义域名也不稳定。
> 面向国内用户，必须用**能落地在国内/香港的服务器**。

---

## 0. 先选服务器

| | 香港轻量 | 国内轻量 |
|---|---|---|
| 国内访问速度 | 30~80ms，够用 | 10~30ms，最快 |
| 备案 | **不需要** | 用 IP 访问不用；**绑域名必须备案** |
| 价格 | 约 ¥24/月 | 学生机约 ¥10/月 |
| 适合 | 现在就上线、发给同学试 | 正式运营、有付费用户后 |

**推荐路线**：先用香港轻量把站跑起来（今天就能用），等有人愿意付费，再买国内机 + 备案搬过去。

**配置**：2 核 2G 内存、40G 硬盘、带宽 3M 以上。系统选 **Ubuntu 24.04**。

买的时候会让你设 root 密码，记下来。

---

## 1. 连上服务器

Windows 自带 ssh，在 PowerShell 里：

```powershell
ssh root@你的服务器IP
```

第一次会问 `yes/no`，输 `yes`，然后输密码（输入时屏幕不显示，正常）。

---

## 2. 装环境（复制粘贴，一条一条来）

```bash
# 更新系统
apt update && apt upgrade -y

# Node.js 22（Next 16 需要 20+）
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs

# pnpm
npm install -g pnpm

# MySQL
apt install -y mysql-server
systemctl enable mysql && systemctl start mysql

# Nginx（做反向代理，把 80 端口转到 3000）
apt install -y nginx
systemctl enable nginx

# git
apt install -y git

# 确认版本
node -v && pnpm -v && mysql --version
```

---

## 3. 建数据库

```bash
mysql -u root
```

进去后执行（把密码换成你自己的，记下来）：

```sql
CREATE DATABASE ai_learn CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ai_learn_app'@'localhost' IDENTIFIED BY '换成你的强密码';
GRANT ALL PRIVILEGES ON ai_learn.* TO 'ai_learn_app'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

> 为什么不用 root 跑网站：最小权限原则。这个账号只能碰 `ai_learn` 这一个库。

---

## 4. 拉代码

仓库是私有的，服务器上要先能读。**最简单**：把 GitHub 仓库临时改成 **Public**
（代码里没有密钥，`.env` 从未提交过），拉完再改回 Private 也行（但以后 `git pull` 会失败）。

```bash
mkdir -p /var/www && cd /var/www
git clone https://github.com/dayupd/ai-learn.git
cd ai-learn
```

> 想保持私有：在本机生成部署密钥，把公钥加到仓库的 Deploy keys（只读）。
> 命令：`ssh-keygen -t ed25519 -C "deploy"` 然后 `cat ~/.ssh/id_ed25519.pub`。

---

## 5. 配置环境变量

```bash
cd /var/www/ai-learn
nano .env
```

粘贴以下内容（按你的实际值改）：

```bash
DATABASE_URL=mysql://ai_learn_app:你的数据库密码@localhost:3306/ai_learn
SHADOW_DATABASE_URL=mysql://ai_learn_app:你的数据库密码@localhost:3306/ai_learn_shadow

DEEPSEEK_API_KEY=sk-你的key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-chat
AI_DAILY_LIMIT=10

# 还没有 HTTPS（用 IP 访问）时必须设 false，否则登录 cookie 存不下来
COOKIE_SECURE=false
```

保存：`Ctrl+O` → 回车 → `Ctrl+X`。

> 影子库：`prisma migrate dev` 需要它。服务器上只用 `migrate deploy`，可以暂时不建。

---

## 6. 首次部署

```bash
cd /var/www/ai-learn
pnpm install
pnpm exec prisma migrate deploy   # 建表
pnpm db:seed                      # 灌 4 门课 8 章 9 题
pnpm build                        # 生产构建
```

---

## 7. 用 PM2 常驻

`pnpm start` 一关终端就停。PM2 让它后台常驻、开机自启、崩溃自动重启。

```bash
npm install -g pm2
pm2 start "pnpm start" --name ai-learn
pm2 save
pm2 startup     # 按提示复制粘贴它打印的那条命令
```

常用命令：

```bash
pm2 status          # 看状态
pm2 logs ai-learn   # 看日志（排错第一步）
pm2 restart ai-learn
```

---

## 8. Nginx 反向代理

让 80 端口对外，转发到本机 3000。

```bash
nano /etc/nginx/sites-available/ai-learn
```

粘贴：

```nginx
server {
    listen 80;
    server_name _;                 # 有域名就填域名

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

        # AI 助教是流式的，这两行必须有，否则回答会攒成一坨才出来
        proxy_buffering off;
        proxy_read_timeout 300s;
    }
}
```

启用并重载：

```bash
ln -s /etc/nginx/sites-available/ai-learn /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

现在浏览器打开 `http://你的服务器IP` 就能访问了。

**注意**：用 IP + HTTP 访问时，`.env` 里必须是 `COOKIE_SECURE=false`，否则登录后 cookie 存不下来。

---

## 9. 域名 + HTTPS（可选，但建议做）

1. 买个域名（阿里云/腾讯云，`.com` 约 ¥60/年；`.top` 更便宜）
2. 解析：加一条 A 记录指向服务器 IP
3. 装证书（Let's Encrypt 免费）：

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d 你的域名.com
```

certbot 会自动改 Nginx 配置并加上 HTTPS 跳转。之后把 `.env` 里的 `COOKIE_SECURE` 改成 `true`，然后 `pm2 restart ai-learn`。

> **备案**：如果服务器在国内，域名必须备案才能用（个人备案免费，需身份证，约 1~3 周）。
> 香港服务器不需要备案。

---

## 10. 以后怎么更新

在服务器上：

```bash
cd /var/www/ai-learn
git pull
pnpm install        # 依赖有变化时
pnpm build
pm2 restart ai-learn
```

如果改了数据库结构（`schema.prisma`），中间多一步：

```bash
pnpm exec prisma migrate deploy
```

---

## 11. 上线验收清单

- [ ] `http://IP` 打开正常，4 门课显示 3/2/2/1 章
- [ ] 能读章节正文，代码高亮正常
- [ ] 能注册、登录，顶栏显示昵称
- [ ] 登录后刷新页面**还是登录状态**（验证 cookie 生效）
- [ ] 能做练习题，答完有对错和讲解
- [ ] `/me` 有学习数据，`/review` 有错题本
- [ ] AI 助教能流式回答
- [ ] 访问不存在的地址返回 404

---

## 12. 常见问题

| 现象 | 原因 | 解法 |
|---|---|---|
| 打开是 Nginx 欢迎页 | 默认站点没删 | `rm /etc/nginx/sites-enabled/default` 后 reload |
| 502 Bad Gateway | Node 没跑起来 | `pm2 logs ai-learn` 看报错 |
| 登录后又变未登录 | cookie 的 Secure 标记 | `.env` 设 `COOKIE_SECURE=false`，重启 |
| AI 回答不出字，最后一次性蹦出来 | Nginx 缓冲 | 确认 `proxy_buffering off;` |
| `pnpm build` 内存不足（2G 机器） | Node 默认堆太大 | 加 swap，或 `NODE_OPTIONS=--max-old-space-size=1024 pnpm build` |
| 数据库连不上 | 密码/库名错 | `mysql -u ai_learn_app -p` 手动试 |
| 服务器重启后网站没了 | PM2 没设开机自启 | `pm2 startup` + `pm2 save` |
