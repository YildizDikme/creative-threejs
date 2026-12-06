#!/usr/bin/env bash
# Tüm projeleri derleyip GitHub Pages için tek klasörde toplar: _site/
# Builds every project and gathers them in one folder for GitHub Pages: _site/
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site && mkdir -p _site

build() { # $1 = proje klasörü, $2 = _site altındaki adı
  echo "→ $1"
  (cd "$1" && npm ci --no-audit --no-fund && npm run build)
  cp -R "$1/dist" "_site/$2"
}

build kutu/claude           kutu-claude
build kutu/antigravity-neon kutu-neon
build plak                  plak

echo "→ matbaa (statik / static)"
mkdir -p _site/matbaa && cp -R matbaa/index.html matbaa/style.css matbaa/js _site/matbaa/

cp site/index.html _site/index.html
touch _site/.nojekyll
echo "✓ _site hazır / ready"
