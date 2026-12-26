# What Did You Just Tell It?: Jodi's voice (Listen / Read)

What Did You Just Tell It? (`/simulations/what-did-you-just-tell-it/`) has Jodi's voice since AA-219
(NV1, 2026-12-26). It works like The Dig ([the-dig-audio.md](the-dig-audio.md)): one Listen / Read choice
per device, saved as `aa_jodi_voice` and shared with the labs, pre-rendered clips looked up in a manifest,
a Hear button on every line she says, a speaker toggle, and the shared `audio_mode` event.

Only Jodi speaks. Jordan and the made-up chat app are silent, because Jodi is never the chatbot.

## What's deployed (2026-12-26)

43 clips in `public/assets/audio/tell-it/`, listed by line id in its `manifest.json`. Voice: Jodi v1.0
(`aB4U67FJfwoHDsRCcI1A`), model `eleven_v4`, one take per line, 4,213 characters with the delivery tags.

| Lines | Where |
|---|---|
| `meet.*`, `see.*`, `who.*`, `thu.*`, `mon.open`, `why.*` | Jodi's side of the story, outside the app. |
| `apart1.*`, `apart2.*` | Take it apart: the ask, then one clip for each way it can go. |
| `end.*`, `again.*` | The ending. `again.*` are the practice versions, which open with "Good practice." |
| `board.*` | The teacher's board in a live class: why each vote's answer is right, and the debrief. |

- **A line that changes with what the student did** has one clip per version.
- **A line with a number filled in** ("You found 1 of 2.", "3 good calls out of 7 before, and 6 after.") is
  voiced from the part after the number. The number is text only.
- **Not voiced:** the cards, results and lists beside her, and "This is Jordan" on the board.

### How it behaves

- **First screen:** "Jodi's voice: Listen · Read" under Start. It starts on the saved choice (Listen if none).
- **Listen:** each screen of hers plays its line. A new line stops the last, and going into the app stops her.
- **Read:** nothing plays on its own. Hear plays the line; Hear again stops it.
- **Speaker toggle:** beside Hear in her speech bubble, because this lesson has no bar of its own outside the
  app. Off stops her mid-line; on plays the line on the screen.
- **Captions:** her words are always on the screen.
- **Her mouth** moves while she talks, or for two seconds when she is only read. Not with reduced motion.
- **No manifest, or one that fails to load:** nothing about sound shows.
- **Live class:** a page opened with `#live=` never loads the clips, so a student's device is silent all
  through, Monday included. The board follows the teacher's saved choice, with the kit's
  "Jodi reads out loud: on/off" button.

## Files

- `scripts/tell-it-jodi-lines.json`: the source of the words (`id`, `text`, `tag`, `groups`).
- `scripts/render-tell-it-audio.mjs` (`npm run audio:tell-it`): renders what's missing or changed, with The Dig's
  trimming, loudness (I=-16 LUFS, TP=-1.5) and format. `--dry-run`, `--report` and `--redo <id>` work the same way.
- `scripts/tell-it-jodi-rendered.json`: what each clip was made from, so an unchanged line is never paid for twice.
- The page asks for a line by id where it shows the words (`stage({say, line})`, `resay(text, line)`, `said(line, text)`).

Rendering needs a session on the **AllgoodAcademyGo** environment and costs money: ask first.

## Checks

- `tests/tell-it-audio.test.mjs` (in `npm test`): every sentence is on the page word for word, every line has a
  clip made from the words as they read now, no strays, and a student's live page never loads the clips.
- `npm run test:tell-it-walk`: on every screen of hers, the words shown match the clip that goes with them; Listen,
  Read, Hear, the speaker, and no clips.
- `npm run test:tell-it-live`: the board says why after each vote and at the debrief; student devices are silent.

## To replace a line

Change its `text` (and the page, word for word) or its `tag` in the lines file, then run `npm run audio:tell-it`.
