#!/usr/bin/env python3
"""
host/clause_slicer.py — General.x Pass 0 Deterministic Spoken Clause Slicer.
Reads audio/clean.json (word-level timestamps in Arabic or English) and slices it into
tight visual beats (1.6s–3.2s per spoken clause) saved to scenes/CLAUSES.json,
plus a starter scenes/SHOT_PLAN.template.json so the Builder maps EVERY sentence to a literal 3D scene & camera move.
"""
import argparse
import json
import re
import sys
from pathlib import Path

PUNCT_END = re.compile(r"[.!?؟،,;:\-—]+$")

def load_words(clean_json: Path):
    raw = json.loads(clean_json.read_text(encoding="utf-8"))
    words = raw if isinstance(raw, list) else (raw.get("words") or [])
    cleaned = []
    for i, w in enumerate(words):
        txt = str(w.get("word", w.get("text", ""))).strip()
        if not txt:
            continue
        start = float(w.get("start", w.get("t0", 0.0)))
        end = float(w.get("end", w.get("t1", start + 0.25)))
        cleaned.append({"idx": i, "word": txt, "start": round(start, 3), "end": round(max(end, start + 0.05), 3)})
    return cleaned

def slice_clauses(words, target_dur=1.8, max_dur=2.6, min_dur=0.9, max_words=6, pause_gap=0.18):
    if not words:
        return []
    clauses = []
    buf = []

    def flush():
        if not buf:
            return
        t0 = buf[0]["start"]
        t1 = buf[-1]["end"]
        clauses.append({
            "id": f"C{len(clauses)+1:02d}",
            "t0": round(t0, 3),
            "t1": round(t1, 3),
            "dur": round(t1 - t0, 3),
            "word_start_idx": buf[0]["idx"],
            "word_end_idx": buf[-1]["idx"],
            "word_count": len(buf),
            "text": " ".join(w["word"] for w in buf),
        })
        buf.clear()

    for i, w in enumerate(words):
        buf.append(w)
        dur = buf[-1]["end"] - buf[0]["start"]
        nxt = words[i + 1] if i + 1 < len(words) else None
        gap = (nxt["start"] - w["end"]) if nxt else 999.0
        has_punct = bool(PUNCT_END.search(w["word"]))

        should_split = False
        if nxt is None:
            should_split = True
        elif dur >= max_dur or len(buf) >= max_words:
            should_split = True
        elif dur >= min_dur and (gap >= pause_gap or has_punct):
            should_split = True
        elif dur >= target_dur and len(buf) >= 5:
            should_split = True

        if should_split:
            flush()

    # Merge tiny trailing clause (< 0.9s) into previous if previous stays <= 3.8s
    if len(clauses) >= 2 and clauses[-1]["dur"] < 0.9:
        prev, last = clauses[-2], clauses[-1]
        if (last["t1"] - prev["t0"]) <= 3.8:
            prev["t1"] = last["t1"]
            prev["dur"] = round(prev["t1"] - prev["t0"], 3)
            prev["word_end_idx"] = last["word_end_idx"]
            prev["word_count"] += last["word_count"]
            prev["text"] = prev["text"] + " " + last["text"]
            clauses.pop()

    return clauses

def main():
    p = argparse.ArgumentParser()
    p.add_argument("project_dir", type=Path)
    p.add_argument("--max-dur", type=float, default=2.6)
    p.add_argument("--target-dur", type=float, default=1.8)
    args = p.parse_args()

    clean_json = args.project_dir / "audio" / "clean.json"
    if not clean_json.exists():
        print(f"FAIL: missing {clean_json}", file=sys.stderr)
        sys.exit(1)

    words = load_words(clean_json)
    if not words:
        print(f"FAIL: no words found in {clean_json}", file=sys.stderr)
        sys.exit(1)

    clauses = slice_clauses(words, target_dur=args.target_dur, max_dur=args.max_dur)
    scenes_dir = args.project_dir / "scenes"
    scenes_dir.mkdir(parents=True, exist_ok=True)

    out_clauses = scenes_dir / "CLAUSES.json"
    payload = {
        "total_duration_s": round(words[-1]["end"], 3),
        "total_words": len(words),
        "clause_count": len(clauses),
        "clauses": clauses,
    }
    out_clauses.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Also write a starter template if SHOT_PLAN.json does not exist
    template_path = scenes_dir / "SHOT_PLAN.template.json"
    template = {
        "project": args.project_dir.name,
        "camera_style": "Cinematic Clause-to-Scene (Vertical Crane + Macro Inserts + Push-Ins)",
        "clauses": [
            {
                "id": c["id"],
                "t0": c["t0"],
                "t1": c["t1"],
                "spoken_text": c["text"],
                "literal_visual": "<DESCRIBE EXACT VISUAL ILLUSTRATING THIS SPOKEN CLAUSE>",
                "place": "<LOCATION_ID>",
                "hero_prop_or_subject": "<SPECIFIC_3D_PROP_OR_CHARACTER_ACTION>",
                "walk_or_action": "<CHARACTER_WALK_PATH_OR_PHYSICAL_GESTURE_ON_THIS_SENTENCE>",
                "camera_move": "<wide_establish|dolly_push_in|ots|macro_insert|crane_down|ecu_face|ground_track|low_tilt_up|crane_up|orbit_reveal>",
                "elevation_y": [1.8, 2.2]
            }
            for c in clauses
        ]
    }
    template_path.write_text(json.dumps(template, ensure_ascii=False, indent=2), encoding="utf-8")

    print(json.dumps({
        "ok": True,
        "clauses_file": str(out_clauses),
        "clause_count": len(clauses),
        "total_duration_s": payload["total_duration_s"],
        "avg_clause_s": round(payload["total_duration_s"] / len(clauses), 2)
    }, ensure_ascii=False, indent=2))
    print("OK")

if __name__ == "__main__":
    main()
