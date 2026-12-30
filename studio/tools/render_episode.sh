#!/usr/bin/env bash
# 全系列通用分块无损渲染 + 单条连续母带音轨混流（40 集共用 studio/engine，零依赖复制、零素材拷贝）
# 用法：
#   bash studio/tools/render_episode.sh ep01-dawn            # 完整分块渲染并输出成片
#   bash studio/tools/render_episode.sh ep01-dawn --force    # 强制重渲所有分块
#   bash studio/tools/render_episode.sh ep01-dawn --smoke    # 快速单帧冒烟测试（验证新引擎 100% 可渲染）
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: bash studio/tools/render_episode.sh <ep-id> [--force] [--smoke]"
  exit 1
fi

EP="$1"
shift || true
FORCE=0
SMOKE=0
for arg in "$@"; do
  case "$arg" in
    --force) FORCE=1 ;;
    --smoke) SMOKE=1 ;;
  esac
done

STUDIO="$(cd "$(dirname "$0")/.." && pwd)"
ENGINE="$STUDIO/engine"
EP_DIR="$STUDIO/episodes/$EP"
OUT_TMP="$EP_DIR/output/_chunks"
FINAL="$EP_DIR/output/${EP//-/_}.mp4"
AUDIO="$EP_DIR/assets/audio/master.mp3"

if [ ! -f "$EP_DIR/meta.json" ] || [ ! -f "$EP_DIR/timeline.json" ]; then
  echo "[ERROR] Missing meta.json or timeline.json in $EP_DIR"
  exit 1
fi

case "${NODE_OPTIONS:-}" in
  *node-language-shim*) unset NODE_OPTIONS ;;
esac

# 1. 软链绑定当前分集 assets 与全局 shared（0 字节拷贝）并生成引擎读取的 current_episode.json
mkdir -p "$ENGINE/public" "$EP_DIR/output" "$EP_DIR/qc"
ln -sfn "../../episodes/$EP/assets" "$ENGINE/public/current"
ln -sfn "../../shared" "$ENGINE/public/shared"

node -e '
const fs = require("fs");
const meta = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
const timeline = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
fs.writeFileSync(process.argv[3], JSON.stringify({ meta, timeline }, null, 2) + "\n");
' "$EP_DIR/meta.json" "$EP_DIR/timeline.json" "$ENGINE/src/current_episode.json"

if [ "$SMOKE" -eq 1 ]; then
  echo "[SMOKE] Rendering frame 180 of $EP via shared studio/engine ..."
  (cd "$ENGINE" && npx remotion still src/index.ts Episode "$EP_DIR/qc/smoke_frame.png" --frame=180 --gl=angle)
  ls -lh "$EP_DIR/qc/smoke_frame.png"
  exit 0
fi

mkdir -p "$OUT_TMP"
TOTAL_FRAMES=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).totalFrames)' "$EP_DIR/timeline.json")
CHUNKS=8
CHUNK_SIZE=$(( (TOTAL_FRAMES + CHUNKS - 1) / CHUNKS ))
CONCAT_LIST="$OUT_TMP/concat.txt"
: > "$CONCAT_LIST"

echo "[RENDER $EP] Total frames: $TOTAL_FRAMES ($CHUNKS chunks x ~$CHUNK_SIZE frames)"

for ((i=0; i<CHUNKS; i++)); do
  start=$(( i * CHUNK_SIZE ))
  end=$(( (i + 1) * CHUNK_SIZE - 1 ))
  if [ "$end" -ge "$TOTAL_FRAMES" ]; then end=$(( TOTAL_FRAMES - 1 )); fi
  if [ "$start" -gt "$end" ]; then break; fi
  seg="$OUT_TMP/part_${i}.mp4"
  if [ "$FORCE" -eq 0 ] && [ -s "$seg" ]; then
    echo "[SKIP] part_${i} ($start-$end)"
  else
    echo "[RENDER] part_${i} frames ${start}-${end} ..."
    (cd "$ENGINE" && npx remotion render src/index.ts Episode "$seg" \
      --frames="${start}-${end}" --muted --gl=angle --concurrency=4)
  fi
  echo "file '$seg'" >> "$CONCAT_LIST"
done

VIDEO_ONLY="$OUT_TMP/video_only.mp4"
echo "[CONCAT VIDEO] -> $VIDEO_ONLY"
ffmpeg -y -v error -f concat -safe 0 -i "$CONCAT_LIST" -c copy "$VIDEO_ONLY"

echo "[MUX CONTINUOUS MASTER AUDIO] -> $FINAL"
ffmpeg -y -v error -i "$VIDEO_ONLY" -i "$AUDIO" \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 44100 -ac 2 -shortest "$FINAL"

rm -rf "$OUT_TMP"

echo "=== FINAL VERIFY: $FINAL ==="
ffprobe -v error -show_entries format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels -of default=noprint_wrappers=1 "$FINAL"
ls -lh "$FINAL"
