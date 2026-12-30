"""全系列通用：全片连续配乐交叉淡变 + RMS 人声闪避 + 拟音 SFX + MiniMax 逐字时间戳切分。
用法：/Users/dengjialong/git/github/video-creation/.venv/bin/python studio/tools/mix_master.py --ep ep01-dawn
输出：studio/episodes/<ep>/assets/audio/master.mp3 与 studio/episodes/<ep>/timeline.json
"""
import argparse
import json
import math
import re
import subprocess
from pathlib import Path
import numpy as np
from scipy.io.wavfile import read as wav_read, write as wav_write
from scipy.ndimage import gaussian_filter1d as blur

STUDIO = Path(__file__).resolve().parent.parent
BGM_DIR = STUDIO / "shared/bgm"

FPS = 30
HZ = 44100
TRANSITION_PRE = {
    "fade_in": 0.45,
    "hard_cut": 0.14,
    "crossfade": 0.24,
    "glitch_cut": 0.22,
    "white_flash": 0.28,
    "dip_black": 0.55,
}
TRANSITION_TAIL = {
    "smash_black": 0.90,
    "default": 0.38,
    "still": 0.55,
}
LINE_GAP = 0.20

_BGM_CACHE: dict[Path, np.ndarray] = {}


def load_pcm_stereo(path: Path, offset_sec: float, dur_sec: float) -> np.ndarray:
    """一次性解码整首 BGM 到内存，再通过平滑交叉淡变循环截取任意偏置与时长（零接缝爆音）。"""
    if path not in _BGM_CACHE:
        raw = subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", str(path),
            "-ac", "2", "-ar", str(HZ), "-f", "f32le", "-",
        ])
        _BGM_CACHE[path] = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
    full = _BGM_CACHE[path]
    n_full = len(full)
    xf = min(int(2.0 * HZ), n_full // 6)
    step_len = max(1, n_full - xf)
    start_idx = int(round(offset_sec * HZ)) % step_len
    need = int(round(dur_sec * HZ))

    out = np.zeros((need, 2), dtype=np.float32)
    pos = 0
    cur = start_idx
    first = True
    while pos < need:
        k = min(xf, pos, n_full - cur) if (not first and xf > 1) else 0
        avail_after_k = (n_full - cur) - k
        if avail_after_k <= 0:
            cur = 0
            continue
        take_after_k = min(need - pos, avail_after_k)
        chunk = full[cur : cur + k + take_after_k]
        if k > 1:
            fade_in = np.sin(np.linspace(0, np.pi / 2, k, dtype=np.float32))[:, None]
            fade_out = np.cos(np.linspace(0, np.pi / 2, k, dtype=np.float32))[:, None]
            out[pos - k : pos] = out[pos - k : pos] * fade_out + chunk[:k] * fade_in
        out[pos : pos + take_after_k] = chunk[k : k + take_after_k]
        pos += take_after_k
        cur = 0
        first = False
    return out


def load_mono_wav(path: Path) -> np.ndarray:
    _, data = wav_read(str(path))
    if data.dtype == np.int16:
        x = data.astype(np.float32) / 32768.0
    elif data.dtype == np.int32:
        x = data.astype(np.float32) / 2147483648.0
    else:
        x = data.astype(np.float32)
    return x.mean(axis=1) if x.ndim > 1 else x


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(x * x) + 1e-12))


