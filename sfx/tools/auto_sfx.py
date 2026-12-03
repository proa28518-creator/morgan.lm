#!/usr/bin/env python3
"""Creatorize "Automatic" sound design: real-sfx (picture analysis, picking, processing, placing; MIT, Clipwing) +
Openverse (CC0 / public-domain recordings searched and cached on demand) + Earshot (sounds made in code for the moments
no recording fits, at the exact length; MIT, Leon Lin). The app runs it in three steps:

  python auto_sfx.py prepare --input WORK/input.json --work WORK
      the picture (the rendered video, when there is one): moments (cuts, bursts, settles) + contact sheets for the
      director, and WORK/context.json (words, shots, moments, the storyboard) for it to read
  python auto_sfx.py fallback --work WORK
      WORK/events.json without a director (shot cuts + strong picture moments), when Claude is not there
  python auto_sfx.py build --input WORK/input.json --work WORK
      WORK/events.json (what the director wrote) -> specific sounds resolved (library index -> Openverse -> Earshot)
      -> real-sfx from_cues + mix --export-clips -> WORK/result.json: one processed clip per sound, its start, lane,
      role and credit. The app turns them into clips on the timeline (they stay editable there) and mixes.

input.json: {"project": DIR, "video": MP4|null, "duration": S, "voice": WAV|null, "config": real-sfx config.json,
             "index": library_index.json, "cache": Openverse cache folder (has catalog.json), "shots": [{name,t0,t1}],
             "words": [{w,s,e}], "storyboard": text|null, "hints": [{t,type}] (the engine's own sfx marks),
             "offline": bool}
Every line of progress starts with "@ " (the app shows them); the last line is "RESULT <path>" or "ERROR <text>".
"""
import argparse
import math
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
RS = HERE / 'real-sfx' / 'scripts'
PY = sys.executable
OPENVERSE = 'https://api.openverse.org/v1/audio/'
UA = 'CreatorizeSuite/auto-sfx (+https://www.skool.com/creatorize)'

# the director's kinds -> real-sfx's typed-cue kinds (anything else is passed as it is)
KIND = {'impact': 'hit', 'boom': 'hit', 'thud': 'thump', 'swoosh': 'whoosh', 'swish': 'whoosh', 'transition': 'wipe',
        'build': 'riser', 'rise': 'riser', 'tick': 'tick', 'beep': 'pop', 'blip': 'pop', 'ding': 'chime',
        'sparkle': 'chime', 'shimmer': 'chime', 'reveal': 'chime', 'zap': 'glitch', 'mechanical': 'hit',
        'foley': 'thump', 'gunshot': 'hit', 'explosion': 'drop', 'sub': 'drop', 'subdrop': 'drop'}
# kind -> role of the picked sound (for specific sounds found by words, and Openverse's length limits)
ROLE = {'hit': 'hit', 'thump': 'foley', 'whoosh': 'whoosh', 'wipe': 'whoosh', 'riser': 'riser', 'drop': 'sub_drop',
        'click': 'click', 'pop': 'pop', 'tick': 'click', 'chime': 'chime', 'success': 'chime', 'glitch': 'glitch',
        'key': 'typing', 'typing': 'typing', 'paper': 'paper', 'glass': 'glass', 'coin': 'coin', 'camera': 'camera',
        'water': 'water', 'ambience': 'ambience', 'error': 'error', 'data': 'data'}
MAX_LEN = {'ambience': 40, 'riser': 9, 'whoosh': 4, 'sub_drop': 6, 'hit': 4, 'foley': 4}
# a kind with no recording that fits -> the Earshot bank family made in code for it
EARSHOT = {'whoosh': 'whoosh_fast/crisp', 'wipe': 'swish', 'hit': 'pro_impact', 'thump': 'knock', 'riser': 'riser',
           'drop': 'pro_sub_drop', 'click': 'pro_click', 'pop': 'pro_pop', 'tick': 'pro_hover_tick',
           'chime': 'pro_notify', 'success': 'pro_logo_sting', 'glitch': 'pro_glitch', 'key': 'pro_typing_key',
           'camera': 'shutter', 'water': 'drip'}
