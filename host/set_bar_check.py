#!/usr/bin/env python3
"""
host/set_bar_check.py — Measures the General.x SET BAR & shade_jumps over rendered no-caption frames.
Rules from skill/cartoon-shorts/SKILL.md:
  - Per shot: >= 22% detailed set and <= 80% flat background/fog/void
  - Film median: >= 28% detail and <= 78% flat, with <= 40% of shots under the bar
  - shade_jumps: frame-to-frame normalized luma jump (> 0.05 flagged)
"""
import argparse
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

def measure_frame_detail(img_path: Path):
    arr = np.asarray(Image.open(img_path).convert("RGB"), dtype=np.float32) / 255.0
    luma = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    # Local gradient magnitude (detail density) vs flat patches
    gx = np.abs(np.diff(luma, axis=1, prepend=luma[:, :1]))
    gy = np.abs(np.diff(luma, axis=0, prepend=luma[:1, :]))
    grad = np.hypot(gx, gy)
    detail_pct = float((grad > 0.018).mean() * 100.0)
    flat_pct = float((grad <= 0.008).mean() * 100.0)
    return round(detail_pct, 1), round(flat_pct, 1), float(luma.mean())

def main():
    p = argparse.ArgumentParser()
    p.add_argument("mode", choices=["set", "shade_jumps"])
    p.add_argument("frames_dir", type=Path)
    args = p.parse_args()

    imgs = sorted([f for f in args.frames_dir.iterdir() if f.suffix.lower() in (".jpg", ".jpeg", ".png")])
    if not imgs:
        sys.exit(f"FAIL: no frames found in {args.frames_dir}")

    if args.mode == "set":
        rows = []
        for im in imgs:
            det, flt, _ = measure_frame_detail(im)
            ok = (det >= 22.0 and flt <= 80.0)
            rows.append({"frame": im.name, "detail_pct": det, "flat_pct": flt, "ok": ok})
        med_det = float(np.median([r["detail_pct"] for r in rows]))
        med_flt = float(np.median([r["flat_pct"] for r in rows]))
        under_pct = float(sum(1 for r in rows if not r["ok"]) / len(rows) * 100.0)
        passed = (med_det >= 28.0 and med_flt <= 78.0 and under_pct <= 40.0)
        print(json.dumps({
            "mode": "set",
            "median_detail_pct": round(med_det, 1),
            "median_flat_pct": round(med_flt, 1),
            "under_bar_shots_pct": round(under_pct, 1),
            "passed": passed,
            "failed_frames": [r for r in rows if not r["ok"]]
        }, indent=2))
        print("OK" if passed else "FAIL: set bar not met (need median >=28% detail, <=78% flat, <=40% under bar)")
        sys.exit(0 if passed else 1)

    if args.mode == "shade_jumps":
        lumas = [(im.name, measure_frame_detail(im)[2]) for im in imgs]
        jumps = []
        for i in range(1, len(lumas)):
            diff = abs(lumas[i][1] - lumas[i - 1][1])
            if diff > 0.05:
                jumps.append({"from": lumas[i - 1][0], "to": lumas[i][0], "luma_jump": round(diff, 4)})
        passed = len(jumps) == 0
        print(json.dumps({"mode": "shade_jumps", "threshold": 0.05, "jumps": jumps, "passed": passed}, indent=2))
        print("OK" if passed else f"FAIL: {len(jumps)} shade jumps > 0.05 detected")
        sys.exit(0 if passed else 1)

if __name__ == "__main__":
    main()
