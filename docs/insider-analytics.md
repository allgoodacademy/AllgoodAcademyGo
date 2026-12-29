# Insider analytics: what is tracked, where it lives, and how to get it into a BI tool

Insider (`public/insider/index.html`) is the owner-facing BI view for Allgood Academy. This
note explains the data behind it, so you know what each number means and how to take the
same data further (Looker Studio, BigQuery, Sheets) when you want to.

## 0. Cutover: the identity reset (2026-11-24)

Read this before comparing any number across late November 2026. On this date students
stopped signing in at all (founder decision, 2026-11-23, Decisions & Context Log
"Identity model reset"). What changes in the data:

- **When a session counts — kept comparable on purpose.** Lessons used to sit behind a
  tap-to-power-up screen, so a telemetry session only began after a tap. That screen is
  gone and content renders on load, so `telemetry.js` now opens the `sessions/{id}` doc at
  the visitor's **first interaction** (first tap or keypress, a `step()` past step 1 — the
  GoodBlocks report step 1 on load — a `choice()` or `complete()`), not on page load, and `AuthCore.startSession()` writes
  the `users/{uid}` profile at that same moment. A visit that never touches the page is
  neither a session nor a user, exactly as before. `module_open` events are still queued
  from page load and only written once the session opens.
- **The Challenges' "Session Started" `game_scores` row** is likewise written at the first
  interaction, not on load.
- **No new `ageTier`.** Nothing asks a student's age any more, so new `users`, `sessions`,
  `events`, `course_feedback` and `topic_selections` rows carry no `ageTier`. Every student
  is treated as a child. Older rows keep theirs.
- **User mix freezes.** Insider's "Learner Recruit" and "13+ Account" counts stop growing;
  every new student is a "Guest" (anonymous) — in a classroom if they joined one. "Teacher"
  is unchanged.
- **No new Recruit Codes.** `recruit_codes` is read-only (rule #9). Nothing reads it since the
  legacy restore was removed on 2026-11-25; before that, a restore copied old progress into the student's current
  anonymous uid, so a restored student appears as a new Guest row with the old work, and
  their teacher's roster can show both the old and the new row.
- **Fewer split sessions.** Nobody signs in or links an account mid-visit any more, so a
  visit no longer splits into two session docs when the uid changed.
- **GA4 is stricter.** `telemetry.js` forwards to GA only for a non-anonymous (teacher)
  session; it used to skip only `ageTier == 'under13'`.

Later cutovers, newest first:

- **AA-287 (El Mundial V2, built 2026-12-27; it counts from the day it merges).** The page is a new story. Its scored
  stops are `scenarioIndex` 6 (En el hostal), 7 (En el tren), 8 (En el estadio) and 9 (El final); Puertas 1 to 5 are
  retired, never reused. New answers carry `v: 2`. `stepsTotal` goes from 10 sections to 6 chapters, so the drop-off counts
  the new version's sessions only. **El Mundial now has a mastery rule** (`firstTryPuertas` ≥ 3 of 4), and Mastered starts at
  zero on this date. Embarque → Aduana goes from five questions to four and is never averaged across versions. All four stops
  are one skill, `es.verb.past.meaning-change`: the story no longer adds to vos or scene-or-event, and its old answers still count there.
- **AA-288 (El Viaje V2, built 2026-12-27; it counts from the day it merges).** The page is a new story. Its scored
  stops are `scenarioIndex` 6 (La maleta), 7 (La camisa), 8 (El elote) and 9 (El correo); Puertas 1 to 5 are
  retired, never reused. New answers carry `v: 2`. `stepsTotal` goes from 12 sections to 6 chapters, so the drop-off counts
  the new version's sessions only. **El Viaje now has a mastery rule** (`firstTryPuertas` ≥ 3 of 4), and Mastered starts at
  zero on this date. Embarque → Aduana goes from five questions to four and is never averaged across versions. All four stops
  are one skill, `es.grammar.past.background-event`: no story proves tú or usted, the conditional or the subjunctive any more,
  and the old answers still count there.

- **AA-286 (La selva V2, built 2026-12-27; it counts from the day it merges).** The page is a new story. Its scored
  stops are `scenarioIndex` 5 (En la roca), 6 (En la puerta), 7 (La hora de comer) and 8 (La carreta); Puertas 1 to 4
  are retired, never reused. New answers carry `v: 2`, as La Habana's do. `stepsTotal` goes from 11 sections to 6
  chapters, so the drop-off counts the new version's sessions only. **La selva now has a mastery rule**
  (`firstTryPuertas` ≥ 3 of 4). The first version never wrote that field, so Mastered starts at zero on this date.
  Embarque → Aduana goes from three questions to four and is never averaged across versions.

- **AA-267 (La Habana V2, built 2026-12-27; it counts from the day it merges).** The page is a new story. Its
  scored stops are `scenarioIndex` 5 (La cena), 6 (El mango), 3 (El wifi) and 4 (Yoel); Puertas 1
  and 2 are retired, never reused. New answers carry `v: 2`, and so do the session `summary`,
  `checks` and the score row; no `v` means the first version. `stepsTotal` goes from 14 sections to
  6 chapters, so the drop-off counts the new version's sessions only. The mastery rule is the same
  (`firstTryPuertas` ≥ 3 of 4) over whichever version the student finished first. Embarque → Aduana is
  never averaged across versions: check slot 2 is a different question.

- **2026-12-09 (AA-74): La Habana is the first historia with a mastery rule.** Its score row
  now carries `firstTryPuertas` (Puertas right, each on its one and only try), written only
  on a play the student made on their own (never in class mode), and the registry's rule is
  `firstTryPuertas` ≥ 3 of 4. Plays saved before this date have no `firstTryPuertas`, so a
  student who played before it has no measured attempt until they play again; La Habana's
  Mastered starts at zero on this date and is not comparable with anything earlier. The
  Learning table and Mission Control show Mastered for La Habana instead of "not measured yet".
  (Dated the day the PR opened; the change reaches students on the day it merges.)

- **2026-12-09 (AA-80): the module reporting contract v1, and one session doc per visit.**
  Session counts before this date include some empty duplicates: a first visit that tapped
  the page while the account was still loading wrote one empty `sessions` doc and then the
  real one (`<id>_2`). From this date one visit makes one session doc. Old sessions were not
  rewritten. Also from this date every session and event that `telemetry.js` writes carries
  `schema: 1`; sessions carry `lastActionAt`, set only by a learning action (a step past the
  first, an answer, a prediction, finishing), never by a load, a tap or an open tab, and
  `metrics.js` reads it for "last active" on `schema: 1` sessions (older sessions fall back to
  `lastSeenAt`). An event's `meta` may hold only the keys on the allowlist in
  `public/js/event-meta.js` (strings up to 120 characters, numbers, booleans, and size-capped
  lists or maps on a few named keys); `firestore.rules` refuses anything else, and the page
  drops an unknown key before it writes. Each registry row now lists the `events` its page
  sends, a `mastery` rule (Challenges only at the time, from `badgeThreshold`; La Habana since AA-74) and `evidence` (empty for
  now); `check-modules` fails a page that sends an event its row doesn't list. (Dated the day
  the PR opened; the change reaches students on the day it merges.)
- **2026-12-09 (AA-78): time on screen excludes idle time.** Time on screen (`activeMs`)
  before this date includes idle time: a lesson left visible on a projector counted every
  minute it stayed open. From this date visible time counts only within 2 minutes of an
  interaction (tap, key, touch, wheel or scroll; opening the page counts as the first) or
  while audio plays, so per-visit and per-module time figures drop, most for long visits.
  Don't compare time across this date without saying so. An idle visible tab also stops
  rewriting its session doc, so its `lastSeenAt` stops at its last attended moment. Sessions
  also stop carrying `path` (it had no reader; `module` names the page). Old sessions were
  not rewritten. (Dated the day the PR opened; the change reaches students on the day it merges.)
- **2026-12-09 (AA-77): one set of definitions, one producer.** Every figure for active,
  new, finished, mastered and time on screen now comes from `public/js/metrics.js`, the
  definitions in `docs/data-dictionary.md`. What moves on this date:
  - **"New learners" before 2026-12-09 counted returning students.** The figure was "New
    sign-ins", `users.lastLogin` in the range, so a student who came back counted again (and
    so did teachers). It is now **New learners**: students whose *first learning action ever*
    falls in the range. Expect it to drop. Older `insider_daily` documents keep `newUsers`
    (the lastLogin count); days rewritten from this date carry `newLearners`.
  - **Finished, for a Challenge, no longer needs the badge score.** Insider counted a
    Challenge as completed only at its badge threshold; it is now finished when every
    scenario is answered (`completed === true`), as Mission Control always counted it. The
    badge score on the **first full attempt** is shown separately as **Mastered**. Every other
    module shows Mastered as "not measured yet". Challenge "completed" counts go up.
  - **Active** counts learners only (no teachers) and only learning actions (sessions and
    saved scores): a sign-in, a dashboard launch or saved module progress alone no longer
    makes a student active. Insider's "Active (7d)" and a class's "active this week" can drop.
  - **Simulations in Mission Control** are finished when the visit completed
    (`completed === true`), not when its furthest step equals the step count.
  - **Show test data** now shows the rollup's with-test-data variant
    (`insider_summary/test_*`, same hour) instead of recomputing in the browser, so its
    figures are no longer capped. (Dated the day the PR opened; Insider changes on the day it
    merges and the rollup has run once.)
- **2026-12-09 (AA-67): an open tab is not activity.** Before this change, a session's
  `lastSeenAt` kept advancing while its tab was hidden (`telemetry.js` rewrote the session
  doc roughly once a minute, from the browser's throttled background timer, even when nothing
  had changed), so "active" and "last active" figures before this date are overstated:
  Insider's users and live views, Mission Control's status and "active this week", and the
  Friday email's "played this week". Time on task (`activeMs`) was not affected. From this
  date the session doc is written only when something changed, at most every 45 s while the
  tab is visible, once when it is hidden, and not again until it is visible. (Dated the day
  the PR opened; the change reaches students on the day it merges.)

## 1. What every module records

All data lives in Firestore under `artifacts/allgood-academy/…`. Two kinds of records exist:

> **Field by field:** [`docs/data-dictionary.md`](data-dictionary.md) is the data dictionary:
> every record and event, the decision it serves, who sees it and how long it is kept, plus the
> written definitions of *active*, *finished*, *mastered*, *struggling* and *time on screen*.
> A new event without a row there fails `npm run check:invariants` (`[dictionary]`).

### Legacy per-user records (written since the start)

