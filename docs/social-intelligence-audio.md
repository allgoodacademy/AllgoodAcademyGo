# Social Intelligence: Listen / Read audio

Social Intelligence v2 (AA-37, 2026-11-29) can read Jodi's lines out loud. **No audio is
deployed yet**, so today the lab runs in Read mode: no start card, no speaker toggle, no
Hear buttons. Generating the clips is a separate job (Jodi v1.0 voice; not done in AA-37).

## How it works

- Every Jodi line in `public/jsh/digital-decisions-lab/social-intelligence/index.html` has a
  stable id (`c1.intro`, `c2.dm`, `c7.debrief.yep.dm`, ...). The text lives once, in
  `JODI_LINES` (plus the `DEBRIEF_ONE` / `DEBRIEF_GUT` templates for Case 7's callback,
  where every combination has its own id).
- `npm run list:si-audio-lines` prints every id and its text (48 today: 32 lines plus 16
  Case 7 combinations). Add `-- --plain` for `id<TAB>text` with HTML tags stripped.
- The page fetches `/assets/audio/social-intelligence/manifest.json`, a flat map from line id
  to a self-hosted mp3:

  ```json
  { "c1.intro": "/assets/audio/social-intelligence/c1-intro-1a2b3c4d.mp3" }
  ```

  Put a content hash in each mp3 name: `/assets/audio/**/*.mp3` is cached for a year
  (`firebase.json`), so a re-rendered line needs a new file name.
- One `<audio>` element plays everything. Nothing calls ElevenLabs while a student plays.

## What the student sees

- **No manifest, or an empty one:** Read mode, nothing audio-related shows.
- **A manifest with at least one line:** on a device with no saved choice, the start card
  asks "Listen with Jodi" or "Read on my own" before Case 1 (that tap also unlocks browser
  audio). The choice is saved per device in `localStorage` (`aa_jodi_voice`), so a reload
  skips the card; if the browser blocks the first line, it plays on the student's first tap.
- **Listen:** Jodi's line plays when each Case opens and after each choice, one after another;
  the line she is speaking is outlined and her mouth moves (not with reduced motion).
- **The speaker toggle** in the navbar: off stops her mid-line; on plays the current line.
- **Hear** appears only on lines that have a clip in the manifest.
- Telemetry: one event, `audio_mode` with `{ mode: 'listen' | 'read' }`, when the student
  picks on the start card or flips the toggle.

## Rules

- Change a line's words and its clip must be re-rendered (and get a new file name).
- Parked (not built): a teacher default for Listen/Read in Mission Control, and cast voices
  (Marcus, Sarah, Jordan each get one designed voice later).
