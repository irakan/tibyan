#!/usr/bin/env bash
# OCR rendered page images with Tesseract (Arabic, tessdata_best). Needs a user-space Tesseract:
#   micromamba create -p ~/.local/opt/tesseract -c conda-forge tesseract
#   + ara.traineddata from github.com/tesseract-ocr/tessdata_best in ~/.local/opt/tessdata
# Usage: pipeline/py/ocr_pages.sh <pages-dir> <out-dir> [jobs]
set -euo pipefail
in="$1"; out="$2"; jobs="${3:-6}"
mkdir -p "$out"
export TESSDATA_PREFIX="${TESSDATA_PREFIX:-$HOME/.local/opt/tessdata}"
TESS="${TESSERACT:-$HOME/.local/opt/tesseract/bin/tesseract}"
export TESS out
ls "$in"/p*.png | xargs -P "$jobs" -I{} bash -c 'b=$(basename "{}" .png); [ -s "$out/$b.txt" ] || OMP_THREAD_LIMIT=1 "$TESS" "{}" "$out/$b" -l ara --psm 6 >/dev/null 2>&1'
echo "ocr done: $(ls "$out"/*.txt | wc -l) pages"
