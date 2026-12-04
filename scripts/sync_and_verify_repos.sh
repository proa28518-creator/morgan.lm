#!/usr/bin/env bash
# scripts/sync_and_verify_repos.sh — Verify 100% file parity across both General.x GitHub repos.
# Usage: bash scripts/sync_and_verify_repos.sh /path/to/General.x /path/to/second-repo
set -euo pipefail
REPO_A="${1:?Provide path to reference repo (arabysft2-sudo/General.x)}"
REPO_B="${2:?Provide path to second repo (proa28518-creator/...)}"

CORE_FILES=(
  ".github/actions/run-pass/action.yml"
  ".github/workflows/agent-producer.yml"
  ".github/workflows/render-matrix.yml"
  "host/camera_pacing_check.py"
  "host/clause_slicer.py"
  "host/cli.mjs"
  "host/shot_plan_check.py"
  "host/visual_qa_check.py"
  "scripts/run_autonomous_agent.mjs"
  "skill/cartoon-shorts/references/ricksclips_examples.json"
  "skill/cartoon-shorts/references/ricksclips_shot_grammar.md"
  "tools/speech/stable_ts_transcribe.py"
)

FAIL=0
for f in "${CORE_FILES[@]}"; do
  if [ ! -f "$REPO_A/$f" ] || [ ! -f "$REPO_B/$f" ]; then
    echo "[MISSING] $f"
    FAIL=1
  elif ! diff -u "$REPO_A/$f" "$REPO_B/$f" >/dev/null; then
    echo "[DIFF] $f differs between repos!"
    FAIL=1
  else
    echo "[MATCH] $f"
  fi
done

if [ "$FAIL" -eq 0 ]; then
  echo "=== 100% PARITY VERIFIED (0 DIFFS ACROSS ALL 12 CORE FILES) ==="
else
  echo "=== PARITY CHECK FAILED — SYNC DIFFERING FILES ABOVE ==="
  exit 1
fi
