"""全系列共享：使用 video-creation 的 GEMINI_KEY 调用 Gemini lyria-3.5 补齐共享配乐库。
用法：uv run --with google-genai python studio/tools/gen_bgm.py
"""
import base64
import json
import os
import subprocess
import time
from pathlib import Path

STUDIO = Path(__file__).resolve().parent.parent
BGM_DIR = STUDIO / "shared/bgm"
ENV_FILE = Path("/Users/dengjialong/git/github/video-creation/.env.local")


def load_gemini_key() -> str:
    if os.getenv("GEMINI_KEY"):
        return os.environ["GEMINI_KEY"]
    if ENV_FILE.is_file():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            k, sep, v = line.partition("=")
            if sep and k.strip() in ("GEMINI_KEY", "GEMINI_API_KEY"):
                val = v.strip().strip('"').strip("'")
                if val:
                    return val
    raise RuntimeError("Missing GEMINI_KEY in video-creation/.env.local")


def inspect_mp3(path: Path) -> dict:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=codec_name,channels,sample_rate,duration",
        "-of", "json", str(path),
    ], text=True)
    info = json.loads(out)["streams"][0]
    if float(info.get("duration", 0)) < 60:
        raise RuntimeError(f"Track too short: {path.name} -> {info}")
    return info


def main():
    spec = json.loads((BGM_DIR / "prompts.json").read_text(encoding="utf-8"))
    model = spec.get("model", "lyria-3.5")
    tracks = spec["tracks"]

    missing = [(k, v) for k, v in tracks.items() if not (BGM_DIR / f"{k}.mp3").is_file()]
    if not missing:
        print(f"[ALL CACHED] All {len(tracks)} shared BGM tracks already exist in {BGM_DIR}")
        return

    from google import genai
    client = genai.Client(api_key=load_gemini_key(), http_options={"api_version": "v1beta"})

    for name, prompt in missing:
        dst = BGM_DIR / f"{name}.mp3"
        print(f"[COMPOSE] {name} via {model} ...", flush=True)
        raw = None
        for delay in (0, 5, 10):
            if delay:
                time.sleep(delay)
            try:
                res = client.interactions.create(model=model, input=prompt)
                raw = base64.b64decode(res.output_audio.data)
                break
            except Exception as e:
                print(f"  [RETRY {delay}s] {e}", flush=True)
                if delay == 10:
                    raise
        tmp = BGM_DIR / f".{name}.tmp.mp3"
        tmp.write_bytes(raw)
        info = inspect_mp3(tmp)
        tmp.replace(dst)
        print(f"[OK] {name}.mp3 ({float(info['duration']):.1f}s)", flush=True)


if __name__ == "__main__":
    main()
