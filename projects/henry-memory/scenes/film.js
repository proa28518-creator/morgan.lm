// scenes/film.js — henry-memory, Pass 1 (Build). One narrator (who: null on all 24 lines): the voice tells
// Henry Molaison's story in third person, so nobody lip-syncs; the cast ACTS every clause — faces, walks,
// points and props tied to the spoken words. Line texts are copied EXACTLY from scenes/CLAUSES.json (the locked
// Whisper transcript of audio/clean.json, 137 words); line N = clause N of the locked SHOT_PLAN.
// Cameras: one shot per clause, `path` moves throughout (path keys are never auto-raised, so the plan's ground
// tracks, low tilts and crane heights survive verbatim) + the real `orbit` move for C18. NO whip_pan anywhere.
// world.setOpts.timing is the single timing table scenes/set.js animates its hero objects from.
const WIN = { C01: [0.06, 1.64], C02: [1.64, 3.14], C03: [3.14, 5.14], C04: [5.14, 6.62], C05: [6.62, 8.34], C06: [8.34, 9.82],
  C07: [9.82, 11.32], C08: [11.32, 13.24], C09: [13.24, 15.0], C10: [15.3, 16.74], C11: [16.74, 18.38], C12: [18.38, 20.6],
  C13: [20.94, 22.06], C14: [22.06, 23.24], C15: [23.42, 25.18], C16: [25.3, 26.94], C17: [26.94, 28.62], C18: [28.66, 29.84],
  C19: [30.28, 31.62], C20: [31.62, 33.5], C21: [33.66, 35.48], C22: [35.48, 36.82], C23: [36.82, 38.66], C24: [38.66, 39.76] };
const K = (t, pos, target, fov = 26) => ({ t, pos, target, fov });
const SHOT = (t0, t1, keys) => ({ t0, t1, camera: { move: 'path', keys } });

