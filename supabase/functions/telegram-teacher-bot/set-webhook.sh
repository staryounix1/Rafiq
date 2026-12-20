#!/usr/bin/env bash
set -euo pipefail

PROJECT_REF="${1:-${SUPABASE_PROJECT_REF:-}}"
if [[ -z "$PROJECT_REF" ]]; then
  echo "Usage: TELEGRAM_BOT_TOKEN=... [TELEGRAM_WEBHOOK_SECRET=...] $0 <project-ref>" >&2
  exit 1
fi
if [[ -z "${TELEGRAM_BOT_TOKEN:-}" ]]; then
  echo "TELEGRAM_BOT_TOKEN is not set" >&2
  exit 1
fi

FUNCTION_URL="https://${PROJECT_REF}.supabase.co/functions/v1/telegram-teacher-bot"
ARGS=(
  --fail --silent --show-error
  -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook"
  --data-urlencode "url=${FUNCTION_URL}"
  --data-urlencode 'allowed_updates=["message","callback_query"]'
)
if [[ -n "${TELEGRAM_WEBHOOK_SECRET:-}" ]]; then
  ARGS+=(--data-urlencode "secret_token=${TELEGRAM_WEBHOOK_SECRET}")
fi

curl "${ARGS[@]}"
echo
