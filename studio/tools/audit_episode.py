"""全系列强制质检工具：
渲染任意一集之前必跑，检查缺图/冗余图/单镜超长，并输出全量编号高清联系表（qc/sheet_*.jpg）与逐镜台词对照表（qc/audit_script.txt）。
用法：/Users/dengjialong/git/github/video-creation/.venv/bin/python studio/tools/audit_episode.py --ep ep01-dawn
"""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw

STUDIO = Path(__file__).resolve().parent.parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True)
    args = ap.parse_args()

    ep_dir = STUDIO / "episodes" / args.ep
    shots = json.loads((ep_dir / "shots.json").read_text(encoding="utf-8"))
    shots_dir = ep_dir / "assets/shots"
    qc_dir = ep_dir / "qc"
    qc_dir.mkdir(parents=True, exist_ok=True)

    timeline_path = ep_dir / "timeline.json"
    tl_map = {}
    if timeline_path.is_file():
        tl = json.loads(timeline_path.read_text(encoding="utf-8"))
        tl_map = {s["id"]: s for s in tl.get("scenes", [])}

    used = {sc["image"] for sc in shots}
    on_disk = {p.name for p in shots_dir.glob("*.jpg")}
    missing = sorted(used - on_disk)
    unused = sorted(on_disk - used)
    print(f"[{args.ep}] shots={len(shots)} unique_images={len(used)} missing={len(missing)} unused={len(unused)}")
    if missing:
        print("  [ERROR] Missing images:", missing)
        raise SystemExit(1)
    if unused:
        print("  [WARN] Unused images in assets/shots:", unused)

    # 输出 3x4 编号联系表
    TW, TH, COLS, ROWS = 640, 360, 3, 4
    PER = COLS * ROWS
    for old in qc_dir.glob("sheet_*.jpg"):
        old.unlink()
    for sheet_i in range(0, len(shots), PER):
        batch = shots[sheet_i : sheet_i + PER]
        canvas = Image.new("RGB", (TW * COLS, TH * ROWS), (14, 18, 22))
        draw = ImageDraw.Draw(canvas)
        for idx, sc in enumerate(batch):
            r, c = divmod(idx, COLS)
            im = Image.open(shots_dir / sc["image"]).convert("RGB").resize((TW, TH), Image.LANCZOS)
            canvas.paste(im, (c * TW, r * TH))
            lbl = f"#{sheet_i + idx + 1:02d} {sc['id']} ({sc['image']})"
            draw.rectangle([c * TW, r * TH, c * TW + 310, r * TH + 28], fill=(0, 0, 0))
            draw.text((c * TW + 8, r * TH + 7), lbl, fill=(255, 235, 140))
        sp = qc_dir / f"sheet_{sheet_i // PER + 1}.jpg"
        canvas.save(sp, quality=88)

    lines_out = []
    long_shots = []
    for idx, sc in enumerate(shots, 1):
        dur_s = tl_map[sc["id"]]["frames"] / 30.0 if sc["id"] in tl_map else 0.0
        if dur_s > 24.0:
            long_shots.append((sc["id"], round(dur_s, 1)))
        lines_out.append(
            f"#{idx:02d} {sc['id']} | img={sc['image']} | trIn={sc.get('transitionIn','')} | dur={dur_s:.1f}s | loc={sc.get('locationTag','')}"
        )
        for ln in sc["lines"]:
            lines_out.append(f"    [{ln['speaker']}] {ln['text']}")
    (qc_dir / "audit_script.txt").write_text("\n".join(lines_out) + "\n", encoding="utf-8")

    if long_shots:
        print("  [NOTE] Shots > 24s (4-beat dynamic reframing active):", long_shots)
    print(f"[OK] Contact sheets & audit_script.txt written to {qc_dir}")


if __name__ == "__main__":
    main()