def split_to_sub_clauses(text: str, words: list[dict], line_start: float, line_dur: float, speaker: str) -> list[dict]:
    clean = text.strip()
    if len(clean) <= 22 or not words:
        return [{
            "speaker": speaker,
            "text": clean.rstrip("。"),
            "start": round(line_start, 3),
            "end": round(line_start + line_dur, 3),
        }]

    raw_parts = [p.strip() for p in re.split(r"(?<=[。！？；，、——：])", clean) if p.strip()]
    merged: list[str] = []
    for p in raw_parts:
        if merged and len(merged[-1]) + len(p) <= 22 and not merged[-1].endswith(("。", "！", "？")):
            merged[-1] += p
        else:
            merged.append(p)
    if len(merged) >= 2 and len(merged[-1]) <= 4:
        merged[-2] += merged[-1]
        merged.pop()

    word_chars: list[tuple[str, float, float]] = []
    for w in words:
        tok = str(w.get("text", ""))
        st, ed = float(w.get("start", 0.0)), float(w.get("end", 0.0))
        chars = [c for c in tok if not c.isspace()]
        if not chars:
            continue
        dt = max(0.0, ed - st) / len(chars)
        for ci, ch in enumerate(chars):
            word_chars.append((ch, st + ci * dt, st + (ci + 1) * dt))

    clauses = []
    cursor = 0
    total_wc = len(word_chars)
    for idx, seg in enumerate(merged):
        seg_chars = [c for c in seg if not c.isspace() and c not in "“”‘’\"'（）()《》"]
        n_c = max(1, len(seg_chars))
        if total_wc > 0 and cursor < total_wc:
            st_rel = word_chars[min(cursor, total_wc - 1)][1]
            end_idx = min(total_wc - 1, cursor + n_c - 1)
            ed_rel = word_chars[end_idx][2]
            cursor += n_c
        else:
            st_rel, ed_rel = line_dur * (idx / len(merged)), line_dur * ((idx + 1) / len(merged))

        if idx == 0:
            st_rel = 0.0
        if idx == len(merged) - 1:
            ed_rel = line_dur
        disp = seg.rstrip("，、；：。") or seg
        clauses.append({
            "speaker": speaker,
            "text": disp,
            "start": round(line_start + st_rel, 3),
            "end": round(line_start + max(ed_rel, st_rel + 0.35), 3),
        })

    for i in range(len(clauses) - 1):
        if clauses[i]["end"] > clauses[i + 1]["start"]:
            mid = round((clauses[i]["end"] + clauses[i + 1]["start"]) / 2, 3)
            clauses[i]["end"] = mid
            clauses[i + 1]["start"] = mid
    return clauses