STOP = set('a an the of and or with to in on for from into sound sfx effect effects small big short long soft loud '
           'quick fast slow light heavy subtle'.split())


def say(*a):
    print('@', *a, flush=True)


def jload(p, d=None):
    try:
        return json.loads(Path(p).read_text(encoding='utf-8-sig'))
    except Exception:
        return d


def jsave(p, obj):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding='utf-8')


def env_for(inp):
    e = dict(os.environ, PYTHONUTF8='1', PYTHONIOENCODING='utf-8')
    if inp.get('config'):
        e['REAL_SFX_CONFIG'] = inp['config']
    if inp.get('general_index') or inp.get('index'):
        e['REAL_SFX_INDEX'] = inp.get('general_index') or inp['index']
    # taste and the steady-ambience cache live next to the index (the app's data folder, never the app's own files)
    side = Path(inp.get('index') or inp['work']).parent
    e['REAL_SFX_TASTE'] = str(side / 'taste.json')
    e['REAL_SFX_STEADY'] = str(side / 'ambience_steady.json')
    return e


def rs(inp, script, *args, timeout=900, stdin=None):
    """Runs one real-sfx script; returns its output (raises with the last lines when it fails)."""
    p = subprocess.run([PY, str(RS / script), *map(str, args)], capture_output=True, text=True, encoding='utf-8',
                       errors='replace', env=env_for(inp), timeout=timeout, input=stdin)
    if p.returncode != 0:
        tail = (p.stderr or p.stdout or '').strip().splitlines()[-6:]
        raise RuntimeError(f'{script} failed: ' + ' | '.join(tail))
    return p.stdout


def video_duration(video):
    """The picture's length in seconds (ffprobe), 0 when it cannot be read."""
    try:
        r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration:format=duration',
                            '-of', 'json', str(video)], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=60)
        j = json.loads(r.stdout or '{}')
        for v in [*(s.get('duration') for s in j.get('streams', [])), j.get('format', {}).get('duration')]:
            try:
                if v and float(v) > 0:
                    return float(v)
            except ValueError:
                pass
    except Exception:
        pass
    return 0.0


# ------------------------------------------------------------------ prepare
def prepare(inp, work):
    work.mkdir(parents=True, exist_ok=True)
    video, dur = inp.get('video'), float(inp.get('duration') or 0)
    moments = []
    if video and Path(video).exists():
        say('Looking at the picture: cuts, motion, things landing ...')
        rs(inp, 'find_moments.py', video, '--out', work / 'moments', '--fine', '--max', '80')
        moments = (jload(work / 'moments' / 'moments.json', {}) or {}).get('moments', [])
        say(f'{len(moments)} moments in the picture')
        # contact sheets for the director: 0.5 s apart, 6 s per sheet (what moves and when, readable at a glance)
        sheets = work / 'sheets'
        sheets.mkdir(exist_ok=True)
        span = 6.0
        t = 0.0
        n = 0
        # the sheets cover the picture there is: a render shorter than the narration (a test export of the first seconds)
        # has no frames after its end
        vd = video_duration(video)
        end = min(dur, vd) if vd > 0 else dur
        while t < end - 0.2 and n < 40:
            out = sheets / f'sheet_{n:02d}_{t:05.1f}s.png'
            try:
                rs(inp, 'look.py', video, '--at', f'{min(end, t + span / 2):.2f}', '--span', f'{span:.2f}', '--step', '0.5',
                   '--out', out, timeout=120)
            except Exception as ex:          # a sheet is a help, never a reason to stop
                say(f'(no contact sheet at {t:.1f}s: {ex})')
            t += span
            n += 1
    else:
        say('No rendered video yet: the sound is placed from the shots and the words (render, then run it again for '
            'sounds on what the picture does).')
    ctx = {
        'duration': dur,
        'video': video,
        'shots': inp.get('shots') or [],
        'words': [{'w': w.get('w'), 's': round(float(w.get('s', 0)), 3), 'e': round(float(w.get('e', 0)), 3)}
                  for w in inp.get('words') or []],
        'moments': [{'t': m['t'], 'kind': m['kind'], 'strength': m.get('strength')} for m in moments],
        'hints': inp.get('hints') or [],
        'storyboard': (inp.get('storyboard') or '')[:16000] or None,
        'sheets': sorted(p.name for p in (work / 'sheets').glob('*.png')) if (work / 'sheets').exists() else [],
    }
    jsave(work / 'context.json', ctx)
    return work / 'context.json'


