/**
 * 全系列通用：通过本机 gemini-mac-mcp 后台静默批量生图（零抢焦点 + 断点续跑 + 去星标精裁）。
 * 用法：node studio/tools/gen_images.mjs --ep ep02-endless-network [--recover-first]
 * 读取：studio/shared/style.json + studio/episodes/<ep>/prompts.json
 * prompts.json 格式：[{ "id": "s01", "ref": "shared:LINXIA.jpg" | "ep:s01.jpg", "prompt": "..." }]
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS_DIR = dirname(fileURLToPath(import.meta.url));
const STUDIO = resolve(TOOLS_DIR, "..");
const MCP_DIR = "/Users/dengjialong/git/github/agent_explore/tools/gemini-mac-mcp";

function argVal(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : null;
}

const EP = argVal("--ep");
if (!EP) {
  console.error("Usage: node studio/tools/gen_images.mjs --ep <ep-id> [--recover-first]");
  process.exit(1);
}
const recoverFirst = process.argv.includes("--recover-first");

const { usageStats } = await import(join(MCP_DIR, "usage.mjs"));
const { createHandler } = await import(join(MCP_DIR, "tools.mjs"));
const { runAppleScript, lockGemini } = await import(join(MCP_DIR, "mac.mjs"));
const { withChatQuota } = await import(join(MCP_DIR, "chat-quota.mjs"));

delete process.env.TZ;
const call = createHandler(withChatQuota(runAppleScript), { acquire: lockGemini, stats: usageStats() });

const style = JSON.parse(readFileSync(join(STUDIO, "shared/style.json"), "utf8"));
const EP_DIR = join(STUDIO, "episodes", EP);
const SHOTS_DIR = join(EP_DIR, "assets/shots");
const RAW_DIR = join(EP_DIR, "assets/_raw_gemini");
mkdirSync(SHOTS_DIR, { recursive: true });
mkdirSync(RAW_DIR, { recursive: true });

const tasks = JSON.parse(readFileSync(join(EP_DIR, "prompts.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolveRef(refSpec) {
  if (!refSpec) return [];
  if (refSpec.startsWith("shared:")) return [join(STUDIO, "shared/characters", refSpec.slice(7))];
  if (refSpec.startsWith("ep:")) return [join(SHOTS_DIR, refSpec.slice(3))];
  return [resolve(EP_DIR, refSpec)];
}

function cleanToJpg(pngPath, outJpg) {
  execFileSync("ffmpeg", [
    "-y", "-v", "error", "-i", pngPath,
    "-vf", style.cropFilter || "scale=2088:1175:force_original_aspect_ratio=increase,crop=1920:1080:0:0",
    "-q:v", "2", outJpg,
  ]);
}

async function downloadLatestWithRetry(id, attempts = 16) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await call("gemini_download_image", {
        outputDir: RAW_DIR,
        filename: `${id}_dl${i}`,
        imageIndex: 1,
      });
      if (res.structuredContent?.path && existsSync(res.structuredContent.path)) {
        return res.structuredContent;
      }
    } catch (e) {
      console.log(`  [DL retry ${i}/${attempts}] ${e.message}`);
    }
    await sleep(6000);
  }
  return null;
}

let recoveredUsed = false;
let ok = 0;
let genCount = 0;
for (let idx = 0; idx < tasks.length; idx++) {
  const item = tasks[idx];
  const filename = item.file || `${item.id}.jpg`;
  const dstJpg = join(SHOTS_DIR, filename);
  if (existsSync(dstJpg)) {
    console.log(`[SKIP] ${filename} already exists`);
    ok++;
    continue;
  }

  let info = null;
  if (recoverFirst && !recoveredUsed) {
    recoveredUsed = true;
    console.log(`\n[RECOVER] Downloading already-generated ${filename} ...`);
    info = await downloadLatestWithRetry(item.id, 6);
  }

  // 每张生图前若「用量限额」窗可见且数据新鲜（5分钟内更新），先做低开销额度自检
  if (!info) {
    try {
      const u = await call("gemini_usage", {});
      const lines = u?.structuredContent?.lines || [];
      const upd = lines.find((l) => /更新时间|Updated/i.test(l)) || "";
      const staleMin = upd.match(/(\d+)\s*(?:分钟|min)/i);
      const isFresh = upd && (!staleMin || Number(staleMin[1]) <= 5);
      const pctMatch = lines.find((l) => /已使用\s*(\d+)%/.test(l))?.match(/(\d+)%/);
      const resetLine = lines.find((l) => /重置时间|Resets/i.test(l)) || "";
      const creditsZero = lines.some((l) => /剩余点数[：:]\s*0\b|0 credits/i.test(l));
      if (isFresh && pctMatch && Number(pctMatch[1]) >= 97 && creditsZero) {
        console.error(`\n[QUOTA GUARD] Gemini 5 小时额度已达 ${pctMatch[1]}%（${resetLine || "等待重置"}），自动停机等待恢复（已落盘 ${ok}/${tasks.length} 张）。`);
        process.exit(2);
      }
    } catch {}
  }

  if (!info) {
    const refs = resolveRef(item.ref);
    const prompt = (style.promptPrefix || "") + item.prompt;
    console.log(`\n[GEN ${idx + 1}/${tasks.length}] ${filename} (ref: ${refs[0] ? refs[0].split("/").pop() : "none"}) ...`);
    let forceNewChat = (genCount > 0 && genCount % 45 === 0);
    for (let attempt = 1; attempt <= 2 && !info; attempt++) {
      try {
        const genArgs = {
          prompt,
          width: style.width || 1920,
          height: style.height || 1080,
          outputDir: RAW_DIR,
          filename: item.id,
          newChat: forceNewChat, // 每25张或异常重试时静默开新会话，防长对话卡顿与-27021
          timeoutSeconds: 240,
        };
        if (refs.length > 0) genArgs.referenceImages = refs;
        const res = await call("gemini_generate_image", genArgs);
        info = res.structuredContent;
      } catch (err) {
        console.log(`  [WARN] ${filename} (try ${attempt}) threw: ${err.message}`);
        if (err.errorCode === -27027 || err.message.includes("-27027") || err.message.includes("用量限额")) {
          console.error(`\n[QUOTA LIMIT] 检测到 Gemini 5 小时用量限额已达上限，立即停止批量生图（已安全落盘 ${ok}/${tasks.length} 张）：\n  ${err.message}`);
          process.exit(2);
        }
        if ((err.message.includes("-27026") || err.message.includes("-27021")) && attempt === 1) {
          forceNewChat = true;
          await sleep(5000);
          continue;
        }
        if (
          err.message.includes("gemini_download_image") ||
          err.message.includes("-27016") ||
          err.message.includes("-27011") ||
          err.message.includes("-27022") ||
          err.message.includes("-27023") ||
          err.message.includes("AppleScript 执行超时")
        ) {
          await sleep(10000);
          info = await downloadLatestWithRetry(item.id, 12);
          if (!info && attempt === 1) forceNewChat = true;
        }
        if (!info && attempt === 2) {
          console.error(`[FAIL] ${filename} unrecoverable:`, err.message);
          process.exit(1);
        }
      }
    }
  }

  cleanToJpg(info.path, dstJpg);
  console.log(`[OK] ${filename} -> ${dstJpg} (src ${info.width}x${info.height})`);
  ok++;
  genCount++;
  await sleep(2500);
}

console.log(`\n=== ${EP} IMAGES DONE: ${ok}/${tasks.length} ===`);
