# Jolene's Lemonade: Jodi's voice (Listen / Read)

Jolene's Lemonade (`/educational-games/jolenes-lemonade-challenge/`, a sim since AA-155, JL2,
2026-12-20) has Jodi's voice the way The Dig does ([the-dig-audio.md](the-dig-audio.md)): one
Listen / Read choice per device, saved as `aa_jodi_voice`, pre-rendered clips looked up in a
manifest, a Hear button beside every voiced line, and the shared `audio_mode` event. William
approved the 31 lines and their cost (about 2,100 characters, one take each, one re-render of a bad
take allowed) on the AA-155 Work Items row.

## What's deployed (2026-12-20)

31 clips in `public/assets/audio/jolenes-lemonade/`, listed by line id in its `manifest.json`.
Voice: Jodi (`aB4U67FJfwoHDsRCcI1A`), model `eleven_v4`, one take per line. Two lines
(`take.taste.hit`, `stand.tip.taste`) were re-rendered once each, because "several buyers" came out
sounding like "several liars". Characters billed: 2,198.

| Lines | Who hears it on its own in Listen mode |
|---|---|
| `intro.1`–`intro.4`: the intro film. The captions are these lines word for word. | Everyone |
| `setup.profit`, `setup.taste`, `setup.sugar`, `setup.price`, `setup.rival`: a day's setup and question, Monday to Friday. Saturday has no voiced setup. | Level 1 and Mixed class. Level 2: none (Hear only). |
| `take.<day>.hit` / `take.<day>.miss`: Jodi's take when a day's result opens (matched guess / not). | Everyone |
| `stand.cold`: after the practice week. `stand.tip.<dial>`: the hint for the dial a student missed in the fair week (`sugarSmall` when they bought the big bag and didn't need it). `stand.final.close` / `hint` / `own`: the fair week's last screen. | Everyone |
| `wrap.send`: the send-off on the wrap. | Everyone |

### How it behaves

- **Start card:** a "Jodi's voice: Listen · Read" row under "Who's playing?", starting on the saved
  choice (Listen if none). A pick saves it and sends `audio_mode`.
- **Listen:** the intro moves on when a clip ends plus a 600 ms beat, not on its timers. Pause
  pauses the clip; Skip stops it. A setup plays when its guess screen opens for Level 1 and Mixed;
  takes play when a result opens; stand lines on their screens; `wrap.send` on the wrap.
- **Read:** the film runs on its timers and nothing plays on its own. Hear plays any line; in the
  caption bar it plays the current intro line and the film waits for it, then carries on.
- **Speaker toggle** in the sim bar (`aria-pressed`): off stops her mid-line, on plays the current
  screen's line. It sends `audio_mode`.
- **Jodi in the caption bar:** `jodi-avatar.svg`. While an intro line plays her mouth moves with
  `jodi-talk-ah/ee/oo` and `jodi-neutral`, cropped like the avatar. Reduced motion: no mouth movement.
- One `<audio>` element; a new line stops the last; changing screens stops her.
- **No manifest, or one that fails to load:** Read mode, and nothing audio-related shows.

## Files

- `scripts/jolenes-lemonade-jodi-lines.json`: the source of truth, saved verbatim from the AA-155
  attachment (`id`, `text`, `groups` as the script wrote them; no delivery tags).
- `scripts/render-jolenes-lemonade-audio.mjs` (`npm run audio:jolenes-lemonade`): The Dig's renderer
  with this sim's paths. Renders only what's missing or changed; trims edge silence, two-pass loudnorm
  to I=-16 LUFS, TP=-1.5, mono 64 kbps mp3; names each `<id-with-dashes>-<8 of sha256>.mp3`
  (camelCase ids become dashes: `stand-tip-sugar-small-…`); the same length flags. `--dry-run`,
  `--report` and `--redo <id>` as for The Dig. Its budget guard is 2,500 characters a run.
- `scripts/jolenes-lemonade-jodi-rendered.json`: which voice|model|text each clip came from.
- The page keeps each line's text in place: `FILM[].cap`, each day's `setup` + `prompt`, `hit`,
  `miss`, `STANDTIP`, and the stand and wrap lines beside their `hearBtn(...)`. `VOICE_GROUPS` lists
  the five setup lines (Level 1 is `'35'`, Mixed is `'mix'`).

Rendering needs a session on the **AllgoodAcademyGo** cloud environment (the only one with the
ElevenLabs network secret). Rendering costs money: the charter says ask first.

## Checks

`tests/jolenes-lemonade-audio.test.mjs` (in `npm test`): every line's text is on the page word for
word (tags stripped); the page voices exactly the file's ids (plus Saturday's setup, which has no
clip and so no Hear button); every id has a clip; hashed names match their bytes; no stray mp3s;
every clip was rendered from the line as it reads now; `VOICE_GROUPS` matches the file; the key is
`aa_jodi_voice`, one `<audio>`, only `audio_mode`, and the toggle and row stay hidden with no manifest.

## To replace a line

Edit its `text` in the lines file and on the page, word for word, then run
`npm run audio:jolenes-lemonade` on the AllgoodAcademyGo environment. For a bad take with the same
words: `npm run audio:jolenes-lemonade -- --redo <id>`. Then
`node --test tests/jolenes-lemonade-audio.test.mjs`.
