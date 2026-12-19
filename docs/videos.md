# Watch + Answer videos (AA-129, WA1, 2026-12-19)

A video is a registry module of `type: "video"`. It plays in one standard player and stops a few
times for a question a student answers **by tapping**. Nobody types anything, anywhere (the COPPA
lens): a stop stores option ids only.

The first series is *Why Your Brain Does That* (`why-your-brain`): Episode 1 *Why You Can't Make
Yourself Start*, Episode 2 *Why You Forget What You Studied*.

## Where the pieces are

| Piece | File |
|---|---|
| The rules (schema, modes, the gate, finish, shuffle, class bars, captions) | `public/js/watch-core.js` (`window.WatchCore` in the browser, `require` in Node) |
| The one player (controls, keys, captions, speed, volume, full screen, chapters, the card layer) | `public/js/video-player.js` + `public/assets/css/video-player-v1.css` |
| The page logic (start card, stops, saving, telemetry, Present) | `public/js/watch-answer.js` |
| One video's content | `public/videos/<series>/<slug>/`: `watch.json`, `video.mp4`, `captions.en.vtt`, `poster.jpg`, and `index.html` |
| The page | `index.html` is **generated** by `npm run build:videos` (`scripts/build-videos.js`) from the registry row and `watch.json`. Never hand-edit it; `npm test` runs `--check`. |
| The registry row | `public/data/modules-registry.json` (`type: "video"`, `series: { id, name, episode }`, `stream: "video"`, `stepsTotal: 5`, `present: true`) |

Media is cached a day (`firebase.json`: `/videos/**/*.@(mp4|jpg)`); `watch.json` and captions are
`no-cache`.

## watch.json (schema 1)

```json
{
  "schema": 1,
  "id": "wybdt-ep2",                 // the registry id
  "series": "why-your-brain",        // = registry series.id
  "episode": 2,                      // = registry series.episode
  "title": "Why You Forget What You Studied",   // = registry name (straight apostrophes)
  "duration": 190.2,                 // seconds; registry durationMinutes = round(duration / 60)
  "media": {
    "mp4": "video.mp4",
    "poster": "poster.jpg",
    "captions": [{ "lang": "en", "label": "English", "src": "captions.en.vtt", "default": true }]
  },
  "youtube": "https://youtu.be/…",   // kept for later; never embedded (WA1)
  "chapters": [{ "t": 0, "label": "…" }],
  "stops": [ … ],
  "sources": [ … ],
  "teacherGuide": …
}
```

A **stop**:

| Field | Rule |
|---|---|
| `id` | lowercase letters, digits, dashes; unique in the video |
| `t` | seconds, inside the video, after the stop before it |
| `kind` | `check` (has a right answer) or `reflection` (has none) |
| `label` | optional kicker ("Check your thinking") |
| `prompt` | the question |
| `choose` | how many options to pick (1 or more, ≤ the options) |
| `shuffle` | `true` shuffles the options per visit; `false` keeps the written order (scales, "I'd have to relearn it" last) |
| `options` | at least 2, at most 12 (the class tally holds 12): `{ id, text }`, ids unique in the stop |
| `answer` | checks only: the right option ids, exactly `choose` of them |
| `why` | checks only: shown after lock-in |
| `talk` | optional: the teacher's "Talk about it tomorrow" prompt (Mission Control, Present) |

No other field is allowed. `check-modules` runs `WatchCore.validateWatch` on every video and fails
the build on any problem, plus: the media files exist, the id/series/episode/title/duration match
the registry, `teacher.cases` equals the number of stops, and the page has no text field.
`tests/watch-core.test.mjs` feeds `check-modules` broken copies to prove it.

## The four ways a video runs

| How | Who | Stops | Finished when |
|---|---|---|---|
| Not assigned, or assigned **Students choose** | the start card offers **Just watch** or **Watch + think** | Watch + think: every stop, each with **Skip** | Just watch: 95% watched. Watch + think: 95% watched and every stop answered, skipped or passed |
| Assigned **Answer to finish** (the default) | "From your teacher · answer to finish" | every stop; the scrubber cannot go past the first unanswered stop (keys, drag, chapters, seeks from anywhere) | 95% watched **and** every stop answered |
| Assigned **Just watch** | "From your teacher · just watch" | none, no pins | 95% watched |
| **Present to class** (`?clase=1`, teacher) | full screen, big controls | the question goes up big; **Show the answer** on a check; **Continue the video** | nothing is saved for students |

"Watched" means reached by playing: a seek never counts. The assignment's mode is stored with it:
the class document's `assignedMode { videoId: mode }` for the whole class, and
`classroom_assignments.mode { videoId: mode }` for chosen students (`firestore.rules` allows both;
`docs/data-dictionary.md` lists them). The Assign sheet asks **How should students use it?**

## After a stop is locked in

- A check shows the right answer(s), "You got it." or "Not quite…", and the `why`.
- Both kinds show **Your class**: bars per option, but only once 5 or more classmates have answered
  (`WatchCore.MIN_CLASS_ANSWERS`). Before that: "Your class's answers will show here." Never a name.
- The bars come from `classrooms/{code}/video_tallies/{videoId}_{stopId}` (`n`, `counts`). A student
  adds exactly one answer per stop: the same batch sets `tallied[stopId]` on their own
  `module_progress/{videoId}`, and the rules accept the tally only when that flag turns true in it.
  The student owns the progress document, so this guards against double counts, not against a
  determined student; the teacher's report counts from each student's progress, not the tally.

## What is saved and sent

`users/{uid}/module_progress/{videoId}`: `video`, `pct`, `mode`, `answers { stopId: [optionIds] }`,
`skipped { stopId: true }`, `tallied { stopId: true }`, `stopsAnswered`, `completed`, `finishedAt`,
`lastUpdated`. Events on stream `video` (Telemetry.init / track / complete, `docs/data-dictionary.md`):
`video_start {mode}`, `video_progress {pct}` once each at 25/50/75/95, `video_stop_answer
{stop, choices, correct?}`, `video_stop_skip {stop}`, `video_complete {mode, stopsAnswered}`,
`video_captions {on}` and `video_speed {rate}` once per session per setting, plus the core
`module_open`, `step` (a quarter watched) and `module_complete`. Present sends only
`video_present` on the teacher stream. Finishing asks for a star rating with the shared corner
card (`docs/ratings.md`).

## Where it shows

- **Dashboard:** its own **Videos** tab after Español, one row per series; new episodes on Home's
  New row; product pages like any module (blurb, teacher block, Assign, Present to class).
- **Mission Control:** Reports → **Videos**; per video: started/finished, how far the class
  watched, each stop's bars (counts, % right on a check, who skipped) and its Talk prompt; the
  student panel shows each stop's pick. Mastery: not measured.
- **Insider:** Learning has a row per video (Today's Busiest and Finishes count it); its page
  shows the share reaching each quarter, the answers per stop (% right on a check) and the mode
  split, from the rollup's `questions[videoId]` (`kind: 'video'`).
- **Help:** the teacher article "Watch + Answer videos".

## Adding an episode

1. Put the files in `public/videos/<series>/<slug>/` (`watch.json`, `video.mp4`, `captions.en.vtt`,
   `poster.jpg`) and a thumb in `public/assets/thumbs/`.
2. Add the registry row (copy an episode's; next `episode`, `added`, blurb and teacher block) and
   run `node scripts/sync-functions-shared.js`.
3. `npm run build:videos`, then `npm test` and `npm run test:video-walk`.
