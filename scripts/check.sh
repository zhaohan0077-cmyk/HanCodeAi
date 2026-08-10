#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
port="$(sed -n 's/^HANCODEAI_PORT=//p' .env | tail -1)"; port="${port:-3927}"
docker compose ps --status running | grep -q hancodeai
curl -fsS "http://127.0.0.1:${port}/healthz" | grep -q '"status":"ok"'
code="$(curl -sS -o /dev/null -w '%{http_code}' "http://127.0.0.1:${port}/api/v1/me")"
[[ "$code" == "401" ]] || { echo "Authentication check failed" >&2; exit 1; }
echo "HanCodeAi HTTP and web service is healthy on http://127.0.0.1:${port}"
echo "HTTP health does not guarantee workflow readiness; sign in and review configuration status on the workbench."
