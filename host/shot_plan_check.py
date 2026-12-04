#!/usr/bin/env python3
"""
host/shot_plan_check.py — Hard Deterministic Gate for General.x Clause-to-Scene Contract.
Verifies:
  1. scenes/SHOT_PLAN.json covers 100% of spoken clauses in scenes/CLAUSES.json.
  2. Every clause has literal_visual, place, hero_prop_or_subject, walk_or_action, and valid camera_move.
  3. Cinematic variety: >= 4 distinct move types, >= 2 vertical moves (crane_up/crane_down/low_tilt_up),
     >= 2 macro_insert shots, >= 2 distinct places, and NO 2 identical consecutive camera_move values.
  4. When --with-film is passed: verifies film.js implements >= 85% of planned shots AND uses real `walk:` motion (not pure `place` teleportation).
"""
import argparse
import json
import re
import sys
from pathlib import Path

VALID_MOVES = {
    "crane_up", "crane_down", "low_tilt_up", "macro_insert",
    "dolly_push_in", "orbit_reveal", "ground_track",
    "ots", "ecu_face", "wide_establish"
}
VERTICAL_MOVES = {"crane_up", "crane_down", "low_tilt_up"}

def is_placeholder(val: str) -> bool:
    s = str(val or "").strip()
    return (not s) or s.startswith("<") or "TBD" in s.upper() or "TODO" in s.upper()

def main():
    p = argparse.ArgumentParser()
    p.add_argument("project_dir", type=Path)
    p.add_argument("--info", type=Path, default=None)
    args = p.parse_args()

    clauses_path = args.project_dir / "scenes" / "CLAUSES.json"
    plan_path = args.project_dir / "scenes" / "SHOT_PLAN.json"

    errors = []
    if not clauses_path.exists():
        print(f"FAIL: missing {clauses_path}. Run: node host/cli.mjs slice <proj>")
        sys.exit(1)
    if not plan_path.exists():
        print(f"FAIL: missing {plan_path}. Pass 0 must author scenes/SHOT_PLAN.json covering every clause.")
        sys.exit(1)

    src_clauses = json.loads(clauses_path.read_text(encoding="utf-8")).get("clauses") or []
    plan_clauses = json.loads(plan_path.read_text(encoding="utf-8")).get("clauses") or []

    if len(plan_clauses) < len(src_clauses):
        errors.append(f"INCOMPLETE_CLAUSE_COVERAGE: SHOT_PLAN has {len(plan_clauses)} entries for {len(src_clauses)} spoken clauses (need 100%)")

    src_ids = [c["id"] for c in src_clauses]
    plan_by_id = {c.get("id"): c for c in plan_clauses if c.get("id")}
    missing_ids = [cid for cid in src_ids if cid not in plan_by_id]
    if missing_ids:
        errors.append(f"MISSING_CLAUSE_IDS: {missing_ids[:8]}")

    moves, places, props, consec_dups = [], set(), set(), []
    vertical_count = macro_count = 0

    for i, c in enumerate(plan_clauses):
        cid = c.get("id") or f"idx_{i}"
        vis = str(c.get("literal_visual") or "").strip()
        place = str(c.get("place") or "").strip()
        prop = str(c.get("hero_prop_or_subject") or "").strip()
        act = str(c.get("walk_or_action") or "").strip()
        mv = str(c.get("camera_move") or "").strip().lower()

        if is_placeholder(vis) or len(vis) < 12:
            errors.append(f"WEAK_VISUAL[{cid}]: literal_visual must concretely describe the scene (>=12 chars)")
        if is_placeholder(place):
            errors.append(f"MISSING_PLACE[{cid}]: place is required")
        else:
            places.add(place)
        if is_placeholder(prop):
            errors.append(f"MISSING_PROP[{cid}]: hero_prop_or_subject is required")
        else:
            props.add(prop)
        if is_placeholder(act) or len(act) < 6:
            errors.append(f"MISSING_ACTING[{cid}]: walk_or_action must specify physical walk/gesture")
        if mv not in VALID_MOVES:
            errors.append(f"INVALID_CAMERA_MOVE[{cid}]: '{mv}' not in {sorted(VALID_MOVES)}")
        else:
            moves.append(mv)
            if mv in VERTICAL_MOVES:
                vertical_count += 1
            if mv == "macro_insert":
                macro_count += 1
            if len(moves) >= 2 and moves[-1] == moves[-2]:
                consec_dups.append(f"{cid}({mv})")

    unique_moves = len(set(moves))
    hook_shots = sum(1 for c in plan_clauses if float(c.get("t0", 999)) < 3.5)
    ecu_count = sum(1 for m in moves if m == "ecu_face")
    if len(plan_clauses) >= 6:
        if hook_shots < 2:
            errors.append(f"WEAK_3S_HOOK: only {hook_shots} shot(s) start before 3.5s (RicksClips law: >= 2 shots in first 3.5s)")
        if unique_moves < 4:
            errors.append(f"LOW_MOVE_VARIETY: only {unique_moves} unique camera_move types (need >= 4)")
        if vertical_count < 2:
            errors.append(f"NO_VERTICAL_CINEMA: only {vertical_count} vertical moves (need >= 2 of crane_up/crane_down/low_tilt_up)")
        if macro_count < 2:
            errors.append(f"NO_MACRO_INSERTS: only {macro_count} macro_insert shots (need >= 2)")
        if ecu_count < 1:
            errors.append("NO_ECU_REACTION: need >= 1 ecu_face reaction beat on a sentence ending")
        if len(places) < 2:
            errors.append(f"SINGLE_FLAT_LOCATION: only {len(places)} location(s) (need >= 2)")
    if consec_dups:
        errors.append(f"CONSECUTIVE_DUPLICATE_MOVES: {consec_dups[:6]}")

    film_shot_count = None
    has_walk = None
    if args.info and args.info.exists():
        info = json.loads(args.info.read_text(encoding="utf-8"))
        shots = info.get("shots") or []
        film_shot_count = len(shots)
        req_shots = max(4, int(len(src_clauses) * 0.85))
        if film_shot_count < req_shots:
            errors.append(f"FILM_IGNORES_SHOT_PLAN: film.js has {film_shot_count} shots for {len(src_clauses)} clauses (need >= {req_shots})")
        film_js = args.project_dir / "scenes" / "film.js"
        if film_js.exists():
            txt = film_js.read_text(encoding="utf-8", errors="ignore")
            has_walk = bool(re.search(r"\bwalk\s*:\s*\[", txt))
            if not has_walk:
                errors.append("NO_CHARACTER_WALK_IN_FILM: scenes/film.js has zero `walk: [...]` timelines (do not rely only on static `place` teleports)")

    passed = len(errors) == 0
    report = {
        "mode": "plan",
        "spoken_clauses": len(src_clauses),
        "planned_clauses": len(plan_clauses),
        "unique_camera_moves": unique_moves,
        "vertical_camera_moves": vertical_count,
        "macro_insert_shots": macro_count,
        "distinct_places": len(places),
        "distinct_props_subjects": len(props),
        "film_shots_verified": film_shot_count,
        "film_has_walk_motion": has_walk,
        "passed": passed,
        "errors": errors[:12],
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if passed:
        print("OK")
        sys.exit(0)
    else:
        print("FAIL: " + " ; ".join(errors[:6]))
        sys.exit(1)

if __name__ == "__main__":
    main()
