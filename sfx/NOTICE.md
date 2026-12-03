# Automatic sound: what is in here and whose it is

- `tools/real-sfx/`: **real-sfx** by Alexander Korbanov / Clipwing (https://github.com/Clipwing/skills, `skills/real-sfx`).
  Scripts MIT. Its bundled UI sounds (`vendor/node_modules/uisfx`): code MIT, sounds CC0 (see the LICENSE files there).
  Changed here: `common.py` knows the Creatorize library types (hit, sub_drop, weapon, fire ...); `look.py` makes its
  contact sheets without time labels where ffmpeg has no `drawtext` (Homebrew's plain ffmpeg on a Mac).
- `tools/earshot/`: the `forge` part of **earshot** by Leon Lin (https://github.com/Leonxlnx/earshot), MIT (LICENSE).
  Only the code-made sound bank is used (numpy + scipy); no models.
- `lib/earshot/`: sounds rendered from that bank (`scripts/sfx/pack-earshot-bank.mjs`), MIT like the code that makes them.
- `lib/openverse/`: CC0 recordings found through **Openverse** (https://openverse.org), mostly from Freesound; each one's
  title, creator and page are in its `catalog.json` (`scripts/sfx/build-starter-library.mjs`). CC0: no credit needed.
- At run time the app searches Openverse for CC0 and public-domain sounds only and keeps them in
  `<workspace>/assets/sfx-openverse/` with the same catalog.
- `tools/auto_sfx.py`, `director.md`: Creatorize's own glue (the app's code licence).
