"""全系列通用超级母带混音引擎 v2：
- 12 秒漫威式片头动画专属帧级踩点音轨（Lyria 3.5 主题曲最高能段 + 心跳/光刃/12拍翻页快门/Riser/泰坦Boom）
- J-Cut / L-Cut 声画错位剪辑（audioLead）与逐句戏剧留白（pauseAfter）
- 三幕呼吸章节卡低频转场脉冲（chapterCard）
- 双世界持续立体声环境底噪床（reality 荒原风沙管道嗡鸣 vs network 无菌白噪高频微鸣，切世界瞬间无缝翻转）
- BGM 情绪曲线控制（bgmMode: normal / swell / drop_out / silence）+ RMS 智能人声闪避
- 24 角色立体声站位（pan）+ 空间早期反射混响 + 拟音 SFX + MiniMax 逐字时间戳字幕切分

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
    "dip_black": 0.50,
}
TRANSITION_TAIL = {
    "smash_black": 0.90,
    "default": 0.34,
    "still": 0.50,
}
DEFAULT_LINE_GAP = 0.20
HUD_SPEAKERS = {"系统", "联邦中枢", "镜面讯息"}

_BGM_CACHE: dict[Path, np.ndarray] = {}


def decode_stereo(path: Path) -> np.ndarray:
    if path not in _BGM_CACHE:
        raw = subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", str(path),
            "-ac", "2", "-ar", str(HZ), "-f", "f32le", "-",
        ])
        _BGM_CACHE[path] = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
    return _BGM_CACHE[path]


def load_pcm_stereo(path: Path, offset_sec: float, dur_sec: float) -> np.ndarray:
    """一次性解码整首 BGM 到内存，再通过平滑交叉淡变循环截取任意偏置与时长（零接缝爆音）。"""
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
    # 恒功率微偏置
    ang = (pan + 1.0) * (math.pi / 4.0)
    gl, gr = math.cos(ang), math.sin(ang)
    out[:n, 0] += mono * gl
    out[:n, 1] += mono * gr

    if not is_filtered:
        # 极克制的空间早期反射（避免干贴脑门，同时绝不浑浊）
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


def build_intro_audio(intro_sec: float, rng: np.random.Generator) -> np.ndarray:
    """合成 30 秒漫威影业级片头专属音轨：Lyria 3.5 最强渐强高潮 30 秒段 + 五幕帧级精准拟音踩点。"""
    n = int(round(intro_sec * HZ))
    bus = np.zeros((n, 2), dtype=np.float32)

    intro_bgm = BGM_DIR / "bgm_series_intro.mp3"
    if not intro_bgm.is_file():
        intro_bgm = BGM_DIR / "bgm_terminator_pulse.mp3"

    full = decode_stereo(intro_bgm)
    win = n
    # 扫描最贴合“蓄势 -> 爬升 -> 后段 23s 核爆高潮”的 30 秒黄金交响段
    best_off = 12.0
    if len(full) > win + int(16 * HZ):
        best_e = -1.0
        for sec in range(6, int(len(full) / HZ) - int(intro_sec) - 6, 3):
            s0 = sec * HZ
            seg = full[s0 : s0 + win]
            e_early = rms(seg[: int(win * 0.45)])
            e_mid = rms(seg[int(win * 0.45) : int(win * 0.75)])
            e_climax = rms(seg[int(win * 0.75) :])
            score = e_climax * 1.6 + e_mid * 1.1 + e_early * 0.5
            if score > best_e:
                best_e = score
                best_off = float(sec)

    music = load_pcm_stereo(intro_bgm, best_off, intro_sec)
    mr = rms(music)
    if mr > 1e-4:
        music *= 0.142 / mr

    # 30 秒交响动态塑形：0-1.5s 脉冲蓄势 -> 1.5-12.5s 翻页渐强 -> 12.5-23.1s 英雄群像重燃 -> 23.1-28.5s 王者全开 -> 28.5-30s 宏大余韵收尾
    t_arr = np.arange(n, dtype=np.float32) / HZ
    s_scale = intro_sec / 30.0
    t1, t2, t3, t4 = 1.5 * s_scale, 12.5 * s_scale, 23.1 * s_scale, 28.2 * s_scale
    env = np.ones(n, dtype=np.float32)
    env = np.where(t_arr < 0.35, t_arr / 0.35 * 0.32, env)
    env = np.where((t_arr >= 0.35) & (t_arr < t1), 0.32 + 0.24 * ((t_arr - 0.35) / max(0.1, t1 - 0.35)), env)
    env = np.where((t_arr >= t1) & (t_arr < t2), 0.56 + 0.28 * ((t_arr - t1) / max(0.1, t2 - t1)), env)
    env = np.where((t_arr >= t2) & (t_arr < t3), 0.84 + 0.22 * ((t_arr - t2) / max(0.1, t3 - t2)), env)
    env = np.where((t_arr >= t3) & (t_arr < t4), 1.14, env)
    env = np.where(
        t_arr >= t4,
        1.14 * np.cos(np.clip((t_arr - t4) / max(0.1, intro_sec - t4), 0, 1) * (math.pi / 2)),
        env,
    )
    bus += music * env[:, None]

    def add_mono(st_sec: float, wave: np.ndarray, gain: float, pan: float = 0.0):
        r = rms(wave)
        if r > 1e-6:
            wave = wave * (gain / r)
        idx = int(round(st_sec * HZ))
        end = min(n, idx + len(wave))
        if end > idx:
            w = wave[: end - idx]
            bus[idx:end, 0] += w * (1.0 - pan)
            bus[idx:end, 1] += w * (1.0 + pan)

    def noise(sec: float, smooth: float = 2.0) -> np.ndarray:
        x = rng.normal(size=int(sec * HZ)).astype(np.float32)
        return blur(x, smooth) if smooth > 0 else x

    # Act 1: 0.10s 心电双脉冲 + 1.35s 光刃破幕 + 3.0s 世界切换低频脉冲
    t = np.arange(int(0.32 * HZ), dtype=np.float32) / HZ
    beep = (np.sin(2 * np.pi * 1180 * t) + 0.4 * np.sin(2 * np.pi * 590 * t)) * np.exp(-t * 14)
    add_mono(0.10, beep, 0.072)
    add_mono(0.75, beep, 0.068)

    t = np.arange(int(0.55 * HZ), dtype=np.float32) / HZ
    blade = np.sin(2 * np.pi * (120 + 1850 * (t / 0.55) ** 1.8) * t) * 0.45 + noise(0.55, 1.2)
    add_mono(1.30, blade * np.sin(np.pi * t / 0.55) ** 1.2, 0.120)

    t = np.arange(int(0.65 * HZ), dtype=np.float32) / HZ
    world_hit = np.sin(2 * np.pi * (88 * np.exp(-t * 6.0) + 38) * t) * np.exp(-t * 3.8) + noise(0.65, 2.2) * np.exp(-t * 6.0) * 0.4
    add_mono(3.00, world_hit, 0.115)

    # Act 2: 16 拍漫威式翻页快门 + 低频撞击（精确对齐 SeriesIntro.tsx 的 MONTAGE_BEATS 帧号）
    montage_frames = [135, 153, 171, 189, 207, 223, 239, 255, 271, 285, 299, 313, 327, 339, 351, 363]
    for bi, bf in enumerate(montage_frames):
        st = bf / FPS
        t = np.arange(int(0.15 * HZ), dtype=np.float32) / HZ
        click = noise(0.15, 0.65) * np.exp(-t * 36) + np.sin(2 * np.pi * (98 * np.exp(-t * 15) + 38) * t) * np.exp(-t * 17) * 0.85
        pan = -0.24 if bi % 2 == 0 else 0.24
        add_mono(st, click, 0.080 + bi * 0.003, pan=pan)

    # Act 3: 6 位核心角色“漫威英雄登场”重金属 Whoosh-Hit 撞击（帧 375..550）
    hero_frames = [375, 410, 445, 480, 515, 550]
    for hi, hf in enumerate(hero_frames):
        st = hf / FPS
        t = np.arange(int(0.48 * HZ), dtype=np.float32) / HZ
        hit = (
            np.sin(2 * np.pi * (115 * np.exp(-t * 7.5) + 42) * t) * np.exp(-t * 4.5)
            + np.sin(2 * np.pi * 620 * t) * np.exp(-t * 22) * 0.35
            + noise(0.48, 1.4) * np.exp(-t * 8.5) * 0.65
        )
        add_mono(st, hit, 0.125, pan=-0.18 if hi % 2 == 0 else 0.18)

    # Act 4A: 6 拍 10 帧极速冲刺连切（帧 585..635）
    sprint_frames = [585, 595, 605, 615, 625, 635]
    for si, sf in enumerate(sprint_frames):
        st = sf / FPS
        t = np.arange(int(0.12 * HZ), dtype=np.float32) / HZ
        snap = noise(0.12, 0.5) * np.exp(-t * 42) + np.sin(2 * np.pi * (120 + si * 24) * t) * np.exp(-t * 24) * 0.7
        add_mono(st, snap, 0.098 + si * 0.006, pan=-0.28 if si % 2 == 0 else 0.28)

    # Act 4B: 21.50s -> 23.13s 坍缩终极蓄力 Riser
    t = np.arange(int(1.63 * HZ), dtype=np.float32) / HZ
    f_sweep = 85 + 1650 * (t / 1.63) ** 2.6
    riser = (np.sin(2 * np.pi * np.cumsum(f_sweep) / HZ) * 0.44 + noise(1.63, 2.0) * 0.80) * (t / 1.63) ** 1.8
    add_mono(21.50, riser, 0.118)

    # 23.13s（帧 694）意识裂缝核爆：泰坦级 Sub-Bass Boom + 晶体神经碎裂
    t = np.arange(int(2.8 * HZ), dtype=np.float32) / HZ
    boom = np.sin(2 * np.pi * (108 * np.exp(-t * 4.8) + 33) * t) * np.exp(-t * 1.6)
    crackle = noise(2.8, 0.9) * np.exp(-t * 4.8) * 0.65
    shimmer = (np.sin(2 * np.pi * 1320 * t) + 0.5 * np.sin(2 * np.pi * 1980 * t)) * np.exp(-t * 2.8) * 0.24
    add_mono(23.13, boom + crackle + shimmer, 0.185)

    # Act 5: 25.0s 第二轮金属扫光微闪 + 29.15s 神经接入确认尾音
    t = np.arange(int(0.55 * HZ), dtype=np.float32) / HZ
    shing = (np.sin(2 * np.pi * (900 + 1100 * t) * t) * 0.3 + noise(0.55, 1.5) * 0.5) * np.sin(np.pi * t / 0.55)
    add_mono(24.50, shing, 0.048)

    t = np.arange(int(0.70 * HZ), dtype=np.float32) / HZ
    chime = (np.sin(2 * np.pi * 660 * t) + 0.5 * np.sin(2 * np.pi * 990 * t)) * np.exp(-t * 5.2)
    add_mono(29.15, chime, 0.058)

    return bus


def build_world_ambience(total_samples: int, scene_records: list[dict], rng: np.random.Generator) -> np.ndarray:
    """双世界持续立体声环境底噪床：reality（荒原风沙+地下管鸣）vs network（无菌临床白噪+微高频灯鸣）。"""
    bus = np.zeros((total_samples, 2), dtype=np.float32)
    if not scene_records:
        return bus

    # 生成 12 秒可循环立体声素材并拼铺（极快、低内存）
    tile_n = int(12.0 * HZ)
    t = np.arange(tile_n, dtype=np.float32) / HZ

    # Reality bed: 温和低频荒原风沙 + 56Hz 地底设施低鸣
    r_l = blur(rng.normal(size=tile_n).astype(np.float32), 26.0)
    r_r = blur(rng.normal(size=tile_n).astype(np.float32), 28.0)
    wind_mod = 0.72 + 0.28 * np.sin(2 * np.pi * t / 6.0)
    hum = 0.08 * np.sin(2 * np.pi * 56.0 * t) + 0.04 * np.sin(2 * np.pi * 112.0 * t)
    reality_tile = np.stack([r_l * wind_mod + hum, r_r * wind_mod + hum], axis=1)
    reality_tile *= 0.0135 / max(1e-6, rms(reality_tile))

    # Network bed: 高通细腻无菌空气声 + 极轻冷白荧光灯 880/1760Hz 微鸣
    raw_nl = rng.normal(size=tile_n).astype(np.float32)
    raw_nr = rng.normal(size=tile_n).astype(np.float32)
    hp_l = raw_nl - blur(raw_nl, 6.0)
    hp_r = raw_nr - blur(raw_nr, 6.0)
    net_tone = 0.035 * np.sin(2 * np.pi * 440.0 * t) + 0.02 * np.sin(2 * np.pi * 880.0 * t)
    network_tile = np.stack([hp_l * 0.5 + net_tone, hp_r * 0.5 + net_tone], axis=1)
    network_tile *= 0.0085 / max(1e-6, rms(network_tile))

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
    clean = text.strip()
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
            "hud": is_hud,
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

    if kind == "chapter_pulse":
        t = np.arange(int(1.4 * HZ), dtype=np.float32) / HZ
        sub = np.sin(2 * np.pi * (62 * np.exp(-t * 2.5) + 34) * t) * np.exp(-t * 2.2)
        air = noise(1.4, 14) * np.sin(np.pi * t / 1.4) * 0.25
        return (sub + air).astype(np.float32), 0.105
    if kind == "wind_low":
        t = np.arange(int(3.2 * HZ), dtype=np.float32) / HZ
        return (noise(3.2, 42) * np.sin(np.pi * t / 3.2) ** 1.5).astype(np.float32), 0.048
    if kind == "electric_buzz":
        t = np.arange(int(0.55 * HZ), dtype=np.float32) / HZ
        buzz = np.sin(2 * np.pi * 120 * t) + 0.5 * np.sin(2 * np.pi * 240 * t) + 0.9 * noise(0.55, 2)
        env = np.exp(-t * 5.5) * (0.4 + 0.6 * (np.sin(2 * np.pi * 28 * t) > 0))
        return (buzz * env).astype(np.float32), 0.068
    if kind == "heavy_gate":
        t = np.arange(int(2.2 * HZ), dtype=np.float32) / HZ
        rumble = np.sin(2 * np.pi * (42 + 12 * np.exp(-t * 1.2)) * t) + 1.4 * noise(2.2, 28)
        return (rumble * np.sin(np.pi * t / 2.2) ** 1.2).astype(np.float32), 0.090
    if kind == "metal_clank":
        t = np.arange(int(0.45 * HZ), dtype=np.float32) / HZ
        x = (np.sin(2 * np.pi * 310 * t) + 0.6 * np.sin(2 * np.pi * 745 * t) + 0.8 * noise(0.45, 1.5)) * np.exp(-t * 18)
        return x.astype(np.float32), 0.078
    if kind == "glitch_whoosh":
        t = np.arange(int(0.42 * HZ), dtype=np.float32) / HZ
        sweep = np.sin(2 * np.pi * (180 + 1600 * (t / 0.42) ** 2) * t) * 0.4 + noise(0.42, 1.2)
        return (sweep * np.sin(np.pi * t / 0.42) ** 1.4).astype(np.float32), 0.075
    if kind == "ui_chime":
        t = np.arange(int(0.65 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 880 * t) + 0.45 * np.sin(2 * np.pi * 1320 * t)) * np.exp(-t * 7.5)).astype(np.float32), 0.055
    if kind == "white_chime":
        t = np.arange(int(1.2 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 528 * t) + 0.35 * np.sin(2 * np.pi * 1056 * t)) * np.exp(-t * 3.2)).astype(np.float32), 0.062
    if kind == "white_wipe":
        t = np.arange(int(1.1 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * (1200 - 450 * t) * t) * 0.5 + noise(1.1, 8) * 0.4) * np.exp(-t * 2.8)).astype(np.float32), 0.068
    if kind == "sub_hum":
        t = np.arange(int(3.0 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 48 * t) + 0.5 * np.sin(2 * np.pi * 96 * t) + 0.3 * noise(3.0, 35)) * np.sin(np.pi * t / 3.0)).astype(np.float32), 0.072
    if kind == "drone_flyby":
        t = np.arange(int(2.0 * HZ), dtype=np.float32) / HZ
        f = 190 + 130 * np.sin(np.pi * t / 2.0)
        return ((np.sin(2 * np.pi * np.cumsum(f) / HZ) * 0.55 + noise(2.0, 6) * 0.9) * np.sin(np.pi * t / 2.0) ** 1.3).astype(np.float32), 0.082
    if kind == "tape_click":
        t = np.arange(int(0.35 * HZ), dtype=np.float32) / HZ
        return (noise(0.35, 0.8) * np.exp(-t * 45) + noise(0.35, 1.5) * 0.12).astype(np.float32), 0.082
    if kind == "ui_deny":
        t = np.arange(int(0.45 * HZ), dtype=np.float32) / HZ
        b1 = ((t < 0.12).astype(np.float32)) * np.sin(2 * np.pi * 260 * t)
        b2 = (((t > 0.16) & (t < 0.34)).astype(np.float32)) * np.sin(2 * np.pi * 195 * t)
        return (b1 + b2).astype(np.float32), 0.068
    if kind == "needle_zap":
        t = np.arange(int(0.32 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * (2400 - 1800 * t / 0.32) * t) + 0.5 * noise(0.32, 1.0)) * np.exp(-t * 14)).astype(np.float32), 0.078
    if kind == "emp_burst":
        t = np.arange(int(1.2 * HZ), dtype=np.float32) / HZ
        boom = np.sin(2 * np.pi * (110 * np.exp(-t * 4.5) + 32) * t) * np.exp(-t * 3.0)
        return (boom + noise(1.2, 1.2) * np.exp(-t * 4.2) * 0.75).astype(np.float32), 0.115
    if kind == "shower_steam":
        t = np.arange(int(3.2 * HZ), dtype=np.float32) / HZ
        return (noise(3.2, 2.2) * np.sin(np.pi * t / 3.2) ** 0.8).astype(np.float32), 0.044
    if kind == "mirror_pulse":
        t = np.arange(int(0.8 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 640 * t) * 0.4 + np.sin(2 * np.pi * 960 * t) * 0.25) * np.exp(-t * 4.5)).astype(np.float32), 0.058
    if kind == "green_unlock":
        t = np.arange(int(0.55 * HZ), dtype=np.float32) / HZ
        return ((np.sin(2 * np.pi * 520 * t) * (t < 0.14) + np.sin(2 * np.pi * 780 * t) * (t >= 0.14)) * np.exp(-t * 5.0)).astype(np.float32), 0.078
    if kind == "red_alarm":
        t = np.arange(int(2.2 * HZ), dtype=np.float32) / HZ
        pulse = (
            ((t > 0.15) & (t < 0.45)).astype(np.float32)
            + ((t > 0.72) & (t < 1.02)).astype(np.float32)
            + ((t > 1.28) & (t < 1.72)).astype(np.float32)
        )
        tone = np.sin(2 * np.pi * 580 * t) * 0.45 + np.sin(2 * np.pi * 290 * t) * 0.35 + np.sin(2 * np.pi * 55 * t) * 0.65
        return (tone * pulse * np.exp(-np.maximum(0, t - 1.35) * 2.2)).astype(np.float32), 0.118
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True, help="分集目录名，如 ep01-dawn")
    args = ap.parse_args()

    ep_dir = STUDIO / "episodes" / args.ep
    meta = json.loads((ep_dir / "meta.json").read_text(encoding="utf-8"))
    manifest = json.loads((ep_dir / "assets/audio/manifest.json").read_text(encoding="utf-8"))

    use_intro = bool(meta.get("seriesIntro", True))
    intro_sec = float(meta.get("introSec", 30.0)) if use_intro else 0.0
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

        pre = TRANSITION_PRE.get(tr_in, 0.18)
        tail = TRANSITION_TAIL["smash_black"] if tr_out == "smash_black" else (
            TRANSITION_TAIL["still"] if sc.get("still") else TRANSITION_TAIL["default"]
        )

        # J-Cut：允许声音最多提前 audioLead 秒进入上一镜末尾（绝不与上一镜人声碰撞）
        req_lead = float(sc.get("audioLead", 0.0)) if not ch_card else 0.0
        sc_start = cursor
        safe_earliest = max(intro_sec + open_sec, last_voice_end + 0.16)
        actual_lead = 0.0
        if req_lead > 0.01 and sc_start - req_lead >= safe_earliest:
            actual_lead = req_lead
        elif req_lead > 0.01 and sc_start > safe_earliest:
            actual_lead = min(req_lead, sc_start - safe_earliest)

        if ch_card:
            sfx_placements.append((sc_start + 0.08, "chapter_pulse"))

        t_local = ch_sec + pre - actual_lead
        sub_clauses = []

        # 自动同镜双人轻度立体声交替站位（也可由 line.pan 显式指定）
        speakers_in_shot = []
        for le in sc["lineEntries"]:
            if le["speaker"] != "旁白" and le["speaker"] not in speakers_in_shot:
                speakers_in_shot.append(le["speaker"])

        raw_lines = sc.get("lines", [])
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

            abs_st = sc_start + t_local
            voice_placements.append((abs_st, ep_dir / le["wav"], le["speaker"], pan, sc["world"], bool(le.get("filter"))))
            last_voice_end = max(last_voice_end, abs_st + le["dur"])

            # 字幕时间轴（若 J-Cut 提前入声，字幕在当前镜第 0 帧干净亮起）
            sub_start_local = max(0.0, t_local)
            sub_dur = max(0.4, (t_local + le["dur"]) - sub_start_local)
            sub_clauses.extend(split_to_sub_clauses(le["text"], words, sub_start_local, sub_dur, le["speaker"]))

            gap = float(raw_l.get("pauseAfter", DEFAULT_LINE_GAP))
            t_local += le["dur"] + gap

        if sc["lineEntries"]:
            last_raw = raw_lines[-1] if raw_lines else {}
            # 只有未显式设置末句 pauseAfter 时才扣除默认句间间隔
            if "pauseAfter" not in last_raw:
                t_local -= DEFAULT_LINE_GAP

        sc_dur = max(3.4 + ch_sec, t_local + tail)
        sc_frames = math.ceil(sc_dur * FPS)
        sc_dur_aligned = sc_frames / FPS

        if sc.get("sfx"):
            sfx_t = sc_start + ch_sec + (0.05 if tr_in in ("glitch_cut", "white_flash") else 0.24)
            if sc["sfx"] == "red_alarm":
                sfx_t = sc_start + max(0.3, sc_dur_aligned - 2.3)
            sfx_placements.append((sfx_t, sc["sfx"]))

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

    # 1. 立体声人声轨道（含声像偏置 + 空间早期反射）
    voice_bus = np.zeros((total_samples, 2), dtype=np.float32)
    voice_mono_detect = np.zeros(total_samples, dtype=np.float32)
    target_rms = 0.145
    for st_sec, wav_path, speaker, pan, world, is_filtered in voice_placements:
        x = load_mono_wav(wav_path)
        r = rms(x)
        if r > 1e-4:
            sp_gain = 0.94 if speaker in ("旁白", "系统", "联邦中枢") else 1.03
            x = x * min(3.2, (target_rms * sp_gain) / r)
        sp = apply_stereo_space(x, pan, world, is_filtered)
        idx = int(round(st_sec * HZ))
        end = min(total_samples, idx + len(sp))
        if end > idx:
            voice_bus[idx:end] += sp[: end - idx]
        end_m = min(total_samples, idx + len(x))
        if end_m > idx:
            voice_mono_detect[idx:end_m] += x[: end_m - idx]

    # 2. RMS 人声闪避包络 + BGM 情绪模式包络（swell / drop_out / silence）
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
            mode_coarse[i0:i1] = 1.35
        elif mode == "drop_out":
            mode_coarse[i0:i1] = 0.10
        elif mode == "silence":
            mode_coarse[i0:i1] = 0.0
    mode_coarse = blur(mode_coarse, sigma=4.0)

    combined_coarse = duck_coarse * mode_coarse
    duck_full = np.interp(
        np.arange(total_samples, dtype=np.float32) / step,
        np.arange(len(combined_coarse), dtype=np.float32),
        combined_coarse,
    ).astype(np.float32)

    # 3. 正片连续交叉淡变 BGM 轨道（从 intro_sec 开始）
    bgm_bus = np.zeros((total_samples, 2), dtype=np.float32)
    track_offsets: dict[str, float] = {}
    xfade = 1.4
    for ri, run in enumerate(bgm_runs):
        track = run["track"]
        bgm_path = BGM_DIR / f"{track}.mp3"
        if not bgm_path.is_file():
            raise FileNotFoundError(f"Missing shared BGM: {bgm_path}")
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

    # 4. 12 秒漫威级片头专属音轨
    intro_bus = np.zeros((total_samples, 2), dtype=np.float32)
    if intro_samples > 0:
        intro_wave = build_intro_audio(intro_sec, rng)
        n_in = min(total_samples, len(intro_wave))
        intro_bus[:n_in] = intro_wave[:n_in]

    # 5. 双世界持续立体声环境底噪床
    ambience_bus = build_world_ambience(total_samples, scene_records, rng)

    # 6. 拟音 SFX 轨道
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

    master = intro_bus + bgm_bus + ambience_bus + sfx_bus + voice_bus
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
        "introFrames": round(intro_sec * FPS),
        "openFrames": round(open_sec * FPS),
        "endFrames": round(end_sec * FPS),
        "totalFrames": total_frames,
        "masterAudio": "current/audio/master.mp3",
        "scenes": scene_records,
    }
    (ep_dir / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    durs = [s["frames"] / FPS for s in scene_records]
    print(f"=== {args.ep} MASTER MIX v2 DONE ===")
    print(f"intro={intro_sec:.1f}s scenes={len(scene_records)} total={total_frames/FPS:.2f}s ({total_frames} frames)")
    print(f"pacing: min={min(durs):.2f}s max={max(durs):.2f}s avg={sum(durs)/len(durs):.2f}s")
    print(f"Master MP3 -> {out_mp3} ({out_mp3.stat().st_size/1024/1024:.1f} MB)")


if __name__ == "__main__":
    main()
