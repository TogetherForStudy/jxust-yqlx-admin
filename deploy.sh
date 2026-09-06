#!/usr/bin/env bash
set -euo pipefail

REMOTE="${REMOTE:-4.237.217.70}"
REMOTE_DIR="${REMOTE_DIR:-/opt/openresty/nginx/html/wx}"

usage() {
  cat <<USAGE
Usage: ./deploy.sh

SSH config (~/.ssh/config) is used for ControlMaster connection reuse.

Environment overrides:
  REMOTE          default: 4.237.217.70
  REMOTE_DIR      default: /opt/openresty/nginx/html/wx
USAGE
}

case "${1:-}" in
  -h | --help)
    usage
    exit 0
    ;;
  "")
    ;;
  *)
    usage >&2
    exit 2
    ;;
esac

cd "$(dirname "$0")"

if [[ ! -x node_modules/.bin/tsc || ! -x node_modules/.bin/vite ]]; then
  echo "error: node_modules 不完整，请先手动 pnpm install" >&2
  exit 1
fi

echo "==> Building"
node_modules/.bin/tsc -b
node_modules/.bin/vite build --mode prod

echo "==> Deploying to ${REMOTE}:${REMOTE_DIR}"
rsync -avz --delete dist/ "${REMOTE}:${REMOTE_DIR}"

echo "==> Reloading OpenResty"
ssh "${REMOTE}" 'sudo docker exec openresty nginx -s reload'

echo "==> Deploy complete: https://wx.benins.cn"
