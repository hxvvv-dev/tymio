#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "Installez Node.js 22.13 ou plus récent, puis relancez Tempo."
  read -r
  exit 1
fi
if [[ ! -d node_modules ]]; then npm run install:ci; fi
echo "Tempo local : http://127.0.0.1:5173 — gardez cette fenêtre ouverte."
npm run dev -- --port 5173 --hostname 127.0.0.1