| Path | Written by | What it holds |
|---|---|---|
| `users/{uid}` | auth-core.js | displayName (a student's nickname), email (teachers only), role, isGuest, classroomCode, lastLogin. Pre-2026-11 rows may also carry ageTier, recruitCode, avatar |
| `users/{uid}/launches/{id}` | dashboard launch button | courseName, targetUrl, timestamp, and `place: 'lead'` from the landing lead's button (AA-174). Only dashboard launches. Lab Pack hub launches are not written here. |
| `users/{uid}/game_scores/{sessionId}` | both Challenges, Jolene's, every lab | gameName, finalScore / percentage / rank (games), completed flag (labs), lastUpdated. Until AA-204 (2026-12-24) the Real World Ready labs also wrote `narrativeStyle` (`'second-person'` for Money as a Skill, `'character'` for Conflict Has a Winner and Reading the Room) — the tag for the Lab Pack's narrative-style A/B test. Compare per-category Real World Ready Challenge scores (Judgment ← money, Composure ← conflict, Perspective ← reading_room) against it. |
| `users/{uid}/game_scores/{sessionId}/scenario_attempts/{n}` | DDC, Jolene's | scenarioIndex, choiceIndex, score (0 to 3), effectiveness, question |
| `users/{uid}/module_progress/{slug}` | every module | resume state: answered scenarios (games) or highestUnlocked case (labs) |
| `course_feedback/{id}` | every lesson, Challenge, Español story, game and simulation (stars only; comments ended 2026-12-24, AA-193) | rating 1 to 5, `source`; old rows may hold a comment |
| `messages/{id}` | Teachers (Comms, check-ins) and the public message forms; students until 2026-12-24 (AA-193) | free-text messages with source portal |
| `classrooms/{code}` | Mission Control | a teacher's class and what it is assigned |
| `recruit_codes/{code}` | legacy (pre-2026-11), read-only | old Learner Recruit passphrases and their progress copy; nothing reads it since the legacy restore was removed (2026-11-25) |

What this could NOT answer: time spent, where in a module people quit, how they arrived,
what device they used, or anything about a lab visit that did not end in completion.

### Telemetry records (new, written by `public/js/telemetry.js`)

| Path | What it holds |
|---|---|
| `sessions/{sessionId}` | One doc per module visit: uid, module, gameName, **stream**, startedAt, lastSeenAt, **activeMs** (only while the tab is visible and someone is there: see the idle rule in `docs/data-dictionary.md`), **maxStep / stepsTotal**, completed, **device**, **entry** (dashboard, lab-hub, direct, external), role / isGuest copied from the account (pre-2026-11 rows also ageTier). Opened at the first interaction — see section 0 |
| `events/{id}` | Append-only stream: `module_open`, `step`, `choice`, `module_complete`, plus any custom `Telemetry.track()` call. Each has uid, module, **stream**, sessionId, step, meta, ts (e.g. Social Intelligence's and Privacy & Security's `audio_mode`, meta `{ mode: 'listen' | 'read' }`, when a student picks Listen or Read or flips the speaker toggle) |

#### Streams: which numbers a product belongs in

Every session and event carries a `stream`. It defaults to `'core'` — the site's own funnel,
which is what every figure on Insider is computed from. A module that passes `stream` at
`Telemetry.init()` opts **out** of that population.

| Stream | Modules | In Insider's numbers? |
|---|---|---|
| `core` | the four games, every GoodBlock, every Challenge | yes — this is the funnel |
| `pattern-lab` | Pattern Lab (`/educational-games/pattern-lab/`) | **no** — held in `D.offFunnel` |
| `take-the-bait` | Take the Bait (`/educational-games/takethebait/`) | **no** — its own Insider page, from its own queries |
| `water-cycle` | Where rain comes from (`/simulations/watercycle/`) | **no** — its own **Simulations** page (`#/simulations`), from its own stream-filtered queries; anonymous session only, no name or free text |
| `seasons` | Reasons for the Seasons (`/simulations/seasons/`; v2.0 since AA-292) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "seasons"` (docs/data-dictionary.md); the first version's `rs_*` events are still read beside them (registry `oldEventPrefix`). 5 steps (the first version had 7), one a part; the last screen completes the session |
| `wolves-and-deer` | Wolves & Deer (`/simulations/wolves-and-deer/`; v2.0 since AA-293) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "wolves"` (docs/data-dictionary.md); the first version's `wd_*` events are still read beside them (registry `oldEventPrefix`). 5 steps (the first version had 6), one a part; the last screen completes the session |
| `snowball` | The Snowball (`/simulations/snowball/`; v2.1 since AA-291) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "snowball"` (docs/data-dictionary.md); the first version's `sb_*` events are still read beside them (registry `oldEventPrefix`). 5 steps (the first version had 6), one a part; the last screen completes the session |
| `fair` | The Figure-It-Out Fair (`/simulations/the-figure-it-out-fair/`) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "the-figure-it-out-fair"` (docs/data-dictionary.md). 9 steps, one a ribbon won, in any order; the ninth completes the session |
| `dig` | The Dig (`/simulations/the-dig/`) | **no** — its own **Simulations** page (`#/simulations`), from its own stream-filtered queries; anonymous session only, no name or free text. Events (prefix `dig_`, `meta.v: "1.0"`): `dig_start` (level, intro watched, mode), `dig_intro_end` (shot reached), `dig_prediction` (the shared `step`, `choiceId`, `mode`, plus The Dig's case, pick, match, letter position `pos`, and in Present mode the optional A–D vote `votes` counts), `dig_reveal` (the shared `step`, `prediction`, `matched`, plus case; sent as the reveal appears, right after the guess), `dig_time_step` (layer), `dig_deep_open` (case), `dig_skip_challenge`, `dig_check_done` (order, places, reason, pass, and `case1_first` / `case1_match`, the visit's first answer to Case 1, for the before-vs-after card), `dig_finish` (level), and the shared, unprefixed `present_mode` (`on`: a signed-in teacher switched Present mode on or off; it replaced `dig_mode` in AA-60 VS3). Steps: Case n is step n (Grades 3 to 5 skips step 6), Red Mesa is step 7; the dig report completes the session. `dig_prediction` / `dig_reveal` are the names and meta shapes every sim uses, so Insider and the nightly rollup read The Dig with no special case; only the "The Dig · before vs. after" card reads `dig_check_done` |
| `lemon` | Jolene's Lemonade (`/educational-games/jolenes-lemonade-challenge/`, the retired Challenge's URL; AA-155) | **no**: its own **Simulations** page (`#/simulations`), from its own stream-filtered queries; anonymous session only, no name or free text. Events use the shared `sim_*` kit with `meta.sim: "lemon"` and `meta.v: "2.7"` (see docs/data-dictionary.md, Simulations). Steps: practice stand 1, Monday to Saturday 2 to 7, fair week 8, Tamika's stand 9; the wrap completes the session. The retired Challenge's old rows (`game_scores`, gameName "Jolene's Lemonade") stay in Firestore; Insider no longer lists it as a course |
| `start-it` | Start It, Plan It, Finish It (`/jsh/skills-labs/start-it-plan-it-finish-it/`, a Skills Lab; AA-166) | **no**: listed on the **Simulations** page (`#/simulations`) with the sims, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "start-it"` (docs/data-dictionary.md). 12 steps, counted as done in any order, 6 a level; the 12th completes it |
| `make-the-call` | Make the Call (`/jsh/skills-labs/make-the-call/`, a Skills Lab; AA-168) | **no**: listed on the **Simulations** page, like `start-it`. Shared `sim_*` events with `meta.sim: "make-the-call"` (docs/data-dictionary.md). 6 steps, each counted once; `sim_start` counts who has started Level 1 (Levels 2 and 3 open at 30 students) |
| `tell` | What Did You Just Tell It? (`/simulations/what-did-you-just-tell-it/`; AA-216) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "what-did-you-just-tell-it"` (docs/data-dictionary.md). 5 steps, one a part; the ending completes the session |
| `computer` | The Whole Computer (`/simulations/the-whole-computer/`; AA-220) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "the-whole-computer"` (docs/data-dictionary.md). 7 steps, one a level finished, in any order; the big job is the last and completes the session |
| `talk` | Talking Through Conflict (`/simulations/talking-through-conflict/`; AA-255) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "talking-through-conflict"`, and `sim_retry` each time a student presses "Try a different line here" (docs/data-dictionary.md). 5 steps, one a level finished, in any order; the first one completes the session |
| `math` | Math with Jodi (`/jsh/math-with-jodi/`; AA-227) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "math-with-jodi"`, plus `sim_report` (docs/data-dictionary.md), which **Ops → Feedback → Math questions** reads only when its button is pressed. 2 steps: a lesson or practice opened, a practice set of ten finished; the second completes the session |
| `your-move` | Your Move (`/your-move/`; AA-262) | **no**: listed on the **Simulations** page, from its own stream-filtered queries; no name or free text. Shared `sim_*` events with `meta.sim: "your-move"`, plus `sim_round` (docs/data-dictionary.md). 5 steps, one a level finished, in any order; the fifth completes the session |
| `espanol` | El Viaje (`/espanol/el-viaje/`), El Mundial (`/espanol/el-mundial/`), La selva (`/espanol/la-selva/`) and La Habana (`/espanol/la-habana/`), all on one stream | **no** — its own **Español** page (`#/espanol`), from its own stream-filtered queries; their `game_scores` rows are split out by gameName. The student's existing session (a class member keeps their uid, so the class's teacher can read it under rules 6, 10b and 11b). Never the start-screen name, anything typed or the class-vote hand counts. Sessions tagged `?src=test` are left out of the Español page |

**Español, Level 1** (`/espanol/nivel-1/`, AA-268) rides the same stream. It is a course, not a story: a `step` is a stop of
its path finished (25, counted, in whatever order), so `step` can be the same number on two students for different stops.
`module_complete` is the stamp after the checkpoint. **Unit 2** (`/espanol/nivel-1/unidad-2/`, `espanol-n1-u2`) is a module of its own with 31 stops, and works the same way. A course has no Puertas and no mastery rule yet. While its registry row is
`hidden`, only admins and test accounts reach it.

**Español stories** (`/espanol/*`, 2026-11-27) report on one stream, `espanol`, loaded by
`/js/story-tracking.js` (which loads AuthCore and Telemetry and queues the story's calls until
they are ready). What each records:
- `choice` events: every Puerta `{ scenarioIndex: 1–5, choiceIndex, score: 0|1, category: 'gate' }`,
  once (a Puerta locks after one answer, so it is the first try; El Viaje's Puerta 3 repair
  does not change it). Puertas 1–2 (and every El Viaje Puerta): `choiceIndex` is the option
  picked; El Mundial's verb-chip Puertas 3–5: how many slots were right. Forks:
  `{ scenarioIndex: 'f1'|'f2'|'f3', choiceIndex, category: 'fork' }`, no score (El Viaje f3:
  how many dishes were ordered). La selva (2026-11-28): Puertas 1–4 are each one picture tap,
  `choiceIndex` the picture in report.json order and `choice` its item id only (`p1:roca`);
  its fork is `{ scenarioIndex: 'f1', choiceIndex, choice: 'f1:carreta'|'f1:colibries' }`.
  La Habana (2026-11-28): Puertas 1–4 are each one sentence pick, `choiceIndex` in report.json order
  (the page shuffles what it shows) and `choice` `p<n>:ser`|`p<n>:estar`; its fork is
  `{ scenarioIndex: 'f1', choiceIndex, choice: 'carro'|'playa' }`. Each transfer tap sends
  `transfer` `{ item: 0|1, choice: 'es'|'está', score: 0|1 }`.
  La Habana V2 (AA-267): four stops, `{ v: 2, scenarioIndex: 5|6|3|4, choiceIndex: 0|1, choice: 'p<n>:estar'|'p<n>:ser', score }`,
  no fork. A vote in a live class sends no `choice` at all. `mode` in the summary is `live` when the class did a stop together.
  La selva V2 (AA-286): the same, with `scenarioIndex` 5|6|7|8 and `choice` `p<n>:uno`|`p<n>:mas`. Its `transfer` choice is the article.
  El Mundial V2 (AA-287): the same, with `scenarioIndex` 6|7|8|9 and `choice` `p<n>:pret`|`p<n>:imp`. Its `transfer` choice is the verb. El Viaje V2 (AA-288) sends the same.
- the session `summary`: `{ gates: { 1: 0|1, … }, path: { f1, … }, mode: 'solo'|'class' }`,
  rewritten after every Puerta and fork, plus `score` at the end. Mission Control reads this.
- `module_complete` once, on reaching la carta, and one `game_scores` doc
  `{ gameName, completed: true, score, finalScore, maxScore: 5 }` (El Viaje adds its own `confianza`;
  La selva and La Habana have 4 Puertas, so `maxScore: 4`, and complete at the passport after their Aduana).