# ------------------------------------------------------------------ fallback (no director)
def fallback(work):
    ctx = jload(work / 'context.json', {})
    ev = []
    shots = ctx.get('shots') or []
    for i, s in enumerate(shots[1:], 1):
        ev.append({'t': round(float(s['t0']), 3), 'type': 'whoosh' if i % 3 else 'hit', 'len': 0.5, 'label': f'cut to {s.get("name", i)}'})
    taken = [e['t'] for e in ev]
    for m in sorted(ctx.get('moments') or [], key=lambda m: -(m.get('strength') or 0)):
        if len(ev) >= max(6, int(ctx.get('duration', 30) / 2.5)):
            break
        if all(abs(m['t'] - t) > 0.6 for t in taken):
            kind = {'cut': 'whoosh', 'burst': 'whoosh', 'settle': 'thump', 'onset': 'pop'}.get(m['kind'], 'pop')
            ev.append({'t': m['t'], 'type': kind, 'len': 0.5, 'label': f'picture {m["kind"]}'})
            taken.append(m['t'])
    if not any(e['t'] < 2 for e in ev):
        ev.append({'t': 0.05, 'type': 'riser', 'len': 1.2, 'label': 'hook'})
    ev.sort(key=lambda e: e['t'])
    jsave(work / 'events.json', {'events': ev, 'ambience': {'query': 'room tone', 'level': -52}, 'by': 'fallback'})
    say(f'{len(ev)} moments picked without a director')


# ------------------------------------------------------------------ specific sounds
def words_of(text):
    return [w for w in re.findall(r'[a-z0-9]+', str(text or '').lower()) if w not in STOP and len(w) > 1]


SYN = {'gunshot': ['gun', 'shot', 'pistol', 'gunfire', 'firearm'], 'pistol': ['gun', 'handgun'], 'spark': ['sparks', 'zap', 'electric'],
       'electric': ['zap', 'spark', 'electricity'], 'explosion': ['explode', 'boom', 'blast'], 'whiz': ['whizz', 'flyby', 'fly'],
       'metal': ['metallic', 'steel', 'iron'], 'click': ['clicks', 'clack'], 'fire': ['flame', 'burn', 'burning'],
       'glass': ['crystal'], 'water': ['liquid', 'splash'], 'robot': ['servo', 'mechanical', 'machine'],
       'mechanical': ['mechanic', 'machine', 'servo', 'gear'], 'melt': ['sizzle', 'molten'], 'sizzle': ['hiss', 'fry'],
       'casing': ['shell', 'brass'], 'whoosh': ['woosh', 'swoosh', 'swish'], 'impact': ['hit', 'slam']}


def _tok(text):
    return [t for t in re.split(r'[^a-z0-9]+', str(text or '').lower()) if len(t) > 1]


def _wscore(w, toks):
    """How well one asked word is in a sound's words: 1 the word (or a longer form of it), 0.7 a synonym, 0.5 a part."""
    best = 0.0
    for t in toks:
        if t == w or (len(w) >= 4 and t.startswith(w)):
            return 1.0
        if t in SYN.get(w, []) or w in SYN.get(t, []):
            best = max(best, 0.7)
        elif len(t) >= 3 and (w.startswith(t) or (len(w) >= 4 and w in t)):
            best = max(best, 0.5)
    return best


