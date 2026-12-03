#!/usr/bin/env node
/**
 * host/cli.mjs — Native Linux / GitHub CLI Host for General.x 3D Cartoon Shorts 5-Pass Engine.
 * Drives cartoon/engine.js (initFilm / F.frame(t)) through headless Chromium (Playwright) with zero changes to the engine.
 *
 * Commands:
 *   node host/cli.mjs init <project_dir> [--lang ar]
 *   node host/cli.mjs align <project_dir> --vo raw.mp3 [--lang ar]
 *   node host/cli.mjs pass <project_dir> <build|camera|environment|post|shading>
 *   node host/cli.mjs check <project_dir> [--lang ar]
 *   node host/cli.mjs frames <project_dir> --times 0,5,15,30 [--scale 1] [--lang ar]
 *   node host/cli.mjs sheet <project_dir> [--every 2] [--lang ar]
 *   node host/cli.mjs blender <project_dir> --script blender/build_set.py
 *   node host/cli.mjs export <project_dir> [--out out/final.mp4] [--size 1080x1920|1440x2560] [--no-captions] [--lang ar]
 */
import http from 'node:http';
import fs from 'node:fs';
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

async function withHost(projectDir, opts, fn) {
  const { chromium } = await import('playwright');
  const { server, port } = await startStaticServer(projectDir);
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 2560 } });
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
    return await fn(page, info);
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

async function main() {
  const { pos, opt } = parseArgs(process.argv.slice(2));
  const [cmd, projArg, extraArg] = pos;
  if (!cmd || !projArg) {
    console.log('Usage: node host/cli.mjs <init|align|pass|check|frames|sheet|tex|film-check|blender|export> <project_dir> [options]');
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
    if (!valid.includes(extraArg)) {
      console.error(`Pass must be one of: ${valid.join(', ')}`);
      process.exit(1);
    }
    const stepFile = path.join(REPO_ROOT, 'skill/cartoon-shorts/steps', `${extraArg}.md`);
    console.log(`=== PASS ${valid.indexOf(extraArg) + 1}/5: ${extraArg.toUpperCase()} ===`);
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
    const r2 = spawnSync(py, [path.join(REPO_ROOT, 'tools/speech/stable_ts_transcribe.py'), cleanWav, '--out', cleanJson, '--lang', opt.lang || 'ar'], { stdio: 'inherit' });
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

  if (cmd === 'film-check') {
    const py = process.env.CZ_PYTHON || path.join(REPO_ROOT, '.venv/bin/python3');
    const kind = extraArg || opt.kind || 'set';
    const valid = ['set', 'same', 'calm', 'flicker', 'shade_jumps'];
    if (!valid.includes(kind)) { console.error('film-check kind must be one of:', valid.join(', ')); process.exit(1); }

    const chkDir = path.join(projectDir, '.suite/checks', kind);
    const refDir = path.join(projectDir, '.suite/checks/baseline_same');
    fs.rmSync(chkDir, { recursive: true, force: true });
    fs.mkdirSync(chkDir, { recursive: true });

    await withHost(projectDir, { size, width: Math.round(baseW * 0.5), height: Math.round(baseH * 0.5), captions: false, lang: opt.lang }, async (page, info) => {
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

  if (cmd === 'check') {
    await withHost(projectDir, { size, width: Math.round(baseW * scale), height: Math.round(baseH * scale), captions: !opt['no-captions'], lang: opt.lang }, async (page, info) => {
      const f0 = await page.evaluate(() => window.__czFrame(0));
      console.log('[OK] check_preview passed:', JSON.stringify({ ...info, frame0_ms: Math.round(f0.ms) }, null, 2));
    });
    return;
  }

  if (cmd === 'frames') {
    const times = String(opt.times || '0').split(',').map(Number);
    const outDir = path.join(projectDir, '.suite/frames', opt.batch || 'batch_01');
    fs.mkdirSync(outDir, { recursive: true });
    await withHost(projectDir, { size, width: Math.round(baseW * scale), height: Math.round(baseH * scale), captions: !opt['no-captions'], lang: opt.lang }, async (page) => {
      for (const t of times) {
        const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/jpeg', 0.93), t);
        const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
        const fp = path.join(outDir, `t_${t.toFixed(2).replace('.', '_')}.jpg`);
        fs.writeFileSync(fp, buf);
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
    await withHost(projectDir, { size, width: Math.round(baseW * 0.5), height: Math.round(baseH * 0.5), captions: !opt['no-captions'], lang: opt.lang }, async (page, info) => {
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

  if (cmd === 'export') {
    const outFile = path.resolve(projectDir, opt.out || 'out/final.mp4');
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    const audioPath = path.join(projectDir, 'audio/clean.wav');
    await withHost(projectDir, { size: [baseW, baseH], width: baseW, height: baseH, captions: !opt['no-captions'], lang: opt.lang }, async (page, info) => {
      const fps = info.fps || 30;
      const total = info.N || Math.ceil(info.dur * fps);
      const ffArgs = ['-y', '-f', 'image2pipe', '-vcodec', 'png', '-r', String(fps), '-i', '-'];
      if (fs.existsSync(audioPath)) ffArgs.push('-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k');
      ffArgs.push('-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-shortest', outFile);
      const ff = spawn(process.env.CZ_FFMPEG || 'ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
      for (let f = 0; f < total; f++) {
        const { dataUrl } = await page.evaluate((sec) => window.__czFrame(sec, 'image/png'), f / fps);
        ff.stdin.write(Buffer.from(dataUrl.split(',')[1], 'base64'));
        if (f % 60 === 0) console.log(`  rendered ${f}/${total} frames...`);
      }
      ff.stdin.end();
      await new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));
      console.log(`[DONE] Exported ${outFile} (${baseW}x${baseH} @ ${fps}fps)`);
    });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
