# General.x — بروتوكول التشغيل الذاتي عبر جسر Muse (صفر API خارجي)

هذا البروتوكول يُعطى لوكيل **Muse** لإدارة إنتاج أي شورت في **General.x** بالكامل من `Pass 0` إلى الرندر النهائي على الـ 20 جهاز بدون أي مفاتيح API خارجية.

## القواعد الثلاث الحاكمة
1. **تقسيم الأدوار:** Muse يكتب الملفات النصية فقط (`scenes/*.js`, `scenes/SHOT_PLAN.json`, `blender/build_set.py`, `.bridge/request.json`) ويدفعها بـ `git push`. مصنع GitHub Actions (`muse-bridge.yml`) يفحص، يشغّل Blender 5.2.3، يرندر اللقطات، ويرفع النتائج كـ **Artifacts فقط** (لا يدفع أي commits أبداً — صفر حلقات لا نهائية).
2. **استقلالية الناقد الأعمى:** بعد كل مرحلة (`Pass 1..5`)، يفتح Muse **وكيلاً فرعياً جديداً (Fresh Subagent)** لم يرَ الكود ولا سياق البناء، ويُعطيه **فقط** صور الـ Artifact المسمى `muse-bridge-pass-<N>-r<R>-blind-critic-images` + معايير القبول. لا يُسمح للناقد برؤية `.key.txt` أو `lessons/`.
3. **الالتزام الحرفي بالصوت:** في `scenes/film.js`، يُمنع تغيير أي حرف عن `audio/clean.json` / `audio/script.txt`، ويجب تفعيل `captions: 'words'` ووجود `walk: [...]` حقيقية.

---

## حلقة العمل لكل مرحلة (`Pass 0` ← `Pass 5`)

### الخطوة 1: تشغيل `Pass 0` (تقطيع الجمل وبناء خطة اللقطات)
1. تأكد من وجود `projects/<name>/audio/clean.json` (ومعه `audio/script.txt` إن وُجد).
2. ادفع ملف `projects/<name>/.bridge/request.json` بالمحتوى:
   ```json
   { "project": "projects/<name>", "pass": 0, "lang": "ar", "round": 1, "trigger_render": false }
   ```
3. انتظر انتهاء رن `muse-bridge.yml` وحمّل الـ Artifact `muse-bridge-pass-0-r1-gate` لاستلام `CLAUSES.json`.
4. اقرأ `skill/cartoon-shorts/references/ricksclips_shot_grammar.md` واكتب `projects/<name>/scenes/SHOT_PLAN.json` مغطياً 100% من الجمل (مع `crane_up`/`crane_down`/`low_tilt_up` و`macro_insert` و`ecu_face` و`walk_or_action`، ومنع `whip_pan`).
5. ارفع `round` إلى `2` في `.bridge/request.json` وادفع ← تأكد من `gate_result.json` أن `"passed": true`.

### الخطوة 2: تشغيل `Pass 1` إلى `Pass 5` (بناء + بوابة آلية + ناقد أعمى مستقل)
لكل مرحلة `N` من `1` إلى `5`:
1. نفّذ مطلوب المرحلة من `skill/cartoon-shorts/steps/<step>.md` مع الالتزام بـ `scenes/SHOT_PLAN.json`:
   - `Pass 1`: `scenes/BIBLE.md` + `scenes/set.js` + `scenes/film.js` (حروف مطابقة 100% لـ `clean.json` + `captions: 'words'` + `walk: [...]` + بدون قطع حواف أو ضهر رأس).
   - `Pass 2`: تحديث `shots` فقط في `scenes/film.js` بحركات `path(keys)` / `orbit` / `push` / `follow` وفق `SHOT_PLAN.json` و`ricksclips_shot_grammar.md`.
   - `Pass 3`: كتابة `blender/build_set.py` + ربط الـ `.glb` في `scenes/set.js` (GitHub Actions سيعيد تشغيل Blender 5.2.3 أوتوماتيكياً ويتأكد من حداثة الـ `.glb`).
   - `Pass 4`: إضافة `scenes/post.js` (haze, DOF, bloom, color grade).
   - `Pass 5`: إضافة `scenes/shade.js` (two-tone warm key + cool shadow).
2. تحقّق محلياً من صياغة JS (`node --check projects/<name>/scenes/film.js`) قبل الدفع.
3. حدّث `projects/<name>/.bridge/request.json` بـ `"pass": N, "round": R` وادفع (`git push`).
4. انتظر انتهاء رن `muse-bridge.yml` وحمّل الـ Artifacts:
   - `muse-bridge-pass-<N>-r<R>-gate` ← اقرأ `gate_result.json` و `gate_log.txt`.
   - إذا `"passed": false` ← أصلح الخطأ المذكور، زوّد `round`، وادفع مجدداً.
5. إذا `"passed": true` ← حمّل `muse-bridge-pass-<N>-r<R>-blind-critic-images` وافتح **وكيل ناقد فرعي جديد (Fresh Blind Critic)** بهذه الصيغة فقط:
   - الصور: `p01.jpg..pNN.jpg` + `pass<N>_sheet.jpg` (بدون `.key.txt` وبدون الكود).
   - الفحص الإجباري: `WORD_VISUAL_MISMATCH`، `MISSING_CAPTIONS`، `EDGE_CUT_SUBJECT_OR_SIGN`، `BACK_OF_HEAD`، `FOREGROUND_OCCLUSION`.
   - المخرج: `VERDICT: YES | NO` + `BIGGEST GAP` + `FAULTS` الحالية فقط.
6. إذا كان الحكم `VERDICT: NO` ← أصلح العيب الأكبر وزوّد `round` وادفع. إذا `VERDICT: YES` ← انتقل للمرحلة `N+1`.

### الخطوة 3: إطلاق الرندر النهائي على الـ 20 جهاز (صفر API)
بعد نجاح `Pass 5` بحكم `VERDICT: YES` من الناقد الأعمى، ادفع `.bridge/request.json` بـ:
```json
{ "project": "projects/<name>", "pass": 5, "lang": "ar", "round": 99, "trigger_render": true, "render_size": "1440x2560" }
```
سيطلق `muse-bridge.yml` تلقائياً `render-matrix.yml` على 20 جهازاً متوازياً بالكابشن والصوت الممزوج (`mix.wav`) ويرفع الفيديو النهائي في Artifact باسم `general-x-final-video`.