def index_search(index, query, role, used):
    """The best local sound for a few plain words: the words against its name (its folder and tags count less); the
    role helps; a sound used already and one far too long for the role count less."""
    want = words_of(query)
    if not want:
        return None
    best, bs = None, 0.0
    for s in index:
        name = _tok(s.get('name', '')) + _tok(s.get('source', ''))
        side = _tok(s.get('folder', '')) + _tok(' '.join(s.get('words', [])))
        sc = sum(max(_wscore(w, name), 0.6 * _wscore(w, side)) for w in want) / len(want)
        if sc <= 0:
            continue
        on_role = bool(role and role in (s.get('roles') or [s.get('role')]))
        score = sc + (0.25 if on_role else 0) - 0.3 * used.get(s['path'], 0)
        if s.get('duration', 0) > MAX_LEN.get(role, 6) * 1.5:
            score -= 0.5
        if score > bs and (sc >= 0.8 or (sc >= 0.5 and on_role)):
            best, bs = s, score
    return best


def http_json(url, timeout=25):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8'))


def openverse(inp, query, role, budget):
    """Searches Openverse (CC0 and public domain only: nothing to credit, safe to publish) and keeps the best result in
    the shared cache (the next video finds it there without the internet). None when offline, rate-limited or empty."""
    if inp.get('offline') or budget['left'] <= 0:
        return None
    cache = Path(inp['cache'])
    cat_f = cache / 'catalog.json'
    cat = jload(cat_f, []) or []
    q = ' '.join(words_of(query))[:120]
    for c in cat:                                    # asked before: the same words, the same sound
        if c.get('query') == q and (cache / c['file']).exists():
            return cache / c['file'], c
    budget['left'] -= 1
    try:
        url = OPENVERSE + '?' + urllib.parse.urlencode({'q': q, 'license': 'cc0,pdm', 'page_size': 12})
        res = http_json(url).get('results', [])
    except Exception as ex:
        say(f'Openverse did not answer for "{q}" ({str(ex)[:60]}): using the built-in sounds')
        budget['left'] = 0 if 'timed out' in str(ex) or '429' in str(ex) else budget['left']
        return None
    lim = MAX_LEN.get(role, 6)
    res = [r for r in res if r.get('url') and r.get('duration') and 0.08 <= r['duration'] / 1000 <= lim]
    for r in res[:3]:
        ext = (r.get('filetype') or 'mp3').lower()
        rel = f'{role or "misc"}/{r["id"]}.{ext if ext in ("mp3", "wav", "ogg", "flac") else "mp3"}'
        dst = cache / rel
        try:
            if not dst.exists():
                req = urllib.request.Request(r['url'], headers={'User-Agent': UA})
                with urllib.request.urlopen(req, timeout=30) as resp:
                    data = resp.read(3_000_000)
                if len(data) < 2000:
                    continue
                dst.parent.mkdir(parents=True, exist_ok=True)
                dst.write_bytes(data)
            row = {'file': rel, 'type': role or 'other', 'source': f'{r.get("title", "")} {q}', 'query': q,
                   'openverse_id': r['id'], 'title': r.get('title'), 'creator': r.get('creator') or '',
                   'license': r.get('license'), 'landing': r.get('foreign_landing_url'), 'provider': r.get('source'),
                   'duration': r['duration'] / 1000}
            cat.append(row)
            jsave(cat_f, cat)
            return dst, row
        except Exception:
            continue
    return None


