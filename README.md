# General.x — محرك إنتاج فيديوهات 3D Cartoon Shorts (نظام الـ 5 مراحل لـ Linux والكابشن العربي RTL)

**General.x** هو محرك إنتاج فيديوهات الشورتس ثلاثية الأبعاد (9:16 و16:9) بنظام الـ **5 مراحل الهجين** المصمّم للعمل مباشرة على **Linux وGitHub وأسطول الأجهزة المتعددة** مع دعم أصلي كامل **للكابشن العربي الاحترافي RTL**:

- **المراحل 1 و2 و4 و5 (`Build`, `Camera angles`, `Add post processing`, `Shading pass`)** تعمل على محرك **Three.js (`cartoon/engine.js`)** عبر `host/cartoon.html` و`host/cli.mjs` (Chromium Headless).
- **المرحلة 3 (`Environment overhaul`) فقط** تستخدم **Blender** عبر `cartoon/tools/blender/build_set_template.py` و`cartoon/tools/tex/` لبناء البيئة الواقعية وتصدير `<place>.glb` و`scatter.json` وإعادتها إلى Three.js.
- **الكابشن العربي RTL الأصلي:** مدمج مباشرة في `cartoon/lib/stage.js` بخط `Cairo-Black.ttf` وتوجيه `rtl` وتشكيل HarfBuzz داخل Chromium، مع الحفاظ على سلوك الإنجليزية واللغات الأخرى.

## التثبيت السريع على Linux / GitHub Fleet
```bash
chmod +x setup_linux.sh && ./setup_linux.sh
source .venv/bin/activate
```

## أوامر التشغيل بالترتيب (المراحل الخمس في General.x)
```bash
# 0) تهيئة مشروع جديد باللغة العربية ومزامنة التعليق الصوتي -> audio/clean.wav + audio/clean.json
node host/cli.mjs init projects/my_short --lang ar
node host/cli.mjs align projects/my_short --vo path/to/voice_ar.mp3 --lang ar

# 1) المرحلة 1 (Build)
node host/cli.mjs pass projects/my_short build
node host/cli.mjs check projects/my_short --lang ar
node host/cli.mjs sheet projects/my_short --every 2 --lang ar

# 2) المرحلة 2 (Camera angles)
node host/cli.mjs pass projects/my_short camera
node host/cli.mjs film-check projects/my_short same --reset

# 3) المرحلة 3 (Environment overhaul — Blender يعمل هنا فقط)
node host/cli.mjs pass projects/my_short environment
node host/cli.mjs blender projects/my_short --script blender/build_set.py
node host/cli.mjs tex projects/my_short procedural
node host/cli.mjs tex projects/my_short tiles
node host/cli.mjs tex projects/my_short decals
node host/cli.mjs tex projects/my_short sprites
node host/cli.mjs tex projects/my_short check
node host/cli.mjs tex projects/my_short sheet
node host/cli.mjs film-check projects/my_short set

# 4) المرحلة 4 (Add post processing)
node host/cli.mjs pass projects/my_short post
node host/cli.mjs film-check projects/my_short flicker

# 5) المرحلة 5 (Shading pass)
node host/cli.mjs pass projects/my_short shading
node host/cli.mjs film-check projects/my_short shade_jumps
node host/cli.mjs film-check projects/my_short calm

# 6) التصدير النهائي (1080x1920 أو 2K 1440x2560 — نسخة بكابشن عربي + نسخة نظيفة بدون كابشن)
node host/cli.mjs export projects/my_short --out out/final_ar_2k.mp4 --size 1440x2560 --lang ar
node host/cli.mjs export projects/my_short --out out/clean_2k.mp4 --size 1440x2560 --no-captions
```