- `module_progress/{el-viaje|el-mundial|la-selva|la-habana}`: `{ v, finished, state }`, `state` a JSON string of
  the Puertas and paths so far, for resume (La selva writes its
  Embarque → Aduana `checks` there itself, instead of /js/espanol-checks.js: three picture taps each in the first version, four since AA-286, when it also got resume and the same `v: 2` / `v1` rule as La Habana;
  La Habana does the same with four picture taps each, plus `tr` / `trDone` for its two transfer sentences; since
  AA-267 its row and its `checks` carry `v: 2`, and a half-finished first version is kept beside it under `v1`, and a finished one is left exactly as it was; El Mundial does the same since AA-287 and El Viaje since AA-288: four sentences to read each, plus `tr`).
- custom events: `ev_start`, `ev_gate_lock`, `fork_open`, `present_mode` (`{on}`, a teacher switched Present mode on; it replaced `class_mode`
  in AA-60 VS3), `class_vote` (`{gate}` only), `resume`, `ev_audio_play` and a few more. None carries a name or typed text.

**Simulations** (`/simulations/*`) each report on their own stream and are in none of the core
figures. Insider's Simulations page (`#/simulations`) loads every simulation's sessions and events
with `where('stream', '==', …)` queries of its own (the `SIMS` list, built from the registry's `sim` entries:
stream, name, page, event prefix, step count) and shows, across all four and per simulation:
sessions, learners, completions, median active time, Present-mode use, how far learners got,
each prediction's answer split and how often the guess matched the model, the try-it step
(first-try and eventual success, attempts, failure reasons, hints), and the explain-it /
new-situation questions answered best on the first try. All four simulations share one event
vocabulary (`<prefix>_prediction`, `_reveal`, `_attempt`, `_hint`, `_explanation`,
`_transfer`, plus the shared `present_mode` `{on}` that every activity with a Present mode sends), so a new simulation that keeps it needs its registry entry and nothing else.

**Take the Bait** is a Mob Control-style battle (fire your crew through multiplier gates, smash Scam HQ) followed by three Real or Bait? messages and Jodi's recap after every level. It is visible on the games hub and assignable
in Mission Control, but on its own stream so holiday-scale play cannot skew the core funnel.
The registry marks it with `stream` (see the `stream` contract in
`public/data/modules-registry.json`); its Insider `COURSES` row carries `offFunnel: true`,
which lifts it out of `COURSES` before any core figure is computed, and its `game_scores`
rows (gameName `Take the Bait`) are split into `D.offFunnel.scores` at load. The Take the
Bait page reads its sessions and events through two `where('module', '==', 'take-the-bait')`
queries of its own, so it stays complete however busy the shared windows are.

What it records (one session per level played):

| Event | When | Meta |
|---|---|---|
| `step` | a Real or Bait? message is answered | step = answers this level (3) |
| `choice` | each Real or Bait? answer | `level, pick ('real'\|'bait'), isReal, pickedReal, cardsReal, techniques, technique, outcome ('trusted'\|'bait'\|'spotted'\|'over_scroll'), usedCheck (always false)` |
| `real_or_bait` | each Real or Bait? answer | `level, itemId, answeredReal, isReal, correct, technique` |
| `level_start` / `level_end` | level start / results | `level, won, heartsLeft, baseHpLeft, baseHp, realOrBaitScore, speedSetting, fired, multiplied, botsStopped, durationMs` |
| `module_complete` | Level 5 won | — |

Like Pattern Lab it never writes `category` on a choice (techniques are not in the routing
vocabulary; the field is `technique`) and never loads `/js/skill-routing.js`. The session
`summary` uses the four games' shape (`scenariosPlayed`/`correct` = Real or Bait answers / right,
`categories` = bait seen/spotted per technique) plus a `ttb` block, which is what Mission
Control's Agent Detail reads. A student in a class (a Task Force membership) also gets
`users/{uid}/game_scores/{visitId}`; any other session gets telemetry only, with no name
and no free text.

Pattern Lab is a free CogAT-style practice diagnostic published for parents arriving from
search. It is not a step toward a GoodBlock and its visitors did not come from the dashboard,
so counting its sessions would inflate "module visits" and deflate the game→GoodBlock
conversion rate — the metric the whole funnel thesis rests on. `public/insider/index.html`
partitions non-`core` streams into `D.offFunnel` in `loadEverything()`, once, before anything
is computed, rather than filtering at each of the twenty-odd places sessions are read. A
filter added per call site is a filter somebody forgets on the twenty-first.

What Pattern Lab records instead, and why, is the per-item calibration data: for every
answered item its subtest, its level, whether it was cleared, and **which distractor was
chosen when it was not**. The L11/L12/L13 labels on the 297 items were assigned by design
judgment and have never been normed against real students. If learners clear a subtest's
"L13" items at the same rate as its "L11" items, that subtest's levelling is wrong and the
bank needs recalibrating — this is the data that answers it. Get it out of Insider with
**Data → Exports → Pattern Lab items**.

Two things Pattern Lab deliberately does NOT do: it never writes a `category` on a choice
event (its nine subtests are not in the routing vocabulary — the field is `subtest`), and it
never loads `/js/skill-routing.js`, so nothing there can resolve to a GoodBlock.
`scripts/check-modules.js` fails the build on either.

Pattern Lab has no row in the "Steps per module" table below because it has no Insider
`COURSES` entry — by design. Its step total is not fixed: the learner picks a 9-, 18- or
27-item session, and `Telemetry.plan()` records the real one once they have.

Each module calls `Telemetry.init()` once and then `step()`, `choice()` and `complete()` at
the moments that matter. Steps per module:

| Module | Step unit | Total |
|---|---|---|
| Digital Decisions Challenge | scenarios answered | 28 |
| Social Intelligence | cases reached | 7 |
| Privacy & Security | cases reached | 7 |
| Digital Citizenship | cases reached | 7 |
| Professional Brand | cases reached | 7 |
| Money as a Skill | cases reached | 7 |
| Conflict Has a Winner | cases reached | 7 |
| Reading the Room | cases reached | 7 |
| Real World Ready Challenge | scenarios answered | 24 |
| Ten Voices, One Source | cases reached | 6 |
| The Question Decides the Answer | cases reached | 6 |
| Where You Say It | cases reached | 6 |
| The Cost of Later | cases reached | 6 |
| Room to Think Challenge | scenarios answered | 24 |
| Thinking with AI | cases reached | 6 |
| Fact-Checking AI | cases reached | 6 |
| AI Companions & Real Friends | cases reached | 6 |
| Creating with AI | cases reached | 6 |
| AI Decisions Challenge | scenarios answered | 24 |
| Read the Signal | rounds played | 10 |
| Before You Send | rounds played | 10 |
| The Rumor Mill | rounds played | 10 |
| Money Moves | rounds played | 10 |
| Take the Bait | Real or Bait answers | 3 |
| ¿Ser o estar? | rounds played | 10 |
| El Viaje | sections reached | 6 |
| El Mundial | sections reached | 6 |
| La selva | sections reached | 6 |
| La Habana | sections reached | 6 |
| El amanecer | sections reached | 7 |
| Español, Level 1 · Unidad 1: ¡Hola! | sections reached | 25 |
| Español, Level 1 · Unidad 2: Números y fechas | sections reached | 31 |
| Estampas · Heredia, Nivel 1 | sections reached | 7 |
| Estampas · Heredia, Nivel 2 | sections reached | 8 |
| Estampas · Heredia, Nivel 3 | sections reached | 7 |

The table above is hand-written but no longer hand-*checked*: `node scripts/check-modules.js`
verifies every row against the shared registry (`stepsTotal`, `stepLabel`), which is also what Insider's `COURSES` is built from, and fails on a
row with no module or a module with no row. It is not generated, deliberately — generating it
would mean this file could only be read correctly by running a script, and the numbers in it
are the ones a reviewer most often wants to read straight off the page. Regenerate-on-drift is
the check's job; the table stays plain Markdown.

Modules belong to a Lab Pack. **`public/data/modules-registry.json`** is the single list of
every module — game, GoodBlock and Challenge — and carries `pack` on every entry
(`'digital-decisions'`, `'real-world-ready'`, `'room-to-think'`, and `null` for a game, which
routes across packs rather than belonging to one). The dashboard, all three Lab Pack hubs and
`/js/skill-routing.js` read it; each pack's dashboard card has its counter, duration and
status pill derived from the entries with that pack. Insider's `COURSES` is built from
this file (see "How Insider loads" below) and carries `pack` on every entry.

**The four standalone games are in the pipe now too.** Read the Signal, Before You Send, The
Rumor Mill and Money Moves each used to write a bespoke document to a root-level
`game_sessions` collection. As of 2026-09-13 they call `Telemetry.init()` / `.step()` /
`.choice()` / `.complete()` like every other module, so their sessions and events land in
`artifacts/{appId}/sessions` and `artifacts/{appId}/events` alongside the GoodBlocks. Two
things are worth knowing when querying them:

- a `choice` event from a game carries the scenario's **skill tag** in `meta.category` — the
  routing vocabulary in the registry's `skillTags`, not free text;
- a game's session document carries a **`summary`** map (scenariosPlayed, correct, the
  per-category breakdown, `clickedDeeperLink`). That is deliberate rather than incidental: a
  teacher can read their own students' sessions (rules #10b) and cannot read events at all
  (#11), so Mission Control's per-game strip reads the summary, not the event stream.

A 20-minute visit costs roughly 25 to 30 Firestore writes (one session rewrite per 45s plus
the events), which is well inside the free tier at current traffic.

### How I build articles (AA-41, 2026-11-30)

The hub (`/how-i-build/`) and every article (`/how-i-build/<slug>/`) are signed-out marketing
pages generated from `content/articles.json` (see `docs/how-i-build.md`). They record four
things, all anonymous and aggregate. None carries a uid, session id, IP address, cookie or
anything typed (there is no text field on these pages).

1. **Page views.** The hub loads `/js/pageview-hub.js` and each article loads `/js/article.js`,
   which calls `/js/pageview.js`, so their views land in `pageviews_daily` like every other hub
   and show in **Sources**.
2. **Article counters** (`/js/article.js`): one document per article per UTC day,

   `article_daily/{day}_{slug}`
   `{ day, slug, reads, up, down, down_too_long, down_not_what_i_needed, down_already_knew, try_clicks }`

   written exactly like `pageviews_daily`: one REST call, no SDK, no sign-in, one field +1.
   - `reads`: the end blocks ("Was this useful?" onwards) scrolled into view, once per page load.
   - `up` / `down`: the 👍 / 👎 vote. `down_*`: the three optional taps 👎 reveals (Too long /
     Not what I needed / Already knew it). Each counts **once per browser per article**: the
     browser remembers what it already counted in `localStorage` (`ag_blog`, a random marker
     plus the taps counted, inside try/catch). That marker is never sent anywhere.
   - `try_clicks`: a click on "Try it in class".

   Rule #18b lets anyone create today's document with `day`, `slug` and one counter at 1, or
   add exactly 1 to exactly one counter; any other field, value, day, id or second field is
   refused, and only the admin allowlist reads. As with page views, anyone can inflate a
   counter; it holds nothing private and decides nothing. Only allgoodacademy.com counts.
3. **Try it in class.** The link carries `?src=blog&utm_campaign=<slug>`, and the click also
   sets this tab's visit source (`sessionStorage ag_src`) to `src: blog`, campaign = slug, so
   the Lab or historia session it starts is filed under **blog** in Sources through the
   existing `ag_src` path, even when the visit already had a source.
4. **Teacher sign-ups.** An article keeps `article:<slug>` in `sessionStorage` (`ag_article`).
   When a new teacher account is created in that browser session (the first teacher sign-in
   on that profile, `finishTeacherSignIn` in `/js/auth-core.js`), `signupSource:
   "article:<slug>"` is written once to the teacher's own profile. The rule allows that field
   only in that exact form, only when it is not there yet, and never changes or removes it.
   (AA-186: a visit by a teacher's invite link writes `invite:<lesson id>` instead; see
   "Where a visit came from".)

**Admin browsers aren't counted (BL1, AA-103, from 2026-12-12).** When an admin signs in to
Insider, that browser gets `localStorage ag_internal = '1'` (`/js/internal-browser.js`); while it
is set, `/js/pageview.js` and `/js/article.js` make no counter write at all (page views, reads,
votes, reasons, Try it in class clicks), on any page of the site. Insider's header says "This
browser isn't counted in site figures" with a **Count it again** control (`'0'`, which a later
sign-in leaves alone). The flag is per browser, never sent, and if storage can't be read the
view counts as before. Figures before 2026-12-12 can't be cleaned (nothing says whose they
were); the Blog page says so under its figures.

