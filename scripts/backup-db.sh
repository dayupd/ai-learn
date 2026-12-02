#!/usr/bin/env bash
#
# ai-learn 数据库备份（在服务器上以 root 运行）
#
#   bash scripts/backup-db.sh backup    # 立刻备份一次
#   bash scripts/backup-db.sh install   # 装定时任务：每天 04:17（北京时间）自动备份
#   bash scripts/backup-db.sh verify    # 检查最近的备份是否完好
#
# 备份内容：
#   /var/backups/ai-learn/ai_learn-<时间>.sql.gz   整库，gzip 压缩
#   /var/backups/ai-learn/env.latest               .env 的副本（换服务器重建时要用）
#   默认保留 14 天，可用环境变量 KEEP_DAYS 改
#
# 账号密码从 /var/www/ai-learn/.env 的 DATABASE_URL 读取（就是网站在用的那个账号），
# 不在任何地方另存密码。
#
# 恢复（会覆盖线上数据，先确认文件名）：
#   gunzip -c /var/backups/ai-learn/ai_learn-20261202-041700.sql.gz \
#     | mysql -u ai_learn_app -p ai_learn
#
# 下载到自己电脑（在本机 PowerShell 里执行）：
#   scp root@服务器IP:/var/backups/ai-learn/ai_learn-xxxx.sql.gz .

set -euo pipefail
export LC_ALL=C

APP_DIR="${APP_DIR:-/var/www/ai-learn}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/ai-learn}"
KEEP_DAYS="${KEEP_DAYS:-14}"
SERVICE_NAME="ai-learn-backup"
LOG_FILE="${BACKUP_DIR}/backup.log"

green() { printf "\033[32m==> %s\033[0m\n" "$1"; }
die()   { printf "\033[31m!! %s\033[0m\n" "$1" >&2; exit 1; }

log() { printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$1" >> "${LOG_FILE}"; }

# URL 解码：%40 -> @，+ -> 空格
urldecode() {
  local s="${1//+/ }"
  printf '%b' "${s//%/\\x}"
}

# my.cnf 里的值要用双引号包起来，并转义反斜杠和双引号
cnf_quote() {
  local v="${1//\\/\\\\}"
  printf '"%s"' "${v//\"/\\\"}"
}

# 从 .env 解析出 mysql://用户:密码@主机:端口/库名
read_db_config() {
  local env_file="${APP_DIR}/.env"
  [ -f "${env_file}" ] || die "找不到 ${env_file}"
  local line
  line="$(grep -E '^DATABASE_URL=' "${env_file}" | tail -n 1 | cut -d= -f2- | tr -d '"'"'"'\r')"
  [ -n "${line}" ] || die "${env_file} 里没有 DATABASE_URL"

  local rest="${line#*://}"
  local creds="${rest%%@*}"
  rest="${rest#*@}"
  local hostport="${rest%%/*}"
  hostport="${hostport%%\?*}"

  DB_USER="${creds%%:*}"
  DB_PASS="$(urldecode "${creds#*:}")"
  DB_HOST="${hostport%%:*}"
  DB_PORT="${hostport##*:}"
  [ "${DB_PORT}" = "${DB_HOST}" ] && DB_PORT=3306
  DB_NAME="${rest#*/}"
  DB_NAME="${DB_NAME%%\?*}"
  [ -n "${DB_USER}" ] && [ -n "${DB_PASS}" ] && [ -n "${DB_NAME}" ] \
    || die "DATABASE_URL 格式不对，应该是 mysql://用户:密码@主机:端口/库名"
}

write_client_cnf() {
  # 密码不走命令行参数（会出现在 ps 和 shell 历史里），
  # 而是写进一个仅 root 可读的临时配置文件，用完即删
  CLIENT_CNF="$(mktemp)"
  chmod 600 "${CLIENT_CNF}"
  trap 'rm -f "${CLIENT_CNF}" || true' EXIT
  {
    echo "[client]"
    echo "user=$(cnf_quote "${DB_USER}")"
    echo "password=$(cnf_quote "${DB_PASS}")"
    echo "host=$(cnf_quote "${DB_HOST}")"
    echo "port=${DB_PORT}"
  } > "${CLIENT_CNF}"
}

# 备份文件必须以 "Dump completed" 结尾，否则就是中途断了
is_complete_dump() {
  zcat "$1" 2>/dev/null | tail -c 400 | grep -q "Dump completed"
}

do_backup() {
  command -v mysqldump >/dev/null 2>&1 || die "没有 mysqldump，先执行：apt install -y mysql-client"
  read_db_config
  write_client_cnf

  mkdir -p "${BACKUP_DIR}"
  chmod 700 "${BACKUP_DIR}"

  local tmp final
  tmp="$(mktemp "${BACKUP_DIR}/.tmp-XXXXXX.sql.gz")"

  # --single-transaction ：不锁表，备份期间网站照常读写
  # --no-tablespaces     ：不需要 PROCESS 权限（网站账号没有）
  # --set-gtid-purged=OFF：不需要 RELOAD 权限
  if ! mysqldump --defaults-extra-file="${CLIENT_CNF}" \
      --single-transaction --no-tablespaces --set-gtid-purged=OFF \
      --default-character-set=utf8mb4 "${DB_NAME}" | gzip -9 > "${tmp}"; then
    rm -f "${tmp}"
    log "FAIL mysqldump 执行失败"
    die "mysqldump 执行失败，详见 ${LOG_FILE}"
  fi

  if ! is_complete_dump "${tmp}"; then
    rm -f "${tmp}"
    log "FAIL 备份文件不完整"
    die "备份文件不完整（结尾没有 Dump completed），已删除"
  fi

  final="${BACKUP_DIR}/${DB_NAME}-$(date '+%Y%m%d-%H%M%S').sql.gz"
  mv "${tmp}" "${final}"
  chmod 600 "${final}"

  if [ -f "${APP_DIR}/.env" ]; then
    cp "${APP_DIR}/.env" "${BACKUP_DIR}/env.latest"
    chmod 600 "${BACKUP_DIR}/env.latest"
  fi

  # 删除过期备份
  find "${BACKUP_DIR}" -maxdepth 1 -name "${DB_NAME}-*.sql.gz" -mtime "+${KEEP_DAYS}" -delete

  log "OK ${final}（$(du -h "${final}" | cut -f1)，保留 ${KEEP_DAYS} 天）"
  green "备份完成：${final}"
  echo "   大小：$(du -h "${final}" | cut -f1)   保留：${KEEP_DAYS} 天"
}

do_verify() {
  local latest
  latest="$(ls -1t "${BACKUP_DIR}"/ai_learn-*.sql.gz 2>/dev/null | head -n 1 || true)"
  if [ -z "${latest}" ]; then
    echo "!! ${BACKUP_DIR} 里还没有备份"
    exit 1
  fi

  echo "最近的备份：${latest}"
  echo "   大小：$(du -h "${latest}" | cut -f1)   时间：$(date -r "${latest}" '+%Y-%m-%d %H:%M:%S')"
  if ! gzip -t "${latest}" 2>/dev/null; then
    echo "!! gzip 校验失败，文件已损坏"
    exit 1
  fi
  if ! is_complete_dump "${latest}"; then
    echo "!! 文件不完整（结尾没有 Dump completed）"
    exit 1
  fi
  echo "   表数量：$(zcat "${latest}" | grep -c '^CREATE TABLE')"
  echo "   完整性：OK"
  echo
  echo "全部备份（新 -> 旧）："
  local f
  # 用 glob 而不是 ls | xargs：文件名里有空格也不会出错
  for f in "${BACKUP_DIR}"/ai_learn-*.sql.gz; do
    [ -e "${f}" ] || continue
    printf '   %s  %s\n' "$(du -h "${f}" | cut -f1)" "${f##*/}"
  done | sort -r   # 文件名里带时间戳，倒序 = 新的在前
}

do_install() {
  [ "$(id -u)" -eq 0 ] || die "请用 root 运行：sudo bash scripts/backup-db.sh install"
  [ -x "${APP_DIR}/scripts/backup-db.sh" ] || chmod +x "${APP_DIR}/scripts/backup-db.sh"

  cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<UNIT
[Unit]
Description=ai-learn MySQL backup

[Service]
Type=oneshot
ExecStart=${APP_DIR}/scripts/backup-db.sh backup
UNIT

  cat > "/etc/systemd/system/${SERVICE_NAME}.timer" <<UNIT
[Unit]
Description=Run ai-learn MySQL backup daily

[Timer]
# 写明时区，不受服务器时区设置影响
OnCalendar=*-*-* 04:17 Asia/Shanghai
# 服务器关机错过了一次，开机后补跑
Persistent=true
RandomizedDelaySec=10m

[Install]
WantedBy=timers.target
UNIT

  systemctl daemon-reload
  systemctl enable --now "${SERVICE_NAME}.timer" >/dev/null

  green "定时任务已安装，下次运行时间："
  systemctl list-timers --no-pager | grep -F "${SERVICE_NAME}" || true
}

case "${1:-}" in
  backup)  do_backup ;;
  verify)  do_verify ;;
  install) do_install ;;
  *)
    sed -n '3,12p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
