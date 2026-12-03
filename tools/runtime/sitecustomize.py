# General.x's own Python on Windows is python.org's embeddable one: its ._pth file runs it isolated, which leaves the
# script's own folder off sys.path (safe_path). Every other Python puts it first, and the pipeline's and the kits' scripts
# import their neighbours (sfxlib, common, ...), so this does what python normally does. Copied into its site-packages
# by the app (src/main/runtime.ts); drive.mjs runtimereal checks a script importing its neighbour.
import os
import sys

try:
    a = sys.argv[0] if sys.argv else ''
    # (a script: its folder; -m: the current folder, like python. Not for -c / the prompt: the app's probes run with -c
    # and must never import a stray module from wherever they happen to run)
    d = '' if a in ('-c', '') else os.getcwd() if a == '-m' else os.path.dirname(os.path.abspath(a))
    if d and d not in sys.path:
        sys.path.insert(0, d)
except Exception:
    pass
