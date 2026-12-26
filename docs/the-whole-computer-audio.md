# The Whole Computer: Jodi's voice (Listen / Read)

The Whole Computer (`/simulations/the-whole-computer/`, WC1, AA-220) went live with Jodi's voice. It works like The Dig
([the-dig-audio.md](the-dig-audio.md)): one Listen / Read choice per device, saved as `aa_jodi_voice` and shared with the
labs, pre-rendered clips looked up in a manifest, a Hear button, a speaker toggle, and the shared `audio_mode` event.

Only Jodi speaks, and she is never shown inside the practice laptop. The pages in it are silent.

## What's deployed (2026-12-26)

228 clips (7 MB) in `public/assets/audio/the-whole-computer/`. Voice: Jodi v1.0 (`aB4U67FJfwoHDsRCcI1A`), model
`eleven_v4`, no delivery tags. **11,102 characters, plus one 30-character retake: 11,132.** William's limit for this lesson
was 12,000, and the render script stops at it (`BUDGET`).

| Lines | Where |
|---|---|
| `jodi.*` | Everything she says beside the laptop: scenes, "sit down", how a level went. |
| `step.*` | Every step in the yellow bar. |
| `wrong.*` | What went wrong, shown under the step, when it tells the student what to do about it. |

- **A caption is found by its words, not an id.** `manifest.json` maps a line's text to its clip, and `voiceParts()`
  (`model.js`) splits a caption made of two or three lines and plays them in order.
- **A changing number has no clip.** "You can skip 2 of 6." is text; the sentence after it is spoken. "(.docx)" is left out.
- **Keys are said the way people say them**: "Control C" (`say` in the lines file), while the screen shows "Ctrl + C".
- **Read only**, listed in `readOnly` in the lines file: about 60 short notes in the yellow bar ("Undone.", "Copied."), and
  the hints under "I'm stuck". With them the count would pass 12,000. The words are always on the screen.

### How it behaves

- **First screen:** "Jodi's voice: Listen · Read" under the button. It starts on the saved choice (Listen if none).
- **Listen:** each caption plays, then each new step in the yellow bar, or the note about a wrong step. A new line stops the last.
- **Read:** nothing plays on its own. Hear plays the line; Hear again stops it.
- **No manifest, or one that fails to load:** nothing about sound shows.

## Files

- `scripts/the-whole-computer-jodi-lines.json`: the source of the words (`id`, `text`, `say`, `groups`).
- `scripts/render-the-whole-computer-audio.mjs` (`npm run audio:the-whole-computer`): renders what's missing or changed, with
  The Dig's trimming, loudness and format. `--dry-run`, `--report` and `--redo <id>` work the same way.
- `scripts/the-whole-computer-jodi-rendered.json`: what each clip was made from, so an unchanged line is never paid for twice.
- `public/simulations/the-whole-computer/site.js`: the player.

Rendering needs a session on the **AllgoodAcademyGo** environment and costs money: ask first.

## Checks

- `tests/the-whole-computer-audio.test.mjs` (in `npm test`): plays the lesson's own rules many ways (careful, random, and the
  rare wrong turns set up on purpose) and fails if a caption, a step or a line about a wrong step has no clip, if a clip was made
  from other words, or if one is never said.
- `npm run test:whole-computer-walk`: on every screen, each line shown has its clip; Listen, Read, Hear, the speaker, no clips.

## To replace a line

Change the words in the page and in the lines file, word for word, then run `npm run audio:the-whole-computer`.