export default {
  fps: 30, size: [1080, 1920],
  world: { set: 'own', setOpts: { timing: { windows: WIN, gurney: { t0: 13.24, x0: -2.3, v: 0 } } } },
  voice: { file: 'voice.wav', words: 'audio/clean.json', lines: [
    { who: null, text: 'مخك بمسل 2 في المية بس' },
    { who: null, text: 'من وزنجسك بس هو اللي شيء' },
    { who: null, text: 'كل زكريت حيات وليستهلك 20 في' },
    { who: null, text: 'المية منطقة جسمة كل دبعى 20' },
    { who: null, text: 'وضبس يعني أقل من أي لنبعند' },
    { who: null, text: 'في البلد سنة 3 و50 شابة' },
    { who: null, text: 'أمريكي اسمه هنا ري ملايسون عند' },
    { who: null, text: '27 سنة كمبيعني من صارة شديد' },
    { who: null, text: 'ملوشة عليك دور ولي مسكوبيل كرح' },
    { who: null, text: 'مخمس تشفه هرتفر قرر يشي لجزء' },
    { who: null, text: 'المسبب للصارة حتى زغيار اسمه على' },
    { who: null, text: 'صين العمليانك والصارة راح بس صحصلت' },
    { who: null, text: 'كرسه نري فقط قد ريته على' },
    { who: null, text: 'تكون أي زكر قديد' },
    { who: null, text: 'يتكلم معك عدي وبعد دائي ينسنك' },
    { who: null, text: 'تويف ادام بيصح كل يوم كأنه' },
    { who: null, text: 'اول يمفحيات سعيتهم حدش كن يارف' },
    { who: null, text: 'نرسيني دهه ومغزن الزكر' },
    { who: null, text: 'الدكاتر دخلوا في منطقة مكانوش فهمين' },
    { who: null, text: 'وزفتها أصنع نريف الظلعيش 55' },
    { who: null, text: 'سنسن بيشوف اهلو صعبو كأنه مغربة' },
    { who: null, text: 'الأول مر لحد ما ما يتسنة' },
    { who: null, text: 'تقلينو تماني ومن حلتودي العالم كله' },
    { who: null, text: 'فيه مزكرة اشتغلت الزيسين' },
  ] },
  cast: {
    henry:      { spec: 'cast/henry.json',     at: [1200, 0.9],      ry: 150 },
    scoville:   { spec: 'cast/scoville.json',  at: [1203.6, -2.3],   ry: 12 },
    nurse:      { spec: 'nurse',               at: [2796.2, -1.35],  ry: 85 },
    researcher: { spec: 'cast/researcher.json', at: [3997.8, 1.6],   ry: -30 },
    henry_mid:  { spec: 'cast/henry_mid.json', at: [4399.85, 1.75],  ry: -12 },
    henry_old:  { spec: 'cast/henry_old.json', at: [7198.95, 0.35],  ry: 35 },
    doc1: { spec: 'boss',     at: [6397.5, -3.5], ry: 5,  y: 1.7 },
    doc2: { spec: 'mara',     at: [6399.0, -3.5], ry: -5, y: 1.7 },
    doc3: { spec: 'inspector', at: [6400.5, -3.5], ry: 0,  y: 1.7 },
    doc4: { spec: 'dotty',    at: [6402.0, -3.5], ry: 8,  y: 1.7 },
  },
  acts: {
    henry: {
      place: [ { t: 'line:6.start', at: [1600.8, 0.6], ry: 178 },
               { t: 'line:8.start', at: [2400, 0.6], ry: 15 },
               { t: 'line:9.start', at: [2796.9, 0], ry: 90 },
               { t: 'line:10.start', at: [3200, -0.7], ry: -20 } ],
      walk: [ { t0: 8.45, path: [[1600.8, -4.5]], speed: 3.4 } ],
      clips: [ { clip: 'brace', t0: 11.42, params: {} },
               { clip: 'sit', t0: 13.24, params: { seat: .92 } },
               { clip: 'sit', t0: 15.3, params: { seat: 1.18 } } ],
      look: [ { t: 6.75, at: [1200.3, 2.5, -0.55] } ],
      face: [ { t: 'line:5.start-0.1', eyes: 'half', brow: 'worried', mouth: 'flat' },
              { t: 'line:5.word:3', eyes: 'wide', brow: 'up', mouth: 'o' },
              { t: 'line:8.start-0.1', expr: 'fear' },
              { t: 'line:8.word:6', eyes: 'wide', brow: 'worried', mouth: 'gulp' },
              { t: 'line:9.start', eyes: 'half', brow: 'off', mouth: 'flat' },
              { t: 'line:10.start', eyes: 'half', brow: 'off', mouth: 'tight' } ],
    },
    scoville: {
      place: [ { t: 'line:9.start', at: [2798.7, 1.35], ry: 95 },
               { t: 'line:10.start', at: [3201.35, -0.35], ry: -85 } ],
      clips: [ { clip: 'point', t0: 7.5, params: { side: 'R', dir: [-0.5, 0.35, 0.2] }, hold: .5, out: 6 },
               { clip: 'lean_over', t0: 16.2, params: {}, hold: .4, out: 6 } ],
      face: [ { t: 'line:5.start', eyes: 'open', brow: 'on', mouth: 'flat' },
              { t: 'line:9.start', eyes: 'open', brow: 'on', mouth: 'flat' },
              { t: 'line:10.word:4', eyes: 'stare', brow: 'knit', mouth: 'tight' } ],
    },
    nurse: { face: [ { t: 'line:9.start', eyes: 'open', brow: 'worried', mouth: 'flat' } ] },
    researcher: {
      place: [ { t: 'line:13.start', at: [4400.55, -0.3], ry: -135 },
               { t: 'line:15.start', at: [4796.3, -0.8], ry: 90 },
               { t: 'line:21.start', at: [7201.15, -0.15], ry: -35 },
               { t: 'line:23.start', at: [8001.9, 3.3], ry: -155 } ],
      walk: [ { t0: 18.7, path: [[3998.9, -2.8]], speed: 2.4 },
              { t0: 23.42, path: [[4798.8, -0.8], [4800.15, -2.35], [4801.85, 0.3]], speed: 4.2 } ],
      clips: [ { clip: 'point', t0: 20.3, params: { side: 'L', dir: [-0.4, 0.4, 0.15] }, hold: .4, out: 6 },
               { clip: 'put_down', t0: 21.64, params: { prop: 'toy_car', side: 'R', at: [4400, 0.62, -0.8] } },
               { clip: 'point', t0: 34.24, params: { side: 'R', dir: [0.25, -0.15, 0.3] }, hold: .5, out: 6 } ],
      look: [ { t: 23.55, at: [4796.6, 1.5, 0.7] } ],
      face: [ { t: 'line:12.start', eyes: 'open', brow: 'on', mouth: 'rest' },
              { t: 'line:13.start', eyes: 'open', brow: 'on', mouth: 'rest' },
              { t: 'line:15.word:6', eyes: 'smug', brow: 'on', mouth: 'smile' },
              { t: 'line:21.start', eyes: 'sad', brow: 'worried', mouth: 'flat' } ],
    },
    henry_mid: {
      place: [ { t: 'line:15.start', at: [4796.6, 0.7], ry: 90 },
               { t: 'line:16.start', at: [5199.1, -1.3], ry: 165 } ],
      walk: [ { t0: 23.42, path: [[4800.9, 0.7]], speed: 3.4 } ],
      clips: [ { clip: 'wave', t0: 24.72, params: { side: 'R' }, hold: .3, out: 5 },
               { clip: 'sit', t0: 25.3, params: { seat: .8 } } ],
      face: [ { t: 'line:14.start-0.1', expr: 'blank' },
              { t: 'line:14.word:4', eyes: 'stare', brow: 'off', mouth: 'flat', react: false },
              { t: 'line:15.start', eyes: 'open', brow: 'on', mouth: 'smile' },
              { t: 'line:15.word:6', eyes: 'arc', brow: 'on', mouth: 'smile' },
              { t: 'line:16.start', eyes: 'half', brow: 'off', mouth: 'flat' },
              { t: 'line:16.word:4', eyes: 'wide', brow: 'up', mouth: 'o' } ],
    },
    henry_old: {
      place: [ { t: 'line:23.start', at: [7999.6, 1.7], ry: 150 },
               { t: 'line:24.start', at: [8399.6, -0.5], ry: 155 } ],
      clips: [ { clip: 'sit', t0: 33.66, params: { seat: .55 } },
               { clip: 'sit', t0: 36.82, params: { seat: .78 } },
               { clip: 'sit', t0: 38.66, params: { seat: .81 } } ],
      look: [ { t: 33.8, at: [7200.25, 0.85, -0.6] } ],
      face: [ { t: 'line:21.start', eyes: 'sad', brow: 'worried', mouth: 'frown' },
              { t: 'line:21.word:6', eyes: 'wide', brow: 'up', mouth: 'o' },
              { t: 'line:23.start', eyes: 'half', brow: 'off', mouth: 'rest' },
              { t: 'line:24.start', eyes: 'arc', brow: 'off', mouth: 'smile' },
              { t: 'line:24.word:3', eyes: 'half', brow: 'off', mouth: 'smile' } ],
    },
    doc1: { clips: [ { clip: 'lean_over', t0: 30.72, params: {}, hold: 1, out: 8 } ], face: [ { t: 'line:19.word:4', eyes: 'wide', brow: 'knit', mouth: 'flat' } ] },
    doc2: { clips: [ { clip: 'lean_over', t0: 30.8, params: {}, hold: 1, out: 8 } ], face: [ { t: 'line:19.word:4', eyes: 'wide', brow: 'knit', mouth: 'flat' } ] },
    doc3: { clips: [ { clip: 'lean_over', t0: 30.88, params: {}, hold: 1, out: 8 } ], face: [ { t: 'line:19.word:5', eyes: 'stare', brow: 'quizzical', mouth: 'flat' } ] },
    doc4: { clips: [ { clip: 'lean_over', t0: 30.96, params: {}, hold: 1, out: 8 } ], face: [ { t: 'line:19.word:5', eyes: 'stare', brow: 'quizzical', mouth: 'flat' } ] },
  },
  props: [
    { id: 'leucotome', kind: 'leucotome', owner: 'scoville', in: 'hidden',
      keys: [ { t: 15.3, in: 'hand:R' }, { t: 16.74, in: 'hidden' } ] },
    { id: 'toy_car', kind: 'toy_car', owner: 'researcher', in: 'hidden',
      keys: [ { t: 20.94, in: 'hand:R' }, { t: 21.7, in: 'world', at: [4400, 0.62, -0.8] }, { t: 23.42, in: 'hidden' } ] },
    { id: 'notebook', kind: 'book', owner: 'henry_old', in: 'hidden', open: 0, color: '#5a3a2a',
      keys: [ { t: 36.82, in: 'hand:L' }, { t: 39.18, open: 1, ease: .3, optsOnly: true } ] },
    { id: 'orb', kind: 'ball', in: 'world', at: [4399.85, 2.62, 1.55], r: .16, colors: ['#ffd94d'],
      keys: [ { t: 22.94, r: .09 }, { t: 23.08, r: .17 }, { t: 23.2, r: .03 }, { t: 23.42, in: 'hidden' } ] },
  ],
  shots: [
    // C01 dolly_push_in — the glowing brain in the void, the 2% counter ticking on the word "2"
    SHOT(0, 1.64, [ K(0, [0, 2.15, 4.2], { object: 'brain' }, 28), K(1.64, [0, 2.0, 0.9], { object: 'brain' }, 28) ]),
    // C02 macro_insert — the scale readout beside the brain: 1.4 kg flips to 2% (pulled back: the whole readout text fits the frame now)
    SHOT(1.64, 3.14, [ K(1.64, [1.8, 2.05, 5.0], { object: 'readout' }, 30), K(3.14, [2.9, 2.0, 4.0], { object: 'readout' }, 30) ]),
    // C03 wide_establish — the memory palace hall, the golden beam sweeping the orb shelves
    SHOT(3.14, 5.14, [ K(3.14, [393, 2.6, 9], [400, 3.2, -10], 34), K(5.14, [407, 2.8, 9], [400, 3.2, -10], 34) ]),
    // C04 crane_down — from the palace ceiling down into the hippocampal cross-section
    // (r4: the dive now ENDS on the glowing hot spot instead of the section's dark centre — at the old
    //  end framing the hot spot sat at NDC y -2.5, out of frame, and the tile read near-black)
    SHOT(5.14, 6.62, [ K(5.14, [800, 8.6, -1], [799.5, 2.3, -4], 30), K(6.62, [799.5, 2.6, 1.8], [798.8, 2.2, -2.6], 30) ]),
    // C05 ots — over Henry's shoulder: the hologram chart, his 20% bar against the normal 100%
    // (r5: r4's 7-8 m pull-back still left the head 45% of frame height / 81% NDC wide, dead centre,
    //  and the % signs + HENRY/NORMAL labels clipped top/bottom (probe: NDC y +1.02/-1.01). Now at
    //  ~12 m, fov 40, camera shifted right (x 1201.7) and aimed high (chart y 3.6) so the head sits
    //  lower-left and small, and the full chart (signs y 5.63 down to labels y 0.28) fits.
    //  Scoville stays OUT by design.)
    SHOT(6.62, 8.34, [ K(6.62, [1201.7, 3.1, 13.6], { object: 'chart', offset: [0, 2.65, 0] }, 40), K(8.34, [1201.5, 3.05, 12.6], { object: 'chart', offset: [0, 2.65, 0] }, 40) ]),
    // C06 low_tilt_up — pavement to roofline of Hartford Hospital; Henry walks into the revolving doors
    // (r4: first key raised/aimed at his real head centre 2.54 — it was top-cut at NDC y +0.88 + rY .28)
    SHOT(8.34, 9.82, [ K(8.34, [1600.8, 0.9, 7.8], [1600.8, 2.1, -6], 30), K(9.82, [1600.8, 0.5, 5.2], [1600, 13, -7.5], 30) ]),
    // C07 macro_insert — the admission form, then the typewriter that is typing his name
    // (r4: first key pulled back to ~5.3 m at fov 34 — the form is 1.7 m wide and at the old ~2.4-3 m
    //  framing the header's right end sat at NDC x +2.59, out of frame: "ARTFORD HOS...")
    SHOT(9.82, 11.32, [ K(9.82, [2000.3, 3.2, 4.9], { object: 'form' }, 34), K(10.7, [2000.6, 2.6, 3.3], { object: 'form' }, 33), K(11.32, [2001.3, 1.5, 0.9], { object: 'typewriter' }, 32) ]),
    // C08 ecu_face — Henry, 27, afraid; the surgical light behind him
    // (r4: the old keys aimed at y 1.62, but the kit head centre sits at 2.60 — the "ECU" framed his
    //  chest and the sheet tile was a blue-torso-only frame. Now aimed at the real head centre and
    //  pulled back to ~3-3.6 m so the 1.0 m head ball reads as an ECU at rY ~0.72, centred.)
    SHOT(11.32, 13.24, [ K(11.32, [2400.35, 2.58, 3.6], { who: 'henry', offset: [0, 2.6, 0] }, 24), K(13.24, [2400.25, 2.56, 3.0], { who: 'henry', offset: [0, 2.6, 0] }, 24) ]),
    // C09 ground_track — the camera rides ahead-right of the gurney (Henry faces +X, so a front 3/4 shows his face,
    // the gurney and the corridor; the old side-on pass showed only his blue torso, face turned 90 deg away)
    // (r4: raised + pulled back and aimed at his seated head centre ~2.3-2.5 (offset 2.15): at the old
    //  keys his head rode at NDC y +0.60..+0.81 with rY .35-.39 — top-cut at the beat's first key and
    //  near-cut throughout. The track runs on the -z side: on the +z side Scoville [2798.7, +1.35]
    //  drifts into the cone as the camera advances and ends as a 28%-cover cut head at frame right;
    //  from -z he stays cleanly out (NDC x <= -2) and the nurse beside the lens stays out too.)
    SHOT(13.24, 15.3, [ K(13.24, [2799.7, 1.75, -4.7], { who: 'henry', offset: [0, 2.15, 0] }, 32), K(15.3, [2801.3, 1.8, -4.3], { who: 'henry', offset: [0, 2.15, 0] }, 32) ]),
    // C10 dolly_push_in — across the operating room to the leucotome in Scoville's hand
    // (r5: r4 fixed Henry's face but Scoville's foreground head ball still ate ~40% of the frame
    //  right, cut at the edge. Key 1 pulled back to ~10 m at fov 36 so both heads fit; Scoville
    //  turned ry -115 -> -85 (three-quarter back: face edge + glasses read, he still faces the
    //  patient) and key 2 pulled back to ~5 m so the push still ends on the leucotome.)
    SHOT(15.3, 16.74, [ K(15.3, [3207.4, 3.0, 8.6], [3200.0, 2.2, -0.6], 36), K(16.74, [3205.0, 2.75, 4.8], { prop: 'leucotome', offset: [-0.55, 0.75, 0] }, 36) ]),
    // C11 crane_up — the hospital from above at night; the sky ribbon writes Henry Molaison -> H.M.
    SHOT(16.74, 18.38, [ K(16.74, [3600, 3.2, 10], [3600, 1, -6], 36), K(18.38, [3600, 46, 32], [3600, 10, -13], 40) ]),
    // C12 wide_establish — the MIT lab: endless H.M. cabinets, the crumbling model, the lighting diagram
    SHOT(18.38, 20.94, [ K(18.38, [3994.5, 2.3, 7.5], [4001, 1.8, -3], 32), K(20.94, [3996.5, 2.1, 6.5], [4001, 1.8, -3], 32) ]),
    // C13 macro_insert — the wooden chair; the researcher's hand sets the toy car on its seat, push to the HM-1 plate
    // (pulled back + 3/4 from the side: at 1.3 m the 0.6 m car overflowed the frame and only its flat front face read)
    SHOT(20.94, 22.06, [ K(20.94, [4401.4, 1.0, 2.2], { object: 'chair', offset: [0, 0.62, 0] }, 30), K(22.06, [4401.1, 0.85, 1.35], { object: 'chair', offset: [0, 0.66, 0] }, 30) ]),
    // C14 ecu_face — older Henry stares at the car and knows nothing; the orb above his head dies on "قديد"
    // (r5: the old keys aimed at offset y 1.6 from 1.4 m — the real head centre is 2.60, so the probe
    //  put it at NDC y +3.39 (a chest-only frame, same fault class as the old C08). Pulled back to
    //  ~5 m at fov 30, aimed at the real head centre 2.45, so face + dying orb fit as a true ECU.)
    SHOT(22.06, 23.42, [ K(22.06, [4399.6, 2.1, 6.6], { who: 'henry_mid', offset: [0, 2.45, 0] }, 30), K(23.42, [4399.7, 2.05, 5.9], { who: 'henry_mid', offset: [0, 2.45, 0] }, 30) ]),
    // C15 ground_track — the garden walk; the researcher ducks behind the tree and is a stranger again
    // (r4: SIDE-FRONT track now — the camera leads the walkers from z +6.4, y ~2.0, fov 34. The old
    //  track ran behind them at y 0.5 through the flower bed (z 3.2-5.4, globes 0.33-1.1 m from the
    //  lens — one yellow globe filled a third of the t=23.95 frame), showed both backs (facing-dot
    //  -0.5/-1.0) and still top-cut both heads. A closer front track fails too: the two 1.0 m head
    //  balls + their 2.3 m z-spread do not fit a 9:16 frame under ~8 m. From z 6.4 — just past the
    //  flower bed — their spread falls along the view axis, both heads fit at rY ~0.25, Henry reads
    //  front-3/4 (facing-dot ~+0.4-0.9), and the bed passes below the lens, out of frame.)
    SHOT(23.42, 25.3, [ K(23.42, [4800.1, 2.0, 6.4], { whos: ['henry_mid', 'researcher'], offset: [0, 1.8, 0] }, 34), K(25.3, [4808.9, 2.05, 6.4], { whos: ['henry_mid', 'researcher'], offset: [0, 1.8, 0] }, 34) ]),
    // C16 low_tilt_up — from Henry's waking face at the pillow up the wall of identical March 15, 1953 pages
    SHOT(25.3, 26.94, [ K(25.3, [5199.2, 0.95, 1.9], [5199.1, 1.5, -1.3], 28), K(26.94, [5199.3, 1.3, 1.2], { object: 'calendar' }, 28) ]),
    // C17 crane_down — the dive into the synaptic cleft; the messengers cross, the spines stay dark
    // (r4: re-aimed at the crossing itself. The old dive aimed at the shore (y ~1) while the bulb and
    //  the five glowing messengers stayed at NDC y +1.5..+9.5 — out of frame — so the sheet tile was
    //  fully black. The crane now starts on the bulb/messengers and lands on their arrival shore.)
    SHOT(26.94, 28.66, [ K(26.94, [5600, 4.8, 6.4], [5600, 4.9, -5], 38), K(28.66, [5600, 2.6, 3.0], [5600, 1.7, -4.6], 38) ]),
    // C18 orbit_reveal — around the neuron cluster as its synapses light and it grows into the memory library
    { t0: 28.66, t1: 30.28, camera: { move: 'orbit', object: 'cluster', az0: -20, az1: 250, el: 18, dist: 8.5, height: 2.6, fov: 30 } },
    // C19 wide_establish — the anatomy theater from the side: doctors' faces, the TERRA INCOGNITA projection at frame edge
    // (camera kept CLOSE as authored: the nearest doctor's head stays big enough for the engine's end-frame check.
    //  The four doctors fit because they were clustered to 1.5 m spacing AND the aim shifted right onto their
    //  centre (target x 6400 -> 6401.5): a far camera shrank every head below the 150 px end-frame bar and the
    //  engine cut the film back to C15, so the pull-back is NOT the way to fit them.)
    SHOT(30.28, 31.62, [ K(30.28, [6408.5, 4.6, 7.5], [6401.5, 3.2, -2.0], 34), K(31.62, [6407.6, 4.3, 7.2], [6401.0, 3.2, -2.0], 34) ]),
    // C20 macro_insert — the paper: "55 YEARS OF H.M.", the digits firing neuron by neuron
    SHOT(31.62, 33.66, [ K(31.62, [6801.8, 2.2, 2.6], { object: 'paper', offset: [0, 1.2, 0] }, 30), K(33.66, [6800.6, 2.0, 0.9], { object: 'paper', offset: [0, 1.55, 0] }, 30) ]),
    // C21 ots — over elderly Henry's shoulder: the photo album, the researcher pointing at his own past
    // (r5: the old keys aimed at the album (y 0.72) from 2.7 m at fov 26 — the probe put Henry_old's
    //  head at NDC y +1.38 (out, top) and the album corners out left/right, so the OTS read as a
    //  plain album close-up. The 9:16 frame is too narrow to fit Henry (1.05 m left of axis) +
    //  researcher (1.15 m right) any closer than ~9 m, so the camera sits at ~9 m, fov 38, aimed
    //  between the heads and the album: all three fit, album still ~50% of frame width.)
    SHOT(33.66, 35.48, [ K(33.66, [7200.0, 2.2, 9.5], [7200.0, 1.05, -0.4], 38), K(35.48, [7200.0, 2.15, 9.0], [7200.0, 1.05, -0.4], 38) ]),
    // C22 dolly_push_in — across the LTP screen's sea of failing synapses to the one golden synapse that holds
    SHOT(35.48, 36.82, [ K(35.48, [7602.8, 2.0, 1.8], [7600, 2.4, -4.5], 28), K(36.82, [7601.3, 2.25, -2.2], { object: 'gold' }, 28) ]),
    // C23 crane_up — from the bedside, up and away: Earth wrapped in the neural web his case lit
    SHOT(36.82, 38.66, [ K(36.82, [8000.9, 1.6, 6.8], [8000, 1.1, 2.0], 34), K(38.66, [8000, 26, 34], { object: 'earth' }, 34) ]),
    // C24 ecu_face — the peaceful final face; the pull-back finds the Memory Log opening in his lap on "اشتغلت"
    // (r5: the old keys aimed at offset y 1.66/1.45 but the seated head centre is 2.06 — the probe put
    //  it at NDC y +1.03 at the end key, centre out of frame, so endFraming found no framed head at
    //  tEnd and froze the film on the C19 theater for the whole tail (r4 p01/p02 + 6 frozen sheet
    //  tiles). Aimed at the real head centre (2.0/1.8) and pulled back so face + notebook both fit:
    //  the last frame is framed, so the tail plays instead of freezing.)
    SHOT(38.66, 39.9, [ K(38.66, [8399.7, 1.9, 2.6], { who: 'henry_old', offset: [0, 1.95, 0] }, 26), K(39.9, [8399.85, 1.9, 4.3], { who: 'henry_old', offset: [0, 1.8, 0] }, 26) ]),
  ],
  captions: 'words',
  // endHold 6.3: dur lands in [46.06, 47.66], so the review sheet samples exactly 24 tiles (6x4 grid, zero black padding cells)
  endHold: 6.3,
};
