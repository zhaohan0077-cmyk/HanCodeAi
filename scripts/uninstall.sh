#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose down
if [[ "${1:-}" == "--delete-data" ]]; then
  read -r -p "Type DELETE to remove local accounts, credentials, tasks and results: " answer
  [[ "$answer" == "DELETE" ]] || { echo "Data preserved."; exit 0; }
  rm -rf -- "$(pwd)/data" "$(pwd)/workspace"
  echo "Local HanCodeAi data removed."
else
  echo "Service stopped. Local data and .env were preserved."
fi
