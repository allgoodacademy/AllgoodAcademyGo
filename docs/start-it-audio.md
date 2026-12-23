# Start It, Plan It, Finish It: Jodi's voice (Sound on / off)

A Skills Lab at `/jsh/skills-labs/start-it-plan-it-finish-it/` (SL1). **Preview only until William says go live:** `noindex`, no dashboard tile, no registry entry, no analytics events, nothing sent to a server. Badges are kept in this browser.

- **Lines:** `scripts/start-it-jodi-lines.json`, 32 lines (26 scene captions, 6 coaching tips), approved by William 2026-12-22. `tag` is delivery direction; `text` is on the page word for word.
- **Render:** `npm run audio:start-it` on the AllgoodAcademyGo cloud environment. Same flags as `docs/jolenes-lemonade-audio.md` (`--dry-run`, `--report`, `--redo <id>`). It costs money: ask first.
- **Output:** `public/assets/audio/start-it/` plus `manifest.json`. No manifest: the page is silent and nothing about sound shows.
- **Behaviour:** scene lines play with their captions and the picture waits for each clip. Pause holds the clip; Skip, the sound button and leaving the screen stop it. Tips play when they appear, with a "Hear Jodi" button. The choice is saved as `aa_jodi_voice` (`listen` / `read`), shared with the Labs and sims.
- **The page is generated** outside the repo (chat build v3.4). Change line text in both places, word for word (`VLINES` in the page).
