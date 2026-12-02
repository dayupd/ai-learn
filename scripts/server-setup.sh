#!/usr/bin/env bash
#
# ai-learn 一键部署脚本（Ubuntu 22.04 / 24.04）
#
# 用法（在服务器上，root 身份）：
#   curl -fsSL https://raw.githubusercontent.com/dayupd/ai-learn/main/scripts/server-setup.sh -o setup.sh
#   bash setup.sh
#
# 它做的事：
#   1. 装 Node 22 / pnpm / MySQL / Nginx / git / PM2
#   2. 建数据库 ai_learn + 专用账号（密码随机生成）
#   3. 拉代码到 /var/www/ai-learn
#   4. 生成 .env（数据库部分自动填好，DeepSeek key 留空待填）
#   5. 建表 + 灌课程数据 + 生产构建
#   6. PM2 常驻 + Nginx 反代 80 → 3000
#
# ⚠️ 要求仓库是 Public（否则 clone 需要额外配密钥）

set -euo pipefail

REPO_URL="https://github.com/dayupd/ai-learn.git"
APP_DIR="/var/www/ai-learn"
DB_NAME="ai_learn"
DB_USER="ai_learn_app"

green() { printf "\n\033[32m==> %s\033[0m\n" "$1"; }
warn()  { printf "\n\033[33m!!  %s\033[0m\n" "$1"; }

[ "$(id -u)" -eq 0 ] || { echo "请用 root 运行：sudo bash setup.sh"; exit 1; }

# ---------------------------------------------------------------- 1. 系统依赖
green "1/7 安装系统依赖（约 2~4 分钟）"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y curl ca-certificates gnupg git ufw

# 2G 内存的机器跑 next build 会 OOM，先加 2G swap
green "1/7 配置 2G swap（2G 内存构建必需）"
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "swap 已启用"
else
  echo "swap 已存在"
fi
free -h

green "1/7 安装 Node.js 22"
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node -v

green "1/7 安装 pnpm"
command -v pnpm >/dev/null 2>&1 || npm install -g pnpm

green "1/7 安装 MySQL"
if ! command -v mysql >/dev/null 2>&1; then
  apt-get install -y mysql-server
fi
systemctl enable mysql
systemctl start mysql

green "1/7 安装 Nginx"
apt-get install -y nginx
systemctl enable nginx
systemctl start nginx

# ---------------------------------------------------------------- 2. 数据库
green "2/7 创建数据库和专用账号"
# 如果之前跑过（.env 已存在），必须沿用里面已有的密码，
# 否则每次重跑都换密码，而 .env 还是旧的 → 必然连不上
if [ -f "${APP_DIR}/.env" ] && grep -q '^DATABASE_URL=' "${APP_DIR}/.env"; then
  DB_PASS="$(grep '^DATABASE_URL=' "${APP_DIR}/.env" | sed -E 's#.*ai_learn_app:([^@]+)@.*#\1#')"
  echo "沿用 .env 里已有的数据库密码"
else
  DB_PASS="$(openssl rand -hex 16)"
  echo "生成新的数据库密码"
fi

mysql -u root <<SQL
CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
SQL
echo "数据库账号：${DB_USER}  密码：${DB_PASS}"

# ---------------------------------------------------------------- 3. 拉代码
green "3/7 拉取代码到 ${APP_DIR}"
mkdir -p /var/www
if [ -d "${APP_DIR}/.git" ]; then
  cd "${APP_DIR}" && git pull
else
  git clone "${REPO_URL}" "${APP_DIR}"
  cd "${APP_DIR}"
fi

# ---------------------------------------------------------------- 4. 环境变量
green "4/7 生成 .env"
if [ -f "${APP_DIR}/.env" ]; then
  warn ".env 已存在，跳过（如需重写请先删除）"
else
  cat > "${APP_DIR}/.env" <<ENV
DATABASE_URL=mysql://${DB_USER}:${DB_PASS}@localhost:3306/${DB_NAME}
SHADOW_DATABASE_URL=mysql://${DB_USER}:${DB_PASS}@localhost:3306/${DB_NAME}_shadow

# 去 https://platform.deepseek.com 申请后填这里，填完 pm2 restart ai-learn
DEEPSEEK_API_KEY=
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-chat
AI_DAILY_LIMIT=10

# 还没配 HTTPS 时必须为 false，否则登录 cookie 存不下来
COOKIE_SECURE=false
ENV
  chmod 600 "${APP_DIR}/.env"
  echo ".env 已生成（权限 600，只有 root 能读）"
fi

# ---------------------------------------------------------------- 5. 构建
green "5/7 安装依赖 + 建表 + 灌数据 + 构建（约 3~5 分钟）"
cd "${APP_DIR}"
pnpm install
pnpm exec prisma migrate deploy
pnpm db:seed
NODE_OPTIONS="--max-old-space-size=1024" pnpm build

# ---------------------------------------------------------------- 6. PM2
green "6/7 用 PM2 常驻"
command -v pm2 >/dev/null 2>&1 || npm install -g pm2

# 用 ecosystem 文件而不是 `pm2 start "pnpm start"`：
# 后者会把整串当成脚本名，在服务器上大概率启动失败。
cat > "${APP_DIR}/ecosystem.config.cjs" <<PM2CFG
module.exports = {
  apps: [
    {
      name: "ai-learn",
      cwd: "${APP_DIR}",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      env: { NODE_ENV: "production" },
      max_memory_restart: "600M",
    },
  ],
};
PM2CFG

pm2 delete ai-learn >/dev/null 2>&1 || true
pm2 start "${APP_DIR}/ecosystem.config.cjs"
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

# ---------------------------------------------------------------- 7. Nginx
green "7/7 配置 Nginx 反向代理"
cat > /etc/nginx/sites-available/ai-learn <<'NGINX'
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;

        # AI 助教是流式输出，关掉缓冲否则会攒成一坨
        proxy_buffering off;
        proxy_read_timeout 300s;
    }
}
NGINX

ln -sf /etc/nginx/sites-available/ai-learn /etc/nginx/sites-enabled/ai-learn
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# ---------------------------------------------------------------- 8. 每日备份
green "8/8 安装每日数据库备份（04:17 北京时间）"
# 备份失败不该拖垮整个部署，所以只警告不中断
bash "${APP_DIR}/scripts/backup-db.sh" install \
  || warn "备份定时任务没装上，稍后手动执行：bash ${APP_DIR}/scripts/backup-db.sh install"

# 防火墙（只开 22/80/443）
ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 80 >/dev/null 2>&1 || true
ufw allow 443 >/dev/null 2>&1 || true

IP="$(curl -s --max-time 5 https://api.ipify.org || echo '你的服务器IP')"

# 自检：本机能不能打开首页
sleep 5
LOCAL_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 http://127.0.0.1:3000/ || echo '000')"

printf "\n\033[32m========================================\033[0m\n"
printf "\033[32m 部署完成\033[0m\n"
printf "\033[32m========================================\033[0m\n"
printf " 本机自检状态码：%s （200 才算成功）\n" "${LOCAL_CODE}"
printf " 访问地址：http://%s\n" "${IP}"
printf " 数据库密码（务必保存）：%s\n" "${DB_PASS}"
printf " 数据库密码也写在：%s/.env\n" "${APP_DIR}"
printf "\n 下一步：填 DeepSeek key\n"
printf "   nano %s/.env\n" "${APP_DIR}"
printf "   pm2 restart ai-learn\n"
printf "\n 常用命令：pm2 status / pm2 logs ai-learn\n"
printf "\033[32m========================================\033[0m\n"
