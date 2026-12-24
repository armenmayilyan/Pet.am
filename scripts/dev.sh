#!/usr/bin/env bash
# Starts everything needed for local development: API, realtime server and the site.
# Stop with Ctrl+C; all three stop together.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
trap 'kill 0' EXIT

(cd "$ROOT/backend" && php artisan serve --host=127.0.0.1 --port=8000) &
(cd "$ROOT/backend" && php artisan reverb:start --host=127.0.0.1 --port=8080) &

# shellcheck disable=SC1091
source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
cd "$ROOT/frontend"
nvm use >/dev/null
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
