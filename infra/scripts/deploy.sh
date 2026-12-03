#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_DIR"

test -f apps/server/.env || { echo "Missing apps/server/.env (copy infra/env/server.env.production)"; exit 1; }
test -f apps/web/.env.production.local || { echo "Missing apps/web/.env.production.local (copy infra/env/web.env.production)"; exit 1; }

git pull --ff-only

echo "==> Building API"
(cd apps/server && npm ci && npm run build)

echo "==> Building web"
(cd apps/web && npm ci && npm run build)

echo "==> Reloading processes"
pm2 startOrReload infra/pm2/ecosystem.config.cjs --update-env
pm2 save

echo "==> Health check"
for attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:4000/api/v1/health | grep -q '"database":"connected"'; then
    echo "API healthy"
    exit 0
  fi
  sleep 2
done
echo "API did not become healthy; check: pm2 logs stranger-chat-api"
exit 1
