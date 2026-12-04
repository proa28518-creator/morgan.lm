#!/usr/bin/env python3
"""
host/visual_qa_check.py — Hard Visual QA Gate for General.x (`film-check <proj> quality`).
Catches the exact blind spots that pixel-stability checks miss:
  1. CAPTION VISIBILITY CHECK: compares rendered frames with captions=true vs captions=false
     at spoken timestamps; FAILS if captions are missing/invisible in the caption band (50%-82% Y).
  2. REAL CAMERA/SCENE CHANGE CHECK: compares consecutive rendered frames (every ~2.5s);
     FAILS if >= 3 consecutive intervals (~7.5s+) show near-zero visual change (static camera trap).
  3. REAL WALK MOTION CHECK: verifies scenes/film.js uses `walk: [...]` character motion.
"""
import argparse
import json
import re
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

def caption_band_diff_pct(img_on: Image.Image, img_off: Image.Image) -> float:
    w, h = img_on.size
    box = (0, int(h * 0.48), w, int(h * 0.85))
    a = img_on.crop(box).convert("RGB")
    b = img_off.crop(box).convert("RGB")
    diff = ImageChops.difference(a, b)
    # Count pixels where any channel changed by > 24
    raw = diff.tobytes()
    total_px = a.width * a.height
    changed = 0
    for i in range(0, len(raw), 3):
        if raw[i] > 24 or raw[i + 1] > 24 or raw[i + 2] > 24:
            changed += 1
    return (changed / max(1, total_px)) * 100.0

def frame_mean_delta(img1: Image.Image, img2: Image.Image) -> float:
    s1 = img1.resize((180, 320)).convert("RGB")
    s2 = img2.resize((180, 320)).convert("RGB")
    diff = ImageChops.difference(s1, s2)
    return sum(ImageStat.Stat(diff).mean) / 3.0

def main():
    p = argparse.ArgumentParser()
    p.add_argument("project_dir", type=Path)
    p.add_argument("qa_dir", type=Path, help="Folder containing cap_on_*.jpg, cap_off_*.jpg, and seq_*.jpg")
    p.add_argument("--no-captions", action="store_true")
    args = p.parse_args()

    errors = []

    # 1. Caption presence verification
    cap_on_files = sorted(args.qa_dir.glob("cap_on_*.jpg"))
    cap_diffs = []
    if not args.no_captions and cap_on_files:
        for f_on in cap_on_files:
            f_off = args.qa_dir / f_on.name.replace("cap_on_", "cap_off_")
            if f_off.exists():
                pct = caption_band_diff_pct(Image.open(f_on), Image.open(f_off))
                cap_diffs.append(round(pct, 3))
        visible_count = sum(1 for d in cap_diffs if d >= 0.08)
        if cap_diffs and visible_count < max(1, len(cap_diffs) // 2):
            errors.append(f"MISSING_CAPTIONS_IN_RENDER: only {visible_count}/{len(cap_diffs)} spoken frames rendered visible captions (diffs%={cap_diffs})")

    # 2. Static camera / frozen visual check across sequence frames
    seq_files = sorted(args.qa_dir.glob("seq_*.jpg"))
    deltas = []
    max_static_run = 0
    cur_static_run = 0
    for i in range(1, len(seq_files)):
        d = frame_mean_delta(Image.open(seq_files[i - 1]), Image.open(seq_files[i]))
        deltas.append(round(d, 2))
        if d < 3.5:
            cur_static_run += 1
            max_static_run = max(max_static_run, cur_static_run)
        else:
            cur_static_run = 0
    if len(deltas) >= 4 and max_static_run >= 3:
        errors.append(f"STATIC_CAMERA_HOLD: {max_static_run} consecutive intervals (~{max_static_run * 2.5:.1f}s) had near-zero visual/camera change (deltas={deltas})")

    # 3. Real walk timeline check in scenes/film.js
    film_js = args.project_dir / "scenes" / "film.js"
    has_walk = None
    if film_js.exists():
        txt = film_js.read_text(encoding="utf-8", errors="ignore")
        has_walk = bool(re.search(r"\bwalk\s*:\s*\[", txt))
        if not has_walk:
            errors.append("NO_CHARACTER_WALK_MOTION: scenes/film.js has zero `walk: [...]` timelines (characters only teleport via `place`)")

    passed = len(errors) == 0
    report = {
        "mode": "quality",
        "caption_diff_pcts": cap_diffs,
        "sequence_frame_deltas": deltas,
        "max_static_run_intervals": max_static_run,
        "film_has_walk_motion": has_walk,
        "passed": passed,
        "errors": errors,
    }
    print(json.dumps(report, indent=2))
    if passed:
        print("OK")
        sys.exit(0)
    else:
        print("FAIL: " + " ; ".join(errors))
        sys.exit(1)

if __name__ == "__main__":
    main()
