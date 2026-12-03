#!/usr/bin/env node
/**
 * scripts/run_autonomous_agent.mjs — General.x Autonomous 5-Pass Agent Orchestrator
 * Runs 5 isolated agent sessions in strict order (Build -> Camera -> Environment/Blender -> Post -> Shading),
 * enforcing General.x machine gates after EVERY pass so the agent can NEVER skip a pass or export Pass-1 slop.
 *
 * Usage:
 *   node scripts/run_autonomous_agent.mjs projects/henry-molaison --engine claude-code --start-pass 3 --lang ar
 *   node scripts/run_autonomous_agent.mjs projects/my_new_short --engine gemini-cli --start-pass 1 --lang ar
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) { opt[k] = next; i++; }
      else opt[k] = true;
    } else pos.push(argv[i]);
  }
  return { pos, opt };
}

function runCmd(cmd, args, cwd = REPO_ROOT) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  return { ok: r.status === 0, status: r.status ?? 1, out: (r.stdout || '') + '\n' + (r.stderr || '') };
}

function runCmdLive(cmd, args, cwd = REPO_ROOT) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'] });
  return { ok: r.status === 0, status: r.status ?? 1, out: '' };
}

function invokeAgent(engine, promptText) {
  if (engine === 'claude-code') {
    return runCmdLive('claude', ['-p', promptText, '--dangerously-skip-permissions']);
  }
  if (engine === 'gemini-cli') {
    return runCmdLive('gemini', ['-p', promptText, '--yolo']);
  }
  if (engine === 'codex') {
    return runCmdLive('codex', ['exec', '--full-auto', promptText]);
  }
  if (engine === 'qwen-code') {
    return runCmdLive('qwen', ['-p', promptText, '--yolo']);
  }
  if (engine === 'kilo') {
    return runCmdLive('kilo', ['run', '--auto', promptText]);
  }
  if (engine === 'opencode') {
    return runCmdLive('opencode', ['run', '--auto', promptText]);
  }
  throw new Error(`Unsupported agent engine: ${engine} (use kilo | opencode | codex | claude-code | gemini-cli | qwen-code)`);
}

function buildPassPrompt(passNum, projRel, lang, retryFeedback = '') {
  const fb = retryFeedback
    ? `\n\nPREVIOUS MACHINE GATE FAILED — FIX THESE EXACT DEFECTS FIRST:\n${retryFeedback.slice(-2500)}\n`
    : '';

  const prompts = {
    1: `You are the General.x Lead Agent executing PASS 1 (BUILD) ONLY for project "${projRel}" (language: ${lang}).
Read "skill/cartoon-shorts/SKILL.md", "skill/cartoon-shorts/steps/build.md", and "skill/cartoon-shorts/references/characters.md".
Requirements:
- Read "${projRel}/audio/clean.json" word by word.
- Write "${projRel}/scenes/BIBLE.md" with at least 3-4 distinct physical locations (never 1 flat room).
- Write "${projRel}/scenes/film.js": open frame 0 on an expressive character face, never show the back of a head (>60 deg yaw), never clip characters into furniture (use sit_on) or each other, never leave empty frames without characters, animate facial expressions & gestures on every spoken line.
- Run: node host/cli.mjs check "${projRel}" --lang ${lang}
- Run: node host/cli.mjs sheet "${projRel}" --every 2 --lang ${lang}
- Write handover notes to "${projRel}/lessons/build.md".
DO NOT run Pass 2-5 or export.${fb}`,

    2: `You are the General.x Lead Agent executing PASS 2 (CAMERA ANGLES) ONLY for project "${projRel}" (language: ${lang}).
Read "skill/cartoon-shorts/steps/camera.md", "skill/cartoon-shorts/references/camera.md", and "${projRel}/lessons/build.md".
Requirements:
- Upgrade shots in "${projRel}/scenes/film.js" to 18-25 varied cinematic framings (close-ups on emotional beats, medium dialogue shots, wide location reveals, smooth push-ins on holds, crisp cuts on story shifts).
- Fix any edge-cut characters or turned-away heads.
- Run: node host/cli.mjs check "${projRel}" --lang ${lang}
- Run: node host/cli.mjs film-check "${projRel}" same --reset
- Write handover notes to "${projRel}/lessons/camera.md".
DO NOT run Pass 3-5 or export.${fb}`,

    3: `You are the General.x Lead Agent executing PASS 3 (ENVIRONMENT OVERHAUL — BLENDER) ONLY for project "${projRel}" (language: ${lang}).
Read "skill/cartoon-shorts/steps/environment.md", "skill/cartoon-shorts/references/environment.md", and "${projRel}/lessons/camera.md".
Requirements:
- Build rich, densely dressed 3D sets for EVERY location in BIBLE.md inside "${projRel}/blender/build_set.py" (furniture, medical/scientific/story props, hero 3D cutaway centerpiece, readable diegetic signs/labels, multi-layer background depth — ZERO bare flat walls).
- Run Blender headless: node host/cli.mjs blender "${projRel}" --script blender/build_set.py
- Generate & verify textures: node host/cli.mjs tex "${projRel}" procedural && node host/cli.mjs tex "${projRel}" tiles && node host/cli.mjs tex "${projRel}" check
- Wire all exported .glb sets & textures into "${projRel}/scenes/set.js" and reference it in "${projRel}/scenes/film.js".
- Run: node host/cli.mjs film-check "${projRel}" set (MUST PASS: median_detail_pct >= 28%, median_flat_pct <= 78%).
- Write handover notes to "${projRel}/lessons/environment.md".
DO NOT run Pass 4-5 or export.${fb}`,

    4: `You are the General.x Lead Agent executing PASS 4 (POST PROCESSING) ONLY for project "${projRel}" (language: ${lang}).
Read "skill/cartoon-shorts/steps/post.md", "skill/cartoon-shorts/references/post.md", and "${projRel}/lessons/environment.md".
Requirements:
- Create "${projRel}/scenes/post.js" and import it in "${projRel}/scenes/film.js": per-place atmospheric haze, shallow Depth of Field (faces sharpest), selective Bloom on practical lights/glowing props, cinematic warm-vs-cool color grade & subtle vignette.
- Run: node host/cli.mjs film-check "${projRel}" flicker
- Run: node host/cli.mjs film-check "${projRel}" set
- Write handover notes to "${projRel}/lessons/post.md".
DO NOT run Pass 5 or export.${fb}`,

    5: `You are the General.x Lead Agent executing PASS 5 (SHADING PASS) ONLY for project "${projRel}" (language: ${lang}).
Read "skill/cartoon-shorts/steps/shading.md", "skill/cartoon-shorts/references/shading.md", and "${projRel}/lessons/post.md".
Requirements:
- Create "${projRel}/scenes/shade.js" and import it in "${projRel}/scenes/film.js": two-tone motivated character & prop shading (warm key + cool shadow matching each place's color script, with dramatic mood shifts at crisis beats, zero flicker).
- Run: node host/cli.mjs film-check "${projRel}" shade_jumps
- Run: node host/cli.mjs film-check "${projRel}" calm
- Run: node host/cli.mjs sheet "${projRel}" --every 2 --lang ${lang}
- Write handover notes to "${projRel}/lessons/shading.md".
DO NOT run final video export (GitHub Actions 20-Runner Matrix handles export).${fb}`
  };
  return prompts[passNum];
}

function runMachineGate(passNum, projRel, lang) {
  if (passNum === 1) {
    const r = runCmd('node', ['host/cli.mjs', 'check', projRel, '--scale', '0.5', '--lang', lang]);
    if (r.ok) runCmd('node', ['host/cli.mjs', 'sheet', projRel, '--every', '2', '--lang', lang]);
    return r;
  }
  if (passNum === 2) {
    const r = runCmd('node', ['host/cli.mjs', 'check', projRel, '--scale', '0.5', '--lang', lang]);
    if (!r.ok) return r;
    return runCmd('node', ['host/cli.mjs', 'film-check', projRel, 'same', '--reset']);
  }
  if (passNum === 3) {
    const r1 = runCmd('node', ['host/cli.mjs', 'check', projRel, '--scale', '0.5', '--lang', lang]);
    if (!r1.ok) return r1;
    return runCmd('node', ['host/cli.mjs', 'film-check', projRel, 'set']);
  }
  if (passNum === 4) {
    const r1 = runCmd('node', ['host/cli.mjs', 'film-check', projRel, 'flicker']);
    if (!r1.ok) return r1;
    return runCmd('node', ['host/cli.mjs', 'film-check', projRel, 'set']);
  }
  if (passNum === 5) {
    const r1 = runCmd('node', ['host/cli.mjs', 'film-check', projRel, 'shade_jumps']);
    if (!r1.ok) return r1;
    const r2 = runCmd('node', ['host/cli.mjs', 'film-check', projRel, 'calm']);
    runCmd('node', ['host/cli.mjs', 'sheet', projRel, '--every', '2', '--lang', lang]);
    return r2;
  }
  return { ok: true, out: '' };
}

async function main() {
  const { pos, opt } = parseArgs(process.argv.slice(2));
  const projRel = pos[0];
  if (!projRel) {
    console.error('Usage: node scripts/run_autonomous_agent.mjs <project_dir> [--engine kilo|opencode|codex|claude-code|gemini-cli|qwen-code] [--start-pass 1..5] [--end-pass 1..5] [--lang ar] [--max-retries 2]');
    process.exit(1);
  }
  const engines = String(opt.engine || 'kilo,opencode,codex').split(',').map((s) => s.trim()).filter(Boolean);
  const startPass = Math.max(1, Math.min(5, Number(opt['start-pass'] || 1)));
  const endPass = Math.max(startPass, Math.min(5, Number(opt['end-pass'] || 5)));
  const lang = opt.lang || 'ar';
  const maxRetries = Math.max(1, Number(opt['max-retries'] || 2));

  console.log(`=== General.x Autonomous Agent | project=${projRel} | engines=${engines.join(' -> ')} | passes=${startPass}..${endPass} | lang=${lang} ===`);

  for (let p = startPass; p <= endPass; p++) {
    let passed = false;
    let feedback = '';
    for (let attempt = 1; attempt <= maxRetries && !passed; attempt++) {
      for (const eng of engines) {
        console.log(`\n>>> [PASS ${p}/5 — Attempt ${attempt}/${maxRetries} | Engine: ${eng}]`);
        const prompt = buildPassPrompt(p, projRel, lang, feedback);
        const res = invokeAgent(eng, prompt);
        if (!res.ok) {
          console.warn(`[ENGINE FAILOVER] ${eng} exited ${res.status}; trying next fallback engine if available...`);
          feedback = (res.out || '').slice(-1500);
          continue;
        }
        const gate = runMachineGate(p, projRel, lang);
        if (gate.ok) {
          console.log(`[GATE PASSED] Pass ${p}/5 verified clean (engine=${eng}).`);
          if (opt['commit-per-pass']) {
            runCmdLive('git', ['add', projRel]);
            const diff = spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: REPO_ROOT });
            if (diff.status !== 0) {
              runCmdLive('git', ['commit', '-m', `feat(agent): pass ${p}/5 verified for ${projRel}`]);
              runCmdLive('git', ['push']);
            }
          }
          passed = true;
          break;
        }
        feedback = gate.out;
        console.warn(`[GATE FAILED] Pass ${p}/5 failed gate with ${eng}. Rotating / retrying...`);
      }
    }
    if (!passed) {
      console.error(`[ABORT] Pass ${p}/5 did not pass its machine gate after ${maxRetries} attempts across [${engines.join(', ')}].`);
      process.exit(1);
    }
  }
  console.log(`\n[ALL PASSES COMPLETE] ${projRel} passed Passes ${startPass}..${endPass} and is ready for 20-Runner Matrix Render!`);
}

main().catch((e) => { console.error(e); process.exit(1); });
