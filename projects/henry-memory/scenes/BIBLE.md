# BIBLE — henry-memory (Pass 1 / Build)

The story the voice tells: a narrator explains that 2% of the body — the brain — holds every memory a life
makes, then walks us through Henry Molaison: a 27-year-old admitted to Hartford Hospital in 1953, the operation
that removed the hippocampus on both sides, and the 55 years he lived afterwards unable to form a single new
memory — the man who taught science what memory is. One narrator, nobody speaks on screen: the cast acts the
words. Every line below is locked to `scenes/CLAUSES.json` / `audio/clean.json` (137 words, 39.76 s).

## Characters (cast/)

| id | who | spec | owned colour | where he lives |
|---|---|---|---|---|
| `henry` | Henry Molaison, 27, 1953 — slim, brown side-part, slate-blue jacket, dark-red tie | `cast/henry.json` | slate blue `#4a5a78` | office → exterior → pre-op → corridor (gurney) → OR table |
| `scoville` | Dr William Beecher Scoville — receding dark hair, square glasses, white coat, deep-green tie | `cast/scoville.json` | coat white / green `#1e5a46` | office → corridor → OR (holds the leucotome) |
| `nurse` | ward nurse, blonde ponytail, pale blue + white apron (built-in spec) | `nurse` | pale blue `#9cc3e0` | corridor, at the gurney's far side |
| `researcher` | the MIT researcher who tests him for decades — black side-part, round glasses, brown jacket | `cast/researcher.json` | brown `#6e4f30` | lab → testing room → garden → care room → final bedside |
| `henry_mid` | Henry in his 40s–50s — dark side-part greying, cream shirt, tan cardigan | `cast/henry_mid.json` | tan `#a8845c` | testing room → garden → bedroom |
| `henry_old` | Henry elderly — bald with white sides, round glasses, grey jumper | `cast/henry_old.json` | grey `#8b8d94` | care room → orbit bedside → final bedside |
| `doc1..doc4` | the 1990s theater gallery (built-in specs `boss`, `mara`, `inspector`, `dotty`) | built-in | mixed | anatomy theater, tier 2, standing |

## Props (scenes/props/ + built-ins)

| id | kind | owner | life |
|---|---|---|---|
| `leucotome` | `scenes/props/leucotome.js` — thin silver blade + dark grip, origin at the grip, tip socket forward | scoville | hidden → `hand:R` on the C10 cut (15.3) → hidden on the C11 cut (16.74) |
| `toy_car` | `scenes/props/toy_car.js` — red wooden toy sedan, white **HM-1** plate | researcher | hidden → `hand:R` on the C13 cut (20.94) → put down on the chair seat (21.7) → hidden on the C15 cut (23.42) |
| `notebook` | built-in `book`, cover `#5a3a2a`, starts closed (`open: 0`) | henry_old | hidden → `hand:L` on the C23 cut (36.82) → opens itself on «اشتغلت» (39.18, `open: 1`) — the Memory Log |
| `orb` | built-in `ball`, gold, r .16 | — (world) | floats over henry_mid's head in the testing room; flickers out via `r` keys on «قديد» (22.94–23.2) → hidden on the C15 cut |

