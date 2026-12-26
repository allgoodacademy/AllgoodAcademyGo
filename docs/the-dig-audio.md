# The Dig: Jodi's voice (Listen / Read)

The Dig (`/simulations/the-dig/`) has Jodi's voice since AA-83 (2026-12-09). It works like the four
Digital Decisions labs (see [social-intelligence-audio.md](social-intelligence-audio.md) and
[digital-citizenship-audio.md](digital-citizenship-audio.md)): one Listen / Read choice per device,
saved as `aa_jodi_voice`, pre-rendered clips looked up in a manifest, a Hear button on every voiced
line, and the shared `audio_mode` event. William approved the plan and the script on 2026-12-09
(`the-dig-audio-plan-v1.0.md`, attached to AA-83).

## What's deployed (2026-12-26)

32 clips in `public/assets/audio/the-dig/`, listed by line id in its `manifest.json` (about 2.2 MB).
Voice: Jodi v1.0 (`aB4U67FJfwoHDsRCcI1A`), model `eleven_v4`, one take per line.

| Lines | Who hears it on its own in Listen mode |
|---|---|
| `intro.1`–`intro.5`: the intro film. The captions are these lines word for word. | Everyone |
| `c1.setup`–`c6.setup`: each Case's setup and question, read word for word. | `c1`–`c5`: Grades 3 to 5 and Mixed ages. `c6` (the Challenge): Mixed ages (Grades 3 to 5 don't play it). Grades 6 to 8: none. |
| `c1.hit`/`c1.miss` … `c6.hit`/`c6.miss`: Jodi's take after each reveal (matched guess / reframe). | Everyone |
| `mesa.some`: Jodi's take on the Red Mesa dig report when something is not yet right. `mesa.all`, for a perfect read, shows and plays in Present mode only (AA-221): it says "top to bottom", and a student's report has the before-and-after box, which says "bottom up". | Everyone |
| `warm.none`, `warm.both`, `warm.switch`, `warm.middle`, `warm.notyet` (AA-221): Jodi's take in the before-and-after box on the dig report, one per report. In Listen it plays first, then `mesa.some` if that shows too. | Everyone |
| `debrief.send` (AA-221): her send-off at the end of a live class. | The teacher's board only |
| `wrap.send`: the send-off. On screen it is the wrap heading "You read the wall." plus the line under it. | Everyone |

Everyone gets the Hear button on every voiced line, setups included, in both modes. The reveal
explanations, charts, the time stepper, "How do scientists know?" and the answer options are not voiced.

### How it behaves

- **Start card:** a "Jodi's voice: Listen · Read" row under "Who is digging today?". It starts on the
  saved choice (Listen if none). A pick saves the choice and sends `audio_mode`.
- **Listen:** the intro plays `intro.1` → `intro.5` and the film moves on when a clip ends plus a 600 ms
  beat, not on its timers. Pause pauses the clip; Skip stops it. A Case's setup plays when its guess
  screen opens if the chosen group is in the line's `groups`. The take plays when its reveal opens, the
  Red Mesa take on the dig report, `wrap.send` on the wrap screen.
- **Read:** the film runs on its timers, nothing plays on its own. The caption bar's Hear plays the
  current intro line and the film waits for it, then carries on.
- **Speaker toggle** in the sim bar, before Present mode (`aria-pressed`): off stops her mid-line, on
  plays the current screen's line (a setup only for the groups above). It sends `audio_mode`.
- **Jodi in the caption bar:** `jodi-avatar.svg` at 56 px. While an intro line plays her mouth moves
  with `jodi-talk-ah/ee/oo` and `jodi-neutral`, cropped the way the avatar is (it is the neutral face
  at `viewBox="70 0 260 260"`). Reduced motion: no mouth movement.
- **Live class:** a page opened with `#live=` never loads the clips, so a student's device is silent all the
  way through, Red Mesa included. The board has the voice, and it follows the teacher's Listen / Read choice.
- One `<audio>` element plays everything; a new line stops the last. Changing screens stops her.
- **No manifest, or one that fails to load:** Read mode, and nothing audio-related shows.
- Present mode honors the same setting. Telemetry, the vote tally and the rest are unchanged.

## Files

- `scripts/dig-jodi-lines.json`: the source of truth. Per line: `id`, `text`, `tag` (an `eleven_v4`
  delivery tag sent to ElevenLabs, never shown) and `groups` (`explorer` = Grades 3 to 5, `builder` =
  Grades 6 to 8, `mixed`).
- `scripts/render-dig-audio.mjs` (`npm run audio:the-dig`): renders what's missing or changed. Request
  text is `tag + ' ' + text`. Each clip: edge silence trimmed, two-pass loudnorm to I=-16 LUFS,
  TP=-1.5, mono 64 kbps mp3 at 44.1 kHz, named `<id-with-dashes>-<first 8 of sha256 of the bytes>.mp3`.
  It fails a silent clip or one far off for its length (under 0.03 or over 0.25 s per character) and
  flags anything outside 0.06–0.12 s per character for a human listen. `--dry-run` counts characters,
  `--report` prints every clip's length and loudness, `--redo <id>` re-renders one line.
- `scripts/dig-jodi-rendered.json`: which voice|model|tag|text each clip came from, so an unchanged
  line is never rendered (or paid for) twice.
- The page keeps every line's text in place (`SHOTS[].cap`, each Case's `setup` + `q`, `hit`, `miss`,
  `MESA`, `WARM`, `DEBRIEF_SEND`, `WRAP_HEAD` + `WRAP_SEND`) and the auto-play groups in `VOICE_GROUPS`.

Rendering needs a session on the **AllgoodAcademyGo** cloud environment (the only one with the
ElevenLabs network secret). Rendering costs money: the charter says ask first.

## Checks

- `tests/the-dig.test.mjs` (in `npm test`): every line's text is on the page word for word (HTML tags
  stripped); every line id has a clip; hashed names match their bytes; no stray mp3s; every clip was
  rendered from the line as it reads now; the page's `VOICE_GROUPS` match the lines file and the group
  rules hold (Grades 6 to 8 auto-plays no setup, Grades 3 to 5 setups 1–5, Mixed all six); the key is
  `aa_jodi_voice` on the page, the dashboard and all four Labs.
- `scripts/uat/dig-audio.cjs` (browser, no Firebase; serve `public/` on 5067): the start card's row,
  Listen plays `intro.1` → `intro.5` in order and the film moves on at clip end, her mouth moves (and
  not under reduced motion), the toggle stops a line, Hear buttons play their own clips, a matched and
  an unmatched reveal, the group rules, the dig report and the send-off, `audio_mode`, a 404 manifest
  gives the plain Read-only sim, no guess screen scrolls at 1366×650, a keyboard-only run, and axe on
  every screen when `AXE=<path to axe.min.js>` is set.

## To replace a line

Edit its `text` (and the page, word for word) or its `tag` in `scripts/dig-jodi-lines.json`, then run
`npm run audio:the-dig` on the AllgoodAcademyGo environment. It renders only that line, gives it a new
hashed name (`/assets/audio/**/*.mp3` is cached for a year), deletes the old mp3 and rewrites the
manifest. For a bad take with the same words: `npm run audio:the-dig -- --redo <id>`. Then
`npm run audio:the-dig -- --report` and `node --test tests/the-dig.test.mjs`.
