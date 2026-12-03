"""Voice trim with no gaps (3D Cartoon Shorts (New), the default of a cartoon project): the silences of a voiceover go,
cutting ONLY in measured silence, with a 15 ms buffer kept each side and a 5 ms equal-power crossfade.

It is charsys tools/trim_voice.py (the S-4 and backrooms runs) with the film flags as defaults
(--thresh-db -30 --rel-db 0 --min-gap-ms 50 --word-guard), the same maths line for line, decoded and written without
soundfile (ffmpeg decodes the voiceover at its own rate as 64-bit floats, the wave module writes the result), so the
app's own Python (numpy + scipy) runs it.

  python voice_trim.py <project> [--undo] [options]
      audio/source.* (decoded as it is) -> audio/clean.wav (48 kHz mono, 16-bit, what every step of the app reads),
      audio/cuts.json (the removed ranges in voiceover time: the app moves word times and audio layers with them),
      audio/trim_map.json (the kept segments, the settings, the fingerprint of the clean.wav it wrote).
      Word protection: audio/clean.json (the words of the UNTRIMMED voice; the app transcribes it right before this).
      Keeps the untrimmed voice: audio/clean.orig.wav + audio/clean.orig.json. Run again: starts from the voiceover again
      (idempotent). --undo puts the untrimmed voice back.
  python voice_trim.py --in IN --out OUT [--protect PARAKEET.json] [--map MAP.json] [--bits 24]
      one file, the way trim_voice.py runs (the parity check against it).

How it decides (never from word timings alone: that cut real words on 2026-11-04):
  * RMS on 10 ms windows, 2.5 ms hop. Speech level = median dBFS of the frames above -60 dBFS.
  * Silence threshold = min(--thresh-db, speech median - --rel-db).
  * A sample is silent only if every RMS window covering it is below the threshold.
  * A silent run longer than --min-gap-ms keeps --buffer-ms of silence on each side; the middle is removed.
    Leading / trailing silence of the file is cut to --buffer-ms too.
  * Soft word tails / onsets stay down to --tail-db (at most --tail-max-ms each side).
  * With word protection: a stop closure inside a word ("s-c-reaming") is never shortened, and (--word-guard) a cut never
    reaches into a recognised word.
  * The voiceover's deliberate pauses (.suite/tts/pauses.json, beats a generated voice was asked for) are never cut.
  * Joins: an equal-power crossfade of --xfade-ms laid over the silence. Output resampled with scipy resample_poly.
Prints one line: VOICE TRIM <old> s -> <new> s (<n> cuts, longest gap <g> ms).
"""
import argparse, glob, hashlib, json, math, os, shutil, subprocess, sys, tempfile, time, wave
from fractions import Fraction
import numpy as np


def patient(do, name):
    """Windows refuses to replace a file while anything has it open (a player that stopped buffering, a scanner, a sync app:
    PermissionError, WinError 5 or 32), and they let go by themselves: try again for up to about 15 s, then say so plainly."""
    for wait in (.05, .1, .2, .3, .5, .75, 1, 1, 1.5, 1.5, 2, 2, 2, 2):
        try:
            return do()
        except PermissionError:
            time.sleep(wait)
    try:
        return do()
    except PermissionError:
        raise SystemExit(f'audio/{name} is held open by another program (an antivirus, a sync app or a player). Wait a moment and try again; if it keeps happening, close that program.')


def replace(tmp, p):
    try:
        patient(lambda: os.replace(tmp, p), os.path.basename(p))
    except BaseException:
        try: os.remove(tmp)
        except OSError: pass
        raise


# ------------------------------------------------------------------ decode / encode (no soundfile)
def ffmpeg():
    return os.environ.get('CZ_FFMPEG') or 'ffmpeg'


