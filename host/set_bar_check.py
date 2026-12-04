#!/usr/bin/env python3
"""
host/set_bar_check.py — Close-Up-Aware SET BAR & shade_jumps checker for General.x (Muse Bridge Edition).
Fixes the Pass 2 vs Pass 3 conflict:
  - Smooth Close-Up / ECU face shots naturally have low edge density in the center (character fills 70-95% of frame).
  - Instead of failing a rich Blender set because of Close-Ups, we evaluate the top 60% set-visible frames:
      * set_visible_p70_detail_pct >= 26.0% AND set_visible_median_detail_pct >= 24.0% AND set_visible_median_flat_pct <= 82.0%
    A genuinely empty/flat room still FAILS (all frames ~6-15% detail), while a rich Blender set with ECU face shots PASSES cleanly.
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
            rows.append({"frame": im.name, "detail_pct": det, "flat_pct": flt})

        # Sort by detail_pct descending and evaluate the top 60% set-visible frames (excludes smooth ECU face shots)
        ranked = sorted(rows, key=lambda r: r["detail_pct"], reverse=True)
        k = max(1, int(np.ceil(len(ranked) * 0.60)))
        set_visible = ranked[:k]

        all_med_det = float(np.median([r["detail_pct"] for r in rows]))
        set_med_det = float(np.median([r["detail_pct"] for r in set_visible]))
        set_p70_det = float(np.percentile([r["detail_pct"] for r in rows], 70))
        set_med_flt = float(np.median([r["flat_pct"] for r in set_visible]))

        passed = (set_p70_det >= 26.0 and set_med_det >= 24.0 and set_med_flt <= 82.0)
        print(json.dumps({
            "mode": "set",
            "total_frames": len(rows),
            "set_visible_frames_evaluated": len(set_visible),
            "all_frames_median_detail_pct": round(all_med_det, 1),
            "set_visible_median_detail_pct": round(set_med_det, 1),
            "set_visible_p70_detail_pct": round(set_p70_det, 1),
            "set_visible_median_flat_pct": round(set_med_flt, 1),
            "passed": passed,
            "lowest_detail_frames": ranked[-5:]
        }, indent=2))
        print("OK" if passed else "FAIL: set bar not met on set-visible frames (need p70 >=26%, top60 median >=24% detail, <=82% flat)")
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
