#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if [ ! -d "node_modules" ] || [ ! -d ".next" ]; then
  exec ./install-and-start-linux.sh
fi

HTTPS_PORT="${HTTPS_PORT:-3443}"
HTTP_PORT="${HTTP_PORT:-3000}"

if [ -n "$DISPLAY" ] && command -v xdg-open >/dev/null 2>&1; then
  (sleep 2 && xdg-open "https://localhost:${HTTPS_PORT}" >/dev/null 2>&1) &
fi

export NODE_ENV=production
export HTTPS_PORT
export HTTP_PORT
exec node server.js
