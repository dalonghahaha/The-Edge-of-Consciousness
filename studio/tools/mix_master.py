"""全系列通用超级电影母带混音引擎 v3：
- 方案 A 22 秒《边界线 / 1% vs 99%》冷峻电影片头音轨（bgm_intro_edge + 真实心跳/玻璃裂纹/低频余韵 Foley）
- 30 轨真实好莱坞级 Foley 电影拟音采样引擎（studio/shared/sfx/*.mp3 优先，支持单镜多条 SFX 与场景时长铺底）
- 20 首全系列情绪原声 BGM 库连续交叉淡变 + RMS 人声闪避 + BGM 情绪呼吸（normal / swell / drop_out / silence）
- J-Cut 声画错位（audioLead）+ 负间隔抢话（pauseAfter < 0）+ 戏剧留白（pauseAfter > 0.5）
- 双世界持续立体声环境底噪床（reality 荒原风沙管道鸣 vs network 无菌白噪微鸣）
- 24+ 角色立体声站位（pan）+ 空间早期反射混响 + MiniMax 逐字时间戳字幕切分
- 透传 v3 引擎视觉利器（cutIn 一图两镜切景 / panelInset 漫画特写分格 / focusCue 光影聚焦）

用法：/Users/dengjialong/git/github/video-creation/.venv/bin/python studio/tools/mix_master.py --ep ep01-dawn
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
SFX_DIR = STUDIO / "shared/sfx"

FPS = 30
HZ = 44100
TRANSITION_PRE = {
    "fade_in": 0.42,
    "hard_cut": 0.14,
    "crossfade": 0.22,
    "glitch_cut": 0.20,
    "white_flash": 0.26,
    "dip_black": 0.46,
}
TRANSITION_TAIL = {
    "smash_black": 0.85,
    "default": 0.30,
    "still": 0.48,
}
DEFAULT_LINE_GAP = 0.18
HUD_SPEAKERS = {"系统", "联邦中枢", "镜面讯息"}

# 真实 Foley 拟音映射表：(mp3文件名, 默认目标RMS增益, 默认最大截取时长秒, 是否铺底类环境音)
FOLEY_MAP: dict[str, tuple[str, float, float, bool]] = {
    "rain_window":        ("rain_window.mp3",        0.042, 16.0, True),
    "rain_ambient":       ("rain_ambient.mp3",       0.038, 16.0, True),
    "wind_desert":        ("wind_desert.mp3",        0.046, 7.5,  True),
    "wind_low":           ("wind_desert.mp3",        0.042, 6.5,  True),
    "wind_howl":          ("wind_howl.mp3",          0.055, 2.5,  False),
    "footsteps_hall":     ("footsteps_hall.mp3",     0.052, 4.5,  False),
    "footsteps_gravel":   ("footsteps_gravel.mp3",   0.048, 5.0,  False),
    "door_heavy":         ("door_heavy.mp3",         0.088, 2.6,  False),
    "heavy_gate":         ("door_heavy.mp3",         0.092, 2.6,  False),
    "door_click":         ("door_click.mp3",         0.068, 1.1,  False),
    "glass_shatter":      ("glass_shatter.mp3",      0.072, 2.4,  False),
    "glass_crack":        ("glass_crack.mp3",        0.078, 1.4,  False),
    "crowd_plaza":        ("crowd_plaza.mp3",        0.045, 14.0, True),
    "restaurant_chatter": ("restaurant_chatter.mp3", 0.036, 16.0, True),
    "crowd_applause":     ("crowd_applause.mp3",     0.052, 8.0,  True),
    "heartbeat_slow":     ("heartbeat_slow.mp3",     0.062, 4.5,  False),
    "heartbeat_tense":    ("heartbeat_tense.mp3",    0.075, 2.2,  False),
    "scifi_ui_chime":     ("scifi_ui_chime.mp3",     0.052, 0.7,  False),
    "ui_chime":           ("scifi_ui_chime.mp3",     0.050, 0.7,  False),
    "scifi_glitch":       ("scifi_glitch.mp3",       0.072, 1.0,  False),
    "glitch_whoosh":      ("scifi_glitch.mp3",       0.070, 1.0,  False),
    "scifi_drone":        ("scifi_drone.mp3",        0.068, 2.2,  False),
    "drone_flyby":        ("scifi_drone.mp3",        0.072, 2.2,  False),
    "scifi_alarm":        ("scifi_alarm.mp3",        0.098, 2.6,  False),
    "red_alarm":          ("scifi_alarm.mp3",        0.105, 2.5,  False),
    "cine_boom":          ("cine_boom.mp3",          0.095, 1.4,  False),
    "chapter_pulse":      ("cine_boom.mp3",          0.082, 1.4,  False),
    "cine_whoosh":        ("cine_whoosh.mp3",        0.062, 2.2,  False),
    "cine_riser":         ("cine_riser.mp3",         0.065, 3.5,  False),
    "shower_water":       ("shower_water.mp3",       0.040, 12.0, True),
    "shower_steam":       ("shower_water.mp3",       0.038, 10.0, True),
    "water_drip":         ("water_drip.mp3",         0.042, 14.0, True),
    "ui_deny_beep":       ("ui_deny_beep.mp3",       0.056, 1.0,  False),
    "ui_deny":            ("ui_deny_beep.mp3",       0.056, 1.0,  False),
    "keyboard_type":      ("keyboard_type.mp3",      0.050, 2.8,  False),
    "tape_click":         ("tape_click.mp3",         0.072, 0.5,  False),
    "electric_spark":     ("electric_spark.mp3",     0.065, 1.8,  False),
    "electric_buzz":      ("electric_spark.mp3",     0.062, 1.6,  False),
    "metal_clank":        ("metal_clank.mp3",        0.074, 1.1,  False),
}

_AUDIO_CACHE: dict[Path, np.ndarray] = {}


def decode_stereo(path: Path) -> np.ndarray:
    if path not in _AUDIO_CACHE:
        raw = subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", str(path),
            "-ac", "2", "-ar", str(HZ), "-f", "f32le", "-",
        ])
        _AUDIO_CACHE[path] = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
    return _AUDIO_CACHE[path]


def load_pcm_stereo(path: Path, offset_sec: float, dur_sec: float) -> np.ndarray:
    """一次性解码整首音频到内存，通过平滑交叉淡变循环截取任意偏置与时长（零接缝爆音）。"""
    full = decode_stereo(path)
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


def apply_stereo_space(mono: np.ndarray, pan: float, world: str, is_filtered: bool) -> np.ndarray:
    """将单声道人声嵌入立体声场：微弱声像偏置 + 真实空间早期反射。"""
    n = len(mono)
    out = np.zeros((n + int(0.06 * HZ), 2), dtype=np.float32)
    ang = (pan + 1.0) * (math.pi / 4.0)
    gl, gr = math.cos(ang), math.sin(ang)
    out[:n, 0] += mono * gl
    out[:n, 1] += mono * gr

    if not is_filtered:
        if world == "network":
            d1, d2 = int(0.018 * HZ), int(0.036 * HZ)
            g1, g2 = 0.085, 0.048
        else:
            d1, d2 = int(0.011 * HZ), int(0.023 * HZ)
            g1, g2 = 0.065, 0.035
        out[d1 : d1 + n, 0] += mono * (gr * g1)
        out[d1 : d1 + n, 1] += mono * (gl * g1)
        out[d2 : d2 + n, 0] += mono * (gl * g2)
        out[d2 : d2 + n, 1] += mono * (gr * g2)
    return out


def load_foley_sfx(kind: str, max_dur: float | None = None, gain_override: float | None = None) -> tuple[np.ndarray, float] | None:
    """优先加载真实录音 Foley 立体声采样，自动按需裁切并施加平滑淡入淡出。"""
    if kind not in FOLEY_MAP:
        return None
    fname, def_gain, def_max_dur, is_bed = FOLEY_MAP[kind]
    p = SFX_DIR / fname
    if not p.is_file():
        return None
    dur_limit = max_dur if max_dur is not None else def_max_dur
    full = decode_stereo(p)
    if is_bed and len(full) < int(dur_limit * HZ):
        pcm = load_pcm_stereo(p, 0.0, dur_limit)
    else:
        n_take = min(len(full), int(round(dur_limit * HZ)))
        pcm = full[:n_take].copy()
    if len(pcm) < 100:
        return None

    # 平滑淡入淡出避免硬切爆音
    n_seg = len(pcm)
    fi = min(int((0.45 if is_bed else 0.025) * HZ), n_seg // 3)
    fo = min(int((0.85 if is_bed else 0.16) * HZ), n_seg // 2)
    if fi > 1:
        pcm[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)[:, None]
    if fo > 1:
        pcm[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)[:, None]
    return pcm, (gain_override if gain_override is not None else def_gain)


def synth_sfx_fallback(kind: str, rng: np.random.Generator) -> tuple[np.ndarray, float] | None:
    """少量纯科幻特效（如白光校准、镜面脉冲、神经光针）的克制合成兜底。"""
    def noise(sec: float, smooth: float = 4.0) -> np.ndarray:
        x = rng.normal(size=int(sec * HZ)).astype(np.float32)
        return blur(x, smooth) if smooth > 0 else x

    if kind == "white_chime":
        t = np.arange(int(1.2 * HZ), dtype=np.float32) / HZ
        w = (np.sin(2 * np.pi * 528 * t) + 0.35 * np.sin(2 * np.pi * 1056 * t)) * np.exp(-t * 3.2)
        return np.stack([w, w], axis=1).astype(np.float32), 0.056
    if kind == "white_wipe":
        t = np.arange(int(1.1 * HZ), dtype=np.float32) / HZ
        w = (np.sin(2 * np.pi * (1200 - 450 * t) * t) * 0.5 + noise(1.1, 8) * 0.4) * np.exp(-t * 2.8)
        return np.stack([w, w], axis=1).astype(np.float32), 0.060
    if kind == "sub_hum":
        t = np.arange(int(3.0 * HZ), dtype=np.float32) / HZ
        w = (np.sin(2 * np.pi * 48 * t) + 0.5 * np.sin(2 * np.pi * 96 * t) + 0.3 * noise(3.0, 35)) * np.sin(np.pi * t / 3.0)
        return np.stack([w, w], axis=1).astype(np.float32), 0.065
    if kind == "needle_zap":
        t = np.arange(int(0.32 * HZ), dtype=np.float32) / HZ
        w = (np.sin(2 * np.pi * (2400 - 1800 * t / 0.32) * t) + 0.5 * noise(0.32, 1.0)) * np.exp(-t * 14)
        return np.stack([w, w], axis=1).astype(np.float32), 0.072
    if kind == "emp_burst":
        t = np.arange(int(1.2 * HZ), dtype=np.float32) / HZ
        boom = np.sin(2 * np.pi * (110 * np.exp(-t * 4.5) + 32) * t) * np.exp(-t * 3.0)
        w = boom + noise(1.2, 1.2) * np.exp(-t * 4.2) * 0.75
        return np.stack([w, w], axis=1).astype(np.float32), 0.105
    if kind == "mirror_pulse":
        t = np.arange(int(0.8 * HZ), dtype=np.float32) / HZ
        w = (np.sin(2 * np.pi * 640 * t) * 0.4 + np.sin(2 * np.pi * 960 * t) * 0.25) * np.exp(-t * 4.5)
        return np.stack([w, w], axis=1).astype(np.float32), 0.052
    if kind == "green_unlock":
        t = np.arange(int(0.55 * HZ), dtype=np.float32) / HZ
        w = (np.sin(2 * np.pi * 520 * t) * (t < 0.14) + np.sin(2 * np.pi * 780 * t) * (t >= 0.14)) * np.exp(-t * 5.0)
        return np.stack([w, w], axis=1).astype(np.float32), 0.070
    return None


def build_intro_audio_edge(intro_sec: float, rng: np.random.Generator) -> np.ndarray:
    """方案 A 22 秒《边界线》冷峻哲学片头音轨：孤冷钢琴 + 大提琴渐强 + 3 处克制真实 Foley（心跳 / 玻璃裂纹 / 低频余韵）。"""
    n = int(round(intro_sec * HZ))
    bus = np.zeros((n, 2), dtype=np.float32)

    intro_bgm = BGM_DIR / "bgm_intro_edge.mp3"
    if not intro_bgm.is_file():
        intro_bgm = BGM_DIR / "bgm_memory_fracture.mp3"

    full = decode_stereo(intro_bgm)
    win = n
    # 扫描最符合“前静谧 -> 中段大提琴爬升 -> 16-20s 凝重高潮”的 22 秒黄金段
    best_off = 6.0
    if len(full) > win + int(12 * HZ):
        best_score = -1e9
        for sec in range(4, int(len(full) / HZ) - int(intro_sec) - 6, 2):
            s0 = sec * HZ
            seg = full[s0 : s0 + win]
            e1 = rms(seg[: int(win * 0.35)])
            e2 = rms(seg[int(win * 0.35) : int(win * 0.72)])
            e3 = rms(seg[int(win * 0.72) :])
            # 偏好层次递增：e3 > e2 > e1 且起点清晰不静音
            score = e3 * 1.45 + e2 * 0.9 - abs(e1 - 0.045) * 1.2 + (0.04 if e3 > e1 * 1.15 else 0.0)
            if score > best_score:
                best_score = score
                best_off = float(sec)

    music = load_pcm_stereo(intro_bgm, best_off, intro_sec)
    mr = rms(music)
    if mr > 1e-4:
        music *= 0.118 / mr

    # 克制优雅的动态包络：0-1.2s 轻拂入场 -> 1.2-15.0s 缓慢张力蓄势 -> 15.0-19.8s 沉静释放 -> 19.8-22.0s 丝滑落黑
    t_arr = np.arange(n, dtype=np.float32) / HZ
    s_scale = intro_sec / 22.0
    t_in, t_swell, t_out = 1.2 * s_scale, 15.0 * s_scale, 19.6 * s_scale
    env = np.ones(n, dtype=np.float32)
    env = np.where(t_arr < t_in, 0.35 + 0.45 * (t_arr / max(0.1, t_in)), env)
    env = np.where((t_arr >= t_in) & (t_arr < t_swell), 0.80 + 0.25 * ((t_arr - t_in) / max(0.1, t_swell - t_in)), env)
    env = np.where((t_arr >= t_swell) & (t_arr < t_out), 1.08, env)
    env = np.where(
        t_arr >= t_out,
        1.08 * np.cos(np.clip((t_arr - t_out) / max(0.1, intro_sec - t_out), 0, 1) * (math.pi / 2)),
        env,
    )
    bus += music * env[:, None]

    def place_stereo(st_sec: float, pcm: np.ndarray, gain: float):
        r = rms(pcm)
        if r > 1e-6:
            pcm = pcm * (gain / r)
        idx = int(round(st_sec * HZ))
        end = min(n, idx + len(pcm))
        if end > idx:
            bus[idx:end] += pcm[: end - idx]

    # 1. 0.15s 极轻心跳低频
    hb = load_foley_sfx("heartbeat_slow", max_dur=2.4, gain_override=0.048)
    if hb:
        place_stereo(0.15, hb[0], hb[1])

    # 2. 15.06s（帧 452）边界玻璃裂纹与轻碎
    gc = load_foley_sfx("glass_crack", max_dur=1.4, gain_override=0.088)
    if gc:
        place_stereo(15.06 * s_scale, gc[0], gc[1])
    gs = load_foley_sfx("glass_shatter", max_dur=1.8, gain_override=0.045)
    if gs:
        place_stereo(15.22 * s_scale, gs[0], gs[1])

    # 3. 17.05s（帧 512）《意识的边疆》主标题定格深沉低频余韵
    cb = load_foley_sfx("cine_boom", max_dur=1.4, gain_override=0.095)
    if cb:
        place_stereo(17.05 * s_scale, cb[0], cb[1])

    return bus


def build_world_ambience(total_samples: int, scene_records: list[dict], rng: np.random.Generator) -> np.ndarray:
    """双世界持续立体声环境底噪床：reality 优先混合真实风沙底噪，network 用临床无菌空气声。"""
    bus = np.zeros((total_samples, 2), dtype=np.float32)
    if not scene_records:
        return bus

    tile_n = int(12.0 * HZ)
    t = np.arange(tile_n, dtype=np.float32) / HZ

    wind_file = SFX_DIR / "wind_desert.mp3"
    if wind_file.is_file():
        real_wind = load_pcm_stereo(wind_file, 0.0, 12.0)
        hum = 0.05 * np.sin(2 * np.pi * 56.0 * t)[:, None]
        reality_tile = real_wind * 0.72 + hum
    else:
        r_l = blur(rng.normal(size=tile_n).astype(np.float32), 26.0)
        r_r = blur(rng.normal(size=tile_n).astype(np.float32), 28.0)
        hum = 0.08 * np.sin(2 * np.pi * 56.0 * t)
        reality_tile = np.stack([r_l + hum, r_r + hum], axis=1)
    reality_tile *= 0.0125 / max(1e-6, rms(reality_tile))

    raw_nl = rng.normal(size=tile_n).astype(np.float32)
    raw_nr = rng.normal(size=tile_n).astype(np.float32)
    hp_l = raw_nl - blur(raw_nl, 6.0)
    hp_r = raw_nr - blur(raw_nr, 6.0)
    net_tone = 0.028 * np.sin(2 * np.pi * 440.0 * t) + 0.016 * np.sin(2 * np.pi * 880.0 * t)
    network_tile = np.stack([hp_l * 0.45 + net_tone, hp_r * 0.45 + net_tone], axis=1)
    network_tile *= 0.0080 / max(1e-6, rms(network_tile))

    def fill_tiled(tile: np.ndarray, n_need: int, phase_off: int) -> np.ndarray:
        idx = (np.arange(n_need) + phase_off) % len(tile)
        return tile[idx]

    xf = int(0.28 * HZ)
    for sc in scene_records:
        s0 = int(round((sc["startFrame"] / FPS) * HZ))
        s1 = min(total_samples, int(round(((sc["startFrame"] + sc["frames"]) / FPS) * HZ)))
        if s1 <= s0:
            continue
        length = s1 - s0
        tile = network_tile if sc["world"] == "network" else reality_tile
        seg = fill_tiled(tile, length, s0)
        env = np.ones(length, dtype=np.float32)
        k = min(xf, length // 2)
        if k > 1:
            env[:k] *= np.linspace(0.0, 1.0, k, dtype=np.float32)
            env[-k:] *= np.linspace(1.0, 0.0, k, dtype=np.float32)
        bus[s0:s1] += seg * env[:, None]

    return bus


def split_to_sub_clauses(text: str, words: list[dict], line_start: float, line_dur: float, speaker: str) -> list[dict]:
    # 清除 MiniMax 句内停顿标签 <#0.5#> 以便字幕干净展示
    clean = re.sub(r"<#[\d.]+#>", "", text).strip()
    is_hud = speaker in HUD_SPEAKERS
    if len(clean) <= 22 or not words:
        return [{
            "speaker": speaker,
            "text": clean.rstrip("。"),
            "start": round(line_start, 3),
            "end": round(line_start + line_dur, 3),
            "hud": is_hud,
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
        tok = re.sub(r"<#[\d.]+#>", "", str(w.get("text", "")))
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
            "hud": is_hud,
        })

    for i in range(len(clauses) - 1):
        if clauses[i]["end"] > clauses[i + 1]["start"]:
            mid = round((clauses[i]["end"] + clauses[i + 1]["start"]) / 2, 3)
            clauses[i]["end"] = mid
            clauses[i + 1]["start"] = mid
    return clauses


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True, help="分集目录名，如 ep01-dawn")
    args = ap.parse_args()

    ep_dir = STUDIO / "episodes" / args.ep
    meta = json.loads((ep_dir / "meta.json").read_text(encoding="utf-8"))
    manifest = json.loads((ep_dir / "assets/audio/manifest.json").read_text(encoding="utf-8"))

    use_intro = bool(meta.get("seriesIntro", True))
    intro_sec = float(meta.get("introSec", 22.0)) if use_intro else 0.0
    open_sec = float(meta.get("openSec", 3.5))
    end_sec = float(meta.get("endSec", 5.0))
    default_bgm = meta.get("defaultBgm", "bgm_wasteland_dawn")

    cursor = intro_sec + open_sec
    last_voice_end = cursor
    scene_records = []
    voice_placements = []
    sfx_placements = []
    bgm_runs = []
    bgm_mode_spans = []

    for sc in manifest:
        tr_in = sc.get("transitionIn", "hard_cut")
        tr_out = sc.get("transitionOut", None)
        ch_card = sc.get("chapterCard")
        ch_frames = int(ch_card.get("frames", 48)) if ch_card else 0
        ch_sec = ch_frames / FPS

        pre = TRANSITION_PRE.get(tr_in, 0.16)
        tail = TRANSITION_TAIL["smash_black"] if tr_out == "smash_black" else (
            TRANSITION_TAIL["still"] if sc.get("still") else TRANSITION_TAIL["default"]
        )

        req_lead = float(sc.get("audioLead", 0.0)) if not ch_card else 0.0
        sc_start = cursor
        safe_earliest = max(intro_sec + open_sec, last_voice_end + 0.14)
        actual_lead = 0.0
        if req_lead > 0.01 and sc_start - req_lead >= safe_earliest:
            actual_lead = req_lead
        elif req_lead > 0.01 and sc_start > safe_earliest:
            actual_lead = min(req_lead, sc_start - safe_earliest)

        if ch_card:
            sfx_placements.append((sc_start + 0.08, "chapter_pulse", None, None))

        t_local = ch_sec + pre - actual_lead
        sub_clauses = []

        speakers_in_shot = []
        for le in sc["lineEntries"]:
            if le["speaker"] != "旁白" and le["speaker"] not in speakers_in_shot:
                speakers_in_shot.append(le["speaker"])

        raw_lines = sc.get("lines", [])
        max_local_end = ch_sec + pre
        for idx_l, le in enumerate(sc["lineEntries"]):
            raw_l = raw_lines[idx_l] if idx_l < len(raw_lines) else {}
            words_path = ep_dir / le["wordsFile"]
            words = json.loads(words_path.read_text(encoding="utf-8")) if words_path.is_file() else []

            if "pan" in raw_l:
                pan = float(raw_l["pan"])
            elif le["speaker"] == "旁白" or len(speakers_in_shot) <= 1:
                pan = 0.0
            else:
                pos_i = speakers_in_shot.index(le["speaker"])
                pan = -0.16 if pos_i % 2 == 0 else 0.16

            vol_mult = float(raw_l.get("gain", 1.0))
            if raw_l.get("emotion") == "whisper" and "gain" not in raw_l:
                vol_mult = 0.84

            abs_st = sc_start + t_local
            voice_placements.append((abs_st, ep_dir / le["wav"], le["speaker"], pan, sc["world"], bool(le.get("filter")), vol_mult))
            last_voice_end = max(last_voice_end, abs_st + le["dur"])
            max_local_end = max(max_local_end, t_local + le["dur"])

            sub_start_local = max(0.0, t_local)
            sub_dur = max(0.4, (t_local + le["dur"]) - sub_start_local)
            new_clauses = split_to_sub_clauses(le["text"], words, sub_start_local, sub_dur, le["speaker"])
            # 若本句启用了负间隔抢话，优雅截断上一句字幕末尾使其无缝衔接不重叠
            if sub_clauses and new_clauses and sub_clauses[-1]["end"] > new_clauses[0]["start"]:
                sub_clauses[-1]["end"] = new_clauses[0]["start"]
            sub_clauses.extend(new_clauses)

            # 支持负间隔抢话（如 pauseAfter: -0.22）与正戏剧留白（如 pauseAfter: 0.85）
            gap = float(raw_l.get("pauseAfter", DEFAULT_LINE_GAP))
            t_local = max(ch_sec + 0.05, t_local + le["dur"] + gap)

        if sc["lineEntries"]:
            last_raw = raw_lines[-1] if raw_lines else {}
            extra_tail = max(0.0, float(last_raw.get("pauseAfter", 0.0))) if "pauseAfter" in last_raw else 0.0
            end_point = max(max_local_end + extra_tail, t_local if "pauseAfter" in last_raw else max_local_end)
        else:
            end_point = ch_sec + pre

        sc_dur = max(3.2 + ch_sec, end_point + tail)
        sc_frames = math.ceil(sc_dur * FPS)
        sc_dur_aligned = sc_frames / FPS

        # 支持单条字符串 sfx 或多条数组 sfx
        raw_sfx = sc.get("sfx")
        if raw_sfx:
            sfx_items = raw_sfx if isinstance(raw_sfx, list) else [raw_sfx]
            for item in sfx_items:
                if isinstance(item, str):
                    kind, at_rel, dur_ov, gain_ov = item, None, None, None
                else:
                    kind = item["kind"]
                    at_rel = item.get("at")
                    dur_ov = item.get("dur")
                    gain_ov = item.get("gain")
                if at_rel is not None:
                    sfx_t = sc_start + ch_sec + float(at_rel)
                elif kind in ("red_alarm", "scifi_alarm"):
                    sfx_t = sc_start + max(0.3, sc_dur_aligned - 2.3)
                else:
                    sfx_t = sc_start + ch_sec + (0.04 if tr_in in ("glitch_cut", "white_flash") else 0.18)
                # 环境铺底类 Foley 自动贴合当前镜头时长
                if dur_ov is None and kind in FOLEY_MAP and FOLEY_MAP[kind][3]:
                    dur_ov = max(2.0, sc_dur_aligned - ch_sec - 0.1)
                sfx_placements.append((sfx_t, kind, dur_ov, gain_ov))

        bgm_id = sc.get("bgm", default_bgm)
        if bgm_runs and bgm_runs[-1]["track"] == bgm_id:
            bgm_runs[-1]["end"] = sc_start + sc_dur_aligned
        else:
            bgm_runs.append({"track": bgm_id, "start": sc_start, "end": sc_start + sc_dur_aligned})

        bgm_mode = sc.get("bgmMode", "normal")
        if bgm_mode != "normal":
            bgm_mode_spans.append((sc_start, sc_start + sc_dur_aligned, bgm_mode))

        scene_records.append({
            "id": sc["id"],
            "image": sc["image"],
            "world": sc["world"],
            "transitionIn": tr_in,
            "transitionOut": tr_out or "none",
            "locationTag": sc.get("locationTag") or "",
            "fx": sc.get("fx") or "none",
            "still": bool(sc.get("still")),
            "cam": sc.get("cam") or None,
            "cutIn": sc.get("cutIn") or None,
            "panelInset": sc.get("panelInset") or None,
            "focusCue": sc.get("focusCue") or None,
            "chapterCard": ch_card or None,
            "heroQuote": bool(sc.get("heroQuote")),
            "startFrame": round(sc_start * FPS),
            "frames": sc_frames,
            "clauses": [
                {
                    "speaker": c["speaker"],
                    "text": c["text"],
                    "startFrame": round(c["start"] * FPS),
                    "endFrame": round(c["end"] * FPS),
                    "hud": bool(c.get("hud")),
                }
                for c in sub_clauses
            ],
        })
        cursor = sc_start + sc_dur_aligned

    total_sec = cursor + end_sec
    total_frames = math.ceil(total_sec * FPS)
    total_samples = int(round((total_frames / FPS) * HZ))
    intro_samples = int(round(intro_sec * HZ))

    if bgm_runs:
        bgm_runs[0]["start"] = intro_sec
        bgm_runs[-1]["end"] = total_frames / FPS

    rng = np.random.default_rng(2157 + int(meta.get("episodeNumber", 1)))

    # 1. 立体声人声轨道
    voice_bus = np.zeros((total_samples, 2), dtype=np.float32)
    voice_mono_detect = np.zeros(total_samples, dtype=np.float32)
    target_rms = 0.145
    for st_sec, wav_path, speaker, pan, world, is_filtered, vol_mult in voice_placements:
        x = load_mono_wav(wav_path)
        r = rms(x)
        if r > 1e-4:
            sp_gain = (0.94 if speaker in ("旁白", "系统", "联邦中枢") else 1.03) * vol_mult
            x = x * min(3.2, (target_rms * sp_gain) / r)
        sp = apply_stereo_space(x, pan, world, is_filtered)
        idx = int(round(st_sec * HZ))
        end = min(total_samples, idx + len(sp))
        if end > idx:
            voice_bus[idx:end] += sp[: end - idx]
        end_m = min(total_samples, idx + len(x))
        if end_m > idx:
            voice_mono_detect[idx:end_m] += x[: end_m - idx]

    # 2. RMS 人声闪避包络 + BGM 情绪模式包络
    step = HZ // 20
    pad_len = (-len(voice_mono_detect)) % step
    frames_rms = np.sqrt(np.mean(np.pad(voice_mono_detect, (0, pad_len)).reshape(-1, step) ** 2, axis=1))
    speech_env = blur(np.clip(frames_rms / 0.075, 0.0, 1.0), sigma=6.5)
    duck_coarse = 1.00 - 0.56 * speech_env

    mode_coarse = np.ones_like(duck_coarse)
    for st_s, ed_s, mode in bgm_mode_spans:
        i0 = max(0, int(round(st_s * 20)))
        i1 = min(len(mode_coarse), int(round(ed_s * 20)))
        if mode == "swell":
            mode_coarse[i0:i1] = 1.32
        elif mode == "drop_out":
            mode_coarse[i0:i1] = 0.09
        elif mode == "silence":
            mode_coarse[i0:i1] = 0.0
    mode_coarse = blur(mode_coarse, sigma=4.0)

    combined_coarse = duck_coarse * mode_coarse
    duck_full = np.interp(
        np.arange(total_samples, dtype=np.float32) / step,
        np.arange(len(combined_coarse), dtype=np.float32),
        combined_coarse,
    ).astype(np.float32)

    # 3. 正片 20 曲库连续交叉淡变 BGM 轨道
    bgm_bus = np.zeros((total_samples, 2), dtype=np.float32)
    track_offsets: dict[str, float] = {}
    xfade = 1.6
    for ri, run in enumerate(bgm_runs):
        track = run["track"]
        bgm_path = BGM_DIR / f"{track}.mp3"
        if not bgm_path.is_file():
            bgm_path = BGM_DIR / f"{default_bgm}.mp3"
        seg_start = max(intro_sec, run["start"] - (xfade * 0.5 if ri > 0 else 0.0))
        seg_end = min(total_frames / FPS, run["end"] + (xfade * 0.5 if ri < len(bgm_runs) - 1 else 0.0))
        seg_dur = seg_end - seg_start
        if seg_dur <= 0.05:
            continue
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

    # 4. 方案 A 22 秒《边界线》冷峻电影片头音轨
    intro_bus = np.zeros((total_samples, 2), dtype=np.float32)
    if intro_samples > 0:
        intro_wave = build_intro_audio_edge(intro_sec, rng)
        n_in = min(total_samples, len(intro_wave))
        intro_bus[:n_in] = intro_wave[:n_in]

    # 5. 双世界持续立体声环境底噪床
    ambience_bus = build_world_ambience(total_samples, scene_records, rng)

    # 6. 真实 Foley 拟音 SFX 轨道（优先真实采样，少量科幻音合成兜底）
    sfx_bus = np.zeros((total_samples, 2), dtype=np.float32)
    foley_hits = 0
    for st_sec, kind, dur_ov, gain_ov in sfx_placements:
        res = load_foley_sfx(kind, max_dur=dur_ov, gain_override=gain_ov)
        if res is not None:
            foley_hits += 1
        else:
            res = synth_sfx_fallback(kind, rng)
        if res is None:
            continue
        wave, gain = res
        r = rms(wave)
        if r > 1e-5:
            wave = wave * (gain / r)
        # 限制短瞬态拟音峰值，防止高波峰因子敲击声顶爆母带
        sfx_peak = float(np.max(np.abs(wave)) + 1e-9)
        if sfx_peak > 0.36:
            wave = wave * (0.36 / sfx_peak)
        idx = int(round(st_sec * HZ))
        end = min(total_samples, idx + len(wave))
        if end > idx:
            sfx_bus[idx:end] += wave[: end - idx]

    master = intro_bus + bgm_bus + ambience_bus + sfx_bus + voice_bus
    tail_n = min(int(0.4 * HZ), total_samples)
    master[-tail_n:] *= np.linspace(1.0, 0.0, tail_n, dtype=np.float32)[:, None]
    peak_m = float(np.max(np.abs(master)) + 1e-9)
    if peak_m > 0.80:
        master = np.tanh(master * 0.92) * 0.83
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
        "introFrames": round(intro_sec * FPS),
        "openFrames": round(open_sec * FPS),
        "endFrames": round(end_sec * FPS),
        "totalFrames": total_frames,
        "masterAudio": "current/audio/master.mp3",
        "scenes": scene_records,
    }
    (ep_dir / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    durs = [s["frames"] / FPS for s in scene_records]
    used_bgms = sorted({r["track"] for r in bgm_runs})
    print(f"=== {args.ep} MASTER MIX v3 DONE ===")
    print(f"intro={intro_sec:.1f}s scenes={len(scene_records)} total={total_frames/FPS:.2f}s ({total_frames} frames)")
    print(f"pacing: min={min(durs):.2f}s max={max(durs):.2f}s avg={sum(durs)/len(durs):.2f}s")
    print(f"BGM tracks used ({len(used_bgms)}): {used_bgms} | Foley real SFX hits: {foley_hits}/{len(sfx_placements)}")
    print(f"Master MP3 -> {out_mp3} ({out_mp3.stat().st_size/1024/1024:.1f} MB)")


if __name__ == "__main__":
    main()
