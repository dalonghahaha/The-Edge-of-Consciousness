"""一键初始化新分集目录骨架：
用法：python3 studio/tools/init_episode.py --ep ep02-endless-network --num 2 --title 无尽网络 --next 裂缝
"""
import argparse
import json
from pathlib import Path

STUDIO = Path(__file__).resolve().parent.parent

CN_NUMS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"]


def cn_ep(n: int) -> str:
    if n <= 10:
        return f"第{CN_NUMS[n]}集"
    if n < 20:
        return f"第十{CN_NUMS[n - 10]}集"
    t, u = divmod(n, 10)
    return f"第{CN_NUMS[t]}十{'' if u == 0 else CN_NUMS[u]}集"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True, help="分集目录名，如 ep02-endless-network")
    ap.add_argument("--num", type=int, required=True, help="集号，如 2")
    ap.add_argument("--title", required=True, help="本集标题，如 无尽网络")
    ap.add_argument("--next", dest="next_title", default="敬请期待", help="下集预告标题")
    ap.add_argument("--script", default="", help="对应原剧本路径")
    args = ap.parse_args()

    ep_dir = STUDIO / "episodes" / args.ep
    for sub in ("assets/shots", "assets/audio/cache", "qc", "output"):
        (ep_dir / sub).mkdir(parents=True, exist_ok=True)

    label = cn_ep(args.num)
    meta = {
        "id": args.ep,
        "episodeNumber": args.num,
        "seriesTitle": "意识的边疆",
        "seriesEnglish": "THE EDGE OF CONSCIOUSNESS",
        "episodeLabel": label,
        "title": args.title,
        "subtitle": f"{label} · {args.title}",
        "endTitle": f"{label} 完",
        "nextPreview": f"下集预告 · {args.next_title}",
        "scriptSource": args.script or f"02-分集剧本/第{args.num:02d}集-{args.title}.md",
        "defaultBgm": "bgm_wasteland_dawn",
        "seriesIntro": True,
        "introSec": 22.0,
        "openSec": 3.5,
        "endSec": 5.0,
    }
    meta_path = ep_dir / "meta.json"
    if not meta_path.exists():
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    for name, default_val in [("shots.json", []), ("prompts.json", [])]:
        p = ep_dir / name
        if not p.exists():
            p.write_text(json.dumps(default_val, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"[OK] Initialized episode workspace: {ep_dir}")


if __name__ == "__main__":
    main()