def synth_sfx(kind: str, rng: np.random.Generator) -> tuple[np.ndarray, float] | None:
    def noise(sec: float, smooth: float = 4.0) -> np.ndarray:
        x = rng.normal(size=int(sec * HZ)).astype(np.float32)
        return blur(x, smooth) if smooth > 0 else x

    if kind == "wind_low":
        t = np.arange(int(3.2 * HZ), dtype=np.float32) / HZ
        return (noise(3.2, 42) * np.sin(np.pi * t / 3.2) ** 1.5).astype(np.float32), 0.045
    if kind == "electric_buzz":
        t = np.arange(int(0.55 * HZ), dtype=np.float32) / HZ
        buzz = np.sin(2 * np.pi * 120 * t) + 0.5 * np.sin(2 * np.pi * 240 * t) + 0.9 * noise(0.55, 2)
        env = np.exp(-t * 5.5) * (0.4 + 0.6 * (np.sin(2 * np.pi * 28 * t) > 0))
        return (buzz * env).astype(np.float32), 0.065
    if kind == "heavy_gate":
        t = np.arange(int(2.2 * HZ), dtype=np.float32) / HZ
        rumble = np.sin(2 * np.pi * (42 + 12 * np.exp(-t * 1.2)) * t) + 1.4 * noise(2.2, 28)
        return (rumble * np.sin(np.pi * t / 2.2) ** 1.2).astype(np.float32), 0.085
    if kind == "metal_clank":
        t = np.arange(int(0.45 * HZ), dtype=np.float32) / HZ
        x = (np.sin(2 * np.pi * 310 * t) + 0.6 * np.sin(2 * np.pi * 745 * t) + 0.8 * noise(0.45, 1.5)) * np.exp(-t * 18)
        return x.astype(np.float32), 0.075
    if kind == "glitch_whoosh":
        t = np.arange(int(0.42 * HZ), dtype=np.float32) / HZ
        sweep = np.sin(2 * np.pi * (180 + 1600 * (t / 0.42) ** 2) * t) * 0.4 + noise(0.42, 1.2)
        return (sweep * np.sin(np.pi * t / 0.42) ** 1.4).astype(np.float32), 0.070
    if kind == "ui_chime":
        t = np.arange(int(0.65 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 880 * t) + 0.45 * np.sin(2 * np.pi * 1320 * t)) * np.exp(-t * 7.5)).astype(np.float32), 0.055
    if kind == "white_chime":
        t = np.arange(int(1.2 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 528 * t) + 0.35 * np.sin(2 * np.pi * 1056 * t)) * np.exp(-t * 3.2)).astype(np.float32), 0.060
    if kind == "white_wipe":
        t = np.arange(int(1.1 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * (1200 - 450 * t) * t) * 0.5 + noise(1.1, 8) * 0.4) * np.exp(-t * 2.8)).astype(np.float32), 0.065
    if kind == "sub_hum":
        t = np.arange(int(3.0 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 48 * t) + 0.5 * np.sin(2 * np.pi * 96 * t) + 0.3 * noise(3.0, 35)) * np.sin(np.pi * t / 3.0)).astype(np.float32), 0.070
    if kind == "drone_flyby":
        t = np.arange(int(2.0 * HZ), dtype=np.float32) / HZ
        f = 190 + 130 * np.sin(np.pi * t / 2.0)
        return ((np.sin(2 * np.pi * np.cumsum(f) / HZ) * 0.55 + noise(2.0, 6) * 0.9) * np.sin(np.pi * t / 2.0) ** 1.3).astype(np.float32), 0.080
    if kind == "tape_click":
        t = np.arange(int(0.35 * HZ), dtype=np.float32) / HZ
        return (noise(0.35, 0.8) * np.exp(-t * 45) + noise(0.35, 1.5) * 0.12).astype(np.float32), 0.080
    if kind == "ui_deny":
        t = np.arange(int(0.45 * HZ), dtype=np.float32) / HZ
        b1 = ((t < 0.12).astype(np.float32)) * np.sin(2 * np.pi * 260 * t)
        b2 = (((t > 0.16) & (t < 0.34)).astype(np.float32)) * np.sin(2 * np.pi * 195 * t)
        return (b1 + b2).astype(np.float32), 0.065
    if kind == "needle_zap":
        t = np.arange(int(0.32 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * (2400 - 1800 * t / 0.32) * t) + 0.5 * noise(0.32, 1.0)) * np.exp(-t * 14)).astype(np.float32), 0.075
    if kind == "emp_burst":
        t = np.arange(int(1.2 * HZ), dtype=np.float32) / HZ
        boom = np.sin(2 * np.pi * (110 * np.exp(-t * 4.5) + 32) * t) * np.exp(-t * 3.0)
        return (boom + noise(1.2, 1.2) * np.exp(-t * 4.2) * 0.75).astype(np.float32), 0.110
    if kind == "shower_steam":
        t = np.arange(int(3.2 * HZ), dtype=np.float32) / HZ
        return (noise(3.2, 2.2) * np.sin(np.pi * t / 3.2) ** 0.8).astype(np.float32), 0.042
    if kind == "mirror_pulse":
        t = np.arange(int(0.8 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 640 * t) * 0.4 + np.sin(2 * np.pi * 960 * t) * 0.25) * np.exp(-t * 4.5)).astype(np.float32), 0.055
    if kind == "green_unlock":
        t = np.arange(int(0.55 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 520 * t) * (t < 0.14) + np.sin(2 * np.pi * 780 * t) * (t >= 0.14)) * np.exp(-t * 5.0)).astype(np.float32), 0.075
    if kind == "red_alarm":
        t = np.arange(int(2.2 * HZ), dtype=np.float32) / HZ
        pulse = (
            ((t > 0.15) & (t < 0.45)).astype(np.float32)
            + ((t > 0.72) & (t < 1.02)).astype(np.float32)
            + ((t > 1.28) & (t < 1.72)).astype(np.float32)
        )
        tone = np.sin(2 * np.pi * 580 * t) * 0.45 + np.sin(2 * np.pi * 290 * t) * 0.35 + np.sin(2 * np.pi * 55 * t) * 0.65
        return (tone * pulse * np.exp(-np.maximum(0, t - 1.35) * 2.2)).astype(np.float32), 0.105
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True, help="分集目录名，如 ep01-dawn")
    args = ap.parse_args()

    ep_dir = STUDIO / "episodes" / args.ep
    meta = json.loads((ep_dir / "meta.json").read_text(encoding="utf-8"))
    manifest = json.loads((ep_dir / "assets/audio/manifest.json").read_text(encoding="utf-8"))

    open_sec = float(meta.get("openSec", 4.0))
    end_sec = float(meta.get("endSec", 5.0))
    default_bgm = meta.get("defaultBgm", "bgm_wasteland_dawn")

    cursor = open_sec
    scene_records = []
    voice_placements = []
    sfx_placements = []
    bgm_runs = []

    for sc in manifest:
        tr_in = sc.get("transitionIn", "hard_cut")
        tr_out = sc.get("transitionOut", None)
        pre = TRANSITION_PRE.get(tr_in, 0.18)
        tail = TRANSITION_TAIL["smash_black"] if tr_out == "smash_black" else (
            TRANSITION_TAIL["still"] if sc.get("still") else TRANSITION_TAIL["default"]
        )

        sc_start = cursor
        t_local = pre
        sub_clauses = []

        for le in sc["lineEntries"]:
            words_path = ep_dir / le["wordsFile"]
            words = json.loads(words_path.read_text(encoding="utf-8")) if words_path.is_file() else []
            voice_placements.append((sc_start + t_local, ep_dir / le["wav"], le["speaker"]))
            sub_clauses.extend(split_to_sub_clauses(le["text"], words, t_local, le["dur"], le["speaker"]))
            t_local += le["dur"] + LINE_GAP

        if sc["lineEntries"]:
            t_local -= LINE_GAP
        sc_dur = max(3.6, t_local + tail)
        sc_frames = math.ceil(sc_dur * FPS)
        sc_dur_aligned = sc_frames / FPS

        if sc.get("sfx"):
            sfx_t = sc_start + (0.05 if tr_in in ("glitch_cut", "white_flash") else 0.25)
            if sc["sfx"] == "red_alarm":
                sfx_t = sc_start + max(0.3, sc_dur_aligned - 2.3)
            sfx_placements.append((sfx_t, sc["sfx"]))

        bgm_id = sc.get("bgm", default_bgm)
        if bgm_runs and bgm_runs[-1]["track"] == bgm_id:
            bgm_runs[-1]["end"] = sc_start + sc_dur_aligned
        else:
            bgm_runs.append({"track": bgm_id, "start": sc_start, "end": sc_start + sc_dur_aligned})

        scene_records.append({
            "id": sc["id"],
            "image": sc["image"],
            "world": sc["world"],
            "transitionIn": tr_in,
            "transitionOut": tr_out or "none",
            "locationTag": sc.get("locationTag") or "",
            "fx": sc.get("fx") or "none",
            "still": bool(sc.get("still")),
            "startFrame": round(sc_start * FPS),
            "frames": sc_frames,
            "clauses": [
                {
                    "speaker": c["speaker"],
                    "text": c["text"],
                    "startFrame": round(c["start"] * FPS),
                    "endFrame": round(c["end"] * FPS),
                }
                for c in sub_clauses
            ],
        })
        cursor = sc_start + sc_dur_aligned

    total_sec = cursor + end_sec
    total_frames = math.ceil(total_sec * FPS)
    total_samples = int(round((total_frames / FPS) * HZ))

    if bgm_runs:
        bgm_runs[0]["start"] = 0.0
        bgm_runs[-1]["end"] = total_frames / FPS

    voice_bus = np.zeros(total_samples, dtype=np.float32)
    target_rms = 0.145
    for st_sec, wav_path, speaker in voice_placements:
        x = load_mono_wav(wav_path)
        r = rms(x)
        if r > 1e-4:
            sp_gain = 0.94 if speaker in ("旁白", "系统", "联邦中枢") else 1.02
            x = x * min(3.2, (target_rms * sp_gain) / r)
        idx = int(round(st_sec * HZ))
        end = min(total_samples, idx + len(x))
        voice_bus[idx:end] += x[: end - idx]

    step = HZ // 20
    pad_len = (-len(voice_bus)) % step
    frames_rms = np.sqrt(np.mean(np.pad(voice_bus, (0, pad_len)).reshape(-1, step) ** 2, axis=1))
    speech_env = blur(np.clip(frames_rms / 0.075, 0.0, 1.0), sigma=6.5)
    duck_coarse = 1.00 - 0.56 * speech_env
    duck_full = np.interp(
        np.arange(total_samples, dtype=np.float32) / step,
        np.arange(len(duck_coarse), dtype=np.float32),
        duck_coarse,
    ).astype(np.float32)

    bgm_bus = np.zeros((total_samples, 2), dtype=np.float32)
    track_offsets: dict[str, float] = {}
    xfade = 1.4
    for ri, run in enumerate(bgm_runs):
        track = run["track"]
        bgm_path = BGM_DIR / f"{track}.mp3"
        if not bgm_path.is_file():
            raise FileNotFoundError(f"Missing shared BGM: {bgm_path}")
        seg_start = max(0.0, run["start"] - (xfade * 0.5 if ri > 0 else 0.0))
        seg_end = min(total_frames / FPS, run["end"] + (xfade * 0.5 if ri < len(bgm_runs) - 1 else 0.0))
        seg_dur = seg_end - seg_start
        off = track_offsets.get(track, 0.0)
        pcm = load_pcm_stereo(bgm_path, off, seg_dur)
        track_offsets[track] = off + seg_dur * 0.85

        pr = rms(pcm)
        if pr > 1e-4:
            pcm *= 0.068 / pr

        n_seg = len(pcm)
        att = int(round((1.5 if ri == 0 else xfade) * HZ))
        rel = int(round((2.6 if ri == len(bgm_runs) - 1 else xfade) * HZ))
        env = np.ones(n_seg, dtype=np.float32)
        if att > 1:
            k = min(att, n_seg // 2)
            env[:k] *= np.sin(np.linspace(0, np.pi / 2, k, dtype=np.float32))
        if rel > 1:
            k = min(rel, n_seg // 2)
            env[-k:] *= np.sin(np.linspace(np.pi / 2, 0, k, dtype=np.float32))

        l_idx = int(round(seg_start * HZ))
        r_idx = min(total_samples, l_idx + n_seg)
        n_copy = r_idx - l_idx
        bgm_bus[l_idx:r_idx] += pcm[:n_copy] * env[:n_copy, None]

    bgm_bus *= duck_full[:, None]

    rng = np.random.default_rng(2157 + int(meta.get("episodeNumber", 1)))
    sfx_bus = np.zeros((total_samples, 2), dtype=np.float32)
    for st_sec, kind in sfx_placements:
        res = synth_sfx(kind, rng)
        if res is None:
            continue
        wave, gain = res
        r = rms(wave)
        if r > 1e-5:
            wave = wave * (gain / r)
        pan = float(rng.uniform(-0.22, 0.22))
        idx = int(round(st_sec * HZ))
        end = min(total_samples, idx + len(wave))
        if end > idx:
            w = wave[: end - idx]
            sfx_bus[idx:end, 0] += w * (1.0 - pan)
            sfx_bus[idx:end, 1] += w * (1.0 + pan)

    master = bgm_bus + sfx_bus + voice_bus[:, None]
    tail_n = min(int(0.4 * HZ), total_samples)
    master[-tail_n:] *= np.linspace(1.0, 0.0, tail_n, dtype=np.float32)[:, None]
    if float(np.max(np.abs(master)) + 1e-9) > 0.85:
        master = np.tanh(master * 0.95) * 0.88
    pcm16 = np.clip(master * 32767.0, -32767, 32767).astype(np.int16)

    tmp_wav = ep_dir / "assets/audio/_master_tmp.wav"
    out_mp3 = ep_dir / "assets/audio/master.mp3"
    wav_write(str(tmp_wav), HZ, pcm16)
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(tmp_wav),
        "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "44100", "-ac", "2", str(out_mp3),
    ], check=True)
    tmp_wav.unlink(missing_ok=True)

    timeline = {
        "fps": FPS,
        "openFrames": round(open_sec * FPS),
        "endFrames": round(end_sec * FPS),
        "totalFrames": total_frames,
        "masterAudio": "current/audio/master.mp3",
        "scenes": scene_records,
    }
    (ep_dir / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    durs = [s["frames"] / FPS for s in scene_records]
    print(f"=== {args.ep} MASTER MIX DONE ===")
    print(f"scenes={len(scene_records)} total={total_frames/FPS:.2f}s ({total_frames} frames)")
    print(f"pacing: min={min(durs):.2f}s max={max(durs):.2f}s avg={sum(durs)/len(durs):.2f}s")
    print(f"Master MP3 -> {out_mp3} ({out_mp3.stat().st_size/1024/1024:.1f} MB)")


if __name__ == "__main__":
    main()
