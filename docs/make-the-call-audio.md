# Make the Call: Jodi's voice (Sound on / off)

A Skills Lab at `/jsh/skills-labs/make-the-call/` (AA-168).

- **Lines:** `scripts/make-the-call-jodi-lines.json`, 29 lines: 8 for the opening, 3 tips, 18 read with a screen's words. `onPage` is the text on the page word for word, `spoken` is what was recorded, `tag` is delivery direction.
- **No render script.** The clips were recorded in the ElevenLabs app (voice Jodi v1.0; the flow id is in the lines file) and cut by hand in measured silence. To change a line: record and cut it the same way, name the file `<id with dashes>-<first 8 of the clip's sha256>.mp3`, update `manifest.json`, the lines file and the page together. Recording costs money: ask William first.
- **Output:** `public/assets/audio/make-the-call/` plus `manifest.json`. No manifest: the page is silent and nothing about sound shows.
- **Behavior:** a line plays when its screen opens and "Hear it" plays it again. The opening waits for each clip, and Pause holds it. Mute stops it. The choice is saved as `aa_jodi_voice` (`listen` / `read`), shared with the Labs and sims. The page works the same with sound off.
- **The 7:15 line** (`q.flight.change`) is built on the page from the story's clock, so the audio test cannot find it in the source. The walk reads it on screen.
- **Tests:** `tests/make-the-call-audio.test.mjs` (in `npm test`) and `tests/make-the-call-walk.test.mjs`.

## Progress, first tries and Present mode

- **6 steps:** know, call and change in the balloon story, then in Jordan's. Each counts once; 6 of 6 is Done. Levels 2 and 3 are not open, so Level 1 is the whole lab for now. When Level 2 opens, `stepsTotal` grows and a finished student reads "6 of 12".
- **The record** is the shared `users/{uid}/module_progress/make-the-call`: `step`, `stepsTotal`, `state` (a JSON string: badges, steps, first tries), `completed` at 6. No field of its own.
- **On this device:** `mtc-rec` is that record, with the student it belongs to; `mtc-got` and `mtc-own` are what the levels screen shows. **Clear my badges** clears those two only. Another student signing in here starts empty.
- **First tries:** only the first time through Jordan's story counts. Leaving halfway, replaying or clearing badges never makes a second try a first.
- **Present mode** (`#present`, teachers only) opens a clean board and saves nothing.
- **Walk:** `npm run test:make-the-call-walk`.