def earshot(work, kind, length, n):
    """A sound made in code (Earshot's bank) at exactly the length the moment needs."""
    fam = EARSHOT.get(kind)
    if not fam:
        return None
    out = work / 'earshot' / f'{n:03d}_{fam.replace("/", "_")}.wav'
    out.parent.mkdir(parents=True, exist_ok=True)
    sid = fam if '/' in fam else None
    if sid is None:
        ids = subprocess.run([PY, str(HERE / 'earshot_render.py'), '--list'], capture_output=True, text=True).stdout.split()
        cands = [i for i in ids if i.startswith(fam + '/')]
        if not cands:
            return None
        sid = cands[n % len(cands)]
    args = [PY, str(HERE / 'earshot_render.py'), sid, str(out), '--seed', str(1 + n % 3)]
    # (a whoosh's loudest moment can be placed with --apex; a riser ends on its loudest sample, so its length times it)
    if length and kind in ('whoosh', 'wipe', 'riser'):
        args += ['--dur', f'{max(0.25, min(8.0, length)):.3f}']
    p = subprocess.run(args, capture_output=True, text=True)
    return out if p.returncode == 0 and out.exists() else None


def mmax(f):
    """The loudest momentary loudness (ebur128 M, 400 ms) of a short sound, padded so a 0.1 s click is measured too."""
    if not f or not Path(f).exists():
        return None
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(f), '-af', 'apad=pad_dur=0.5,ebur128', '-f', 'null', '-'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    ms = [float(x) for x in re.findall(r' M:\s*(-?[\d.]+)', p.stderr)]
    return round(max(ms), 2) if ms and max(ms) > -69 else None


def lufs(f):
    """Integrated loudness of a file (ffmpeg's ebur128), None when it cannot be measured."""
    if not f or not Path(f).exists():
        return None
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(f), '-af', 'ebur128', '-f', 'null', '-'],
                       capture_output=True, text=True, encoding='utf-8', errors='replace')
    m = re.findall(r'I:\s+(-?[\d.]+) LUFS', p.stderr)
    return float(m[-1]) if m and float(m[-1]) > -69 else None


# ------------------------------------------------------------------ build
def take_file(c, f):
    """A cue takes another recording. A slice belongs to the recording it replaces (past the end of a shorter one it is no
    sound at all), and so does the anchor that came with it; any other anchor is the moment's: a riser starts at its t."""
    if 'slice' in c:
        c.pop('anchor', None)
    for key in ('pick', 'id', 'uisfx', 'pack', 'slice'):
        c.pop(key, None)
    c['file'] = f


