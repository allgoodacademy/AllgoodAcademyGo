# Privacy & Security: Listen / Read audio

Privacy & Security v2 (AA-38, 2026-11-30) reads Jodi's lines out loud, the same way Social
Intelligence does (see [social-intelligence-audio.md](social-intelligence-audio.md) for how
the start card, toggle, Hear buttons and `audio_mode` event work; nothing here differs).

## What's deployed (2026-11-30)

The lab's 38 lines have a clip in `public/assets/audio/privacy-security/`, listed in its
`manifest.json`. The voice is Jodi v1.0, recorded in William's ElevenLabs flow
`h5NuRSuAq1xTeVFXalaj` as two FLACs (`ps-jodi-part1-of-2.flac`, `ps-jodi-part2-of-2.flac`,
mono, 44.1 kHz) with `ps-jodi-audio-timestamps.json`. All 38 takes were silence-checked
before hand-off: longest pause 0.55 s, levels -15.9 to -18.9 dB. The FLACs are not in the repo.

- `scripts/cut-ps-audio.mjs <folder with the FLACs>` cuts every line by its start/end in
  `scripts/ps-jodi-audio-timestamps.json`, encodes mono 64 kbps mp3 at 44.1 kHz (same as
  Social Intelligence), names each `<id-with-dashes>-<first 8 of sha256>.mp3`, writes the
  manifest, and fails unless every clip is within 0.1 s of end − start, none is silent, and
  each take's text matches `scripts/ps-jodi-lines.json`. On 2026-11-30 the largest length
  difference was 0.051 s (mp3 framing); clip means ran -16.4 to -19.3 dB.
- Line ids and text: `scripts/ps-jodi-lines.json` is the source; `JODI_LINES` in
  `public/jsh/digital-decisions-lab/privacy-security/index.html` must equal it word for
  word (`tests/privacy-security.test.mjs` checks).
- Every voiced line is a fixed clip; nothing is spliced into one. Case 2's score ("You
  called 3 of 5") shows on screen only. The debrief is two clips, `c7.a.<one|few|each>`
  then `c7.b.<clever|words|same>`, which covers all 9 combinations of Case 1 × Case 4a.

## The live board's two lines (2026-12-26, AA-189)

`live.tell` (Case 5, as the class is about to vote) and `live.homework` (the debrief) play on the
**Teach it live** board only. They were rendered on their own through the API: Jodi v1.0
(`aB4U67FJfwoHDsRCcI1A`), `eleven_v4`, her default settings, one take each, no delivery tag. Then
edge silence trimmed, two-pass loudnorm to I=-17, TP=-1.5 (the other 38 average -17.2 LUFS), mono
64 kbps mp3 at 44.1 kHz. They have no entry in `ps-jodi-audio-timestamps.json`, and
`cut-ps-audio.mjs` leaves them alone.

## Checks

- `tests/privacy-security.test.mjs` (in `npm test`): every line id has a clip, file names
  match their id and their bytes' hash, no stray mp3.
- `scripts/uat/ps-audio.cjs` (browser, no Firebase): start card, Listen plays `c1.intro`,
  the toggle stops it, a Hear button on every line and each plays its own clip (all 38
  across four runs), every clip loads, and Listen plays the debrief pair in order.

## To replace a line

Render it, trim and loudness-match it like the others, give it a new hashed name, update
`manifest.json`, delete the old mp3 (`/assets/audio/**/*.mp3` is cached for a year, so a
changed clip must get a new name). Change a line's words and its clip must be re-rendered,
and `scripts/ps-jodi-lines.json` updated with it.
