#!/bin/sh
# Runs the visual suite inside the pinned Playwright image, so screenshots render identically
# on every machine and in CI (font rasterization differs between host distributions).
# Usage: npm run visual:check | npm run visual:update [-- extra playwright args]
# CI already runs inside this image and calls `npm run visual:direct` instead.
set -eu
IMAGE="mcr.microsoft.com/playwright:v1.65.2-noble" # keep in step with @playwright/test in package.json
RUNTIME="${CONTAINER_RUNTIME:-$(command -v podman || command -v docker || true)}"
if [ -z "$RUNTIME" ]; then
  echo "visual: needs podman or docker (or run 'npm run visual:direct' inside $IMAGE)" >&2
  exit 1
fi
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
# node_modules lives in a named volume so the container never touches the host's install.
exec "$RUNTIME" run --rm --ipc=host --init \
  -v "$ROOT:/work:Z" -v aspida-visual-node-modules:/work/node_modules \
  -w /work -e CI=1 "$IMAGE" \
  sh -c 'npm ci --no-audit --no-fund --loglevel=error && npx playwright test --trace off "$@"' sh "$@"
