#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -f .env ]] || { echo ".env is missing" >&2; exit 1; }
docker compose build --pull
docker compose up -d
./scripts/check.sh
