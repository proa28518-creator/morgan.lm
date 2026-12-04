#!/usr/bin/env python3
"""
host/camera_pacing_check.py — Empirical RicksClips Camera Pacing & Variety Gate for General.x v11.
Calibrated to 254 measured viral RicksClips shots (avg 1.88s, median 1.6s, 32 cuts/min):
  1. Minimum shot density: >= 0.42 shots/sec (~21+ shots for 50s, ~25+ shots for 60s)
  2. Max hold rule: at most 2 intentional long holds (4.2s–6.5s for mechanism/ending); ZERO shots > 6.8s
  3. Camera variety: >= 4 distinct framing/move signatures, zero 3+ identical consecutive shots
"""
import argparse
import json
import sys
from pathlib import Path

def main():
    p = argparse.ArgumentParser()
    p.add_argument("info_json", type=Path)
    p.add_argument("--min-rate", type=float, default=0.42)
    p.add_argument("--max-hold", type=float, default=4.2)
    p.add_argument("--hard-ceiling", type=float, default=6.8)
    args = p.parse_args()

    info = json.loads(args.info_json.read_text(encoding="utf-8"))
    dur = float(info.get("dur") or 0.0)
    shots = info.get("shots") or []

    errors = []
    min_shots = max(8, int(dur * args.min_rate)) if dur > 0 else 12
    if len(shots) < min_shots:
        errors.append(f"TOO_FEW_SHOTS: got {len(shots)} shots for {dur:.1f}s film (need >= {min_shots}, RicksClips target ~1.6-2.2s/shot)")

    times, sig_list = [], []
    for idx, s in enumerate(shots):
        t0 = float(s.get("t0", s.get("start", s.get("at", 0.0))) or 0.0)
        t1 = s.get("t1", s.get("end", None))
        times.append((idx, t0, float(t1) if t1 is not None else None, s))
        sig = "|".join([
            str(s.get("move") or s.get("kind") or s.get("type") or ""),
            str(s.get("who") or s.get("target") or s.get("subject") or ""),
            str(s.get("fov") or ""),
            str(s.get("dist") or s.get("d") or "")
        ])
        sig_list.append(sig)

    times.sort(key=lambda x: x[1])
    long_shots, extreme_shots = [], []
    for i, (idx, t0, t1, s) in enumerate(times):
        end_t = t1 if t1 is not None else (times[i + 1][1] if i + 1 < len(times) else dur)
        s_dur = max(0.0, end_t - t0)
        if s_dur > args.hard_ceiling:
            extreme_shots.append({"shot": s.get("name") or f"shot_{idx}", "start": round(t0, 2), "duration_s": round(s_dur, 2)})
        elif s_dur > args.max_hold:
            long_shots.append({"shot": s.get("name") or f"shot_{idx}", "start": round(t0, 2), "duration_s": round(s_dur, 2)})

    if extreme_shots:
        errors.append(f"EXTREME_STATIC_SHOTS: {len(extreme_shots)} shot(s) exceed {args.hard_ceiling}s hard ceiling: {extreme_shots[:4]}")
    if len(long_shots) > 2:
        errors.append(f"TOO_MANY_LONG_SHOTS: {len(long_shots)} shots exceed {args.max_hold}s (max 2 intentional holds allowed): {long_shots[:6]}")

    unique_sigs = len(set(sig_list))
    if len(shots) >= 6 and unique_sigs < 4:
        errors.append(f"LOW_CAMERA_VARIETY: only {unique_sigs} unique framing/move signatures (need >= 4)")

    repeats = []
    for i in range(2, len(sig_list)):
        if sig_list[i] == sig_list[i - 1] == sig_list[i - 2] and sig_list[i] != "|||":
            repeats.append(f"shots {i-2}..{i} ({sig_list[i]})")
    if repeats:
        errors.append(f"REPETITIVE_CONSECUTIVE_CAMERAS: {repeats[:4]}")

    passed = len(errors) == 0
    print(json.dumps({
        "mode": "pacing",
        "duration_sec": round(dur, 2),
        "shot_count": len(shots),
        "required_min_shots": min_shots,
        "avg_shot_sec": round(dur / len(shots), 2) if shots else 0,
        "unique_camera_signatures": unique_sigs,
        "long_shots_4_2_to_6_8s": len(long_shots),
        "extreme_shots_over_6_8s": len(extreme_shots),
        "passed": passed,
        "errors": errors
    }, indent=2))
    if passed:
        print("OK")
        sys.exit(0)
    else:
        print("FAIL: " + " ; ".join(errors))
        sys.exit(1)

if __name__ == "__main__":
    main()
