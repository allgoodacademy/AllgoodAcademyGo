# Math with Jodi: Jodi's voice (Listen / Read)

Level 1 of Math with Jodi (`/jsh/math-with-jodi/`) has Jodi's voice since AA-271 (MJ2). It works like The Dig
([the-dig-audio.md](the-dig-audio.md)): one Listen / Read choice per device, saved as `aa_jodi_voice` and shared with the labs,
pre-rendered clips looked up in a manifest, a Hear button, a speaker, and the shared `audio_mode` event.

## What's voiced

20 lines, about 900 characters: what Jodi says on the two "ask" screens (parts 1 and 5) of each of the 10 Level 1 lessons.
Voice: Jodi v1.0 (`aB4U67FJfwoHDsRCcI1A`), model `eleven_v4`, one take per line. William listened to a sample of all 20 and
approved them on 2026-12-27. **Levels 2 to 10 are not approved yet.** The question, the answers and the explanations are not read
aloud.

The clips are in `public/assets/audio/math-with-jodi/`, listed by line id (`<lesson>.<part>`) in its `manifest.json`.

### How it behaves

- **Listen** (the start, if nothing is saved): the line plays when its screen opens. A lesson opened straight from its link waits
  for the first tap, because browsers do. If that first tap is an answer, she stays quiet.
- **Read:** nothing plays on its own.
- **Hear**, beside the line, in both: plays the line; pressed again, stops it. On a phone it is the round button with no word.
- **The speaker** in the top row, before the flag: switches Listen and Read (`aria-pressed`), saves the choice and sends `audio_mode`.
  On plays the line on the screen; off stops her.
- **She stops** when the student answers and when the screen changes, so she never talks over what comes next.
- **No voice controls** on any other screen: the other parts of a lesson, practice, paper sheets, the board, and Levels 2 to 10.
  The sound button in practice is for the little tones and has nothing to do with her voice.
- **No manifest, or one that fails to load:** nothing about sound shows. A line with no clip shows no controls on its screen.
- Her words are always on the screen, and her face never moves.
- **A page opened with `#q=`** can be heard, but saves no choice and sends nothing, like everything else there.

## Files

- `scripts/math-with-jodi-jodi-lines.json`: the source of the clips (`id`, `text`, `tag`). `tag` is an `eleven_v4` delivery tag: sent
  to ElevenLabs, never shown.
- `scripts/render-math-with-jodi-audio.mjs` (`npm run audio:math-with-jodi`): renders what's missing or changed, with The Dig's
  trimming, loudness (I=-16 LUFS, TP=-1.5), length checks and format. `--dry-run`, `--report` and `--redo <id>` work the same way.
- `scripts/math-with-jodi-jodi-rendered.json`: what each clip was made from, so an unchanged line is never paid for twice.
- `public/jsh/math-with-jodi/js/site.js` is the player. `js/app.js` draws the two buttons, hidden, and tells it which line is on the
  screen (`line(id)`) and when to stop (`hush()`).

Rendering needs a session on the **AllgoodAcademyGo** environment and costs money: ask first. The key has its own credit limit in
ElevenLabs, apart from the account's. A run that reaches it stops, keeps what it made, and picks up from there next time.

## Checks

- `tests/math-with-jodi-audio.test.mjs` (in `npm test`): each line equals the words on its screen, every Level 1 "ask" screen has a
  line, every line has a clip made from the words as they read now, and no strays.
- `npm run test:math-with-jodi-voice`: in a browser, all 20 lines at 1366×650, 1000×560 and 390×844 (the right clip, stopped by the
  next screen, nothing covered, the question still fits), Read, Hear, the speaker, the first tap by mouse, finger and key, keyboard
  only, axe, the screens with no controls, and a site with no clips.

## To replace a line

Change its words in the lesson (`js/content.js`, or the level file for `bignum`, `facts` and `longer`) and in the lines file, word
for word, or change its `tag`. Then run `npm run audio:math-with-jodi`.