def build(inp, work):
    plan = jload(work / 'events.json') or {}
    events = [e for e in plan.get('events', []) if isinstance(e, dict) and isinstance(e.get('t'), (int, float))]
    dur = float(inp.get('duration') or 0)
    events = [e for e in events if 0 <= e['t'] <= dur + 0.05]
    if not events:
        raise RuntimeError('the sound plan has no moments')
    index_doc = jload(inp['index'], {}) or {}
    idx = index_doc.get('sounds', [])
    # the Openverse cache holds what earlier videos asked for by name (a servo for one video's robot): those answer the same
    # words again (index_search, openverse), never a general "hit" or "whoosh" of another video, so real-sfx's own picks read
    # an index without them (same ids: only the rows are left out)
    general = work / 'index_general.json'
    jsave(general, {**index_doc, 'sounds': [s for s in idx if s.get('library') != 'openverse-cache']})
    inp['general_index'] = str(general)
    say(f'{len(events)} moments to voice, {len(idx)} sounds in the libraries')
    # 1. the typed list real-sfx reads (kinds normalised); specific sounds remembered by their position
    typed, specific = [], {}
    for e in sorted(events, key=lambda e: e['t']):
        k = str(e.get('type') or 'pop').lower().strip()
        k = KIND.get(k, k)
        row = {'t': round(float(e['t']), 3), 'type': k}
        for key in ('len', 'g', 'n'):
            if isinstance(e.get(key), (int, float)):
                row[key] = e[key]
        typed.append(row)
        if e.get('query') or e.get('source') == 'earshot':
            specific[len(typed) - 1] = e
    jsave(work / 'typed.json', typed)
    # 2. real-sfx turns kinds into picks (roles, pitch cycles, fused clusters, typing runs, interface from the library)
    say('Choosing sounds for every moment ...')
    rs(inp, 'from_cues.py', work / 'typed.json', '--out', work / 'cues.json', '--ui', 'library', '--project', work,
       '--no-check', '--no-stems', '--no-retime', '--warp', 'off', '--drop-original',
       *(['--video', inp['video']] if inp.get('video') else []))
    sheet = jload(work / 'cues.json', {})
    cues = sheet.get('cues', [])
    # 3. the specific ones: a sound found by its words (library, then Openverse), or made in code (Earshot)
    used, budget, credits = {}, {'left': 12}, []
    labels = {}
    for i, e in specific.items():
        t = typed[i]['t']
        k = typed[i]['type']
        role = ROLE.get(k)
        hits = [c for c in cues if abs(float(c.get('t', -9)) - t) < 0.03 and not c.get('layer')]
        if not hits:
            continue
        c = hits[0]
        got, why = None, ''
        if e.get('source') != 'earshot' and e.get('query'):
            s = index_search(idx, e['query'], role, used)
            if s:
                got, why = s['path'], f'library: {s.get("name")}'
            else:
                ov = openverse(inp, e['query'], role or 'misc', budget)
                if ov:
                    got, why = str(ov[0]), f'Openverse: {ov[1].get("title")} ({ov[1].get("license")}, {ov[1].get("provider")})'
                    credits.append({k2: ov[1].get(k2) for k2 in ('title', 'creator', 'license', 'landing', 'provider')})
        # made in code: asked for by name, or a timed sweep (a whoosh / riser the length of its move) nothing else fits;
        # otherwise real-sfx's own pick for the kind stays (a real recording of the right role)
        if not got and (e.get('source') == 'earshot' or (k in ('riser',) and e.get('len'))):
            es = earshot(work, k, e.get('len'), i)
            if es:
                got, why = str(es), 'made in code (Earshot)'
        if got:
            take_file(c, got)
            if role:
                c['role'] = role
            used[got] = used.get(got, 0) + 1
            if e.get('len') and k in ('whoosh', 'wipe', 'riser'):
                c.setdefault('max_dur', round(max(0.3, float(e['len']) * 1.6), 2))
        labels[t] = (e.get('label') or e.get('query') or k, why)
    for c in cues:                                     # the director's words become the clip names
        lab = next((labels[t] for t in labels if abs(float(c.get('t', -9)) - t) < 0.03), None)
        ev = next((e for e in events if abs(float(e['t']) - float(c.get('t', -9))) < 0.03), None)
        if lab:
            c['label'] = str(lab[0])[:80]
            c['why'] = lab[1]
        elif ev and ev.get('label'):
            c['label'] = str(ev['label'])[:80]
        if ev and isinstance(ev.get('gain_db'), (int, float)):
            c['gain_db'] = float(c.get('gain_db', 0)) + max(-18.0, min(6.0, float(ev['gain_db'])))
        if ev and isinstance(ev.get('pan'), (int, float)):
            c['pan'] = max(-1.0, min(1.0, float(ev['pan'])))
    # 4. the bed under the whole film: one long dark steady recording, at the edge of hearing
    amb = plan.get('ambience')
    if isinstance(amb, dict) and amb.get('query') and dur > 3:
        s = index_search(idx, amb['query'], 'ambience', used)
        f = s['path'] if s else None
        if not f:
            ov = openverse(inp, amb['query'], 'ambience', budget)
            f = str(ov[0]) if ov else None
        if f:
            lvl = max(-60.0, min(-36.0, float(amb.get('level', -50))))
            cues.append({'t': 0.0, 'label': f'ambience: {amb["query"]}'[:80], 'file': f, 'role': 'ambience', 'bed': True,
                         'loop_to': round(dur, 2), 'level_dbfs': lvl, 'fade_curve': 'qsin'})
    sheet['cues'] = cues
    sheet['keep_audio'] = 'no'
    sheet.pop('base_audio', None)
    if not inp.get('video'):
        sheet.pop('video', None)
        sheet['duration'] = dur
    jsave(work / 'cues.json', sheet)
    # 5. place, process and level every sound; each one also as its own clip (the timeline's clips)
    say(f'Placing {len(cues)} sounds on their frames ...')
    clips_dir = work / 'clips'
    shutil.rmtree(clips_dir, ignore_errors=True)
    out = work / 'render' / 'sfx.mp4'
    rs(inp, 'mix.py', work / 'cues.json', '--out', out, '--export-clips', clips_dir, '--no-loudnorm', timeout=1200)
    rows = jload(clips_dir / 'sfx_clips.json', []) or []
    resolved = jload(work / 'render' / 'sfx_resolved_cues.json', {}) or {}
    res_cues = resolved.get('cues', []) if isinstance(resolved, dict) else []
    clips = []
    for r in rows:
        src = r.get('source_file') or ''
        rc = next((c for c in res_cues if abs(float(c.get('t', -9)) - float(r.get('t_moment', -1))) < 0.02 and c.get('label') == r.get('label')), {})
        low = src.replace('\\', '/').lower()
        lib = ('Openverse' if (inp.get('cache') and Path(src).is_relative_to(Path(inp['cache']))) or '/sfx/lib/openverse/' in low
               else 'Earshot' if '/earshot/' in low else 'library')
        # how loud it is (its loudest 400 ms) and how strong the director wanted it (g): the app levels each sound by its
        # role against the voice from these (peak levels made a sub drop as loud as the narration and a click inaudible)
        ev = next((e for e in events if abs(float(e['t']) - float(r.get('t_moment', -9))) < 0.03), None)
        g = float(ev['g']) if ev and isinstance(ev.get('g'), (int, float)) and ev['g'] > 0 else 1.0
        clips.append({'file': str(clips_dir / r['file']), 'start': r['start'], 'dur': r['duration'], 'moment': r['t_moment'],
                      'role': r['role'], 'label': r.get('label') or r['role'], 'layer': r.get('layer'), 'bed': r.get('bed'),
                      'source': src, 'from': lib, 'why': rc.get('why'), 'mmax': mmax(clips_dir / r['file']),
                      'gdb': round(max(-12.0, min(4.0, 20 * math.log10(g))), 2)})
    track = work / 'render' / 'sfx_sfx_track_nobed.wav'
    track = track if track.exists() else work / 'render' / 'sfx_sfx_track.wav'
    levels = {'voice_lufs': lufs(inp.get('voice')), 'sfx_lufs': lufs(track)}
    result = {'clips': clips, 'credits': credits, 'by': plan.get('by', 'director'), 'notes': plan.get('notes'),
              'video': inp.get('video'), 'duration': dur, 'made': time.time(), 'levels': levels}
    jsave(work / 'result.json', result)
    n_ov = sum(1 for c in clips if c['from'] == 'Openverse')
    n_es = sum(1 for c in clips if c['from'] == 'Earshot')
    say(f'{len(clips)} sounds placed ({n_ov} from Openverse, {n_es} made in code, the rest from the libraries)')
    return work / 'result.json'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', choices=['index', 'prepare', 'fallback', 'build'])
    ap.add_argument('--input')
    ap.add_argument('--work', required=True)
    a = ap.parse_args()
    work = Path(a.work)
    inp = jload(a.input, {}) if a.input else {}
    inp['work'] = str(work)
    try:
        if a.cmd == 'index':                     # the libraries in input.json's config -> its index (real-sfx build_index)
            out = rs(inp, 'build_index.py', timeout=3600)
            for line in out.splitlines():
                if re.search(r'indexed|tier|by library|by primary', line):
                    say(line.strip())
            print('RESULT', inp.get('index'), flush=True)
        elif a.cmd == 'prepare':
            print('RESULT', prepare(inp, work), flush=True)
        elif a.cmd == 'fallback':
            fallback(work)
            print('RESULT', work / 'events.json', flush=True)
        else:
            print('RESULT', build(inp, work), flush=True)
    except Exception as ex:
        print('ERROR', str(ex)[:600], flush=True)
        sys.exit(1)


if __name__ == '__main__':
    main()