def read_wav_float(p):
    """A WAV ffmpeg wrote as 64-bit float PCM -> (samples [n, channels], rate)."""
    b = open(p, 'rb').read()
    if b[:4] not in (b'RIFF', b'RF64') or b[8:12] != b'WAVE':
        raise SystemExit('voice trim: the decoded voice is not a WAV file')
    o, ch, sr, bits, fmt = 12, 1, 48000, 64, 3
    while o + 8 <= len(b):
        cid, size = b[o:o + 4], int.from_bytes(b[o + 4:o + 8], 'little')
        if cid == b'fmt ':
            fmt = int.from_bytes(b[o + 8:o + 10], 'little'); ch = int.from_bytes(b[o + 10:o + 12], 'little')
            sr = int.from_bytes(b[o + 12:o + 16], 'little'); bits = int.from_bytes(b[o + 22:o + 24], 'little')
            if fmt == 0xFFFE: fmt = int.from_bytes(b[o + 32:o + 34], 'little')
        if cid == b'data':
            if size in (0, 0xFFFFFFFF) or o + 8 + size > len(b): size = len(b) - o - 8
            if fmt != 3 or bits != 64: raise SystemExit(f'voice trim: unexpected decoded format {fmt}/{bits}')
            n = size // (8 * ch)
            return np.frombuffer(b[o + 8:o + 8 + n * 8 * ch], '<f8').reshape(-1, ch), sr
        o += 8 + size + (size & 1)
    raise SystemExit('voice trim: no audio in the decoded voice')


def decode(src):
    """Any file ffmpeg reads -> float64 samples at the file's own rate, every channel (exact for PCM: s16 / 32768,
    s24 / 8388608, the same numbers soundfile reads)."""
    fd, tmp = tempfile.mkstemp(suffix='.wav', prefix='cz-trim-'); os.close(fd)
    try:
        try:
            r = subprocess.run([ffmpeg(), '-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-vn', '-c:a', 'pcm_f64le', '-f', 'wav', tmp],
                               capture_output=True, text=True)
        except FileNotFoundError:
            raise SystemExit("voice trim: 'ffmpeg' is not recognized (ffmpeg: not found)")
        if r.returncode != 0: raise SystemExit('voice trim: ffmpeg could not read the voiceover: ' + (r.stderr.strip().splitlines() or ['?'])[-1])
        return read_wav_float(tmp)
    finally:
        try: os.remove(tmp)
        except OSError: pass


def write_wav(p, y, sr, bits):
    """float -> PCM WAV, mono. 24-bit is quantised exactly as soundfile writes PCM_24 (float32, scaled to 32-bit, rounded,
    shifted down 8 bits): bit-identical to trim_voice.py's file. 16-bit (the app's clean.wav): rounded to nearest."""
    y64 = np.asarray(y, dtype=np.float32).astype(np.float64)
    if bits == 24:
        v = (np.clip(np.rint(y64 * 2147483648.0), -2147483648, 2147483647).astype(np.int64) >> 8).astype('<i4')
        raw = np.stack([(v & 0xFF), (v >> 8) & 0xFF, (v >> 16) & 0xFF], axis=1).astype(np.uint8).tobytes()
        width = 3
    else:
        raw = np.clip(np.rint(y64 * 32768.0), -32768, 32767).astype('<i2').tobytes()
        width = 2
    tmp = p + '.tmp'
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(width); w.setframerate(sr); w.writeframes(raw)
    replace(tmp, p)


# ------------------------------------------------------------------ the maths of trim_voice.py, unchanged
def frame_db(x, sr, win_ms=10.0, hop_ms=2.5):
    win = max(1, int(round(sr * win_ms / 1000)))
    hop = max(1, int(round(sr * hop_ms / 1000)))
    n = max(1, 1 + (len(x) - win) // hop)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    idx = np.minimum(idx, len(x) - 1)
    rms = np.sqrt(np.mean(x[idx] ** 2, axis=1) + 1e-20)
    return 20 * np.log10(rms + 1e-12), win, hop


def silent_mask(x, sr, thresh_db):
    """Per-sample: True when every 10 ms window covering the sample is below thresh_db."""
    db, win, hop = frame_db(x, sr)
    loud = np.zeros(len(x) + win + hop, dtype=np.int32)
    for i in np.nonzero(db >= thresh_db)[0]:
        s = i * hop
        loud[s] += 1
        loud[s + win] -= 1
    covered = np.cumsum(loud)[: len(x)] > 0
    return ~covered


def runs(mask):
    d = np.diff(np.concatenate([[0], mask.astype(np.int8), [0]]))
    return list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))


