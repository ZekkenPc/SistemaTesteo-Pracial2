#!/usr/bin/env bash
# Crea .env a partir de .env.example y calcula OO_AUTH.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env
set -a; . ./.env; set +a
AUTH=$(printf '%s:%s' "$OO_USER" "$OO_PASSWORD" | base64 -w0)
if grep -q '^OO_AUTH=' .env; then sed -i "s|^OO_AUTH=.*|OO_AUTH=$AUTH|" .env; else echo "OO_AUTH=$AUTH" >> .env; fi
echo ".env listo (OO_AUTH calculado)"
