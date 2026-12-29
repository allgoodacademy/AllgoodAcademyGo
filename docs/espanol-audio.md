# Español audio (recorded voices)

Every Español story with a `scripts/espanol-audio/<story>.lines.json` plays pre-rendered MP3s
instead of the browser's speech voice: El Viaje (`el-viaje-v2`, 2026-12-27), La selva (`la-selva-v2`, 2026-12-27),
El Mundial (`el-mundial-v2`, 2026-12-27), La Habana (`la-habana`, 2026-11-28) and El amanecer
(`el-amanecer`: voices 2026-12-10, page 2026-12-11, EA-B; see below) and Estampas · Heredia
(`estampas-heredia`, 2026-12-18, AA-115: one folder and manifest for the place's three niveles). Español, Level 1
(`nivel-1-hola`, 2026-12-28, AA-268) came with its clips already approved, and so did
its Unit 2 (`nivel-1-numeros`, 2026-12-29); see "Level 1" below.
Every spoken line is rendered once with ElevenLabs, committed, and served from our own `/assets/`.
Students' browsers never talk to ElevenLabs. `<story>` below is the story's folder name.

## Files

| What | Where |
|---|---|
| Lines, cast (speaker → voice_id), model | `scripts/espanol-audio/<story>.lines.json` |
| Render script | `scripts/render-espanol-audio.mjs <story>` (`npm run audio:<story>`) |
| MP3s + manifest | `public/assets/audio/espanol/<story>/` |
| Coverage test | `tests/espanol-audio.test.mjs` (`npm run test:espanol-audio`), every story with a lines.json |

Each line is `{ "text", "speaker", "tag" }`. `tag` is an optional delivery tag (`[warmly]`,
`[curious]`…) that is sent in front of the text. File names are
`<prefix>-<speaker>-<hash8>.mp3` (`prefix` is the lines.json's own `prefix`, else `ev`, so
every story's files start `ev-`; the test derives it the same way), where `hash8` is the first 8 hex characters of
sha256(`voice_id|model_id|tag|text`). Any change to a line, its tag, its voice or the model gives
a new file name, so the one-year cache on `/assets/audio/**/*.mp3` never serves a stale clip.
`manifest.json` (served no-cache) maps the normalized text (curly quotes stripped, whitespace
collapsed) to the file.

In the page, `say(t)` normalizes `t`, looks it up in the manifest (fetched once, as the page
loads), and plays it in one shared `Audio` element, stopping whatever was playing. The first tap
or key unlocks that element with a muted play of a silent clip (the pattern ¿Ser o estar? uses),
so a clip that starts after an `await` still plays on iPhone Safari.

**No browser voice (AA-60, 2026-12-09).** No story calls `speechSynthesis`. If a line is not in
the manifest, or its clip fails or `play()` is refused, the line's text is shown instead (the film stories keep the
words up long enough to read) and `say()` resolves after the line's estimated time
(900 ms + 75 ms a character), so timed scenes carry on. `tests/espanol-audio.test.mjs` fails if
any story page or ¿Ser o estar? mentions `speechSynthesis`; `npm run test:audio-play` plays the
stories in headless Chromium, with `play()` working and with it refused.

## Re-render

```bash
npm run audio:el-mundial-v2 -- --dry-run # line count + characters, spends nothing
npm run audio:el-mundial-v2              # renders only the files that don't exist yet
npm run test:espanol-audio            # every story: every line has an MP3, every say() string is covered
```

Auth: in the AllgoodAcademyGo cloud environment the network proxy adds the `xi-api-key` header
for `api.elevenlabs.io`; nothing is needed in the repo. For a local run, export
`ELEVENLABS_API_KEY`. Never commit or print the key. A 401/403 stops the script.

If the page gains or changes a spoken line, add/edit it in `<story>.lines.json` (exact wording,
plus a speaker), re-render, and run the test. The test fails if the page says something the
manifest doesn't have, or if the source has lines the page no longer says. Each story has its own
page extractor in the test (what its say() can be handed); La selva's also fails if a say() call
passes an expression it does not know, so a new kind of spoken line can't slip past it.

Lines recorded before the page that says them exists go in `HELD` in the test. They skip only
the "page no longer says" check, and the test fails if a held line leaves the source or turns up
on the page; then take it out of `HELD`. ¿Ser o estar?'s lines left it when the game shipped (AA-66).
A story with a lines.json but no `public/espanol/<story>/index.html` yet skips the two page checks
(say() coverage, the page reads its manifest) and instead must hold **every** line; El amanecer
did until its page shipped (AA-92 → EA-B, when its `HELD` list emptied).

**A practice game uses its story's clips.** ¿Ser o estar? (`/espanol/ser-o-estar/`) has no
lines.json and no folder of its own: every sentence and reaction it plays is a La Habana clip,
found in `public/assets/audio/espanol/la-habana/manifest.json` by exact text. The test's
`PRACTICE['la-habana']` reads the game's `items.json` (`say.es`, `say.esta`, the reactions),
fails if any of those lines is missing from the manifest, and counts them as said, so they never
look stale. To change a game sentence, change it in La Habana's lines.json too and re-render La
Habana. The game never uses the browser voice.

### A new story

1. Add `scripts/espanol-audio/<story>.lines.json` and an `audio:<story>` script in package.json.
2. Render it (see Auth below), and wire the page's `say()` to its manifest as El Viaje and La selva
   do: manifest fetched on load, one shared `Audio` element unlocked on the first gesture,
   stop-before-play, and the line's text (never the browser voice) when a clip won't play.
   Add the story to `STORIES` and `LINES` in `tests/espanol-audio-play.test.mjs`.
3. Add the story's extractor to `EXTRACT` in `tests/espanol-audio.test.mjs`. Until then the test fails.

### La selva

**La selva V2** (`la-selva-v2`, AA-286): 106 lines (first render 2026-12-27, `eleven_v4`, files start `ls2-`). The words are in
`public/espanol/la-selva/story.js`: `es` lines, the `opts` of each stop, its `yes` and `no` replies, the light bulbs, and
every `{palabra|English}`, which is a word card with its own clip. `*la*` in a line marks letters to pick out and is never
spoken. Same player as La Habana V2: two Audio elements, and a clip that won't play leaves its words up long enough to read.
The passport (Embarque, Aduana and its two last sentences) has no clip on purpose: the student reads it. The test fails if
one is ever recorded.

The first version's clips and lines.json are in `archive/espanol/la-selva/`. Nothing plays them, and `archive/` is not deployed.

### El Mundial

**El Mundial V2** (`el-mundial-v2`, AA-287): 104 lines (first render 2026-12-27, `eleven_v4`, files start `em2-`). The words are in
`public/espanol/el-mundial/story.js`, in the same places as La selva V2's. `*era*` in a line marks the verb to pick out and is
never spoken. Five voices: `voz` (William's lines and the word cards), `facu`, `lucia`, `rosa` and `olga` (Olga speaks English).
The passport has no clip on purpose, and the test fails if one is ever recorded.

- **The two past tenses must be easy to tell apart by ear.** In "No, no conocí a nadie." the last vowels run together and sound
  like *conocía*, so that line has the tag `[slowly]`. Keep it when you re-render.
- Five word cards (`hinchas`, `literas`, `intérprete`, `Penal`, `gané`) have no tag: `[clearly]` garbled them.

The first version's clips and lines.json are in `archive/espanol/el-mundial/`. Nothing plays them.

### El Viaje

**El Viaje V2** (`el-viaje-v2`, AA-288): 92 lines (first render 2026-12-27, `eleven_v4`, files start `ev2-`). The words are in
`public/espanol/el-viaje/story.js`, in the same places as El Mundial V2's. Six voices: `voz` (the traveler and the word
cards; not William's voice), `memo`, `ruben`, `lupita`, `valeria`, `diego` and `altavoz` (the airport announcement).
The passport has no clip on purpose, and the test fails if one is ever recorded.
- **The two past tenses must be easy to tell apart by ear:** facturé and facturaba, compré and compraba, comí and comía, leí and
  leía. Listen to all eight after any re-render.

The first version's clips and lines.json are in `archive/espanol/el-viaje/`. Nothing plays them.

### La Habana, first version (no page says it now)

The page plays `la-habana-v2` since AA-267. This folder stays for **¿Ser o estar?**, which plays its sentences by exact
text. The lines only the old page said are kept too, and listed as held by the test.

69 lines, 3,478 characters (first render 2026-11-28, `eleven_v4`). Files start `lh-` (the
lines.json's `prefix`). Five speakers:

| Speaker | Who | Voice | Tag |
|---|---|---|---|
| `caridad` | Doña Caridad, the host (Cuban) | Yenisel | `[warmly]`; `[laughing]` on "¿Rica yo?…" |
| `yoel` | Yoel, her 15-year-old nephew (Cuban) | Aaron | `[excited]`; `[offended, then laughing]` on "¿¡Yo soy aburrido!?…" |
| `kate` | Kate, British friend, in English (`K()` lines and the Puertas' `kate:` reactions) | Molly | `[cheerful]`; `[laughing]` on the "RICH" line |
| `narr` | English narration, the `N()` lines | Carolyn | `[clearly]` |
| `voz` | the Puerta sentences (what *you* say), Embarque / Aduana items, transfer sentences, field-card names | Ninoska | `[clearly]` |

No voice speaks as William. Kate's stage direction "(crying laughing)" is shown, not spoken: `K()`
and the test both drop a leading "(…)". The transfer has no blank to read aloud, so tapping
*es* or *está* says the sentence the student built: both verbs are rendered for each sentence (4
clips). One player (one shared `Audio`, stop-before-play, manifest fetched on load);
there is no queued line, so no `sayQ()`.

**La Habana V2** (`la-habana-v2`, AA-269): 132 lines, 3,647 characters (first render 2026-12-27, `eleven_v4`, files start `lh2-`), rendered before its page. **It is what `/espanol/la-habana/` plays (AA-267).** The words are in `public/espanol/la-habana/story.js`: `es` lines, the `opts` of each stop, the `spots`, the light bulbs, and every `{palabra|English}`, which is a word card with its own clip. Two Audio elements: one for the story, one for a tapped word. A clip that won't play leaves its words up long enough to read. Eight clips are held: the passport's sentences, which the page asks the student to read.

### Español, Level 1, Unit 1 (`nivel-1-hola`, AA-268)

549 clips (548 files), delivered approved with the course and **never rendered here**. Three things differ from a story:

- **Keys are `speaker|text`** (`bySpeaker: true` in the lines file), because the same words are said by several people, and every line in the student's voice exists once for each of the seven travelers.
- **Files are named by their own bytes** (`n1-<speaker>-<first 8 of sha256 of the file>.mp3`), since the model and settings they were made with did not come with them. The one-year cache is still safe: new bytes, new name.
- **`files: "approved"` makes `scripts/render-espanol-audio.mjs` refuse**, so nobody pays to render them again by accident. Some speakers have no known voice id (`null` in `cast`). To change a line, ask William for a new clip, add it under its own name, and update the lines file and the manifest together. William's own film lines (`host`) also need their sounds in `public/espanol/nivel-1/js/sonidos.js`, which his mouth is drawn from. Eight of his lines were changed that way on 2026-12-29, to mix in Spanish.

Coverage: `tests/helpers/nivel-1.mjs` `spoken()` lists every line the course can say (every question, practice sentence, film line and traveler), and `tests/espanol-audio.test.mjs` holds the lines file and the manifest to exactly that list.

### Español, Level 1, Unit 2 (`nivel-1-numeros`, AA-268)

957 clips, delivered approved, with Unit 1's three rules above (`speaker|text` keys, files named by their own bytes with the prefix `n2`, `files: "approved"`). Clips are fetched one at a time, as they are needed. Two things are its own:

- **A birthday is put together from two clips**, `voz|dia:<1-31>` and `voz|mes:<1-12>`. All 43 are fetched before a student picks, always in the same order, so nothing on the network says which date it was.
- **`guia|…`** is the teacher's sentence on the "Say it in Spanish" page (`js/maestra.js`), which only a signed-in teacher's page fetches.

William's film lines need their sounds in `public/espanol/nivel-1/unidad-2/js/sonidos.js`, and the films' times are in `js/tiempos.js`. Coverage: `tests/helpers/nivel-1-u2.mjs` `spoken()`.

### El amanecer

164 lines, 5,132 characters (first render 2026-12-10, `eleven_v4`, AA-92). Files start `ea-`.
Rendered before its page; the page (`/espanol/el-amanecer/`, EA-B, 2026-12-11) says every line, so
its `HELD` list is empty. Six speakers:

| Speaker | Who | Voice |
|---|---|---|
| `william` | William, the narrator (first person) | William's own cloned voice ("William – narration") |
| `voz` | questions, answer options, explore labels | the same voice as `william` |
| `katy` | Katy | Jessica |
| `chris` | Chris | Will |
| `adam` | Adam | Toby |
| `argentino` | an Argentine hiker at the lookout (one line: "¡Qué copado! ¿Viste?") | Tomás (Rioplatense) |

William's lines use his own cloned voice, with his approval.

**The player (EA-B).** El amanecer is an interactive film, not a page of lines: its text lives in
`public/espanol/el-amanecer/script.js` (`CH`), its pictures in `scenes.js`. One player
(manifest fetched on load, one shared `Audio` unlocked on the first gesture, stop-before-play, the
text when a clip won't play, never the browser voice), with two additions:

- **The story clock waits for the voice.** A caption says its clip when it starts (`voiceCheck()`;
  the stage directions "(viento)" and "(silencio)" say nothing). If the clip runs past the
  caption's slot, or into a stop, story time holds at the end of the slot until the clip ends,
  so no line is ever cut off; the scene keeps moving meanwhile (`SPK.stretch` records each hold).
  Pausing stops the clip; playing again says the line in progress from its start. The culture card
  in chapter 3 reads its three lines one after another the same way.
- **Stops speak through the `voz` clips**: the headlamp questions and finds ("Katy: " is not
  spoken), each choose question and hint, the option a student taps and its feedback, the pick
  prompts and feedback, the explore prompt, and each explore word as it is tapped
  ("el Chaltén (Fitz Roy)" speaks as "el Chaltén").

Once the manifest has loaded the page sets `window.AUDIO_READY = true`: Katy's two `!listen`
captions then show "🔊 Escucha…" and the pick prompts use `qListen`. If audio is unavailable, or a
clip is refused (`AUD.blocked`), those lines show their words and the prompts their text.

### Estampas · Heredia

93 lines, 3,937 characters as billed (2,263 without the `[warmly] [slowly]` tag every line
carries), first render 2026-12-18, `eleven_v4`, AA-115. Files start `eh-`. One narrator, Diana
(`narradora`, voice `KUvfKweuqSul0lbDIZUB`, neutral Mexican Spanish). There is no page of its own:
**every nivel's lines come from its `level.json`** (`public/espanol/estampas/heredia/n<level>/`),
spoken by the shared player `/js/estampas-player.js`, which looks each one up by its text without
the `[noun]` and `{verb}` marks and any `:#colour` (`plain()` in the player). So a line's text in
`estampas-heredia.lines.json` is what a student sees in the caption, unmarked. The audio test
reads the level files (`SERIES` and the `estampas-heredia` extractor in
`tests/espanol-audio.test.mjs`): scene lines, each check's question, its `yes` and its replay
line, the fork's lines, ask and paths, and the end line. A new nivel of the same place adds its lines
here and renders only those (`npm run audio:estampas-heredia`); a new place gets its own
`estampas-<place>.lines.json` (`docs/estampas.md`).

The player's audio is the stories' pattern: the manifest is fetched as the nivel loads, one
`Audio` element is unlocked by a muted silent clip on the first tap or key, and a line with no
clip, or whose `play()` is refused, shows its caption and waits an estimate. The underline and
the scene's actions are timed to the clip's **real** length (`audio.duration` once it is
playing), so a re-render with a different pace needs no data change. `npm run test:estampas-walk`
plays every nivel in Chromium and checks that each clip ends and each underline is on time.

**Listen-check (2026-12-18, faster-whisper `small` and `medium`, 10 clips):** "El yigüirro está en
el árbol." (`medium` hears it word for word; `small` hears "lliguirro", which is the sound),
"En Costa Rica, el pavo se llama chompipe.", "La carreta canta: ¡tilín, tilín!", "Los bueyes
caminan.", "¿Quién come pasto?", "Una garza vuela.", "La rueda es roja, amarilla y azul.",
"¡Pura vida!", "El pollito es pequeño." all heard as written. "Buenos días, Heredia." was heard
as "Erebia" by both models, so it was re-rendered once (39 characters); the new take is heard the
same way, while "Café… ¡como el café de Heredia!" is heard correctly, so this is most likely the
soft final *d* defeating the transcriber. It needs a human ear (William).

## Swap a character's voice

1. Change that speaker's `voice_id` in the `cast` map of `<story>.lines.json`.
2. `npm run audio:<story>`: only that speaker's lines re-render (their hashes changed).
3. The script lists the old files as "unused"; delete them and commit.

Changing `model_id` re-renders everything. If `eleven_v4` is rejected, the script falls back
to `eleven_v3` for that run (or pass `--model eleven_v3`).

## Budget guard

The script prints the line count and characters to render before it starts, and refuses to run
above **15,000 characters** in one run unless `--yes-over-budget` is passed (the key is capped at
20,000 credits). Existing files are skipped, so re-runs cost nothing. Requests run one at a time;
a 429/5xx is retried once after 5 s, anything else fails loudly.
