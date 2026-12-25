#!/bin/bash
# サブセットフォント（assets/fonts/core/ と assets/fonts/core.css）を作る。
# ページのテキストを直したあとに、リポジトリのルートで  bash tools/build-fonts.sh  を実行する。
#
# 初回は、ツール（fonttools・brotli）と元のフォント（Google Fonts の公開リポジトリの TTF。SIL OFL 1.1）を
# ~/.cache/tamers-life-site/ にダウンロードする。2 回目からは通信しない。リポジトリの中には置かない。
set -euo pipefail

SITE="$(cd "$(dirname "$0")/.." && pwd)"
CACHE="${XDG_CACHE_HOME:-$HOME/.cache}/tamers-life-site"
VENV="$CACHE/venv"
SOURCES="$CACHE/fonts-src"
mkdir -p "$SOURCES"

if [ ! -x "$VENV/bin/python" ]; then
  python3 -m venv "$VENV"
fi
if ! "$VENV/bin/python" -I -c "import fontTools, brotli" 2>/dev/null; then
  "$VENV/bin/pip" install --quiet --disable-pip-version-check fonttools brotli
fi

fetch() {
  if [ ! -s "$SOURCES/$2" ]; then
    curl -fsSL --max-time 180 -o "$SOURCES/$2" "https://raw.githubusercontent.com/google/fonts/main/ofl/$1/$2"
  fi
}
fetch yujisyuku YujiSyuku-Regular.ttf
fetch zenmarugothic ZenMaruGothic-Regular.ttf
fetch zenmarugothic ZenMaruGothic-Bold.ttf

"$VENV/bin/python" -I "$SITE/tools/build-fonts.py" "$SITE" "$SOURCES"
