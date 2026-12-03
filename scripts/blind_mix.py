#!/usr/bin/env python3
"""
scripts/blind_mix.py — General.x Blind Critic Image Mixer (follows skill/cartoon-shorts/references/critic.md Step 2).
- Collects candidate full-res frames from <project>/.suite/frames/pass<N>/
- Collects matching count of reference bar stills from skill/cartoon-shorts/references/bar/ & guide/tiles/ (if present)
- Normalizes every image to 600x800 (center-crop preserving aspect) so size/shape give nothing away
- Shuffles into <project>/.suite/critic/pass<N>_r<R>/p01.jpg..pNN.jpg
- Writes secret answer key to <project>/.suite/critic/pass<N>_r<R>.key.txt (critic never reads it)
"""
import argparse
import json
import random
import shutil
from pathlib import Path
from PIL import Image, ImageOps

def normalize_600x800(src: Path, dst: Path):
    with Image.open(src) as im:
        im = im.convert("RGB")
        fitted = ImageOps.fit(im, (600, 800), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        fitted.save(dst, "JPEG", quality=92)

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--repo-root", required=True, type=Path)
    p.add_argument("--project", required=True, type=Path)
    p.add_argument("--pass-num", required=True, type=int)
    p.add_argument("--round-num", required=True, type=int)
    p.add_argument("--max-cand", type=int, default=6)
    args = p.parse_args()

    cand_dir = args.project / ".suite/frames" / f"pass{args.pass_num}"
    cands = sorted([f for f in cand_dir.glob("*") if f.suffix.lower() in (".jpg", ".jpeg", ".png")])[:args.max_cand]
    if not cands:
        raise SystemExit(f"FAIL: no candidate frames found in {cand_dir}")

    bar_sources = []
    for sub in [
        args.repo_root / "skill/cartoon-shorts/references/bar",
        args.repo_root / "skill/cartoon-shorts/references/guide/tiles",
    ]:
        if sub.is_dir():
            bar_sources.extend(sorted([f for f in sub.glob("*") if f.suffix.lower() in (".jpg", ".jpeg", ".png")]))

    rng = random.Random()
    picked_bar = rng.sample(bar_sources, min(len(cands), len(bar_sources))) if bar_sources else []

    out_dir = args.project / ".suite/critic" / f"pass{args.pass_num}_r{args.round_num}"
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    pool = [("CANDIDATE", f) for f in cands] + [("BAR", f) for f in picked_bar]
    rng.shuffle(pool)

    key_lines = []
    for idx, (label, src) in enumerate(pool, 1):
        pid = f"p{idx:02d}"
        normalize_600x800(src, out_dir / f"{pid}.jpg")
        key_lines.append(f"{pid}.jpg\t{label}\t{src.name}")

    key_path = args.project / ".suite/critic" / f"pass{args.pass_num}_r{args.round_num}.key.txt"
    key_path.write_text("\n".join(key_lines) + "\n", encoding="utf-8")

    summary = {
        "critic_dir": str(out_dir),
        "key_file": str(key_path),
        "candidate_count": len(cands),
        "bar_count": len(picked_bar),
        "total_images": len(pool),
        "blind_mode": len(picked_bar) > 0
    }
    print(json.dumps(summary))

if __name__ == "__main__":
    main()
