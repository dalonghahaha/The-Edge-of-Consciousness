/**
 * 全系列通用：复用 video-creation 的 MiniMaxTTS (speech-2.8-hd)，
 * 读取 studio/shared/cast.json 与 studio/episodes/<ep>/shots.json，
 * 按内容 SHA1 指纹缓存零重复计费合成多角色情感对白，并施加真实声学滤波。
 * 用法：node studio/tools/gen_tts.mjs --ep ep01-dawn
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS_DIR = path.dirname(fileURLToPath(import.meta.url));
const STUDIO = path.resolve(TOOLS_DIR, "..");
const VC_ROOT = "/Users/dengjialong/git/github/video-creation";

function argVal(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : null;
}

const EP = argVal("--ep");
if (!EP) {
  console.error("Usage: node studio/tools/gen_tts.mjs --ep <ep-id>");
  process.exit(1);
}

// 载入 video-creation/.env.local（严禁打印任何密钥）
const envFile = path.join(VC_ROOT, ".env.local");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx > 0) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (k && v && !process.env[k]) process.env[k] = v;
    }
  }
}

const { MiniMaxTTS } = await import(path.join(VC_ROOT, "tools/lib/tts.mjs"));

const castCfg = JSON.parse(fs.readFileSync(path.join(STUDIO, "shared/cast.json"), "utf8"));
const CAST = castCfg.roles;

const EP_DIR = path.join(STUDIO, "episodes", EP);
const SHOTS_PATH = path.join(EP_DIR, "shots.json");
const CACHE_DIR = path.join(EP_DIR, "assets/audio/cache");
const PROC_DIR = path.join(EP_DIR, "assets/audio/proc");
fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(PROC_DIR, { recursive: true });

// 建立已有内容指纹索引（按 fp 复用，不依赖镜号）
const fpIndex = new Map();
for (const f of fs.readdirSync(CACHE_DIR)) {
  if (!f.endsWith(".meta.json")) continue;
  const stem = f.slice(0, -".meta.json".length);
  const metaPath = path.join(CACHE_DIR, f);
  const mp3Path = path.join(CACHE_DIR, `${stem}.mp3`);
  const wordsPath = path.join(CACHE_DIR, `${stem}.words.json`);
  if (!fs.existsSync(mp3Path) || !fs.existsSync(wordsPath)) continue;
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    if (meta?.fp && !fpIndex.has(meta.fp)) fpIndex.set(meta.fp, { mp3Path, wordsPath, metaPath });
  } catch {}
}

function applyAcousticFilter(inMp3, outWav, filterType) {
  let af = "aresample=44100,aformat=channel_layouts=mono";
  if (filterType === "robot") {
    af = "aresample=44100,highpass=f=220,lowpass=f=6800,aecho=0.85:0.75:11|22:0.22|0.12,aformat=channel_layouts=mono";
  } else if (filterType === "tape") {
    af = "aresample=44100,highpass=f=420,lowpass=f=3100,acompressor=threshold=-20dB:ratio=4,volume=1.15,aformat=channel_layouts=mono";
  } else if (filterType === "system") {
    af = "aresample=44100,highpass=f=280,lowpass=f=4800,aecho=0.88:0.8:25:0.15,aformat=channel_layouts=mono";
  } else if (filterType === "hall") {
    af = "aresample=44100,aecho=0.85:0.78:48|96:0.20|0.10,aformat=channel_layouts=mono";
  } else if (filterType === "mirror") {
    af = "aresample=44100,highpass=f=260,aecho=0.82:0.75:38|82:0.28|0.16,aformat=channel_layouts=mono";
  } else if (filterType === "deepwater") {
    af = "aresample=44100,highpass=f=180,lowpass=f=2400,aecho=0.8:0.75:55|120:0.32|0.18,volume=1.25,aformat=channel_layouts=mono";
  } else if (filterType === "whisper") {
    af = "aresample=44100,highpass=f=170,equalizer=f=320:width_type=o:width=1.2:g=-3.0,equalizer=f=4800:width_type=o:width=1.4:g=2.5,lowpass=f=7600,aformat=channel_layouts=mono";
  }
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", inMp3, "-af", af, "-ar", "44100", "-ac", "1", outWav]);
}

function probeDuration(p) {
  return Number(
    execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], { encoding: "utf8" }).trim()
  );
}

const shots = JSON.parse(fs.readFileSync(SHOTS_PATH, "utf8"));
const tts = new MiniMaxTTS({
  model: castCfg.model || "speech-2.8-hd",
  sample_rate: castCfg.sampleRate || 32000,
});

const manifest = [];
let reused = 0;
let synthCount = 0;

for (const shot of shots) {
  const lineEntries = [];
  for (let i = 0; i < shot.lines.length; i++) {
    const line = shot.lines[i];
    const base = CAST[line.speaker] || CAST["旁白"];
    const voice = base.voice;
    const speed = line.speed ?? base.speed;
    const pitch = line.pitch ?? base.pitch;
    const rawEmotion = line.emotion || undefined;
    const isWhisper = rawEmotion === "whisper";
    // speech-2.8-hd 不支持 whisper 枚举，映射到低沉的 sad + 近麦轻声滤波器
    const emotion = isWhisper ? "sad" : rawEmotion;
    const volume = line.volume ?? base.volume ?? (isWhisper ? 0.78 : 1);
    const filter = line.filter ?? base.defaultFilter ?? (isWhisper ? "whisper" : null);

    const mergedOpts = { sample_rate: castCfg.sampleRate || 32000, pitch };
    if (volume !== 1) mergedOpts.volume = volume;
    if (emotion) mergedOpts.emotion = emotion;
    const fp = tts.fingerprint(line.text, voice, speed, mergedOpts);

    const rawPath = path.join(CACHE_DIR, `${fp}.mp3`);
    const rawWords = path.join(CACHE_DIR, `${fp}.words.json`);
    const rawMeta = path.join(CACHE_DIR, `${fp}.meta.json`);
    const procPath = path.join(PROC_DIR, `${shot.id}__${i}.wav`);

    if (!fs.existsSync(rawPath) && fpIndex.has(fp)) {
      const hit = fpIndex.get(fp);
      fs.copyFileSync(hit.mp3Path, rawPath);
      fs.copyFileSync(hit.wordsPath, rawWords);
      fs.copyFileSync(hit.metaPath, rawMeta);
    }

    const extra = { pitch, sample_rate: castCfg.sampleRate || 32000 };
    if (volume !== 1) extra.volume = volume;
    const res = await tts.synth(line.text, rawPath, {
      voice,
      speed,
      emotion,
      extra,
      useCache: true,
    });
    if (res.cacheHit) reused++;
    else synthCount++;

    applyAcousticFilter(rawPath, procPath, filter);
    const dur = probeDuration(procPath);

    lineEntries.push({
      index: i,
      fp,
      speaker: line.speaker,
      text: line.text,
      voice,
      emotion: emotion || "neutral",
      filter,
      wav: path.relative(EP_DIR, procPath),
      wordsFile: path.relative(EP_DIR, rawWords),
      dur: Number(dur.toFixed(4)),
    });
    console.log(
      `[${res.cacheHit ? "REUSED" : "SYNTH "}] ${shot.id}__${i} ${line.speaker} (${voice.split("_").pop()}, ${emotion || "neutral"}) -> ${dur.toFixed(2)}s`
    );
  }
  manifest.push({ ...shot, lineEntries });
}

const outManifest = path.join(EP_DIR, "assets/audio/manifest.json");
fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2), "utf8");
console.log(`\n=== ${EP} TTS DONE: shots=${manifest.length} lines=${reused + synthCount} reused=${reused} newly_synth=${synthCount} ===`);
