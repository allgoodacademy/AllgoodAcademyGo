# Start It, Plan It, Finish It: Jodi's voice (Sound on / off)

A Skills Lab at `/jsh/skills-labs/start-it-plan-it-finish-it/`. Built and voiced in SL1 (AA-165); **live as a full course since SL2 (AA-166)**: tile, saved progress, skills, reports, Present mode.

- **Lines:** `scripts/start-it-jodi-lines.json`, 32 lines (26 scene captions, 6 coaching tips), approved by William 2026-12-22. `tag` is delivery direction; `text` is on the page word for word.
- **Render:** `npm run audio:start-it` on the AllgoodAcademyGo cloud environment. Same flags as `docs/jolenes-lemonade-audio.md` (`--dry-run`, `--report`, `--redo <id>`). It costs money: ask first.
- **Output:** `public/assets/audio/start-it/` plus `manifest.json`. No manifest: the page is silent and nothing about sound shows.
- **Behaviour:** scene lines play with their captions and the picture waits for each clip. Pause holds the clip; Skip, the sound button and leaving the screen stop it. Tips play when they appear, with a "Hear Jodi" button. The choice is saved as `aa_jodi_voice` (`listen` / `read`), shared with the Labs and sims.
- **The page in this repo is the source of truth.** It was first generated in a chat build (v3.4); nothing outside the repo generates it any more. Edit it directly. If a voiced line changes, change it in `VLINES` on the page and in the lines file, word for word, then render (ask first).

## Progress, first tries and Present mode (AA-166)

- **12 steps, 6 a level:** start, plan and finish in the practice story, then in the on-your-own story. A step counts once, in any order; the number saved is how many are done. Level 1 alone is 6 of 12.
- **The record** is the shared `users/{uid}/module_progress/start-it` (`AuthCore.saveModuleProgress`): `step`, `stepsTotal`, `state` (a JSON string: badges per level, steps done, first tries), `completed` at 12. No field of its own.
- **On this device:** `spf-rec` is that record; `spf-got` is what the levels screen shows. **Clear my badges** clears `spf-got` only, never the record.
- **First tries:** only the first answer to each on-your-own story counts, right or not. It is kept in the record, so a replay or another device never adds a second.
- **Present mode** (`#present`, teachers only) opens a clean board, saves nothing and sends only `present_mode`.
- **Walk:** `npm run test:start-it`. **No playing screen may scroll** at 1366×650 or 390×780: the tiles are dealt in random order and can wrap to one more row, so leave room.
