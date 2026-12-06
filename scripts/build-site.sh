#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site && mkdir -p _site

build() {
  echo "→ $1"
  (cd "$1" && npm ci --no-audit --no-fund && npm run build)
  cp -R "$1/dist" "_site/$2"
}

build boxes/claude           boxes-claude
build boxes/antigravity-neon boxes-neon
build vinyl                  vinyl

echo "→ print-studio"
mkdir -p _site/print-studio && cp -R print-studio/index.html print-studio/style.css print-studio/js _site/print-studio/

cp site/index.html _site/index.html
touch _site/.nojekyll
echo "✓ _site ready"