Set hero objects (built and animated inside `set.js`, driven by the `timing.windows` table in film.js):
the void brain + 0%→1%→2% counter + scale readout (1.4 kg → 2%), the palace beam, the hologram chart
(Henry's bar shrinks 100%→20% of itself on «أقل»), the revolving door, the dancing typewriter keys, the gurney
with the glowing «هيبوكامبوس» temple overlay, the sky ribbon `Henry Molaison → H.M.`, the crumbling hippocampus
model + lighting neural diagram, the calendar page that materialises on «كل يوم», the five crossing vesicles,
the neuron cluster that grows into a library mid-orbit, the pulsing TERRA INCOGNITA label, the neuron-built
"55" firing in sequence, the one golden LTP synapse, Earth in its neural web + the "80" counter.

## Places (set.js — one group per place, origins 400 D apart on x)

| # | place (plan name) | x | the real thing | size / far end | practicals in frame | colour mood | air |
|---|---|---|---|---|---|---|---|
| P1 | MIND_PALACE_VOID | 0 | a brain floating in a dark studio void | disc r 26 / dome | brain halo, memory sparks, readout panel | near-black blue, pink brain, cyan print | still, sacred |
| P2 | MEMORY_PALACE_HALL | 400 | a library hall of memory shelves | 100 × 60 / back wall −24 | orb glow ×~300, 2 lamp posts | deep teal + amber orbs | hushed, endless |
| P3 | HIPPOCAMPUS_CROSS_SECTION | 800 | a giant brain-tissue cutaway | 90 × 60 / dome | heat rings, neuron lamps | violet + heat orange | scientific awe |
| P4 | NEUROLOGIST_OFFICE_1953 | 1200 | a 1953 doctor's office | 20 × 16 room / wall −6 | desk lamp, window, hologram chart | warm wood, cream walls | polite dread |
| P5 | HARTFORD_HOSPITAL_EXTERIOR | 1600 | a stone hospital façade | 36 wide, 17 tall / dome | lit windows, 2 lamp posts | day blue, grey stone | institutional |
| P6 | HOSPITAL_ADMISSION_DESK | 2000 | an admission desk, macro world | desk 13 wide / wall −8 | desk lamp, typewriter | dark wood, paper cream | bureaucratic |
| P7 | PRE_OP_ROOM | 2400 | a pre-op room | 16 × 14 / wall −5 | surgical light, IV bag | pale green, checker floor | sterile fear |
| P8 | HOSPITAL_CORRIDOR_INFINITE | 2800 | an endless hospital corridor | 110 long / EXIT at −46 | 13 ceiling panels, door lights | teal-grey, fluorescent | limbo |
| P9 | OPERATING_ROOM_1953 | 3200 | an operating theater | 16 × 14 / wall −5.5 | the great lamp, lightbox | deep teal tile | held breath |
| P10 | HOSPITAL_AERIAL_NIGHT | 3600 | the hospital as a night model | 170 × 130 / dome | window lights, 4 lamps, helipad | night blue-green | elegy |
| P11 | MIT_MEMORY_LAB_1960S | 4000 | a research lab of filing cabinets | 30 × 16 / wall −6 | desk lamp, wall screen | warm brown, steel grey | busy science |
| P12 | TESTING_ROOM_MINIMAL | 4400 | an almost empty testing room | 14 × 12 / wall −4.5 | window shaft, ceiling panel | pale, wooden floor | emptiness itself |
| P13 | HOSPITAL_GARDEN_PATH | 4800 | a hospital garden path | 120 × 80 / façade −15 | 2 lamp posts, flower beds | green + day blue | false normality |
| P14 | HENRY_BEDROOM_CALENDAR_WALL | 5200 | a small bedroom, one wall of calendars | 15 × 13 / wall −4 | nightstand lamp, dawn window | warm dim | gentle horror |
| P15 | SYNAPTIC_CLEFT_MICRO | 5600 | inside a synaptic cleft | shore r 30 / dome | vesicle glow, molecule sparks | deep purple | microscopic |
| P16 | HIPPOCAMPUS_NEURON_CLUSTER | 6000 | a neuron cluster becoming a library | disc r 20 / shelf ring r 9.5 | synapse dots, 2 lamps | violet + gold | wonder |
| P17 | NEUROANATOMY_THEATER_1990S | 6400 | a tiered anatomy theater | 20 × 26 / wall −12 | ceiling panels, projection | slate purple | academic |
| P18 | RESEARCH_PAPER_CLOSEUP | 6800 | a giant paper on a study desk | page 7.5 × 9.4 / wall −7 | desk lamp | dark study, cream page | reverent |
| P19 | MEMORY_CARE_ROOM_PHOTOS | 7200 | a care-home sitting room | 15 × 12 / wall −4.5 | floor lamp, window | warm amber | tender |
| P20 | LTP_TIMELAPSE_SCREEN | 7600 | a dark lab corner, one big monitor | 16 × 13 / wall −5 | screen, rack blinkers | dark blue, red failures, one gold | hope, singular |
| P21 | EARTH_ORBIT_NEURAL_LEGACY | 8000 | a bedside, then Earth from orbit | Earth r 26 at z −58 / stars r 220 | bedside lamp, the "80" counter | black + earth blue | legacy |
| P22 | HENRY_FINAL_MOMENT_BEDSIDE | 8400 | a quiet final bedroom | 14 × 12 / wall −4 | nightstand lamp, moon window | warm + moonlight | peace |

## Lines — who does what on each clause (all lines: narrator, `who: null`)

| line | place | beat in one breath | the action word | acted by | story prop |
|---|---|---|---|---|---|
| C01 | void | the brain is only 2% of you | «2» (0.76) | the counter ticks 0→2 on the brain | brain + counter (set) |
| C02 | void | …and that 2% is the thing itself | «شيء» (2.92) | readout flips 1.4 kg → 2% | scale readout (set) |
| C03 | hall | it holds every memory of a life | «20» (4.64) | the golden beam sweeps the shelves | orb shelves + beam (set) |
| C04 | hippocampus | one small region does it all | «20» (6.42) | crane dives into the hot cross-section | cross-section (set) |
| C05 | office | Henry's share measures less | «أقل» (7.5) | scoville points; Henry's bar shrinks; Henry's eyes widen | hologram chart (set) |
| C06 | exterior | Hartford, 1953, a young man arrives | «شابة» (9.34) | henry walks into the revolving doors | façade + plaque (set) |
| C07 | admission | an American named Henry Molaison | «ملايسون» (10.62) | typewriter keys dance; camera finds the machine | form + typewriter (set) |
| C08 | pre-op | 27 years old, severe seizures | «شديد» (12.9) | henry braces; fear face → gulp | surgical light (set) |
| C09 | corridor | wheeled in; Scoville walks with him | «مسكوبيل» (14.22) | ground track rides beside the gurney; temple overlay glows | gurney (set) |
| C10 | OR | Scoville decides to remove the part | «قرر» (16.0) | scoville leans in, stare/knit; dolly reaches the blade | **leucotome** |
| C11 | aerial | the seizures' cause — and his name shrinks | «زغيار اسمه» (17.74) | crane rises; the sky ribbon unfurls to H.M. | ribbon (set) |
| C12 | lab | the operation done, the seizures gone — but | «صحصلت» (20.16) | researcher walks the cabinets, points; model crumbles; diagram lights | model + screen (set) |
| C13 | testing | a chair, a toy car, seen before | «ريته» (21.78) | researcher puts the car down on the chair | **toy_car** |
| C14 | testing | he cannot form any new memory | «قديد» (22.94) | henry_mid blank stare, dead still; the orb dies | **orb** |
| C15 | garden | he chats, the man steps behind a tree… | «ينسنك» (24.68) | both walk; researcher ducks behind the tree; henry waves, introduces himself again | tree (set) |
| C16 | bedroom | he wakes every day as if it were the first | «كل يوم» (26.12) | a new calendar page materialises over the bed | calendar wall (set) |
| C17 | synapse | the first day of his life, every day | «حدش كن يارف» (27.94) | vesicles cross; the spines stay dark | vesicles (set) |
| C18 | cluster | this is the memory storehouse | «ومغزن الزكر» (29.2) | synapses light in sequence; shelves grow mid-orbit | cluster → library (set) |
| C19 | theater | doctors entered a region they did not understand | «مكانوش فهمين» (31.02) | four doctors lean forward, wide/knit faces | TERRA INCOGNITA (set) |
| C20 | paper | his case made the science: 55 | «55» (33.0) | the neuron dots inside "55" fire in sequence | paper (set) |
| C21 | care room | he sees his family as strangers | «مغربة» (35.16) | researcher points at the album; henry_old's face breaks | album (set) |
| C22 | LTP screen | the first stable trace at last holds | «يتسنة» (36.6) | dolly finds the one golden synapse in a sea of failures | screen + gold (set) |
| C23 | orbit | at 80 he leaves — and lights the whole world | «العالم كله» (37.96) | crane leaves the bedside; Earth glows with the web | Earth (set) |
| C24 | final bedside | in him, a notebook kept working | «اشتغلت» (39.18) | the notebook opens itself in his lap; his face rests in a smile | **notebook** |

## Colour script

Void black-blue and brain pink open the film; the palace warms it (teal + amber). The 1953 hospital block runs
cream, stone and pale green — institutional calm that tightens to OR teal. The lab years warm to wood and steel;
the testing room drains to near-empty pale; the garden lies with full daylight green. The bedroom dims to amber;
the micro world goes violet; the theater slate; the paper cream-on-dark; the care room amber again; the LTP
corner almost black with a single gold point; orbit black and earth-blue; the final room warm lamplight with a
cool moon window. Henry's owned colour travels with him: slate blue (young) → tan (middle) → grey (old) — the
man fades as the science brightens.
