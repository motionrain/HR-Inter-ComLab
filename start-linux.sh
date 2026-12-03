#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if [ ! -d "node_modules" ] || [ ! -d ".next" ]; then
  exec ./install-and-start-linux.sh
fi

PORT="${PORT:-3000}"

if [ -n "$DISPLAY" ] && command -v xdg-open >/dev/null 2>&1; then
  (sleep 2 && xdg-open "http://localhost:${PORT}" >/dev/null 2>&1) &
fi

export NODE_ENV=production
export PORT
exec node server.js
