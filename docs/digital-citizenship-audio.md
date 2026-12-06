# Digital Citizenship: Listen / Read audio

Digital Citizenship v2 (AA-50, 2026-12-06) reads Jodi's lines out loud, the same way Social
Intelligence and Privacy & Security do (see [social-intelligence-audio.md](social-intelligence-audio.md)
for how the start card, toggle, Hear buttons and `audio_mode` event work; nothing here differs).

## What's deployed (2026-12-06)

All 52 lines have a clip in `public/assets/audio/digital-citizenship/`, listed in its
`manifest.json` (about 4.5 MB in all). The voice is Jodi v1.0. William recorded three takes
and split them at silent gaps only into nine FLACs (`dc-jodi-part1a.flac` … `dc-jodi-part3c.flac`,
mono, 44.1 kHz) to fit the five-attachment limit; no audio changed in the split. The lines
came already trimmed and leveled (about -16 LUFS each, peak -1.5 dBFS, 1.5 s gaps), so they
were cut only, never re-leveled. The FLACs are not in the repo.

- `scripts/cut-dc-audio.mjs <folder with the nine FLACs>` (`npm run cut:dc-audio -- <folder>`)
  cuts every line by its start/end in `scripts/dc-jodi-audio-timestamps.json`, encodes mono
  64 kbps mp3 at 44.1 kHz (same as Social Intelligence and Privacy & Security), names each
  `<id-with-dashes>-<first 8 of sha256>.mp3`, writes the manifest, and fails unless every clip
  is within 0.1 s of end − start, none is silent, and each take's text matches
  `scripts/dc-jodi-lines.json`. On 2026-12-06 the largest length difference was 0.052 s (mp3
  framing); clip means ran -17.3 to -19.1 dB; mp3 peaks ran -0.7 to -1.8 dB (the encoder
  overshoots the FLACs' -1.5 dBFS a little). Before every cut the source is silent (at most
  -56 dB in the 0.15 s before it), so no first word is clipped; the three clips that start at
  0.0 (`c1.intro`, `c3.end`, `c5b.comment`) open recordings 1, 2 and 3.
- Line ids and text: `scripts/dc-jodi-lines.json` is the source; `JODI_LINES` in
  `public/jsh/digital-decisions-lab/digital-citizenship/index.html` must equal it word for
  word (`tests/digital-citizenship.test.mjs` checks).
- Every voiced line is a fixed clip; nothing is spliced into one. Case 6's answer to the
  prediction is one of three clips (`c6a.report`, `c6a.answer`, `c6a.quiet` for both mute and
  leave). The debrief is two clips, `c7.a.<looks|top|check>` then `c7.b.<all|some|none|cant>`,
  which covers all 12 combinations of Case 1 × Case 3.

## Checks

- `tests/digital-citizenship.test.mjs` (in `npm test`): every line id has a clip, file names
  match their id and their bytes' hash, no stray mp3, and the timestamps' text is the lines'
  text. Its start-card tests run against the real manifest.
- `tests/digital-citizenship-walk.test.mjs` (`npm run test:dc-walk`) serves a 404 manifest on
  purpose, so the Read-only path (no card, no toggle, no Hear) stays covered.
- `scripts/uat/dc-audio.cjs` (browser, no Firebase): start card, Listen plays `c1.intro`, the
  toggle stops it, a Hear button on every line and each plays its own clip (all 52 across four
  runs), every clip loads, and Listen plays the debrief pair in order.

## To replace a line

Render it, trim and loudness-match it like the others, give it a new hashed name, update
`manifest.json`, delete the old mp3 (`/assets/audio/**/*.mp3` is cached for a year, so a
changed clip must get a new name). Change a line's words and its clip must be re-rendered,
and `scripts/dc-jodi-lines.json` and `scripts/dc-jodi-audio-timestamps.json` updated with it.
