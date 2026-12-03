# General.x — دليل تشغيل الوكيل الذاتي مفتوح المصدر (Kilo CLI / OpenCode / Codex / Claude / Gemini)

## الخيار الموصى به (مفتوح المصدر ومجاني بدون API مدفوع): Kilo CLI أو OpenCode
على جهازك أو الـ VM أو GitHub Codespace:
```bash
# أ) باستخدام Kilo CLI (مفتوح المصدر مبني على OpenCode MIT + نماذج مجانية)
npm install -g @kilocode/cli
kilo auth login
node scripts/run_autonomous_agent.mjs projects/henry-molaison --engine kilo --start-pass 2 --end-pass 5 --lang ar

# ب) أو باستخدام OpenCode CLI (مفتوح المصدر MIT + OpenCode Zen / مزودين متعددين)
npm install -g @opencode/cli
opencode auth login
node scripts/run_autonomous_agent.mjs projects/henry-molaison --engine opencode --start-pass 2 --end-pass 5 --lang ar

# ج) أو باستخدام Codex CLI بحساب ChatGPT المجاني ($0 عبر المتصفح)
npm install -g @openai/codex
codex login
node scripts/run_autonomous_agent.mjs projects/henry-molaison --engine codex --start-pass 2 --end-pass 5 --lang ar
```

بعد انتهاء المراحل واجتياز البوابات، ارفع التعديلات لتشغيل **الـ 20 جهاز Runner** على GitHub مجاناً:
```bash
git add projects/henry-molaison && git commit -m "feat(agent): complete Pass 2-5" && git push
```
