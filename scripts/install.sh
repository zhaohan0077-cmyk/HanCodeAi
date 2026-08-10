#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
port="3927"
if [[ "${1:-}" == "--port" ]]; then port="${2:-}"; fi
[[ "$port" =~ ^[0-9]+$ ]] && ((port >= 1 && port <= 65535)) || { echo "Invalid port" >&2; exit 1; }
docker compose version >/dev/null
if [[ ! -f .env ]]; then
  cp .env.example .env
  secret="$(openssl rand -hex 32)"
  password="$(openssl rand -base64 18 | tr -d '\r\n/=+')"
  sed -i "s/^HANCODEAI_PORT=.*/HANCODEAI_PORT=$port/" .env
  sed -i "s/^HANCODEAI_SESSION_SECRET=.*/HANCODEAI_SESSION_SECRET=$secret/" .env
  sed -i "s/^HANCODEAI_BOOTSTRAP_PASSWORD=.*/HANCODEAI_BOOTSTRAP_PASSWORD=$password/" .env
  chmod 600 .env
  echo "Local administrator: admin"
  echo "One-time bootstrap password: $password"
  echo "Store it safely; HanCodeAi does not send it anywhere."
else
  echo "Existing .env preserved."
fi
mkdir -p data workspace/runs
docker compose up -d --build
./scripts/check.sh
echo
echo "下一步：请在浏览器打开 http://127.0.0.1:${port} 并使用上方管理员账号登录。"
echo "进入“我的 → 模型/平台凭据”，由你亲自在网页设置中填写 Base URL、API Key、模型和 Cookie。"
echo "如果安装在远程服务器，请使用 SSH 本地端口转发访问回环地址，不要开放公网端口。"
echo "HTTP 健康只代表网页服务可访问，不代表工作流配置已经完成；请以网页中的能力状态为准。"