GA4 (the public marketing property `G-P6DZJ685W6`, which `/how-i-build/` already loaded):
`article_read`, `article_vote {vote, slug}` and `try_it_click {slug}`. These pages load no
auth and no `telemetry.js`.

## 2. How long any of this is kept

Everything above is kept while it is in use and deleted once it has had **no activity for 2
years (730 days)**, plus any one student's data on request. The policy, its owner and the yearly
run are under *Who owns this* below; `public/privacy.html#retention` is the published wording. (Until
2026-11-27 this section described a 90-day window; the founder's 2-year policy replaced it.) Each record's "last activity" clock:

| Collection | Clock starts from | Window |
|---|---|---|
| `events/{id}` | `ts`: when the event was written | 2 years |
| `sessions/{sessionId}` | `lastSeenAt`: the last moment the visit was on screen | 2 years |
| `course_feedback/{id}` | `timestamp`: when the student pressed submit | 2 years |
| `topic_selections/{id}` | `timestamp`: when the student picked the topic | 2 years |

Field by field, with who sees each record: [`docs/data-dictionary.md`](data-dictionary.md).

A record still receiving activity is not deleted; the clock restarts each time it is touched.
Nothing here expires on its own: deletion happens when `scripts/prune-telemetry.js` is run
with `--confirm-delete` (the yearly cleanup below), and `--dry-run` reports what would go
without deleting anything.

**`course_feedback` is the one that needs care.** Students can't write to us since
2026-12-24 (AA-193), but older rows here and in `messages` hold free text a student typed, often
under 13. Two things make a parental
deletion request answerable:

- Rows from before 2026-11-24 carry **`ageTier`**; newer rows don't, because every student is
  treated as a child. Either way the row carries the student's **`uid`**, which is how a
  request is answered.
- **Nobody but an allowlisted admin can read or delete this collection** — not teachers, not
  the public (`firestore.rules` #8). That has not changed and should not.

So: a parent writes in, an admin filters `course_feedback` by that child's `uid`, finds the
comment, and deletes it. Past the 2-year window the yearly cleanup has
already removed it.

### Who owns this — and who is allowed to delete

**OWNER: William (founder decision, 2026-11-27).**

**The policy** (public/privacy.html#retention): we keep a student's progress while it's in use. Each
month, automatically, we delete student records with no learning action in the past 2 years (730
days), and we delete a specific student's data anytime a parent, teacher or school asks. After
deleting student data we keep only anonymous totals.

**Every month (AA-86):** `retentionMonthly` (`functions/retention.js`, 1st of the month, 07:40
UTC) finds the expired students (metrics.js `lastActionMs()`; never `lastLogin`), folds each one
into `insider_alltime/folded`, then purges them, but only when `config/retention.mode` is
`delete`. In `preview`, the starting mode, it deletes nothing and emails the counts. William
switches the mode in **Ops → Data health → Retention**, which also shows the last run and the
backfill. Details: `docs/data-deletion.md` §0.

**Every week:** `.github/workflows/retention-report.yml` runs a dry run of
`scripts/prune-telemetry.js` (Mondays 07:00 UTC) and writes how much activity data is past the
2-year window to the run's summary page. It deletes nothing, and a failed run is not an
all-clear.

**Retired (AA-86):** the hand-run yearly workflow `retention-cleanup.yml`. Its two steps are
the monthly job (students) and Insider → Tools → Upkeep (activity logs, by hand).

**All time (AA-86).** Today has a **This week / All time** switch, and Learning (the module
table, AA-73) an **All time** range: learners, finished, plays, time on screen and average
rating per module (mastery, median time and drop-off are not kept after deletion). Both read `insider_alltime/folded` + `insider_alltime/live`: the totals of
students already deleted plus the same totals over what is still stored, so they never shrink
when old records go. Counters only (students served; per module learners, finishers, plays,
finishes, time on screen; star counts per game; answer counts per question and lab version, on
the first try and on every try; new and active learners and finishes per month). `live` is
recomputed by the backfill and after every run that deletes someone; its `asOf` is shown.
Test accounts and teachers are never in them, whatever "Show test data" says. The per-question
counts are stored but not shown yet.


## 3. What Insider shows

- **Overview**: accounts, active learners, module visits, completions, activity by day, user
  mix, courses at a glance, latest messages, live event feed.
- **Users**: filter by type (Learner Recruit and 13+ Account are legacy types and no longer
  grow; Teacher, Guest, in a classroom,
  active 7d, completed something), sort by last active / most visits / most completions /
  most time on task / name, search by name, email, uid or recruit code. Click a row for the
  full profile: per-course status and progress, best score, time, recent sessions, score
  history, their messages and feedback, and the deletion tool.
- **Courses**: per-module completion rate, learners, visits, average best score, median time
  (and median time to finish), rating with distribution, visits per week, a progress funnel
  (share of learners reaching each step, so the biggest drop shows where people quit),
  entry point and device mix, hardest scenarios by average score, learner roster, written
  feedback.
- **Teachers**: the teacher funnel and where each teacher stopped (hourly rollup).
- **Blog** (Growth → Blog, `#/blog`, AA-41): one table per How I build article, in hub order: page views,
  reads, read rate (reads ÷ views), 👍 / 👎 with the three reason counts, Try it in class
  clicks, the sessions those clicks started (`src=blog`, campaign = slug) and how many
  finished, and teacher sign-ups by `signupSource`. **Details** (BL1, AA-103) opens one article
  in the side drawer: views by day for the range (a bar strip, with the same as a table), views
  by source group (Facebook, TPT, Blog, Direct / email, Other: Growth's groups with the small
  ones as Other) and by device (phone, tablet, laptop), then the counts above. Every figure is a
  count; a count under 3 is never shown as a share or rate (read rate shows "—" then). Reads `insider_summary/blog` (hourly
  rollup) with the range picker and "Figures as of … · Refresh now"; falls back to live
  queries (`article_daily`, `pageviews_daily` under `/how-i-build/`, sessions with
  `source.src == 'blog'`, users with an article `signupSource`) when the rollup has not run or
  Show test data is on. Tools → Export has a **Blog articles** CSV of the selected range.
- **Learning**: Embarque → Aduana growth, Presentar and Present mode, rubric taps; aggregates
  only (hourly rollup).
- **Classrooms**: every classroom with what it was assigned (lessons, games, simulations,
  Español stories) and a per-student status grid across all modules, plus a column for each
  simulation, Español story or off-funnel game assigned to that class (teal header). Since
  2026-12-07 a class also gets a column for every Español story its students PLAYED without
  it being assigned (plain header, "played" in the tooltip), by Mission Control's rule
  (`playedStoryIds` in `public/mission-control/espanol-report.js`: a session on the story's
  module, a `game_scores` row with one of its gameNames, or a `module_progress` doc).
- **User profile** (drawer): Course progress lists the core lessons; under it, an **Español**
  table for every story the student touched (status, Puertas right on the first try out of 4
  or 5, fork path, active time, last played). No table when they played none.
- **Inbox** and **Feedback**: filterable, searchable, linked to the sender's profile. Feedback
  has an **Español** chip that narrows the page to the stories' ratings and comments.
- **Tools**: CSV export of every table, data-source health, and the deletion-request tool.

The date-range picker (7d / 30d / 90d / All) applies to time-stamped activity (visits,
sessions, ratings, trend charts). Completion rate and funnels are all-time, so a learner's
status is never wrong just because they finished before the window.

### Reach, revenue and upkeep (2026-11-28)

**Page views (first-party, cookie-free).** `/js/pageview.js` adds 1 to a daily counter each
time a hub (`/jsh/`, `/simulations/` and `/educational-games/`, which are the dashboard open on that tab since AA-264 and count under the same names as before; `/espanol/`; the Lab Pack hubs) or a
module page loads (module pages get it through `telemetry.js`):

`pageviews_daily/{day}_{path}_{src}_{utmSource}_{utmMedium}_{utmCampaign}_{refHost}_{device}`
`{ day, path, src, utmSource, utmMedium, utmCampaign, refHost, device, count }`

No uid, no session, no cookie, no IP, no query string. It cannot count visitors, only views.
It is one REST call with no SDK and no sign-in, so it works on signed-out pages. The rule
(#18) lets anyone add exactly 1 to a well-formed counter for today and nothing else, and only
the admin read them. Because anyone can add 1, the count can be inflated by someone who wants
to; it holds nothing private and decides nothing. Only allgoodacademy.com is counted (not
previews or staging), and automated browsers are skipped. **Sources** now reads
page views → sessions → finishes per source (views come from the hourly rollup). Counting
started on 2026-11-28, so older sessions have no views beside them.

**Welcome, tour and reminder paths (virtual).** The dashboard at `/` counts no view of its own;
it counts what its welcome flow is used for, through the same counter and rule, as paths no page
lives at: `/welcome/` (card shown), `/welcome/student/` and `/welcome/teacher/` (picks, AA-45),
and since WL1 (AA-89, 2026-12-10) `/welcome/join/` (class code on the card),
`/welcome/tour/1/`, `/2/`, `/3/` and `/welcome/tour/skip/` (the `teacher-welcome` tour),
`/welcome/remind/<teacher|student>/` (the return-visit strip shown) and
`/welcome/remind/<teacher|student>/<signup|signin|save|later>/` (its buttons), and
`/welcome/switch/<student|teacher>/` (the account menu's switch). AA-174 adds
`/welcome/lead/<the-dig|start-it>/` (that landing lead was on screen) and `…/play/` (its button),
each once per visit; Sources shows them in the Landing lead table. Read them as a funnel:
`/welcome/teacher/` → `/welcome/tour/3/` → `/welcome/remind/teacher/signup/`, beside the
teachers who accepted the terms. Each path counts at most once per page load, so two switches
in one visit count as one. The full list is in `docs/data-dictionary.md` §8.
Only a real page load counts a view: Help's panel starts telemetry with `pageView: false`, so a
tour on the dashboard (from the welcome card, the switch or Help) counts no view of `/`; the
`/help/` page itself still counts (`tests/telemetry-pageview.test.mjs`).

**Channels** (`#/channels`). Per platform and ISO week: posts, reach (or views), followers and
link clicks, typed into `social_weekly/{yyyy-Www}` from the form on the page, beside the
sessions tagged `?src=<platform>` that week (from `insider_daily`). Numbers only, admin-only.
Platforms: facebook, instagram, youtube, linkedin, tiktok, pinterest, email, tpt: use those
words as the `?src=` tag on links you post.

**Revenue** (card on Channels). Stripe: what the payment webhook recorded in `stripe_events`
(payments and renewals, less refunds; the admin can now read that collection) plus payments
it could not match to an account. The webhook keeps `amount`, `currency` and `kind` on each
event since 2026-11-28; an earlier payment shows as "+1?" and is not in the totals. TPT:
units, gross and earnings typed in once a month into `tpt_monthly/{yyyy-mm}`. Before Stripe's
fees; Stripe's own dashboard is the record for tax and payouts.

**TPT snapshots** (card on Channels, AA-96). TPT's Product Statistics shows only lifetime
totals, so growth is the difference between two snapshots. A scheduled browser agent reads
TPT every Tue and Fri at 7:17 PM ET and types a snapshot into the form (every input has a
fixed id: `tpt-snap-date`, `tpt-snap-source`, `tpt-snap-listings`, `tpt-snap-pageviews`,
`tpt-snap-downloads`, `tpt-snap-wishlists`, `tpt-snap-sales`, `tpt-snap-reviews`,
`tpt-snap-rating`, `tpt-snap-followers`, `tpt-snap-actions`, `tpt-snap-csv`, button
`tpt-snap-save`, status `tpt-snap-status`). One document per date,
`tpt_snapshots/{yyyy-mm-dd}`; saving a date again replaces it, keeping the tick on any next
action whose wording did not change. The card shows pageviews and downloads over time, the
change since the previous snapshot by date (pageviews, downloads, followers, reviews, named
with both dates), and downloads per view for that window: new downloads ÷ new pageviews, a
dash when there were no new views, and "3 of 6 views" instead of a percentage under 10 views.
The latest snapshot's next actions are a checklist; a tick saves `done` and `doneAt` on that
action. No email or notification of any kind. The card links to **See growth per listing →**.

**TPT growth per listing** (Growth → TPT, `#/tpt`, AA-99). Built from the CSV pasted into
each snapshot (`public/insider/tpt.js`). A listing is matched across snapshots by its TPT
product ID (an `id` / `product id` / `item id` / `product_id` column), else the digits of a
`/Product/...-12345` URL column, else its normalized title. `tpt_listings/{key}` keeps the
hub (guessed from the title once, then William's), paid (guessed from a price column), up to
10 old titles, up to 30 dated notes, and first seen / last seen / removed. Saving a snapshot
that carries CSV rows updates those records; so does **Rebuild from snapshots**. Figures:
Views, Downloads and Listings live are TPT's lifetime totals on the snapshots; the download
rate (new downloads ÷ new views, free listings only) and every per-listing figure come from
the CSV. The period is Since last snapshot / Last 2 weeks (the latest snapshot at least 14
days before the newest) / Since tracking began, and every gain names the snapshot it
compares with. No percentage on fewer than 10 new views; paid listings never get a download
rate. "Whole store, per week" is each gap between snapshots scaled to 7 days (gain ÷ days ×
7), with a dotted mark where the store log has a change. The store log (added, removed,
renamed) is derived from the snapshots. Fixed ids for an agent: `tpt-rebuild`,
`tpt-range-last` / `tpt-range-2w` / `tpt-range-all`, `tpt-note-input`, `tpt-note-add`.

**Upkeep** (`functions/upkeep.js`, card on Tools). The two retention scripts as functions:
activity logs past the window (`prune`), and student accounts with no activity inside it
(`guests`; never a teacher, an admin or a test account). The window is the policy's 2 years and
cannot be shortened. `upkeepReport` runs both as a **preview** on the 1st of each month and
emails the report to learning@. Nothing is deleted on a schedule. Tools → Upkeep → "Run for
real" deletes, after DELETE is typed; that run is emailed and audited. The two GitHub
workflows (weekly retention report, yearly cleanup) still work and do the same thing.

**Ratings everywhere.** The lessons and Challenges ask for stars (and an optional comment) on
their last screen. Since 2026-12-07 the Español stories do too: the same box (stars, an
optional comment of up to 1,000 characters, "Send my rating") on la carta / the passport,
from `/js/story-rating.js`, opened by `StoryTrack.logCompletion()`. It writes the lessons'
`course_feedback` row (`gameName` = the story's, `rating`, `feedback`) and merges `rated: true`
into the student's own `module_progress/{story}`, so a replay shows the thanks line. It is
asked per student account, not per browser; never in Presentar or class mode (the class vote
was opened). Insider → Feedback has an Español chip for these rows. Every other module (the
four games, Take the Bait, the simulations) gets a small stars-only prompt after it is finished
(`/js/rating-prompt.js`, loaded by `telemetry.js` after `complete()`): one tap, no text box, so
nothing typed is collected from the games and simulations; once per module per browser, never
in Present mode, never for Pattern Lab. It writes the same `course_feedback` row
(`source: 'end-prompt'`, empty comment).

### Automated pulls (2026-11-28): built in, off until each secret exists

`channelPull` (`functions/channel-pulls.js`) runs every day at 06:20 UTC and stores the last
three whole days into `channels_daily/{day}_{platform}`:

| Source | What is pulled | Secret |
|---|---|---|
| GA4 Data API, both properties | users, new users, sessions, top landing pages, top sources, key events | `GA_SA_KEY` |
| YouTube Analytics | views, watch time, subscribers gained and lost, subscriber total, per-video views | `YT_OAUTH_REFRESH` |
| Meta Graph | Facebook Page and Instagram: reach, follows, follower totals, per-post reach and clicks | `META_PAGE_TOKEN` |

- **A missing secret means that source is skipped and logged**, and the others still run. The
  Deploy functions workflow creates each secret as the placeholder `unset` until you add the
  real one, so the functions deploy from day one. Insider → Channels → **Automated pulls**
  shows each source as On, Not set up or Error, with the reason, and has **Pull now**.
- **Automated beats typed.** On the Channels page a number pulled for a week replaces a typed
  one (marked AUTO). Facebook, Instagram and YouTube fill the platform table; GA4 gets its own
  Website card.
- Totals about our own pages and channel only. Nothing about a visitor, a teacher or a student
  is requested or stored. No token is ever written to Firestore or a log.
- These pulls have been tested against recorded-shape fake responses, **not against the live
  APIs**: expect to fix a field name the first time each source is switched on. The status
  card will show the service's own error message.

**Setup, browser only.** Each ends the same way: paste the value into GitHub → the repo →
Settings → Secrets and variables → Actions → **New repository secret**, then Actions → **Deploy
functions** → Run workflow. Insider shows the source as On after the next pull (or press Pull now).

*Google Analytics (`GA_SA_KEY`)*
1. Google Cloud console (project `allgood-academy`) → APIs & Services → Library → enable
   **Google Analytics Data API**.
2. IAM & Admin → Service accounts → Create service account, name it `insider-ga-reader`, no
   roles needed → Done. Open it → Keys → Add key → Create new key → JSON. A file downloads.
3. Google Analytics → Admin → for **each** of the two properties: Property access management →
   + → Add users → paste the service account's email (it ends `iam.gserviceaccount.com`) →
   role **Viewer** → Add.
4. Still in GA Admin → Property settings: copy each property's numeric **Property ID** and
   paste both into Insider → Channels → Automated pulls → Save property IDs. (The ID is a
   number, not the `G-…` tag.)
5. Open the downloaded JSON file in a text editor, copy all of it, and save it as the GitHub
   secret `GA_SA_KEY`. Then delete the file.

*YouTube (`YT_OAUTH_REFRESH`)*
1. Google Cloud console → APIs & Services → Library → enable **YouTube Analytics API** and
   **YouTube Data API v3**.
2. APIs & Services → OAuth consent screen → External → fill in the app name and your email →
   add yourself as a user → then **Publish app** (in "Testing" the sign-in expires after 7 days).
3. Credentials → Create credentials → OAuth client ID → Web application → under Authorized
   redirect URIs add `https://developers.google.com/oauthplayground` → Create. Copy the client
   ID and client secret.
4. Open https://developers.google.com/oauthplayground → the gear → tick "Use your own OAuth
   credentials" and paste both. In "Input your own scopes" enter
   `https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube.readonly`
   → Authorize APIs → sign in as the account that owns the channel → Exchange authorization
   code for tokens → copy the **refresh token**.
5. Save this as the GitHub secret `YT_OAUTH_REFRESH`, on one line, with your three values:
   `{"client_id":"…","client_secret":"…","refresh_token":"…"}`

*Facebook and Instagram (`META_PAGE_TOKEN`)*
1. https://developers.facebook.com → My Apps → Create app → type Business.
2. Tools → Graph API Explorer → choose the app → User or Page: **Get Page Access Token**, pick
   the Allgood Academy Page, and add the permissions `pages_read_engagement`,
   `pages_show_list`, `read_insights`, `instagram_basic`, `instagram_manage_insights` →
   Generate Access Token.
3. Tools → Access Token Debugger → paste the token → **Extend Access Token** → copy the
   long-lived token. Back in Graph API Explorer paste it, request `me/accounts`, and copy the
   `access_token` shown for the Page: that Page token does not expire. (Check it in the
   debugger: Expires should read Never.)
4. Save it as the GitHub secret `META_PAGE_TOKEN`. The Page and the Instagram account linked to
   it are found from the token; there is no ID to type.

### Rollups: what the list pages read (2026-11-28)

`insiderRollup` (`functions/rollups.js`) runs **every hour**. It pages through every document
(users, sessions on every stream, game_scores, launches, module_progress, ratings, classrooms,
memberships, plans, presented sessions, rubric taps, page views, article counters), with no
`limit()` anywhere, and writes:

| Document | What it holds |
|---|---|
| `insider_summary/overview` | accounts by type, active learners 24h / 7d, and per range: visits, completions, time on screen, new learners (AA-77; `newUsers` before), students who played a game / used a simulation / started a lesson; per course: learners, finished, mastered (Challenges; `null` = not measured yet), average score, median time, funnel, entry and device mix, visits per week |
| `insider_summary/games`, `/simulations`, `/espanol` | each game, simulation and story, per range (a Challenge row also: players who finished, players who mastered) |
| `insider_summary/test_<name>` | the same documents (and `test_meta`) **with test data in**, from the same run (AA-77). "Show test data" reads these |
| `insider_summary/sources` | sessions and finishes per source and campaign, per range; the landing lead's figures (AA-174): `ranges[r].leads` and `leadsSince.rows` `[{id, name, shown, pressed, started, finished}]`, `leadsSince` counting from Jan 5, 2027. Started: students with a `place: 'lead'` launch (no `preview`) in the window and a session on that lead after it. Finished: of those, who finished it since. Computed from what the run already reads |
| `insider_summary/teachers` | the teacher funnel and where each teacher stopped (still written; People reads `insider_people` since ON1) |
| `insider_people/{chunk}` | (ON1, AA-100) one row per non-test person for People: when they joined, last active, visits and days active, and the date of each getting-started step (below). Chunks `c000`, `c001`… of at most 400 rows. Counts only: no list of visits or sign-ins |
| `insider_summary/blog` | per How I build article and range: views, reads, read rate, 👍/👎 and reason counts, try clicks, sessions and finishes from `src=blog` with that slug's campaign, teacher sign-ups by `signupSource`; hub views (AA-41); `byDay`, `bySource` (facebook, tpt, blog, direct, other) and `byDevice` (phone, tablet, laptop) views (BL1, AA-103); `sources` lists the source keys in order |
| `insider_summary/learning` | Embarque → Aduana growth per story, skill and class; Presentar and Present-mode sessions; rubric taps |
| `insider_summary/modules` | (AA-73) one row per registry module per range: learners, finished, mastered, median time on screen, the funnel by step, the biggest drop-off, ratings; per lab and Challenge every question's answer counts on the first try and over all tries (`questionSplits`, from every `scenario_attempts` doc, Present mode, teachers and test accounts out); per simulation each prediction's first-reveal right rate. Counts only: no uid, no name |
| `insider_summary/growth` | (AA-73) per range: the funnel (page views, teachers who accepted the terms, classes created, those with learner activity, Pro teachers among them) and the sources table grouped as TPT, Facebook, Blog, Direct / email, other channels, other websites, other tags and not recorded |
| `insider_daily/{yyyy-mm-dd}` | one document per UTC day: sessions, completions, time on screen, learners, new learners (by first action; `newUsers` on days written before AA-77), by module, source, device and entry |
| `class_summary/{code}` | counts for one class, for Mission Control |

- **Ranges.** A stored total cannot be re-filtered by date, so every range-dependent figure is
  stored four times: 7, 30, 90 days and all time.
- **Insider.** Overview, Courses, Games, Simulations, Español and Sources read these documents
  and say "Figures as of 14:00 · **Refresh now**" (the button runs the same job through the
  `adminRefreshRollup` callable). Overview now reads about 50 documents. Drill-downs (one
  course, one game, one user, the selected simulation or story) still query live, as do
  Users, Classrooms, Inbox, Feedback and Tools.
- **One producer (AA-77).** The rollup is the only producer of the list pages' figures; the
  browser no longer recomputes them. **Show test data** switches those pages to the
  with-test-data variant (`insider_summary/test_*`), whose as-of time the strip shows. Until a
  variant has been written, a list page says so and offers **Run the rollup now**.
- **Definitions.** Active, new, finished, mastered and time on screen are
  `public/js/metrics.js` (copied to `functions/shared/metrics.mjs`), the same functions
  Insider's drill-downs, Mission Control and the Friday email call. `tests/metrics.test.mjs`
  runs one fixture (`tests/fixtures/metrics/`) through all three and fails if they disagree.
- **People** (`#/people`, ON1 / AA-100): every teacher and student, newest joined first, with
  **Joined**, **Last active**, **Visits · 30d** and **Onboarding** (definitions in "People:
  joined, visits and getting started" below). **Teachers** shows the teacher funnel with dates
  and "Where they are now"; `#/teachers` opens People with Teachers selected (the standalone
  Teachers page is gone).
- **Learning** (`#/learning`): aggregates only. No student is named, and a class with fewer
  than 5 students is counted in the totals but never listed by itself.
- **Mission Control** reads `class_summary/{code}` first and shows it while each student's
  detail loads ("As of 2:00 PM: 24 students, 18 active this week…"). A teacher can read the
  summary of a class they own and no other; it holds counts only. A student's events (each
  answer) are read from the start of the current term (August or January) by default, with
  **Show all history**; what a student finished is always all time.
- **Rules** (#17): `insider_summary` and `insider_daily` are admin-read-only; nobody writes any
  rollup from a browser. All tested.
- **Shared code.** The function builds its module lists with the same file Insider's page
  uses: `scripts/sync-functions-shared.js` copies `public/insider/registry.js` and the registry
  into `functions/shared/`, and CI fails if the copies are out of date.
- **First deploy.** The schedule needs the **Cloud Scheduler API** enabled on the project.
  `adminRefreshRollup` is opened to the browser by the deploy itself, like every callable
  (see "Deploying the functions").

### Manage users, test data and the audit log (2026-11-28)

**Users → + New user / Manage users** (and Tools → **Delete a class**) run on the server, through callable Cloud Functions
(`functions/admin-users.js`). Each one first checks that the caller's sign-in email is on the
admin allowlist **and** verified, the same test `firestore.rules` uses.

| Function | What it does |
|---|---|
| `adminCreateUser` | A teacher or 13+ student (email + generated password) or a code student (the same save-code account `student-save.js` makes). Optional class code, Pro, display name. A **test account unless unticked**. The password or save code is returned once and stored nowhere. |
| `adminUpdateUser` | Display name, email, role, class, Pro, test flag, disable / enable. |
| `adminSetPassword` | **Test accounts only.** A real account is refused and offered the reset email. |
| `adminSendPasswordReset` | Emails Firebase's reset link from learning@ (the existing Gmail SMTP secret). |
| `adminDeleteUsers` | Up to 100 users per call: the sign-in account and every record tied to the uid (profile and everything under it, sessions, events, messages, ratings, topic selections, class memberships and extras, plan, recruit code). `dryRun` returns the counts without deleting; Insider shows that preview and asks for `DELETE <n>` to be typed. Classes a deleted teacher owns are left in place. |
| `adminSetActivityOff` | (AA-192) `{uid, off, dryRun, confirm}`: switches one student's activity details off or on (profile → **Account** → **Activity details**). Off previews by default; a real run needs `DELETE ACTIVITY`, sets `users/{uid}.activityOff`, saves finishes that were only in sessions to `module_progress`, then deletes sessions, events, launches, ratings and answers. Refuses teachers and admins. The audit row has counts and the uid only. Such a student counts as a learner and a finisher from saved progress, is left out of the student happy path, and shows **Activity details are off** in People. How many: the `adminSetActivityOff` rows in the audit log. The privacy page's button is only a daily total: `pageviews_daily`, path `/privacy/activity-off/`. |
| `adminDeleteClass` | One class code (Tools → **Delete a class**, AA-69): the class, its presented sessions and rubric taps, every membership and extra, `class_summary/{code}`, the teacher's free-class marker if it names the class, and the code on every profile that points at it. `includeStudents` also deletes each member in no other class. A preview by default; a real run needs `DELETE <code>` typed (checked by the function). Runbook: [`docs/data-deletion.md`](data-deletion.md). |

- **Audit log.** Every call writes `admin_audit/{id}`: `{ action, targetUids, fieldsChanged, by,
  at }` (never a password). Admin read-only; nobody can create, edit or delete a row from a
  browser (`firestore.rules` #16, tested). Insider → Tools → **Audit log** shows the last 200.
- **Test users stay out of the numbers.** `users/{uid}.isTest` marks a test account.
  `telemetry.js` copies it onto that account's sessions and events as `isTest: true` (the rules
  allow the field, as a boolean, fixed once written). Insider drops test accounts, their rows
  and every `?src=test` visit in one place (`derive()`), so every figure on every page leaves
  them out; **Show test data** in the header puts them back.
- **Test accounts mark themselves** (AA-169). The `users/{uid}` trigger (`teacherWelcomeEmail`,
  logic in `functions/test-mark.js`) sets `isTest: true` when `displayName`, `nickname` or
  `email` starts with `UAT-TEST`, `UAT TEST` or `UATTEST`, any case. It never removes a mark, so
  unmarking a labelled account does not stick until it is renamed. A student who takes such a
  name is left out of the figures, and, like every test account, out of the retention clean-up.
- **A guest made on a test visit marks itself, whatever its name** (AA-199). `?src=test` used to
  tag only the visit, so a tester with a made-up nickname ("Quiet Wolf 71") still showed in People
  and New users. Now `auth-core.js` remembers the account it makes on a test visit and writes
  `isTest: true` with that account's first profile. An account made anywhere else is never marked
  this way. Live checks open the site with `scripts/uat/live-visit.mjs`, which also marks what a
  page can't (a guest who never tapped has no profile).
- **People and New users hide test accounts** (and a test teacher's classes) unless **Show test
  data** is on or People's **Test** filter is picked.
- **Clean up guests** (Manage users) selects anonymous guests with no email, not in a class,
  idle for 90+ days. It only selects; deleting still goes through the preview. Guests in a
  class are left alone because they are on a teacher's roster.
- **Deploying them:** see "Deploying the functions" below (browser access and the service
  account they run as).

### Deploying the functions (2026-11-28)

**Browser access, with no console clicks.** A function called from a browser (every `admin…`
callable) or by Stripe (`stripeWebhook`) has to be reachable without a Google sign-in. The
usual way, granting `allUsers` the Cloud Run Invoker role, is **blocked by the Workspace
organisation policy**, so nothing relies on it. Instead, after every deploy the workflow runs
`scripts/ci/cloud-run-access.js open`, which turns on Cloud Run's **Allow public access**
(the invoker IAM check disabled) on each of those services:

- The list is not written down: it is every HTTPS or callable function `functions/index.js`
  exports, so a new one is covered the day it ships, and a scheduled or Firestore-triggered
  function is never opened.
- It is a service-level setting, re-applied after every deploy, so a redeploy cannot undo
  it. A service that already has it is left alone. One that does not is sent back to Cloud
  Run exactly as it was read, with only that flag changed, which needs no new revision.
  (Sending the flag on its own was refused: run 17, `409 Revision named … with different
  configuration already exists`, on the two functions that were new that day.) If Cloud Run
  still answers 409, the script sends it once more without the pinned revision name, as the
  console does; the log says so, and that can leave a failed 0%-traffic revision while the
  old one keeps serving.
- A failure here no longer skips the schedule check below.
- "Public" only means the request arrives. Each callable then checks the admin allowlist and
  a verified email; the webhook checks Stripe's signature.
- The deploy CLI still tries `allUsers` the first time it creates a callable (the SDK has no
  way to turn that off) and reports it could not set the invoker. The workflow accepts that
  one failure and stops on anything else. `scripts/ci/deploy-verdict.js` decides, from the
  CLI's summary ("Functions deploy had errors with…" against "Unable to set the invoker…"),
  because the per-function error lines only appear when more than one function fails; an
  earlier check that looked for those lines wrongly failed runs 15 and 16.

**Schedules.** A scheduled function (`insiderRollup` Monday and Thursday 09:00 UTC since AA-112, hourly before, and later the upkeep report and
the channel pull) only runs if its Cloud Scheduler job exists. `insiderRollup`'s did not after
its first deploy on 2026-11-28: the Cloud Scheduler API was off, the deploy failed half way,
and the re-run skipped the function as unchanged. The workflow now checks every scheduled
function after each deploy (`cloud-run-access.js schedules`), deletes and redeploys any whose
job is missing, and fails if one is still missing. You can see them in Google Cloud console →
Cloud Scheduler: `firebase-schedule-insiderRollup-us-central1`. Until the rollup has run
once, Insider shows live numbers and no "Figures as of"; **Refresh now** (or Ops → Data health →
Run it now) runs it by hand.

Insider asks whether a rollup exists when the page opens **and on every Refresh**. Before
2026-11-28 it only asked on opening, so a tab opened before the first rollup kept showing
live queries ("last read: 7,054 docs") however often Refresh was pressed, until the page was
reloaded. The rollup also now fails, rather than reporting success, if any one of its
documents could not be written, and it stamps `insider_summary/meta` last: Cloud Scheduler
showing **Success** means every summary document is in. If a page's own summary is ever
missing while the rollup has run, the page says so in amber instead of showing nothing.

Creating or changing a scheduler job needs the deploy service account
(`github-action-1357576573@allgood-academy.iam.gserviceaccount.com`) to hold **Cloud Scheduler
Admin**. Without it the deploy fails with a 403 on `cloudscheduler.jobs.update` and every
other function still updates (Deploy functions run 14, 2026-11-28). Grant it once in Google
Cloud console → IAM, then re-run the workflow; the upkeep report and the channel pull need
the same role when they ship.

The access step also reads each service back after the deploy and says whether public access
was kept or had to be turned back on, so the deploy log answers "did a redeploy undo it?".

**Who the admin functions run as.** Creating, re-passwording and deleting sign-in accounts
needs Firebase Auth admin, which the default compute service account does not have
(`auth/insufficient-permission`). The admin functions run as a dedicated account,
`insider-admin@allgood-academy.iam.gserviceaccount.com`, **when it exists**: the workflow
checks, and until it does they deploy on the default account and say so in a notice.

**What is live (2026-11-28).** William granted **Firebase Authentication Admin** to the
default compute service account (`978829044870-compute@developer.gserviceaccount.com`), and
creating and deleting a test teacher from Insider was confirmed working on
allgoodacademy.com. That one grant is all the admin functions need today. It does mean every
function on the default account (the webhook, the rollup, the email function) could manage
sign-in accounts. The dedicated account below is the tighter option and is optional: if it is
ever created, the next deploy switches the admin functions to it, and the grant on the default
account can then be removed.

Optional, to move to the dedicated account (Google Cloud console, project `allgood-academy`):

1. IAM & Admin → Service accounts → **Create service account** → name `insider-admin` (the ID
   must be exactly that) → Create and continue.
2. Grant it these roles, then Done:
   - **Firebase Authentication Admin** (create, change, disable and delete sign-in accounts)
   - **Cloud Datastore User** (read and write Firestore: profiles, the audit log)
   - **Logs Writer** (so its errors reach the function log)
3. GitHub → Actions → **Deploy functions** → Run workflow. The log should say "The admin
   functions will run as insider-admin@…". The deploy gives the account access to the Gmail
   secret by itself.

The upkeep functions (which delete inactive sign-in accounts) run as it too. Nothing else
does, so the webhook, the rollup and the email function keep the default account's narrower
reach. (The alternative is to grant
Firebase Authentication Admin to the default compute account; that works too, but gives
every function Auth admin.) If the deploy then says the deploy account may not act as
`insider-admin`, give `github-action-…@allgood-academy.iam.gserviceaccount.com` the **Service
Account User** role on that one service account.

### How Insider loads (2026-11-28)

- **Per page.** Each page reads only the sources it shows (`pageNeeds` in
  `public/insider/index.html`; the queries are in `public/insider/store.js`). Overview reads
  users, launches, game_scores, module_progress, sessions, ratings, classrooms, messages and
  twelve events. `scenario_attempts`, by far the largest collection, is read only when a
  course's **Hardest scenarios** panel is opened (and then only the selected date range) or
  the attempts export is clicked. A source read once is reused on every later page until
  **Refresh**.
- **Saved copy.** The last copy of each source is kept in the browser (IndexedDB), so the
  next open paints at once with "Showing the copy saved … Refreshing…" and is replaced when
  the live read lands. Signing out of Insider deletes it. The header shows how many documents
  the last read took and how long.
- **Capped figures.** A query with a `limit()` that comes back full did not return
  everything. Every figure built from one carries a red **capped: most recent N** badge, and
  Tools → *Data sources read this session* lists each source with its size and limit. Limits:
  sessions 5,000, events 3,000 (export only), ratings 1,000, messages 300, and 5,000 sessions /
  10,000 events for each per-stream page.
- **Module lists come from the registry.** Insider's `COURSES`, `SIMS`, `ESPANOL` and `GAMES`
  are built at load from `public/data/modules-registry.json` by `public/insider/registry.js`
  (only labels, the funnel bucket size and the Español fork names live there). A module added
  to the registry appears in Insider with no Insider edit. This also fixed a drifted number:
  the Digital Decisions Challenge counted as complete at 80 points in Insider while its page
  awards the badge at 68 (the registry's `badgeThreshold`), so its completions were
  undercounted. Dashboard launches of a lab are now counted for that lab too.

### Totals (AA-193)

Ops → Totals draws `insider_totals` and nothing else. Its figures are Insider Learning's (started = learners, finished, ratings), rounded down to 5 with 1 to 4 hidden, so they read a little lower than Learning's on purpose. See `functions/totals.js` and `docs/totals-account.md`.

## 4. Getting this into a BI tool

Three options, in order of effort:

1. **CSV export (available now).** Tools page in Insider. Drop the files into Google Sheets
   or Looker Studio's file upload connector. Fine for a monthly review.

2. **Firestore to BigQuery, then Looker Studio (recommended for live dashboards).**
   Install the official "Stream Firestore to BigQuery" Firebase Extension once per
   collection you care about (`sessions`, `events`, `course_feedback`, `pageviews_daily`,
   `article_daily` (How I build article counters, AA-41), and the `game_scores` collection
   group). Each write is mirrored into a BigQuery table within
   seconds; Looker Studio connects to BigQuery natively and is free. The `sessions` table
   alone answers time-on-task, drop-off and completion trend questions with plain SQL.
   Backfill of existing docs is a one-time script the extension provides.

3. **Google Analytics 4.** Two properties, kept on strictly separate surfaces, both loaded by
   `public/js/visit-counts.js` and nothing else (CK1, AA-190, 2026-12-23). It loads nothing when
   the visitor pressed "Turn off visit counts" on `/privacy.html#cookies` or the browser sends
   Global Privacy Control, and it keeps Google signals and ad personalization off. So GA4 counts
   slightly fewer visits than happened; `pageviews_daily` still counts every page open.

   | Property | Loads on | Gate |
   |---|---|---|
   | `G-EN4M7T3BLQ` (product) | `/dashboard/` only | `ag_account === '1'` (a signed-in teacher; students never are) |
   | `G-P6DZJ685W6` (public marketing) | `/for-teachers/`, `/about/` (and `/home/` until it was retired, AA-260, 2026-12-27; its numbers stay in the history) | signed-out pages; off with "Turn off visit counts" or Global Privacy Control |
   | `G-P6DZJ685W6` (public marketing) | `/how-i-build/` and every article (AA-41): `article_read`, `article_vote`, `try_it_click` | signed-out pages; off with "Turn off visit counts" or Global Privacy Control |
   | `G-P6DZJ685W6` (public marketing) | `/mission-control/` (since 2026-11-25) | `ag_account === '1'` AND load() confirmed `role: 'teacher'`; fails closed |
   | `G-P6DZJ685W6` (public marketing) | `/dashboard/`, a signed-in teacher's six Mission Control events only (since 2026-11-28) | `ag_account === '1'` (no gtag exists without it) AND `users/{uid}.role === 'teacher'` (`startTeacher()` → `enableTeacherFunnelGA()`); fails closed |

   **One funnel, homepage to Pro (2026-11-28).** Mission Control now lives inside
   `/dashboard/`, so a teacher's `class_created`, `content_assigned`, `get_pro_click`,
   `guide_download`, `pro_panel_open` and `product_updates_toggle` are sent to the marketing
   property from there as well (they still go to the product property too). Nothing else from
   `/dashboard/` reaches the marketing property: it is configured with `send_page_view: false`
   in its own gtag group, and every other event on the page names the product property in
   `send_to`. A student never has `ag_account`, so no GA library loads for a student at all.
   `scripts/check-invariants.js` (`ga4`) fails the build if the marketing property is
   configured anywhere but `enableTeacherFunnelGA()`, or if that is called from anywhere but
   `startTeacher()`.

   The product property fires `launch_module` from the dashboard. `telemetry.js` forwards
   every event to `gtag` when it is present on the page, so adding the GA snippet to a
   module page would send `module_open`, `step`, `choice` and `module_complete` to GA4 as
   well, where they can be used in Explorations or Looker Studio's GA4 connector.

   The marketing property is scoped to those signed-out pages so that top-of-funnel
   traffic can be measured without any authenticated-student surface being instrumented.
   Those pages load no auth, no identity gate and no `telemetry.js`, so a hit there can
   carry no learner identity. The dashboard (`/`, and `/jsh/`,
   `/educational-games/` and `/simulations/`, which are the same page) has it only as the table above says. Mission Control (teachers only) loads it behind the gate above and
   sends only `class_created`, `pro_panel_open`, `get_pro_click`, `guide_download`,
   `content_assigned` and `product_updates_toggle` — never a uid, email, class code or any
   student data. Mark `class_created` and `get_pro_click` as key events in GA once they appear.

   **COPPA note before enabling GA on modules:** every student is anonymous and may be under
   13. GA4 sets cookies and collects device identifiers, which is a different privacy posture
   from the uid-only telemetry above. `telemetry.js` already forwards to GA only for a
   non-anonymous (teacher) session; keep it that way, or turn on GA4's child-directed
   treatment. The
   Lab Pack hub calls `gtag` today but never loads it, so those launch events are dropped.

## 5. Things worth adding next

- `Telemetry.choice()` is wired for the two scenario games. The labs have interactions
  (reaction picks, sorting tasks) that could be tracked the same way to see which case
  activities learners struggle with.
- A `Telemetry.track('hint_used')` or similar custom event costs one line wherever it is
  useful; it will show up in the event stream and the CSV export automatically.

## 6. Deploy checklist

- `firestore.rules` gained rules for `sessions`, `events`, collection-group reads and
  recruit-code deletion (and, on 2026-11-24, made `recruit_codes` read-only and required a
  teacher sign-in — Google or email, never anonymous — to create a class). They deploy automatically on merge to `main` (see
  `.github/workflows/firebase-firestore-rules.yml`). They went live on 2026-09-06 (run #2
  of that workflow, re-run after a service-account permission fix). If a later rules deploy
  fails, Insider shows an amber "some data sources didn't load" strip naming the affected
  sources; check the workflow run before assuming a code problem.
- A source can also be denied because the rules simply don't grant what Insider asks for.
  Insider LISTS whole collections, and in Firestore a `list` grant only takes effect on a
  match statement that addresses a DOCUMENT (`/users/{userId}`); a statement addressing the
  collection (`/users`) matches no request and silently grants nothing. `tests/firestore-rules.test.mjs`
  now asserts every one of the ten sources plus `recruit_codes` for the admin allowlist —
  run `npm run test:rules` (needs Java) after touching `firestore.rules`. A denied `users`
  is the loudest failure: `userIndex` still fills from the other sources, but every entry is
  flagged `orphan` and the Overview and Users pages filter orphans out, so both render empty
  while the session and event counters keep showing numbers.
- Firebase Hosting serves a file with a one-hour `Cache-Control: max-age=3600` unless
  `firebase.json` says otherwise. Insider's own scripts (`/insider/*.js`) were on that default
  until 2026-11-28, which is how a fresh `index.html` ran with an hour-old `store.js` and the
  Audit log card said `unknown source "admin_audit"` right after phase B deployed. Everything
  under `/insider/` is now `no-cache`, like `/js/` and `/mission-control/`.
- Insider never uses the browser's own `alert`, `confirm` or `prompt`: every question is an
  in-page modal (`askConfirm`, `askText`, `tell` in `public/insider/index.html`), so nothing
  blocks the page or an automated test. `tests/insider-registry.test.mjs` fails if a native
  dialog comes back.
- **Indexes are in the repo** (`firestore.indexes.json`, since 2026-11-28) and deploy with
  the rules workflow, as a separate step after the rules. They are: `sessions` and `events` by
  (`stream` or `module`) + newest first, so a per-stream page's limit keeps the most recent
  rows, and a collection-group index on `scenario_attempts.timestamp`, so the Hardest
  scenarios panel reads one date range instead of every attempt. The deploy never deletes an
  index that is missing from the file: the workflow first reads the live indexes and merges
  them in (`scripts/merge-firestore-indexes.js`), and prints any that should be added to it. While an index is still building (a few minutes after
  the first deploy) Insider falls back to the unordered query, and a capped badge then reads
  "not the newest: index still building". If the deploy step fails on permissions, the
  service account needs the "Cloud Datastore Index Admin" role.
- The "Steps per module" table above is hand-written; `node scripts/check-modules.js`
  verifies it against the registry (which Insider's lists are built from), the dashboard, the
  Lab Pack hub and each module's `Telemetry.init` call. See "Publishing a module" in `docs/goodblock-integration-checklist.md`.


## Where a visit came from (2026-11-25)

The site nav's inline script records, once per browser session (`sessionStorage.ag_src`),
`?src=`, `utm_source`, `utm_medium`, `utm_campaign` and the referring site's **host** (never
its path or query). Each value is lowercase `[a-z0-9._-]`, max 40 characters, else `other`.
`telemetry.js` (`detectSource`) writes it to the session doc as
`source: { src, utmSource, utmMedium, utmCampaign, refHost }`; `firestore.rules` (`sourceOk`)
enforces the shape and keeps it fixed after create. No cookies, nothing personal.

Insider → **Sources** groups sessions (core and off-funnel) by `src`, else `utmSource`, else
`site: <refHost>`, else `direct`; sessions from before this date show as `not recorded`.

**How to tag a link**

| Where the link goes out | Add to the URL |
|---|---|
| Outreach email | `?src=email&utm_campaign=outreach-2026-11` |
| Facebook post | `?src=facebook` |
| TPT facilitator guide | `?src=tpt` (already on the simulation links) |
| LinkedIn | `?src=linkedin` |

**Teacher invite (IC1, AA-186, 2026-12-23).** Invite a colleague (`/dashboard/invite-core.js`)
copies a lesson link tagged `utm_source=teacher&utm_medium=invite&utm_campaign=<lesson id>`.
Both of those with no `src` make one source key, `teacher-invite`, in Sources, and one group,
**Teacher invite**, in Growth's "Where they come from" and on a teacher's profile (`sourceKey`
and `teacherGroup` in `functions/rollups.js`, mirrored in `public/insider/teacher-profile.js`).
A teacher is in the group when `signupSource` starts `invite:` (the account was created in the
visit the link opened) or, failing that, when their first tracked session carries the tags.
Nothing says who sent the link. Don't use these two tags for anything else.


## Contact history (CH1, AA-184)

A teacher's profile (`#/teachers/<uid>`) lists every time the team was in touch, newest first, and
says at the top "Last contact: Dec 21, email, no reply yet" or "Never contacted". The join is
`public/insider/contacts.js` (pure, `tests/insider-contacts.test.mjs`):

- **What the site sent**, read where it already lives and never copied: `users/{uid}.welcomeSentAt`
  and `classCodeEmailSentAt`, and the teacher's `teacher_notices` (Message teachers, "You asked, we
  built it", and rescue notes, `kind: 'no_students'` or their subject, with
  `users/{uid}.rescueNoteAt` when the notice went with its class). Who
  sent a notice comes from its `admin_audit` row, matched by `sendId`.
- **What the team logged**: `teacher_contacts` (`firestore.rules` #7d, admin only).
- **The Friday report** is one line with its latest date, from `weekly_report_log`. It is a
  newsletter: it never counts as the last contact.
- **Replied**: marked by hand, or a message from the teacher in the Inbox within 30 days, which
  answers the newest contact before it. Email replies are not seen: they are marked by hand.

**Reads.** A profile reads four small queries by uid (`contacts@`, `notices@`, `weekly@` and
`sends@uid=`). People reads `teacher_contacts` and `teacher_notices` whole, once, and only when
Teachers is selected. The rollup is untouched. If a source fails, the page says "Not loaded", never
"Never".

## People: joined, visits and getting started (ON1, AA-100)

Insider → People reads `insider_people/*`, which the hourly rollup (`functions/rollups.js`,
`peopleRows`) writes for every non-test profile. The rollup also reads the Firebase Auth
accounts (`listUsers`, 1,000 a page) for the account dates; if that read fails the run goes on,
People says the account dates are missing and Data health warns.

**Who is a teacher** (follow-up, 2026-12-11; `isTeacherAccount` in `functions/rollups.js`, the
one rule for the teacher funnel, People's Teachers filter and the onboarding chips): role
`teacher` (set when they make a class), accepted the teacher terms, owns a class, **or** finished
a teacher sign-in since the identity reset (2026-11-23), which lands on the terms screen: a
non-guest profile signed in with Google or an email and password (not a save code, not a
pre-2026-11 13+ or Recruit account) whose Auth account last signed in on or after the reset.
Before this, any non-guest profile with an email counted. The funnel said 185 teacher
accounts, 175 of whom never accepted the terms; `scripts/report-teacher-funnel.js` (read-only,
counts only; Actions → "Teacher accounts report") found that 174 of those 175 were students
who had signed in with Google before the reset, and 1 a real teacher whose class predates the
terms screen. The rule keeps 11 accounts: 7 teachers and 4 test or admin accounts, which the
funnel leaves out.

**Columns**

| Column | Teacher | Student |
|---|---|---|
| Name | display name, then email | nickname, then how the progress is kept: "save code", "Google", "email" or "guest" |
| Joined | Auth account created | Auth account created; with no account, the first session |
| Last active | latest of last sign-in, `lastLogin` and their own visits | last learning action (`metrics.js` `lastActionMs`) |
| Visits · 30d | their own visits (`sessions` they started, the teacher rows kept out of learner figures) · days they visited | sessions started in the last 30 days · days with a learning action. Hidden under 1280 px wide |
| Onboarding | dots for the steps done, then the next step not done | same |

Joined, Last active, Visits and Name sort when you click the header. **New** (with a 7 / 30 days
toggle) lists everyone who joined in that window.

**Steps.** Each step is stored as a date (ms), `'unknown'` (done, no date recorded) or `null`
(not yet).

| Teacher step | Done when | Chip when it is the next step |
|---|---|---|
| `join` | the account exists (Auth created) | |
| `terms` | `teacherConsent.acceptedAt` | Terms not accepted |
| `class` | earliest `classrooms.createdAt` of theirs | No class yet |
| `student` | earliest `classroom_members.joinedAt` in their classes | Class made · no students |
| `assign` | earliest `classrooms.firstAssignedAt`; `'unknown'` when a class has assignments but no date (classes from before ON1 are never backfilled) | Students · nothing assigned |
| `active` | a learner in one of their classes had a session in the last 7 days (the date of the latest) | Assigned · students quiet |

| Student step | Done when | Chip when it is the next step |
|---|---|---|
| `join` | Auth created, else the first session | |
| `start` | first **learning action** (`metrics.js` `firstActionMs`, the rule behind Insider's "New" and the same actions as Last active). A visit with no learning action (a session under the reporting contract with no `lastActionAt`) is a visit, not a start. The row's `startModule` names the module it was in: "Started El Viaje" in the drawer and the chip's tooltip | Hasn't started |
| `finish` | first finished module (`metrics.js` `isFinished`) | Started · nothing finished |
| `klass` | earliest `classroom_members.joinedAt` (`'unknown'` with a `classroomCode` and no membership doc) | Not in a class |
| `save` | the account has a save code or Google sign-in (`'unknown'`: no date is recorded, and no field was added) | Progress not saved |

The chip is green "All steps" when every step is done; **amber with "· Nd"** when the last step
done was 3 or more days ago; teal otherwise. The text always says it (never colour alone).
The profile drawer shows the same steps as a timeline with dates, "+N days" between steps 2+
days apart, and "Not yet · N days since the last step" ("since today", "since yesterday") on
the first step not done, plus days
active per week for the last 8 weeks.

**Students: counts only.** A row holds `visits30`, `days30` and `weeks` (8 numbers, days active
per week, oldest first), never a list of visits or sign-in times
(`functions/test/people.test.js` scans the rows for one).

**Today.** "Needs you" starts with "N new teachers stuck 3+ days with a class and no students
yet" (joined in the last 30 days, next step `student`, last step 3+ days ago); "See them"
opens People → Teachers filtered to them.

**Data health** warns when a rollup run takes more than 60 s longer than its baseline
(`meta.baselineMs`, the first run's time after ON1, kept from run to run).

## Teacher demand (FS2, AA-135)

Insider → People → Teachers → **Teacher demand** (`#/teachers/demand`): what teachers tell us
about their classes, the focus skills they pick, what they ask for that we don't have, and
whether they assign what they picked. **Teacher data only.** The one student-derived number is
"Right on the first try", a class total that teachers already see in Reports → Skills; no
student is named and nothing new is collected. The maths is `public/insider/teacher-demand.js`
(pure; `tests/insider-teacher-demand.test.mjs`), the walk is `npm run test:teacher-demand`.

**Freshness: everything on the page is live** (read when the page opens, labelled "live" with
the time). No rollup holds any of it, and no new index was needed.

**Range.** Last 30 days · This school year (the default; from August 1, UTC) · All time. A
class counts when it was **made** in the range (`classrooms.createdAt`; a class with no date
only in All time). The funnel's two event cards count events in the same range.

**Left out.** A class whose teacher has `isTest`, or that is itself `isTest`, unless "Show test
data" is on. Events from test teachers likewise.

| Number | Definition |
| --- | --- |
| Classes made · by N teachers | Classes in the range; N is their distinct teachers. |
| Told us what the class is | Classes whose teacher saved a subject or a grade band in `users.teaching.{code}`. The % is of classes made. |
| Picked focus skills | Classes with at least one skill or topic in `classrooms.focus`. The average is skills plus topics per class that picked. "Not sure yet" (`focus.notSure`) is counted on its own in the sub-line and is not a pick. |
| Asked for something we don't have | Classes with a `gap` text, built or not. The sub-line says how many are marked built. |
| What the classes are | Classes per `teaching.{code}.subject`. |
| Grade bands | Classes per band in `teaching.{code}.grades`; a class can be in more than one. |
| Topics picked | Classes per id in `focus.packs` (Lab Packs whose Labs have no skill tags yet). |
| Skills · Classes | Classes with the skill in `focus.skills`. |
| Skills · Taught in | The live Labs whose items carry the skill (the registry, the same join Reports uses). |
| Skills · Right on the first try | Over the classes that picked the skill **and** assigned a Lab that teaches it: first tries right ÷ first tries, pooled across those classes (so a bigger class weighs more), from `skillSplits` in `mission-control/derive.js`. Under 5 students in total it reads "Not enough yet". It is a first try, not a grade. |
| Skills · Said vs. did | "N of M assigned it": of the M classes that picked the skill, N have assigned at least one Lab that teaches it. Assigning another Lab doesn't count. Under 50% the pill warns and says "low". |
| Wanted, not built yet | Every `gap` text that isn't marked built, in the teacher's words, with her subject and grade bands. Two asks are one line only when the text matches exactly after trimming. |
| Name your class | Classes that told us what they are, of classes made (the same number as the tile). |
| Next step 3 | **Teachers**, not classes (the events carry no class code): of those with a `focus_open` from `nextstep`, how many have a `focus_save`; `focus_later` is "Not now"; a save with "Not sure yet" is counted in the sub-line. |
| Comms fallback | Teachers with a `focus_save` from `comms`, of those with a `focus_open` from `comms`. |

**Mark built.** Picks a live module ("Built as"), previews who gets the note and its exact
words, then sends each teacher who asked one `teacher_notices` note, "You asked. We built it.",
with her own ask quoted, the module's name and an Open link. It goes through the audited
`adminMessageTeachers` callable in template mode (`template: {kind: 'gap_built', codes,
moduleId}`): the admin types nothing, the words are fixed in `functions/teacher-messages.js`,
the only quoted text is the teacher's own ask going back to her, there is no email in v1, and
a student can never be a recipient. The same write saves `gapBuiltAs` (the module id),
`gapBuiltFor` (the wording it answered) and `gapBuiltAt` on her `teaching.{code}`. If she later
changes the wording, it is a new ask and shows again. The preview and the send are both rows
in the audit log.

**The number this page is for:** asks marked built ÷ asks ("N asks marked built in this
range" under the list, and the tile's sub-line).
