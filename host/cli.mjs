#!/usr/bin/env node
/**
 * host/cli.mjs — General.x 5-Pass 3D Cartoon Shorts Engine (Linux / GitHub Actions Turbo Edition)
 * Features:
 *   - Parallel multi-worker Chromium export (`--workers 4`) + fast JPEG 0.96 pipe (`--format jpeg|png`)
 *   - Distributed chunk rendering (`--from-frame A --to-frame B`) for GitHub Actions Matrix (8-16 parallel runners)
 *   - Hardware GPU acceleration toggle (`--gpu`), falling back to SwiftShader on CPU VMs
 *   - Full 5-Pass toolset: init, align, pass, check, frames, sheet, tex, film-check, blender, export
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml'
};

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

function startStaticServer(projectDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath;
      if (urlPath.startsWith('/cartoon/')) filePath = path.join(REPO_ROOT, urlPath);
      else if (urlPath.startsWith('/host/')) filePath = path.join(REPO_ROOT, urlPath);
      else if (urlPath.startsWith('/project/')) filePath = path.join(projectDir, urlPath.slice('/project/'.length));
      else filePath = path.join(projectDir, urlPath);

      filePath = path.resolve(filePath);
      const allowed = [REPO_ROOT, path.resolve(projectDir)];
      if (!allowed.some((b) => filePath.startsWith(b)) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404); res.end('Not Found'); return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function chromiumArgs(useGpu) {
  if (useGpu) return ['--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'];
  return ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'];
}

async function openHostPage(browser, port, opts) {
  const page = await browser.newPage({ viewport: { width: opts.width || 1440, height: opts.height || 2560 } });
  page.on('pageerror', (e) => console.error('[PAGEERROR]', e.message));
  await page.goto(`http://127.0.0.1:${port}/host/cartoon.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__czReady === true);
  const info = await page.evaluate((o) => window.__czInit(o), {
    projectBase: '/project/',
    film: opts.film || 'scenes/film.js',
    size: opts.size || null,
    width: opts.width || null,
    height: opts.height || null,
    captions: opts.captions !== false,
    lang: opts.lang || null
  });
  return { page, info };
}

async function withHost(projectDir, opts, fn) {
  const { chromium } = await import('playwright');
  const { server, port } = await startStaticServer(projectDir);
  const browser = await chromium.launch({ headless: true, args: chromiumArgs(Boolean(opts.gpu)) });
  try {
    const { page, info } = await openHostPage(browser, port, opts);
    return await fn(page, info, browser, port);
  } finally {
    await browser.close();
    server.close();
  }
}

function parseSize(sz) {
  if (!sz) return null;
  const [w, h] = sz.toLowerCase().split('x').map(Number);
  return (w > 0 && h > 0) ? [w, h] : null;
}

async function renderRangeToMp4(page, fStart, fEnd, fps, outPath, fmt) {
  const isJpg = fmt !== 'png';
  const mime = isJpg ? 'image/jpeg' : 'image/png';
  const vcodec = isJpg ? 'mjpeg' : 'png';
  const ffArgs = [
    '-y', '-f', 'image2pipe', '-vcodec', vcodec, '-r', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', outPath
  ];
  const ff = spawn(process.env.CZ_FFMPEG || 'ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'inherit'] });
  for (let f = fStart; f < fEnd; f++) {
    const { dataUrl } = await page.evaluate(({ sec, m }) => window.__czFrame(sec, m, 0.96), { sec: f / fps, m: mime });
    ff.stdin.write(Buffer.from(dataUrl.split(',')[1], 'base64'));
  }
  ff.stdin.end();
  await new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
}

async function main() {
  const { pos, opt } = parseArgs(process.argv.slice(2));
  const [cmd, projArg, extraArg] = pos;
  if (!cmd || !projArg) {
    console.log('Usage: node host/cli.mjs <init|align|slice|pass|check|frames|sheet|tex|film-check|blender|sound|export> <project_dir> [options]');
    process.exit(1);
  }
  const projectDir = path.resolve(projArg);

  if (cmd === 'init') {
    for (const d of ['scenes', 'scenes/props', 'scenes/cast', 'assets/set', 'assets/tex/raw', 'assets/tex/sprites', 'audio', 'blender', 'lessons', '.suite/frames', '.suite/review', '.suite/critic', 'out']) {
      fs.mkdirSync(path.join(projectDir, d), { recursive: true });
    }
    const tpl = path.join(REPO_ROOT, 'cartoon/tools/blender/build_set_template.py');
    const dst = path.join(projectDir, 'blender/build_set.py');
    if (fs.existsSync(tpl) && !fs.existsSync(dst)) fs.copyFileSync(tpl, dst);
    const meta = { engine: 'cartoon', style: 'cartoon-shorts', language: opt.lang || 'ar', passes_completed: [] };
    fs.writeFileSync(path.join(projectDir, 'project.json'), JSON.stringify(meta, null, 2));
    console.log(`[OK] Initialized General.x 5-Pass 3D Cartoon project at ${projectDir} (lang=${meta.language})`);
    return;
  }

  if (cmd === 'pass') {
    const valid = ['build', 'camera', 'environment', 'post', 'shading'];
    if (!valid.includes(extraArg)) { console.error(`Pass must be one of: ${valid.join(', ')}`); process.exit(1); }
    const stepFile = path.join(REPO_ROOT, 'skill/cartoon-shorts/steps', `${extraArg}.md`);
    console.log(`=== GENERAL.X PASS ${valid.indexOf(extraArg) + 1}/5: ${extraArg.toUpperCase()} ===`);
    console.log(`Read & execute: ${stepFile}`);
    console.log(`Skill root:     ${path.join(REPO_ROOT, 'skill/cartoon-shorts/SKILL.md')}`);
    console.log(`Project dir:    ${projectDir}`);
    return;
  }

  if (cmd === 'align') {
    const py = process.env.CZ_PYTHON || path.join(REPO_ROOT, '.venv/bin/python3');
    const voIn = path.resolve(opt.vo);
    const cleanWav = path.join(projectDir, 'audio/clean.wav');
    const cleanJson = path.join(projectDir, 'audio/clean.json');
    fs.mkdirSync(path.join(projectDir, 'audio'), { recursive: true });
    const r1 = spawnSync(py, [path.join(REPO_ROOT, 'tools/voice_trim.py'), '--in', voIn, '--out', cleanWav], { stdio: 'inherit' });
    if (r1.status !== 0) process.exit(r1.status ?? 1);
    const scriptPath = opt.script ? path.resolve(opt.script) : path.join(projectDir, 'audio/script.txt');
    const stArgs = [path.join(REPO_ROOT, 'tools/speech/stable_ts_transcribe.py'), cleanWav, '--out', cleanJson, '--lang', opt.lang || 'ar'];
    if (fs.existsSync(scriptPath)) stArgs.push('--script', scriptPath);
    const r2 = spawnSync(py, stArgs, { stdio: 'inherit' });
    if (r2.status !== 0) process.exit(r2.status ?? 1);
    console.log(`[OK] Voice aligned -> ${cleanWav}, ${cleanJson}`);
    return;
  }

  if (cmd === 'tex') {
    const py = process.env.CZ_PYTHON || path.join(REPO_ROOT, '.venv/bin/python3');
    const kind = extraArg || opt.kind || 'check';
    const texDir = path.join(projectDir, 'assets/tex');
    fs.mkdirSync(texDir, { recursive: true });
    const namesArgs = opt.names ? ['--names', opt.names] : [];
    const map = {
      tiles: [path.join(REPO_ROOT, 'cartoon/tools/tex/make_tex.py'), '--dir', texDir, ...namesArgs],
      decals: [path.join(REPO_ROOT, 'cartoon/tools/tex/make_tex.py'), '--dir', texDir, 'decals'],
      sprites: [path.join(REPO_ROOT, 'cartoon/tools/tex/make_sprites.py'), '--dir', texDir, ...namesArgs],
      procedural: [path.join(REPO_ROOT, 'cartoon/tools/tex/procedural.py'), '--dir', texDir, ...namesArgs],
      check: [path.join(REPO_ROOT, 'cartoon/tools/tex/check_tex.py'), '--dir', texDir],
      sheet: [path.join(REPO_ROOT, 'cartoon/tools/tex/sheet.py'), '--out', path.join(texDir, 'preview/sheet.jpg'), '--label', path.join(texDir, 'preview')]
    };
    if (!map[kind]) { console.error('tex kind must be one of: tiles, decals, sprites, procedural, check, sheet'); process.exit(1); }
    const r = spawnSync(py, map[kind], { cwd: projectDir, stdio: 'inherit' });
    process.exit(r.status ?? 0);
  }

  if (cmd === 'blender') {
    const bl = process.env.CZ_BLENDER || 'blender';
    const script = path.resolve(projectDir, opt.script || 'blender/build_set.py');
    const r = spawnSync(bl, ['-b', '--factory-startup', '-P', script], { cwd: projectDir, stdio: 'inherit' });
    process.exit(r.status ?? 0);
  }

  const size = parseSize(opt.size);
  const scale = opt.scale ? Number(opt.scale) : 1;
  const baseW = size ? size[0] : 1080;
  const baseH = size ? size[1] : 1920;
  const useGpu = Boolean(opt.gpu);

  if (cmd === 'check') {
    await withHost(projectDir, { size, width: Math.round(baseW * scale), height: Math.round(baseH * scale), captions: !opt['no-captions'], lang: opt.lang, gpu: useGpu }, async (page, info) => {
      const f0 = await page.evaluate(() => window.__czFrame(0));
      const payload = { ...info, frame0_ms: Math.round(f0.ms) };
      if (opt.json) console.log(JSON.stringify(payload));
      else console.log('[OK] check_preview passed:', JSON.stringify(payload, null, 2));
    });
    return;
  }

  if (cmd === 'slice') {
    const py = process.env.CZ_PYTHON || (fs.existsSync(path.join(REPO_ROOT, '.venv/bin/python3')) ? path.join(REPO_ROOT, '.venv/bin/python3') : 'python3');
    const r = spawnSync(py, [path.join(REPO_ROOT, 'host/clause_slicer.py'), projectDir], { stdio: 'inherit' });
    process.exit(r.status ?? 1);
  }

  if (cmd === 'film-check') {
    const py = process.env.CZ_PYTHON || path.join(REPO_ROOT, '.venv/bin/python3');
    const kind = extraArg || opt.kind || 'set';
    const valid = ['set', 'same', 'calm', 'flicker', 'shade_jumps', 'pacing', 'plan', 'quality'];
    if (!valid.includes(kind)) { console.error('film-check kind must be one of:', valid.join(', ')); process.exit(1); }
    const chkDir = path.join(projectDir, '.suite/checks', kind);
    const refDir = path.join(projectDir, '.suite/checks/baseline_same');
    fs.rmSync(chkDir, { recursive: true, force: true });
    fs.mkdirSync(chkDir, { recursive: true });
    if (kind === 'plan') {
      const pyBin = fs.existsSync(py) ? py : 'python3';
      const argsList = [path.join(REPO_ROOT, 'host/shot_plan_check.py'), projectDir];
      if (opt['with-film']) {
        const infoPath = path.join(chkDir, 'film_info.json');
        await withHost(projectDir, { size, width: 540, height: 960, captions: false, lang: opt.lang, gpu: useGpu }, async (_page, info) => {
          fs.writeFileSync(infoPath, JSON.stringify(info, null, 2));
        });
        argsList.push('--info', infoPath);
      }
      const r = spawnSync(pyBin, argsList, { stdio: 'inherit' });
      process.exit(r.status ?? 1);
    }
    if (kind === 'quality') {
      const pyBin = fs.existsSync(py) ? py : 'python3';
      const w = 540, h = 960;
      let dur = 30;
      const sampleTimes = [];
      await withHost(projectDir, { size: [w, h], width: w, height: h, captions: !opt['no-captions'], lang: opt.lang || 'ar', gpu: useGpu }, async (page, info) => {
        dur = info.dur || 30;
        const step = Math.max(2.0, dur / 12);
        let idx = 0;
        // Pick up to 6 guaranteed spoken-word midpoints from audio/clean.json for caption verification
        const cleanJsonPath = path.join(projectDir, 'audio/clean.json');
        if (fs.existsSync(cleanJsonPath)) {
          try {
            const raw = JSON.parse(fs.readFileSync(cleanJsonPath, 'utf-8'));
            const words = Array.isArray(raw) ? raw : (raw.words || []);
            if (words.length >= 6) {
              for (let k = 0; k < 6; k++) {
                const wObj = words[Math.min(words.length - 1, Math.floor((k + 0.5) * words.length / 6))];
                const mid = ((Number(wObj.start) || 0) + (Number(wObj.end) || (Number(wObj.start) + 0.2))) / 2;
                if (mid >= 0 && mid < dur) sampleTimes.push(mid);
              }
            }
          } catch {}
        }
        for (let t = 0.5; t < dur - 0.3; t += step) {
          const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/jpeg', 0.92), t);
          fs.writeFileSync(path.join(chkDir, `seq_${String(idx).padStart(3, '0')}.jpg`), Buffer.from(dataUrl.split(',')[1], 'base64'));
          if (sampleTimes.length < 6 && idx < 6) sampleTimes.push(t);
          idx++;
        }
        for (let i = 0; i < sampleTimes.length; i++) {
          const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/jpeg', 0.92), sampleTimes[i]);
          fs.writeFileSync(path.join(chkDir, `cap_on_${String(i).padStart(2, '0')}.jpg`), Buffer.from(dataUrl.split(',')[1], 'base64'));
        }
      });
      if (!opt['no-captions'] && sampleTimes.length) {
        await withHost(projectDir, { size: [w, h], width: w, height: h, captions: false, lang: opt.lang || 'ar', gpu: useGpu }, async (page) => {
          for (let i = 0; i < sampleTimes.length; i++) {
            const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/jpeg', 0.92), sampleTimes[i]);
            fs.writeFileSync(path.join(chkDir, `cap_off_${String(i).padStart(2, '0')}.jpg`), Buffer.from(dataUrl.split(',')[1], 'base64'));
          }
        });
      }
      const qaArgs = [path.join(REPO_ROOT, 'host/visual_qa_check.py'), projectDir, chkDir];
      if (opt['no-captions']) qaArgs.push('--no-captions');
      const r = spawnSync(pyBin, qaArgs, { stdio: 'inherit' });
      process.exit(r.status ?? 1);
    }
    if (kind === 'pacing') {
      const infoPath = path.join(chkDir, 'film_info.json');
      await withHost(projectDir, { size, width: 540, height: 960, captions: false, lang: opt.lang, gpu: useGpu }, async (_page, info) => {
        fs.writeFileSync(infoPath, JSON.stringify(info, null, 2));
      });
      const r = spawnSync(py, [path.join(REPO_ROOT, 'host/camera_pacing_check.py'), infoPath], { stdio: 'inherit' });
      process.exit(r.status ?? 0);
    }
    await withHost(projectDir, { size, width: Math.round(baseW * 0.5), height: Math.round(baseH * 0.5), captions: false, lang: opt.lang, gpu: useGpu }, async (page, info) => {
      const fps = info.fps || 30;
      const fromT = opt.from ? Number(opt.from) : 0;
      const toT = opt.to ? Number(opt.to) : info.dur;
      const step = (kind === 'set') ? Math.max(0.5, (toT - fromT) / Math.max(12, (info.shots?.length || 8) * 3)) : (1 / fps);
      let idx = 0;
      for (let t = fromT; t <= toT; t += step) {
        const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/jpeg', 0.92), t);
        const fnum = Math.round(t * fps);
        fs.writeFileSync(path.join(chkDir, `f${String(fnum).padStart(5, '0')}.jpg`), Buffer.from(dataUrl.split(',')[1], 'base64'));
        idx++;
        if (idx > 600 && kind !== 'flicker') break;
      }
    });
    if (kind === 'same') {
      if (opt.reset || !fs.existsSync(refDir)) {
        fs.rmSync(refDir, { recursive: true, force: true });
        fs.cpSync(chkDir, refDir, { recursive: true });
        console.log('[OK] Saved baseline for film-check same ->', refDir);
        return;
      }
      const r = spawnSync(py, [path.join(REPO_ROOT, 'cartoon/tools/checks.py'), 'same', refDir, chkDir], { stdio: 'inherit' });
      process.exit(r.status ?? 0);
    }
    if (kind === 'calm' || kind === 'flicker') {
      const args = [path.join(REPO_ROOT, 'cartoon/tools/checks.py'), kind, chkDir];
      if (opt.still) args.push('--still', opt.still);
      const r = spawnSync(py, args, { stdio: 'inherit' });
      process.exit(r.status ?? 0);
    }
    const r = spawnSync(py, [path.join(REPO_ROOT, 'host/set_bar_check.py'), kind, chkDir], { stdio: 'inherit' });
    process.exit(r.status ?? 0);
  }

  if (cmd === 'frames') {
    const times = String(opt.times || '0').split(',').map(Number);
    const outDir = path.join(projectDir, '.suite/frames', opt.batch || 'batch_01');
    fs.mkdirSync(outDir, { recursive: true });
    await withHost(projectDir, { size, width: Math.round(baseW * scale), height: Math.round(baseH * scale), captions: !opt['no-captions'], lang: opt.lang, gpu: useGpu }, async (page) => {
      for (const t of times) {
        const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/jpeg', 0.93), t);
        const fp = path.join(outDir, `t_${t.toFixed(2).replace('.', '_')}.jpg`);
        fs.writeFileSync(fp, Buffer.from(dataUrl.split(',')[1], 'base64'));
        console.log('  wrote', fp);
      }
    });
    return;
  }

  if (cmd === 'sheet') {
    const every = Number(opt.every || 2.0);
    const revDir = path.join(projectDir, '.suite/review/tmp_sheet');
    fs.rmSync(revDir, { recursive: true, force: true });
    fs.mkdirSync(revDir, { recursive: true });
    await withHost(projectDir, { size, width: Math.round(baseW * 0.5), height: Math.round(baseH * 0.5), captions: !opt['no-captions'], lang: opt.lang, gpu: useGpu }, async (page, info) => {
      let idx = 0;
      for (let t = 0; t <= info.dur; t += every) {
        const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/jpeg', 0.9), t);
        fs.writeFileSync(path.join(revDir, `f_${String(idx++).padStart(4, '0')}.jpg`), Buffer.from(dataUrl.split(',')[1], 'base64'));
      }
      const cols = 6, rows = Math.max(1, Math.ceil(idx / cols));
      const outSheet = path.join(projectDir, '.suite/review/film_sheet.jpg');
      spawnSync(process.env.CZ_FFMPEG || 'ffmpeg', ['-y', '-i', path.join(revDir, 'f_%04d.jpg'), '-vf', `scale=270:480,tile=${cols}x${rows}`, '-frames:v', '1', outSheet], { stdio: 'inherit' });
      console.log(`[OK] film_sheet -> ${outSheet} (${idx} tiles)`);
    });
    return;
  }


  if (cmd === 'sound') {
    const py = process.env.CZ_PYTHON || (fs.existsSync(path.join(REPO_ROOT, '.venv/bin/python3')) ? path.join(REPO_ROOT, '.venv/bin/python3') : 'python3');
    const audioDir = path.join(projectDir, 'audio');
    const eventsPath = path.join(audioDir, 'events.json');
    fs.mkdirSync(audioDir, { recursive: true });
    if (!fs.existsSync(eventsPath)) {
      await withHost(projectDir, { size: [540, 960], width: 540, height: 960, captions: false, lang: opt.lang, gpu: useGpu }, async (_p, info) => {
        const shots = (info.shots || []).map((s, idx) => ({ t0: Number(s.t0 ?? s.start ?? 0), cut: s.cut !== false, name: s.name || `s${idx}` }));
        fs.writeFileSync(eventsPath, JSON.stringify({ shots, sfx: [], style: 'cartoon', dur: info.dur || 60 }, null, 2));
      });
    }
    const sdScript = path.join(REPO_ROOT, 'skill/cartoon-shorts/scripts/sound_design.py');
    const sfxLib = path.join(REPO_ROOT, 'sfx');
    const sdArgs = [sdScript, projectDir];
    if (fs.existsSync(sfxLib)) sdArgs.push(sfxLib);
    const r = spawnSync(py, sdArgs, { cwd: projectDir, stdio: 'inherit' });
    const cleanWav = path.join(audioDir, 'clean.wav');
    const sfxBed = path.join(audioDir, 'sfx_bed.wav');
    const mixWav = path.join(audioDir, 'mix.wav');
    if (r.status === 0 && fs.existsSync(cleanWav) && fs.existsSync(sfxBed)) {
      const m = spawnSync(process.env.CZ_FFMPEG || 'ffmpeg', [
        '-y', '-i', cleanWav, '-i', sfxBed,
        '-filter_complex', '[0:a]volume=1.0[v];[1:a]volume=0.85[s];[v][s]amix=inputs=2:duration=first:dropout_transition=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]',
        '-map', '[aout]', '-ar', '48000', '-ac', '2', mixWav
      ], { stdio: 'inherit' });
      if (m.status === 0) console.log(`[OK] Mixed voice + SFX -> ${mixWav}`);
    }
    return;
  }

  if (cmd === 'export') {
    const outFile = path.resolve(projectDir, opt.out || 'out/final.mp4');
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    const mixPath = path.join(projectDir, 'audio/mix.wav');
    const audioPath = fs.existsSync(mixPath) ? mixPath : path.join(projectDir, 'audio/clean.wav');
    const fmt = (opt.format === 'png') ? 'png' : 'jpeg';
    const workers = Math.max(1, Number(opt.workers || Math.min(4, os.cpus().length)));
    const isChunkOnly = (opt['from-frame'] !== undefined || opt['to-frame'] !== undefined);

    const hostOpts = { size: [baseW, baseH], width: baseW, height: baseH, captions: !opt['no-captions'], lang: opt.lang, gpu: useGpu };
    await withHost(projectDir, hostOpts, async (page0, info, browser, port) => {
      const fps = info.fps || 30;
      const total = info.N || Math.ceil(info.dur * fps);
      const fFrom = opt['from-frame'] !== undefined ? Math.max(0, Number(opt['from-frame'])) : 0;
      const fTo = opt['to-frame'] !== undefined ? Math.min(total, Number(opt['to-frame'])) : total;
      const count = Math.max(0, fTo - fFrom);
      const effWorkers = Math.min(workers, Math.max(1, Math.ceil(count / 15)));

      console.log(`[General.x Turbo] Rendering frames ${fFrom}..${fTo} (${count} frames) @ ${baseW}x${baseH} ${fps}fps | workers=${effWorkers} | pipe=${fmt} | captions=${hostOpts.captions} | lang=${hostOpts.lang || 'auto'} | gpu=${useGpu}`);
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gx-export-'));
      try {
        const chunkFiles = [];
        const jobs = [];
        const perWorker = Math.ceil(count / effWorkers);
        for (let w = 0; w < effWorkers; w++) {
          const a = fFrom + w * perWorker;
          const b = Math.min(fTo, a + perWorker);
          if (a >= b) continue;
          const chunkOut = path.join(tmpDir, `w${w}.mp4`);
          chunkFiles.push(chunkOut);
          jobs.push((async () => {
            const p = (w === 0) ? page0 : (await openHostPage(browser, port, hostOpts)).page;
            await renderRangeToMp4(p, a, b, fps, chunkOut, fmt);
            if (w > 0) await p.close();
            console.log(`  [worker ${w + 1}/${effWorkers}] done frames ${a}..${b}`);
          })());
        }
        await Promise.all(jobs);

        const listPath = path.join(tmpDir, 'concat.txt');
        fs.writeFileSync(listPath, chunkFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
        const ffArgs = ['-y', '-f', 'concat', '-safe', '0', '-i', listPath];
        if (!isChunkOnly && fs.existsSync(audioPath)) {
          ffArgs.push('-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', outFile);
        } else {
          ffArgs.push('-c:v', 'copy', outFile);
        }
        const r = spawnSync(process.env.CZ_FFMPEG || 'ffmpeg', ffArgs, { stdio: 'inherit' });
        if (r.status !== 0) process.exit(r.status ?? 1);
        console.log(`[DONE] Exported ${outFile} (${baseW}x${baseH} @ ${fps}fps)`);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
