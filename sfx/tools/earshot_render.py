#!/usr/bin/env python3
"""Render one sound of Earshot's code bank (MIT, github.com/Leonxlnx/earshot) to a 48 kHz 16-bit WAV.

  python earshot_render.py ID OUT.wav [--dur S] [--apex S] [--pitch NOTE|HZ] [--seed N]
  python earshot_render.py --list            # every id, one per line

--dur makes the sound exactly that long, --apex puts its loudest moment that many seconds in (within ~5 ms):
used for moments a library recording cannot fit (a whoosh lasting exactly one transition, a riser ending on a hit).
Prints one JSON line with the measured onset / peak / end. Needs only numpy and scipy.
"""
import argparse
import json
import sys
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / 'earshot'))
import numpy as np  # noqa: E402
from earshot.forge import bank  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('id', nargs='?')
    ap.add_argument('out', nargs='?')
    ap.add_argument('--dur', type=float)
    ap.add_argument('--apex', type=float)
    ap.add_argument('--pitch')
    ap.add_argument('--seed', type=int)
    ap.add_argument('--list', action='store_true')
    a = ap.parse_args()
    if a.list:
        print('\n'.join(bank.ids()))
        return
    pitch = a.pitch
    if pitch is not None:
        try:
            pitch = float(pitch)
        except ValueError:
            pass
    y, meta = bank.render(a.id, seed=a.seed, dur=a.dur, apex=a.apex, pitch=pitch)
    y = np.asarray(y, dtype=np.float64)
    if y.ndim == 1:
        y = np.stack([y, y], axis=1)
    pcm = (np.clip(y, -1, 1) * 32767).astype('<i2')
    with wave.open(a.out, 'wb') as w:
        w.setnchannels(pcm.shape[1])
        w.setsampwidth(2)
        w.setframerate(48000)
        w.writeframes(pcm.tobytes())
    m = bank.meta_of(y) if hasattr(bank, 'meta_of') else {}
    print(json.dumps({'id': a.id, 'out': a.out, 'dur': round(len(y) / 48000, 4),
                      **{k: v for k, v in (m or {}).items() if isinstance(v, (int, float, str))}}))


if __name__ == '__main__':
    main()
