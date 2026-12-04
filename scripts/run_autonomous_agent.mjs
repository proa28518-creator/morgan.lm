#!/usr/bin/env node
/**
 * scripts/run_autonomous_agent.mjs — General.x Autonomous 5-Pass Producer (v7 — Automated Fresh Blind Critic)
 *
 * For EVERY pass (1..5), runs a strict 4-step loop:
 *   1. Isolated Builder Agent session (builds/fixes ONLY this pass)
 *   2. Deterministic Machine Gate (check / film-check set / flicker / shade_jumps / calm)
 *   3. Per-Pass Snapshot (pass<N>_sheet.jpg + 6 full-res frames + blind_mix.py 600x800 shuffled set)
 *   4. Isolated Fresh Blind Critic Agent session answering in exact critic.md fixed form:
 *        VERDICT: YES | NO
 *        BIGGEST GAP: ...
 *        FAULTS: BLOCKING | MINOR ...
 *      Pass advances ONLY when Machine Gate == OK AND Fresh Critic == VERDICT: YES (with 0 BLOCKING faults)!
 *
 * Usage:
 *   node scripts/run_autonomous_agent.mjs projects/henry-molaison --engine kilo,opencode,codex --start-pass 1 --end-pass 5 --lang ar --commit-per-pass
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

function runCmdCapture(cmd, args, cwd = REPO_ROOT, timeoutMs = 45 * 60 * 1000) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'], timeout: timeoutMs });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.signal === 'SIGTERM' || r.error?.code === 'ETIMEDOUT') {
    console.error(`[TIMEOUT] Command exceeded ${Math.round(timeoutMs / 60000)}m and was terminated.`);
  }
  return { ok: r.status === 0, status: r.status ?? 1, out: (r.stdout || '') + '\n' + (r.stderr || '') };
}

function runCmdLive(cmd, args, cwd = REPO_ROOT, timeoutMs = 45 * 60 * 1000) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'], timeout: timeoutMs });
  if (r.signal === 'SIGTERM' || r.error?.code === 'ETIMEDOUT') {
    console.error(`[TIMEOUT] Command exceeded ${Math.round(timeoutMs / 60000)}m and was terminated.`);
  }
  return { ok: r.status === 0, status: r.status ?? 1, out: '' };
}

function invokeAgent(engine, promptText, isCritic = false, modelOverride = '') {
  // Always stream LIVE so GitHub Actions logs never look frozen; cap critic at 18m, builder at 45m
  const timeoutMs = isCritic ? 18 * 60 * 1000 : 45 * 60 * 1000;
  const runner = (c, a) => runCmdLive(c, a, REPO_ROOT, timeoutMs);
  const m = String(modelOverride || '').trim();
  if (engine === 'claude-code') return runner('claude', [...(m ? ['--model', m] : []), '-p', promptText, '--dangerously-skip-permissions']);
  if (engine === 'gemini-cli') return runner('gemini', [...(m ? ['-m', m] : []), '-p', promptText, '--yolo', '--skip-trust']); // v12.2: headless runners need --skip-trust (run #14 failed: 'Gemini CLI is not running in a trusted directory')
  if (engine === 'codex') return runner('codex', ['exec', '--full-auto', ...(m ? ['-m', m] : []), promptText]);
  if (engine === 'qwen-code') return runner('qwen', [...(m ? ['-m', m] : []), '-p', promptText, '--yolo']);
  if (engine === 'kilo') return runner('kilo', ['run', '--auto', ...(m ? ['--model', m] : []), promptText]);
  if (engine === 'opencode') return runner('opencode', ['run', '--auto', ...(m ? ['--model', m] : []), promptText]);
  throw new Error(`Unsupported agent engine: ${engine} (use kilo | opencode | codex | claude-code | gemini-cli | qwen-code)`);
}

const PASS_META = {
  0: {
    name: 'CLAUSE DIRECTOR (SHOT PLAN)',
    stepFile: 'skill/cartoon-shorts/steps/build.md',
    job: 'Slice spoken audio into 1.6-3.2s clauses and map EVERY spoken sentence to a literal 3D visual, hero prop, location, character walk/acting, and cinematic vertical camera move',
    doNotFault: '3D rendering or lighting (Pass 0 authors the binding scenes/SHOT_PLAN.json contract only)'
  },
  1: {
    name: 'Build',
    stepFile: 'skill/cartoon-shorts/steps/build.md',
    job: 'the film bible, cast, acting on every word, a lit set with depth, a first camera',
    doNotFault: 'the final Blender environment richness, post-processing (DOF/bloom/grade), or final two-tone character shading (those belong to Passes 3-5)'
  },
  2: {
    name: 'Camera angles',
    stepFile: 'skill/cartoon-shorts/steps/camera.md',
    job: 'the same acting under varied cinematic camera framings, cuts, and purposeful motion',
    doNotFault: 'the final Blender environment richness, post-processing (DOF/bloom/grade), or final two-tone character shading (those belong to Passes 3-5)'
  },
  3: {
    name: 'Environment overhaul',
    stepFile: 'skill/cartoon-shorts/steps/environment.md',
    job: 'rich densely dressed 3D sets built in Blender + textures/sprites + depth behind every face',
    doNotFault: 'post-processing (DOF/bloom/grade) or final two-tone character shading (those belong to Passes 4-5)'
  },
  4: {
    name: 'Add post processing',
    stepFile: 'skill/cartoon-shorts/steps/post.md',
    job: 'per-place haze, shallow depth of field (faces sharpest), particles, bloom, color grade & vignette',
    doNotFault: 'final two-tone character shading (Pass 5)'
  },
  5: {
    name: 'Shading pass',
    stepFile: 'skill/cartoon-shorts/steps/shading.md',
    job: 'characters and props lit by the place with two-tone warm key + cool shadow, zero flicker',
    doNotFault: 'nothing — this is the final look pass before 2K export'
  }
};

function buildPassPrompt(passNum, projRel, lang, retryFeedback = '') {
  const fb = retryFeedback
    ? `\n\nPREVIOUS GATE / BLIND CRITIC REJECTED THIS PASS — FIX THE BIGGEST GAP & ALL BLOCKING FAULTS AT THEIR ROOT CAUSE:\n${retryFeedback.slice(-3000)}\n`
    : '';

  const prompts = {
    0: `You are the General.x Cinematic Director executing PASS 0 (CLAUSE-TO-SCENE SHOT PLAN) ONLY for "${projRel}" (lang: ${lang}).
Read "skill/cartoon-shorts/references/ricksclips_shot_grammar.md" (254-shot empirical director bible!), "${projRel}/scenes/CLAUSES.json", and "${projRel}/scenes/SHOT_PLAN.template.json".
MANDATORY CLAUSE-TO-SCENE CINEMA LAW (ENFORCED BY MACHINE GATE):
- Author "${projRel}/scenes/SHOT_PLAN.json" covering 100% of clauses in CLAUSES.json — EVERY spoken sentence gets its OWN literal matching 3D scene!
- Translate the EXACT spoken nouns/verbs/numbers into literal hero props, physical character walk/actions ("walk_or_action"), and >= 2-4 distinct places.
- Choreograph REAL 3D VERTICAL & SPATIAL CINEMA like RicksClips ("The Town Built Around a Button"):
  * Include >= 2 vertical camera moves ("crane_up" rising to bird's-eye aerial, "crane_down" diving from sky to prop/face, "low_tilt_up" tilting up tall architecture/statues).
  * Include >= 2 "macro_insert" close-ups on exact spoken objects/numbers/clues.
  * Mix >= 4 distinct camera_move types and NEVER repeat the same camera_move on consecutive clauses!
- Run: node host/cli.mjs film-check "${projRel}" plan   (MUST PASS: OK!)
DO NOT write scenes/film.js or run Passes 1-5.${fb}`,

    1: `You are the General.x Lead Builder executing PASS 1 (BUILD) ONLY for "${projRel}" (lang: ${lang}).
Read "skill/cartoon-shorts/SKILL.md", "skill/cartoon-shorts/steps/build.md", "skill/cartoon-shorts/references/characters.md", and "${projRel}/scenes/SHOT_PLAN.json" (BINDING CONTRACT!).
Requirements:
- Follow "${projRel}/scenes/SHOT_PLAN.json" clause by clause! Build EVERY "place" and EVERY "hero_prop_or_subject" inside scenes/set.js and scenes/film.js so EVERY spoken sentence has its exact matching 3D visual & prop on screen.
- MANDATORY REAL MOVEMENT: Use \`walk: [{ t0, path: [[x, z], ...], speed, face, gait }]\` for character movement across scenes — NEVER rely only on static \`place\` teleports!
- Include \`captions: 'words'\` in scenes/film.js so Arabic/English captions burn cleanly.
- STRICT FRAMING & OCCLUSION RULES: frame 0 opens on an expressive character face; ZERO back-of-head shots (>60 deg yaw); ZERO characters or signs cut off by frame edges; ZERO foreground props (like IV poles/pillars) blocking a character's face; never clip characters into furniture (use sit_on).
- Run: node host/cli.mjs check "${projRel}" --scale 0.5 --lang ${lang}
- Run: node host/cli.mjs film-check "${projRel}" quality --lang ${lang}   (MUST PASS: OK!)
- Write handover notes to "${projRel}/lessons/build.md".
DO NOT run Pass 2-5 or export.${fb}`,

    2: `You are the General.x Lead Builder executing PASS 2 (CAMERA ANGLES — ONE PICTURE PER SPOKEN CLAUSE) ONLY for "${projRel}" (lang: ${lang}).
Read "skill/cartoon-shorts/references/ricksclips_shot_grammar.md", "skill/cartoon-shorts/steps/camera.md", "skill/cartoon-shorts/references/camera.md", "${projRel}/scenes/SHOT_PLAN.json" (BINDING!), "${projRel}/audio/clean.json", and "${projRel}/lessons/build.md".
CINEMATIC 3D VERTICAL CAMERA CHOREOGRAPHY (OVERRIDE FLAT EYE-LEVEL):
- Execute EVERY clause's "camera_move" in SHOT_PLAN.json using native path(keys), orbit(), push(), pushIn(), and follow(): real crane-ups (rising y: 2 -> 14), crane-downs (diving y: 12 -> 1.8), low-angle tilt-ups (y: 0.7 looking up), and macro prop inserts (dist 2.2-3.5)!
- ZERO edge-cut characters or signs (keep all faces & readable signs cleanly inside 12%-88% X), ZERO back-of-head shots, ZERO foreground props blocking faces!
- Run: node host/cli.mjs film-check "${projRel}" plan --with-film   (MUST PASS: OK!)
- Run: node host/cli.mjs film-check "${projRel}" quality --lang ${lang}   (MUST PASS: OK!)
MANDATORY RICKSCLIPS CAMERA LAW (ENFORCED BY MACHINE GATE):
- Map EVERY spoken clause (every 1.8 to 3.2 seconds of audio/clean.json) to its OWN literal matching shot!
- Total shots MUST be >= 0.35 shots/second (e.g. >= 18 shots for 50s, >= 22 shots for 60s).
- NO single shot may last longer than 4.0 seconds! Split any long beat into a reaction Close-Up, Prop Insert/Cutaway, Over-the-Shoulder, or Wide/Low-Angle switch.
- NEVER repeat the same camera framing/distance on consecutive shots: alternate constantly across ECU (face/prop), MCU (dialogue), TWO-SHOT, WIDE (new location), INSERT/CUTAWAY (literal object/number spoken), and LOW/HIGH angle.
- Fix any edge-cut characters or turned-away heads (>60 deg yaw).
- Run: node host/cli.mjs check "${projRel}" --scale 0.5 --lang ${lang}
- Run: node host/cli.mjs film-check "${projRel}" pacing   (MUST PASS: OK!)
- Run: node host/cli.mjs film-check "${projRel}" same --reset
- Write the full clause-to-shot table and handover notes to "${projRel}/lessons/camera.md".
DO NOT run Pass 3-5 or export.${fb}`,

    3: `You are the General.x Lead Builder executing PASS 3 (ENVIRONMENT OVERHAUL — BLENDER) ONLY for "${projRel}" (lang: ${lang}).
Read "skill/cartoon-shorts/steps/environment.md", "skill/cartoon-shorts/references/environment.md", and "${projRel}/lessons/camera.md".
Requirements:
- Build rich, densely dressed 3D sets for EVERY location in BIBLE.md inside "${projRel}/blender/build_set.py" (furniture, props, hero 3D cutaway centerpiece, readable diegetic signs/labels, multi-layer depth — ZERO bare flat walls).
- Run Blender headless: node host/cli.mjs blender "${projRel}" --script blender/build_set.py
- Run textures: node host/cli.mjs tex "${projRel}" procedural && node host/cli.mjs tex "${projRel}" tiles && node host/cli.mjs tex "${projRel}" check
- Wire all exported .glb sets & textures into "${projRel}/scenes/set.js" and import in "${projRel}/scenes/film.js".
- Run: node host/cli.mjs film-check "${projRel}" set (MUST PASS: median_detail_pct >= 28%, median_flat_pct <= 78%).
- Write handover notes to "${projRel}/lessons/environment.md".
DO NOT run Pass 4-5 or export.${fb}`,

    4: `You are the General.x Lead Builder executing PASS 4 (POST PROCESSING) ONLY for "${projRel}" (lang: ${lang}).
Read "skill/cartoon-shorts/steps/post.md", "skill/cartoon-shorts/references/post.md", and "${projRel}/lessons/environment.md".
Requirements:
- Create "${projRel}/scenes/post.js" and import it in "${projRel}/scenes/film.js": per-place atmospheric haze, shallow DOF (faces sharpest), selective Bloom on practical lights/glowing props, warm-vs-cool cinematic grade & subtle vignette.
- Run: node host/cli.mjs film-check "${projRel}" flicker
- Run: node host/cli.mjs film-check "${projRel}" set
- Write handover notes to "${projRel}/lessons/post.md".
DO NOT run Pass 5 or export.${fb}`,

    5: `You are the General.x Lead Builder executing PASS 5 (SHADING PASS) ONLY for "${projRel}" (lang: ${lang}).
Read "skill/cartoon-shorts/steps/shading.md", "skill/cartoon-shorts/references/shading.md", and "${projRel}/lessons/post.md".
Requirements:
- Create "${projRel}/scenes/shade.js" and import it in "${projRel}/scenes/film.js": two-tone motivated character & prop shading (warm key + cool shadow matching each place's color script, dramatic mood shift on crisis beats, zero flicker).
- Run: node host/cli.mjs film-check "${projRel}" shade_jumps
- Run: node host/cli.mjs film-check "${projRel}" calm
- Write handover notes to "${projRel}/lessons/shading.md".
DO NOT run final export (20-Runner Matrix handles export).${fb}`
  };
  return prompts[passNum];
}

function buildCriticPrompt(passNum, roundNum, projRel, criticDirRel, reportFileRel, blindMode, lastReport) {
  const meta = PASS_META[passNum];
  const mixNote = blindMode
    ? 'Some pictures are from the reference bar films and some are from the film under review; you are NOT told which. Do NOT read any .key.txt or lessons/ files.'
    : 'Inspect every picture in this folder and the pass contact sheet directly against the General.x quality bar. Do NOT read any lessons/ files.';

  return `You are the FRESH CRITIC of Pass ${passNum} (${meta.name}) of a 3D cartoon short in General.x.
You NEVER edit code or build anything: you ONLY inspect the rendered pictures and judge harshly.
The bar: a stranger watching on a phone would not guess a tool made it.

1. Open and visually inspect EVERY picture in "${criticDirRel}/" (p01.jpg, p02.jpg, ...) AND "${projRel}/.suite/review/pass${passNum}_sheet.jpg".
${mixNote}
2. Read the exit criteria in "${meta.stepFile}" and "skill/cartoon-shorts/references/review.md".

THE PASS: ${meta.name} — its job: ${meta.job}.
DO NOT FAULT (outside this pass's job): ${meta.doNotFault}.
THE LAST REPORT: ${lastReport || 'none'}.
MANDATORY BLOCKING FAULT CHECKS (FAIL WITH VERDICT: NO IF ANY OCCURS):
1. WORD_VISUAL_MISMATCH: Read the Arabic/English caption at the bottom of each frame — if the visual does NOT literally match what the spoken sentence describes, FAIL!
2. MISSING_CAPTIONS: If spoken frames have no visible caption text in the caption band, FAIL!
3. EDGE_CUT_SUBJECT_OR_SIGN: If any character's face/body or readable wall sign (e.g. EXIT / OPERATING THEATRE) is sliced off by the left/right frame edge, FAIL!
4. BACK_OF_HEAD: If a main character is shown from the back of their head (>60 deg yaw) with no face visible, FAIL!
5. FOREGROUND_OCCLUSION: If a foreground prop/pole/object passes in front of a character's face or eyes, FAIL!

3. Write your verdict to "${reportFileRel}" AND print the exact same text in your final reply using ONLY this fixed form:

VERDICT: YES | NO
BIGGEST GAP: <one sentence: what, in which picture, what the bar requires instead>
FAULTS (at most 5, ranked by impact):
1. BLOCKING | MINOR  p<NN>  <the fault in one sentence>  FIX: <one concrete change>
LAST REPORT: <each prior fault: fixed | not fixed | worse | none>
WHICH ARE THE FILM'S: <picture ids you think come from the film under review, or all>

BLOCKING = a viewer would see a tool made it, or a hard rule breaks: no face in frame 0, character clipping into furniture or another character, a speaker's back shown (>60 deg), a face cut by the frame edge, an empty frame with no character, a flat empty set (in Pass 3+), visible flicker/jumps (in Pass 4-5).`;
}

function parseCriticVerdict(reportText) {
  const txt = String(reportText || '');
  const m = txt.match(/VERDICT:\s*(YES|NO)\b/i);
  const verdict = m ? m[1].toUpperCase() : 'NO';
  // Slice ONLY the active FAULTS section (stop BEFORE LAST REPORT / WHICH ARE THE FILM'S / BLOCKING =)
  let activeBlock = txt;
  const faultsIdx = activeBlock.search(/^\s*FAULTS\b/im);
  if (faultsIdx >= 0) activeBlock = activeBlock.slice(faultsIdx);
  const stopIdx = activeBlock.search(/^\s*(LAST REPORT:|WHICH ARE THE FILM'S:|BLOCKING\s*=)/im);
  if (stopIdx >= 0) activeBlock = activeBlock.slice(0, stopIdx);

  const hasBlocking = activeBlock
    .split('\n')
    .some((ln) => {
      if (!(/^\s*(\d+\.|[-*])\s*BLOCKING\b/i.test(ln))) return false;
      // Ignore lines explicitly marked fixed/resolved/none
      if (/\b(fixed|resolved|none|0\s+blocking|no\s+blocking)\b/i.test(ln)) return false;
      return true;
    });
  return { verdict, hasBlocking, passed: verdict === 'YES' && !hasBlocking };
}

function safeCommitAndPush(projRel, commitMsg) {
  runCmdLive('git', ['add', projRel]);
  const diff = spawnSync('git', ['diff', '--cached', '--quiet'], { cwd: REPO_ROOT });
  if (diff.status === 0) {
    console.log('[GIT] No new staged changes to commit.');
    return;
  }
  const c = runCmdLive('git', ['commit', '-m', commitMsg]);
  if (!c.ok) {
    console.error('[FATAL: GIT COMMIT FAILED] Aborting pass so work is not silently lost!');
    process.exit(1);
  }
  const br = (spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf-8' }).stdout || 'main').trim() || 'main';
  for (let attempt = 1; attempt <= 3; attempt++) {
    console.log(`[GIT] Rebase & push attempt ${attempt}/3 on origin/${br}...`);
    const pull = runCmdLive('git', ['pull', '--rebase', '--autostash', 'origin', br]);
    if (!pull.ok) {
      runCmdLive('git', ['rebase', '--abort']);
      console.error(`[GIT] Rebase failed on attempt ${attempt}/3.`);
      continue;
    }
    const push = runCmdLive('git', ['push', 'origin', 'HEAD']);
    if (push.ok) {
      console.log(`[GIT OK] Pushed verified pass to origin/${br}.`);
      return;
    }
    console.warn(`[GIT] Push rejected on attempt ${attempt}/3; retrying with fresh pull --rebase...`);
  }
  console.error('[FATAL: GIT PUSH FAILED AFTER 3 RETRIES] Pass work could not be saved to remote!');
  process.exit(1);
}

function runMachineGate(passNum, projRel, lang) {
  if (passNum === 0) {
    const r0 = runCmdCapture('node', ['host/cli.mjs', 'slice', projRel]);
    if (!r0.ok) return r0;
    return runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'plan']);
  }
  if (passNum === 1) {
    const r1 = runCmdCapture('node', ['host/cli.mjs', 'check', projRel, '--scale', '0.5', '--lang', lang]);
    if (!r1.ok) return r1;
    const rq = runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'quality', '--lang', lang]);
    if (!rq.ok) return rq;
    if (fs.existsSync(path.join(REPO_ROOT, projRel, 'scenes/SHOT_PLAN.json'))) {
      return runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'plan']);
    }
    return r1;
  }
  if (passNum === 2) {
    const r1 = runCmdCapture('node', ['host/cli.mjs', 'check', projRel, '--scale', '0.5', '--lang', lang]);
    if (!r1.ok) return r1;
    const r2 = runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'pacing']);
    if (!r2.ok) return r2;
    const rq = runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'quality', '--lang', lang]);
    if (!rq.ok) return rq;
    if (fs.existsSync(path.join(REPO_ROOT, projRel, 'scenes/SHOT_PLAN.json'))) {
      const rp = runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'plan', '--with-film']);
      if (!rp.ok) return rp;
    }
    return runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'same', '--reset']);
  }
  if (passNum === 3) {
    const r = runCmdCapture('node', ['host/cli.mjs', 'check', projRel, '--scale', '0.5', '--lang', lang]);
    return r.ok ? runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'set']) : r;
  }
  if (passNum === 4) {
    const r = runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'flicker']);
    return r.ok ? runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'set']) : r;
  }
  if (passNum === 5) {
    const r = runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'shade_jumps']);
    return r.ok ? runCmdCapture('node', ['host/cli.mjs', 'film-check', projRel, 'calm']) : r;
  }
  return { ok: true, out: '' };
}

function renderPassSnapshots(passNum, projRel, lang) {
  if (passNum === 0) return [];
  const revDir = path.join(REPO_ROOT, projRel, '.suite/review');
  fs.mkdirSync(revDir, { recursive: true });
  runCmdLive('node', ['host/cli.mjs', 'sheet', projRel, '--every', '2', '--lang', lang]);
  const latestSheet = path.join(revDir, 'film_sheet.jpg');
  if (fs.existsSync(latestSheet)) {
    fs.copyFileSync(latestSheet, path.join(revDir, `pass${passNum}_sheet.jpg`));
  }
  // Probe duration for 6 evenly spaced full-res keyframes
  const probe = runCmdCapture('node', ['host/cli.mjs', 'check', projRel, '--scale', '0.25', '--lang', lang, '--json']);
  let dur = 48;
  try {
    const lastJson = probe.out.trim().split('\n').reverse().find((l) => l.trim().startsWith('{'));
    if (lastJson) dur = Math.max(6, Number(JSON.parse(lastJson).dur) || 48);
  } catch {}
  const times = [0, 0.16, 0.34, 0.52, 0.72, 0.9].map((k) => (dur * k).toFixed(2)).join(',');
  runCmdLive('node', ['host/cli.mjs', 'frames', projRel, '--times', times, '--scale', '1', '--batch', `pass${passNum}`, '--lang', lang]);
}

function runFreshCriticRound(passNum, roundNum, projRel, criticEngine, lastReport, criticModel = '') {
  const py = process.env.CZ_PYTHON || (fs.existsSync(path.join(REPO_ROOT, '.venv/bin/python3')) ? path.join(REPO_ROOT, '.venv/bin/python3') : 'python3');
  const mix = runCmdCapture(py, [
    path.join(REPO_ROOT, 'scripts/blind_mix.py'),
    '--repo-root', REPO_ROOT,
    '--project', path.join(REPO_ROOT, projRel),
    '--pass-num', String(passNum),
    '--round-num', String(roundNum)
  ]);
  if (!mix.ok) return { passed: false, report: `Blind mix failed: ${mix.out}` };

  let blindMode = false;
  try { blindMode = Boolean(JSON.parse(mix.out.trim().split('\n').pop()).blind_mode); } catch {}

  const criticDirRel = `${projRel}/.suite/critic/pass${passNum}_r${roundNum}`;
  const reportFileRel = `${projRel}/.suite/critic/pass${passNum}_r${roundNum}.report.md`;
  const reportAbs = path.join(REPO_ROOT, reportFileRel);

  const criticPrompt = buildCriticPrompt(passNum, roundNum, projRel, criticDirRel, reportFileRel, blindMode, lastReport);
  console.log(`\n>>> [FRESH BLIND CRITIC — Pass ${passNum}/5 Round ${roundNum} | Engine: ${criticEngine} | blind_mode=${blindMode}]`);
  const res = invokeAgent(criticEngine, criticPrompt, true, criticModel);

  let reportText = fs.existsSync(reportAbs) ? fs.readFileSync(reportAbs, 'utf-8') : (res.out || '');
  if (!fs.existsSync(reportAbs) && reportText.trim()) {
    fs.mkdirSync(path.dirname(reportAbs), { recursive: true });
    fs.writeFileSync(reportAbs, reportText, 'utf-8');
  }
  const parsed = parseCriticVerdict(reportText);
  console.log(`[CRITIC RESULT] Pass ${passNum} Round ${roundNum}: VERDICT=${parsed.verdict} | hasBlocking=${parsed.hasBlocking} | passed=${parsed.passed}`);
  return { ...parsed, report: reportText, reportFile: reportFileRel };
}

async function main() {
  const { pos, opt } = parseArgs(process.argv.slice(2));
  const projRel = pos[0];
  if (!projRel) {
    console.error('Usage: node scripts/run_autonomous_agent.mjs <project_dir> [--engine kilo,opencode,codex] [--critic-engine <eng>] [--start-pass 1..5] [--end-pass 1..5] [--lang ar] [--max-retries 3] [--skip-critic] [--commit-per-pass]');
    process.exit(1);
  }
  const engines = String(opt.engine || 'kilo,opencode,codex').split(',').map((s) => s.trim()).filter(Boolean);
  const criticEngine = opt['critic-engine'] || engines[0];
  // NAMED CORRECTION (رورو, 2026-12-04, v12.1): critic moved to Google Gemini 3.5 Flash Lite — Llama 3.2 11B Vision reached end of life 2026-11-05 and is unavailable (run 47291112470 failed Pass 1 because the critic never ran). Gemini vision VERIFIED 2026-12-04 on a real H.M. frame (described the character, place, colors, and read the Arabic caption). Keep the default IN the mjs too — a direct run without --critic-model must still use a vision model.
  const criticModel = String(opt['critic-model'] || 'google/gemini-3.5-flash-lite').trim();
  const startPass = Math.max(0, Math.min(5, Number(opt['start-pass'] ?? 0)));
  const endPass = Math.max(startPass, Math.min(5, Number(opt['end-pass'] ?? 5)));
  const lang = opt.lang || 'ar';
  const maxRetries = Math.max(1, Number(opt['max-retries'] || 3));
  const skipCritic = Boolean(opt['skip-critic']);

  console.log(`=== General.x Autonomous Producer v12 (Final Lock — Safe Push + Active-Fault Critic + Fresh Checkout) | project=${projRel} | builders=${engines.join(' -> ')} | critic=${skipCritic ? 'OFF' : (criticModel ? `${criticEngine} (${criticModel})` : criticEngine)} | passes=${startPass}..${endPass} | lang=${lang} ===`);

  for (let p = startPass; p <= endPass; p++) {
    if (p === 0) {
      console.log('\n[PASS 0] Auto-slicing audio/clean.json -> scenes/CLAUSES.json...');
      const sl = runCmdCapture('node', ['host/cli.mjs', 'slice', projRel]);
      if (!sl.ok) { console.error('[PASS 0 SLICE FAILED]', sl.out || sl.output); process.exit(1); }
    }
    if (p === 1 || p === 2) {
      const planAbs = path.join(REPO_ROOT, projRel, 'scenes/SHOT_PLAN.json');
      if (!fs.existsSync(planAbs)) {
        console.error(`[FATAL: MISSING SHOT_PLAN] ${planAbs} not found before Pass ${p}! Run Pass 0 first or ensure Pass 0 committed to branch.`);
        process.exit(1);
      }
      console.log(`[PRE-FLIGHT OK] Verified scenes/SHOT_PLAN.json exists before Pass ${p}.`);
    }
    let passed = false;
    let feedback = '';
    let lastCriticReport = 'none';
    let roundNum = 0;

    for (let attempt = 1; attempt <= maxRetries && !passed; attempt++) {
      for (const eng of engines) {
        roundNum++;
        console.log(`\n>>> [PASS ${p}/5 — Round ${roundNum} (Attempt ${attempt}/${maxRetries}) | Builder: ${eng}]`);
        const prompt = buildPassPrompt(p, projRel, lang, feedback);
        const res = invokeAgent(eng, prompt, false);
        if (!res.ok) {
          console.warn(`[ENGINE FAILOVER] ${eng} exited ${res.status}; trying next fallback engine...`);
          continue;
        }

        // 1. Machine Gate (Floor)
        const gate = runMachineGate(p, projRel, lang);
        if (!gate.ok) {
          feedback = `MACHINE GATE FAILED:\n${gate.out}`;
          console.warn(`[MACHINE GATE FAILED] Pass ${p}/5 failed with ${eng}. Retrying...`);
          continue;
        }
        console.log(`[MACHINE GATE OK] Pass ${p}/5 passed deterministic checks.`);

        // 2. Render Per-Pass Snapshots (pass<N>_sheet.jpg + 6 full-res keyframes)
        renderPassSnapshots(p, projRel, lang);

        // 3. Fresh Blind Critic Gate (YES / NO)
        let criticVerdict = 'SKIPPED';
        let criticReportFile = null;
        if (!skipCritic && p !== 0) {
          const cr = runFreshCriticRound(p, roundNum, projRel, criticEngine, lastCriticReport, criticModel);
          lastCriticReport = cr.report;
          criticReportFile = cr.reportFile;
          criticVerdict = cr.verdict;
          if (!cr.passed) {
            feedback = `FRESH BLIND CRITIC REJECTED PASS ${p} (VERDICT: ${cr.verdict}):\n${cr.report}`;
            console.warn(`[CRITIC REJECTED] Pass ${p}/5 Round ${roundNum}. Sending BIGGEST GAP back to Builder...`);
            continue;
          }
        }

        // 4. Both Machine Gate & Fresh Blind Critic PASSED -> Save status + Git commit/push!
        const statusFile = path.join(REPO_ROOT, projRel, '.suite/review', `pass${p}_status.json`);
        fs.mkdirSync(path.dirname(statusFile), { recursive: true });
        fs.writeFileSync(statusFile, JSON.stringify({
          pass: p,
          pass_name: PASS_META[p].name,
          machine_gate: 'OK',
          critic_verdict: criticVerdict,
          critic_report: criticReportFile,
          builder_engine: eng,
          completed_at: new Date().toISOString(),
          sheet: `.suite/review/pass${p}_sheet.jpg`,
          frames_dir: `.suite/frames/pass${p}`
        }, null, 2));

        if (opt['commit-per-pass']) {
          safeCommitAndPush(projRel, `feat(agent): pass ${p}/5 verified (VERDICT: ${criticVerdict}) for ${projRel}`);
        }

        if (p === 5) {
          console.log('[AUDIO MIX] Generating SFX bed + mixing audio/mix.wav...');
          runCmdLive('node', ['host/cli.mjs', 'sound', projRel, '--lang', lang]);
        }
        console.log(`[PASS ${p}/5 SHIPPED] Machine=OK | Critic=${criticVerdict}`);
        passed = true;
        break;
      }
    }

    if (!passed) {
      console.error(`[ABORT] Pass ${p}/5 did not pass Machine + Fresh Critic gates after ${maxRetries} attempts.`);
      process.exit(1);
    }
  }
  console.log(`\n[ALL PASSES COMPLETE] ${projRel} passed Passes ${startPass}..${endPass} with Fresh Blind Critic YES!`);
}

main().catch((e) => { console.error(e); process.exit(1); });
