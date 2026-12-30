#!/usr/bin/env bash
# 一鱼两吃：从已渲染的完整高清正片中，按 timeline.json 的起止镜号无损切出横屏/竖屏高燃宣发切片
# 用法：
#   bash studio/tools/cut_teaser.sh ep01-dawn s01 s05 teaser_sky          # 切出横屏切片
#   bash studio/tools/cut_teaser.sh ep01-dawn s01 s05 teaser_sky --9x16   # 同时生成 9:16 竖屏抖音/视频号版
set -euo pipefail

if [ $# -lt 4 ]; then
  echo "Usage: bash studio/tools/cut_teaser.sh <ep-id> <start-shot-id> <end-shot-id> <name> [--9x16]"
  exit 1
fi

EP="$1"
START_ID="$2"
END_ID="$3"
NAME="$4"
VERTICAL=0
if [ "${5:-}" = "--9x16" ]; then VERTICAL=1; fi

STUDIO="$(cd "$(dirname "$0")/.." && pwd)"
EP_DIR="$STUDIO/episodes/$EP"
SRC="$EP_DIR/output/${EP//-/_}.mp4"
TL="$EP_DIR/timeline.json"
OUT_16X9="$EP_DIR/output/${NAME}_16x9.mp4"
OUT_9X16="$EP_DIR/output/${NAME}_9x16.mp4"

read -r START_SEC DUR_SEC < <(node -e '
const fs = require("fs");
const tl = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
const s = tl.scenes.find(x => x.id === process.argv[2]);
const e = tl.scenes.find(x => x.id === process.argv[3]);
if (!s || !e) { console.error("Shot ID not found"); process.exit(1); }
const fps = tl.fps || 30;
const st = s.startFrame / fps;
const ed = (e.startFrame + e.frames) / fps;
console.log(st.toFixed(3), (ed - st).toFixed(3));
' "$TL" "$START_ID" "$END_ID")

echo "[TEASER 16:9] $EP ($START_ID..$END_ID) -> start=${START_SEC}s dur=${DUR_SEC}s"
ffmpeg -y -v error -ss "$START_SEC" -i "$SRC" -t "$DUR_SEC" \
  -c:v libx264 -crf 18 -preset fast -c:a aac -b:a 192k "$OUT_16X9"
ls -lh "$OUT_16X9"

if [ "$VERTICAL" -eq 1 ]; then
  echo "[TEASER 9:16] Generating vertical social-media cut -> $OUT_9X16"
  ffmpeg -y -v error -i "$OUT_16X9" \
    -vf "split[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:4,eq=brightness=-0.16[bg2];[fg]scale=1080:-2[fg2];[bg2][fg2]overlay=(W-w)/2:(H-h)/2" \
    -c:v libx264 -crf 19 -preset fast -c:a copy "$OUT_9X16"
  ls -lh "$OUT_9X16"
fi