def trim(x, sr, a, protect, keep_pauses=()):
    """x: mono float64 at sr. protect: [(start, end, word)] of THIS audio. keep_pauses: [(s, e)] seconds never cut.
    -> (out float64 at sr, removed [(r0, r1)] samples, seg_map, thr, longest_gap_ms, kept_inside)"""
    db, _, _ = frame_db(x, sr)
    act = db[db > -60]
    med = float(np.median(act)) if len(act) else -30.0
    thr = min(a.thresh_db, med - a.rel_db)
    sil = silent_mask(x, sr, thr)
    buf = int(round(sr * a.buffer_ms / 1000))
    xf = int(round(sr * a.xfade_ms / 1000))
    half = xf // 2
    ming = int(round(sr * a.min_gap_ms / 1000))
    kept_inside = []
    deep = silent_mask(x, sr, a.tail_db) if a.tail_db < thr else sil
    tcap = int(round(sr * a.tail_max_ms / 1000))

    def soft_edges(s, e):
        d = np.nonzero(deep[s:e])[0]
        if len(d) == 0:
            return s, e
        s2 = s + min(int(d[0]), tcap)
        e2 = e - min(int(e - s - 1 - d[-1]), tcap)
        return s2, max(s2, e2)

    removed = []
    for s, e in runs(sil):
        if any(ps < e / sr and pe > s / sr for ps, pe in keep_pauses):   # a beat the voiceover was asked for
            continue
        if s == 0:
            _, e2 = soft_edges(s, e)
            if e2 - buf > 0:
                removed.append((0, e2 - buf))
            continue
        if e == len(x):
            s2, _ = soft_edges(s, e)
            if len(x) - (s2 + buf) > 0:
                removed.append((s2 + buf, len(x)))
            continue
        inw = [w for w in protect if w[0] + 0.01 < s / sr and e / sr < w[1] - 0.01 and (e - s) / sr < a.protect_max_ms / 1000]
        if inw and e - s > max(ming, 2 * buf + xf + 1):
            kept_inside.append((s / sr, e / sr, inw[0][2]))
            continue
        s, e = soft_edges(s, e)
        if a.word_guard and protect:
            inside_run = False
            for ws_, we_, _w in protect:
                ws, we = int(ws_ * sr), int(we_ * sr)
                if ws <= s < we:
                    s = we
                if ws < e <= we:
                    e = ws
                if s < ws and we < e:
                    inside_run = True
            if inside_run:
                continue
        if e - s > max(ming, 2 * buf + xf + 1):
            removed.append((s + buf, e - buf))

    keep, cur = [], 0
    for r0, r1 in removed:
        if r0 > cur:
            keep.append((cur, r0))
        cur = r1
    if cur < len(x):
        keep.append((cur, len(x)))
    out = np.zeros(0)
    seg_map = []
    win = np.linspace(0, math.pi / 2, xf) if xf > 0 else np.zeros(0)
    fade_in, fade_out = np.sin(win), np.cos(win)
    for k, (s0, s1) in enumerate(keep):
        a0 = s0 - half if (k > 0) else s0
        a1 = s1 + half if (k < len(keep) - 1) else s1
        a0, a1 = max(0, a0), min(len(x), a1)
        seg = x[a0:a1].copy()
        if k == 0 or xf == 0:
            dst = len(out)
            out = np.concatenate([out, seg])
        else:
            dst = len(out) - xf
            tail = out[-xf:] * fade_out + seg[:xf] * fade_in
            out = np.concatenate([out[:-xf], tail, seg[xf:]])
        seg_map.append({"src_start": a0 / sr, "src_end": a1 / sr, "dst_start": dst / sr})
    if not len(out):   # all silence: nothing to keep, keep the file as it is
        out, removed, seg_map = x.copy(), [], [{"src_start": 0.0, "src_end": len(x) / sr, "dst_start": 0.0}]
    sil2 = silent_mask(out, sr, thr)
    gaps = [(e - s) for s, e in runs(sil2) if s > 0 and e < len(out)]
    longest = max(gaps) / sr * 1000 if gaps else 0.0
    return out, removed, seg_map, thr, longest, kept_inside


