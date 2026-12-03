#!/usr/bin/env bash
set -euo pipefail

echo "=== [1/4] Installing Node.js Playwright + Headless Chromium ==="
npm install
npx playwright install chromium

echo "=== [2/4] Setting up Python 3 environment (stable-ts + Pillow + OpenCV) ==="
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install numpy scipy pillow stable-ts opencv-python-headless

echo "=== [3/4] Downloading Cairo Black Arabic font for cartoon/lib/stage.js ==="
mkdir -p cartoon/lib/fonts
if [[ ! -f cartoon/lib/fonts/Cairo-Black.ttf ]]; then
  curl -fsSL "https://github.com/google/fonts/raw/main/ofl/cairo/static/Cairo-Black.ttf" \
    -o cartoon/lib/fonts/Cairo-Black.ttf || echo "[WARN] Place Cairo-Black.ttf manually in cartoon/lib/fonts/"
fi

echo "=== [4/4] Checking Blender (needed ONLY for Pass 3: Environment Overhaul) & FFmpeg ==="
command -v blender >/dev/null 2>&1 && blender --version | head -n 1 || echo "[WARN] Install Blender 4.2+/5.x for Pass 3 (Environment overhaul)"
command -v ffmpeg  >/dev/null 2>&1 && ffmpeg -version | head -n 1  || echo "[WARN] Install ffmpeg (sudo apt-get install -y ffmpeg)"
echo "[READY] Run: node host/cli.mjs init projects/demo_ar --lang ar"