def finish(out, sr, to_sr):
    """resample to to_sr (scipy resample_poly, as trim_voice.py) and keep the peak under 0.999"""
    if to_sr != sr:
        from scipy.signal import resample_poly
        fr = Fraction(to_sr, sr).limit_denominator(1000)
        y = resample_poly(out, fr.numerator, fr.denominator)
    else:
        y = out
    peak = float(np.max(np.abs(y))) if len(y) else 0
    if peak > 0.999:
        y = y * (0.999 / peak)
    return y


def words_of(p):
    try:
        return [(float(w['start']), float(w['end']), str(w.get('word', ''))) for w in json.load(open(p, encoding='utf-8-sig')).get('words', [])
                if isinstance(w, dict) and 'start' in w and 'end' in w]
    except Exception:
        return []


def fingerprint(p):
    h = hashlib.sha1()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()[:16]


def jsave(p, obj, indent=None):
    tmp = p + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f: json.dump(obj, f, indent=indent)
    replace(tmp, p)


# ------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project', nargs='?')
    ap.add_argument('--in', dest='inp'); ap.add_argument('--out'); ap.add_argument('--protect', default='')
    ap.add_argument('--map', default=''); ap.add_argument('--bits', type=int, default=None, choices=[16, 24])
    ap.add_argument('--undo', action='store_true')
    ap.add_argument('--buffer-ms', type=float, default=15.0)
    ap.add_argument('--thresh-db', type=float, default=-30.0)
    ap.add_argument('--rel-db', type=float, default=0.0)
    ap.add_argument('--min-gap-ms', type=float, default=50.0)
    ap.add_argument('--xfade-ms', type=float, default=5.0)
    ap.add_argument('--sr', type=int, default=48000)
    ap.add_argument('--protect-max-ms', type=float, default=150.0)
    ap.add_argument('--no-word-guard', dest='word_guard', action='store_false')
    ap.add_argument('--tail-db', type=float, default=-55.0)
    ap.add_argument('--tail-max-ms', type=float, default=60.0)
    a = ap.parse_args()
    params = {k: getattr(a, k) for k in ('buffer_ms', 'thresh_db', 'rel_db', 'min_gap_ms', 'xfade_ms', 'tail_db', 'tail_max_ms', 'protect_max_ms', 'word_guard')}

    if a.inp:   # one file, as trim_voice.py
        if not a.out: raise SystemExit('voice trim: --out is needed with --in')
        x, sr = decode(a.inp); x = x.mean(axis=1)
        out, removed, seg_map, thr, longest, kept = trim(x, sr, a, words_of(a.protect) if a.protect else [])
        y = finish(out, sr, a.sr)
        write_wav(a.out, y, a.sr, a.bits or 24)
        if a.map:
            jsave(a.map, {"sr_in": sr, "threshold_db": thr, "buffer_ms": a.buffer_ms, "xfade_ms": a.xfade_ms, "segments": seg_map,
                          "cuts": [[r0 / sr, r1 / sr] for r0, r1 in removed], "old_len": len(x) / sr, "new_len": len(y) / a.sr, "longest_gap_ms": longest}, 1)
        print(f'VOICE TRIM {len(x) / sr:.3f} s -> {len(y) / a.sr:.3f} s ({len(removed)} cuts, longest gap {longest:.1f} ms, threshold {thr:.1f} dBFS)')
        return

    if not a.project: raise SystemExit('voice trim: give the project folder (or --in/--out)')
    proj = os.path.abspath(a.project); A = os.path.join(proj, 'audio'); P = lambda n: os.path.join(A, n)
    try: tm = json.load(open(P('trim_map.json'), encoding='utf-8'))
    except Exception: tm = {}
    ours = os.path.exists(P('clean.wav')) and tm.get('wrote') == fingerprint(P('clean.wav'))
    if a.undo:
        if ours and os.path.exists(P('clean.orig.wav')):
            patient(lambda: shutil.copyfile(P('clean.orig.wav'), P('clean.wav')), 'clean.wav')
            if os.path.exists(P('clean.orig.json')): patient(lambda: shutil.copyfile(P('clean.orig.json'), P('clean.json')), 'clean.json')
            jsave(P('cuts.json'), [])
        for f in ('trim_map.json', 'clean.orig.wav', 'clean.orig.json'):
            if os.path.exists(P(f)): os.remove(P(f))
        print('VOICE TRIM undone'); return
    src = next(iter(sorted(f for f in glob.glob(os.path.join(A, 'source.*')) if not f.endswith(('.json', '.incoming')))), None)
    if not src: raise SystemExit('voice trim: no audio/source.* (add the voiceover first)')
    if not os.path.exists(P('clean.wav')): raise SystemExit('voice trim: no audio/clean.wav (clean the audio first)')
    # a clean.wav this script did not write is the untrimmed voice: it (and the words timed on it) become the originals
    if not ours:
        shutil.copyfile(P('clean.wav'), P('clean.orig.wav'))
        fresh = os.path.exists(P('clean.json')) and os.path.getmtime(P('clean.json')) >= os.path.getmtime(P('clean.wav')) - 1
        if fresh: shutil.copyfile(P('clean.json'), P('clean.orig.json'))
        elif os.path.exists(P('clean.orig.json')): os.remove(P('clean.orig.json'))
    protect = words_of(P('clean.orig.json')) if os.path.exists(P('clean.orig.json')) else []
    keep_pauses = []
    try:
        kp = json.load(open(os.path.join(proj, '.suite', 'tts', 'pauses.json'), encoding='utf-8'))
        if os.path.basename(src) == 'source.wav' and kp.get('size') == os.path.getsize(src): keep_pauses = [(float(s), float(e)) for s, e in kp.get('keep', [])]
    except Exception: pass
    x, sr = decode(src); x = x.mean(axis=1)
    if not len(x): raise SystemExit('voice trim: the voiceover has no audio')
    out, removed, seg_map, thr, longest, kept = trim(x, sr, a, protect, keep_pauses)
    y = finish(out, sr, a.sr)
    write_wav(P('clean.wav'), y, a.sr, a.bits or 16)
    cuts = [[round(r0 / sr, 6), round(r1 / sr, 6)] for r0, r1 in removed]
    jsave(P('cuts.json'), cuts)
    jsave(P('trim_map.json'), {"kind": "film", "source": os.path.basename(src), "sr_in": sr, "threshold_db": thr, "params": params,
                               "protected_words": len(protect), "kept_pauses": len(keep_pauses), "segments": seg_map, "cuts": cuts,
                               "kept_inside_words": [[round(s, 3), round(e, 3), w] for s, e, w in kept],
                               "old_len": len(x) / sr, "new_len": len(y) / a.sr, "longest_gap_ms": longest, "wrote": fingerprint(P('clean.wav'))}, 1)
    print(f'VOICE TRIM {len(x) / sr:.3f} s -> {len(y) / a.sr:.3f} s ({len(removed)} cuts, longest gap {longest:.1f} ms, '
          f'threshold {thr:.1f} dBFS, {len(protect)} words protected{", " + str(len(keep_pauses)) + " pauses kept" if keep_pauses else ""})')


if __name__ == '__main__':
    main()
