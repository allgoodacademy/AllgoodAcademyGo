# Data dictionary and metric definitions

What Allgood Academy records, what each field means, the decision it serves, who can see it, and how long it is kept. Written 2026-12-09 (AA-70) by reading the code: `public/js/telemetry.js`, `auth-core.js`, `story-tracking.js`, `game-finish.js`, `pageview.js`, the labs' own writes, `firestore.rules` and `functions/`. **This file is the reference.** When it and the code disagree, the code is what runs and this file is wrong: fix it in the same PR.

**Keep it current.** A new field or event gets its row here in the same PR (see [How to add a field or event](#how-to-add-a-field-or-event)). `npm run check:invariants` (`[dictionary]`) fails when a page emits a telemetry event that has no row here.

Related: [`docs/insider-analytics.md`](insider-analytics.md) (what Insider computes from this), [`docs/mission-control.md`](mission-control.md) (the teacher's view), [`docs/architecture.md`](architecture.md) (how the pieces fit), `public/privacy.html` (the published policy; this file does not change it).

## How to read the tables

Every Firestore path below sits under `artifacts/{appId}/` (`appId` is `allgood-academy` in production).

- **Who sees it** is who can read it, by `firestore.rules`, through the product:
  - **Admin**: the allowlisted owner account, in Insider (`public/insider/`), or a Cloud Function with the Admin SDK.
  - **Teacher**: the teacher *of the student's class* (a class they own, through `classroom_members` or the legacy `users.classroomCode`), in Mission Control. Read-only, always.
  - **Student**: the student who wrote it (their own anonymous uid), on the dashboard or the page itself.
- **Retention**, unless a row says otherwise: kept while in use, **deleted after 2 years (730 days) with no activity, and any one student's data on request** (`public/privacy.html` §8; the yearly run is in `docs/insider-analytics.md` §2). The per-collection clock is in each table's heading. A student account idle for 2 years is deleted with everything under it (`functions/upkeep.js` / `scripts/delete-guest-accounts.js`).
- **⚠** marks a known problem: logged here, not fixed by AA-70.

---

## 1. `users/{uid}`: the profile

One document per account (student, teacher, admin). Written by `auth-core.js` `writeStudentProfile()` (students, at the first tap of a page load), teacher sign-in, `classroom-join.js`, `student-save.js`, Mission Control and `functions/admin-users.js`.
**Who sees it:** Admin (get, list, delete) · Teacher (get / list their class's student profiles, rule #4) · Student (own; constrained writes, rule #2). **Retention:** deleted with the account (2 years with no `lastLogin`, teachers, admins and test accounts excepted).

| Field | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `displayName` | The student's nickname (typed at join, or a generated "Adjective Animal NN"); a teacher's name. Also copied into Firebase Auth's `displayName`. | A teacher recognises a student on the roster without a real name. | Admin · Teacher · Student | With the account |
| `email` | `null` for every student; the sign-in address for a teacher. | Contacting a teacher (welcome / class-code emails, billing). | Admin · Teacher (own) | With the account |
| `role` | `'student'` (default) or `'teacher'`. Never downgraded by the client. | Which experience a uid gets; who is left out of student figures. | Admin · Teacher · Student | With the account |
| `isGuest` | `true` for an anonymous or save-code student. Copied onto sessions and events. | Keeps every student away from GA4; segments Insider. | Admin · Teacher · Student | With the account |
| `isTest` | `true` only for an account the admin marked as a test account (Insider > Users). Copied onto sessions and events. | Leaves test accounts out of every figure. | Admin | With the account |
| `lastLogin` | ⚠ **Last visit, not last sign-in.** Rewritten (server time) at the **first tap of every page load** for an anonymous student, and at teacher sign-in, class join and save. A student who saved with a code or Google is no longer anonymous, so their visits stop moving it. | Upkeep's "idle for 2 years"; Insider's "Last login", "new users in range" and user list. | Admin · Teacher | With the account |
| `classroomCode` | The class the student joined most recently (legacy single-class pointer); for a teacher, the class they are looking at. Not cleared when a class is deleted. | Roster query fallback; which class a teacher's views open on. | Admin · Teacher · Student | With the account |
| `joinSource` | `'gc'` when the student joined the class in `classroomCode` from a teacher's Google Classroom post (the link `/join/?c=CODE&go=<module>&src=gc`, AA-136). A constant, never anything about the student or their Google account. Absent for any other join; removed when the student joins a different class. Kept on the profile, not on `classroom_members`, because rule #6b allows only `classroomCode`, `uid`, `joinedAt` there and this build changes no rules. | Whether Share to Google Classroom gets students in ("came from Google Classroom" on Insider's class page); the GC1 number to watch two weeks after ship. | Admin (Insider's class page) · Teacher (readable with their class's profiles, rule #4; Mission Control does not show it) · Student (own) | With the account |
| `teacherConsent {acceptedAt, version}` | When a teacher accepted the teacher terms, and which version. | Proof of consent; Insider's teacher funnel ("Terms"). | Admin · Teacher (own) | With the account |
| `productUpdates {optedIn, source, updatedAt}` | A teacher's opt-in to product emails. No field means not asked (not opted in). `source: 'unsubscribe'` means they used the unsubscribe link in a product-update email (AA-75). | Who may get product email. | Admin · Teacher (own) | With the account |
| `weeklyReport`, `weeklyReportOffAt` | A teacher's weekly-report email setting, and when they turned it off. | Whether `functions/weekly-report.js` sends. | Admin · Teacher (own) | With the account |
| `signupSource` | `article:<slug>` when a teacher signed up from a How I Build article. Set once. | Which articles bring teachers. | Admin | With the account |
| `welcomeSentAt`, `classCodeEmailSentAt` | When a Cloud Function sent each teacher email. Clients cannot write them. | Never send the same email twice. | Admin · Teacher (own) | With the account |
| `createdByAdmin`, `disabled` | An account the admin created or disabled in Insider. | Account administration. | Admin | With the account |
| `deletionRequestedAt` | When a deletion request for this account arrived, logged by the admin in Insider → People (`adminUpdateUser` `deletionRequested`, audited; AA-72). Logging it again keeps the first date; clearing it removes the field. | Insider's Today counts down the 30 days we promise to answer in. The profile, and so this mark, goes when the account is deleted. | Admin (read, and write through the admin function) | With the account |
| `ageTier`, `recruitCode` | Legacy (before the 2026-11-24 identity reset). Nothing writes them now; Insider still reads them on old rows. | None today. | Admin | With the account |

## 2. Under `users/{uid}`: the student's own records

**Who sees them:** Admin (read, delete; collection-group reads of `launches`, `game_scores`, `scenario_attempts`, `module_progress`) · Teacher (read only, rule #6, which is a wildcard and so covers every subcollection here) · Student (own, read and write). **Retention:** deleted with the account.

### `module_progress/{moduleId}`: where a student is in one module

| Field | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `highestUnlocked`, `pageCompletion`, `state` (JSON string), `v` | A lab's resume point and per-page state (`AuthCore.saveModuleProgress`). | Resume where the student left off; Mission Control's "Step N of M". | Admin · Teacher · Student | With the account |
| `step`, `stepsTotal` | A story's position (`story-tracking.js`). | Same, for the Español stories. | Admin · Teacher · Student | With the account |
| `checks` | A story's Embarque / Aduana check results (`story-tracking.js`). | Mission Control's Español report. | Admin · Teacher · Student | With the account |
| `completed`, `finishedCount`, `lastFinishedAt` | A finished game (`game-finish.js`). | The dashboard's "finished" tick for games. | Admin · Teacher · Student | With the account |
| `video`, `pct`, `mode`, `answers`, `skipped`, `tallied`, `stopsAnswered`, `completed`, `finishedAt` | A Watch + Answer video (AA-129, `watch-answer.js`): `video: true`; `pct` the furthest point reached by playing (0–100; seeking doesn't count); `mode` how it was last watched (`answer`, `watch`, `think`); `answers` `{stopId: [optionId]}` (**option ids only: no typed answer exists anywhere**); `skipped` `{stopId: true}`; `tallied` `{stopId: true}` (this answer is in the class tally, so it is counted once); `completed` once finished (Answer to finish: every stop answered and the end reached; Just watch: 95% watched; Watch + think: 95% watched with every stop answered or skipped). | Resume and the end card; Mission Control's video report (who started, % watched, finished, each student's picks). | Admin · Teacher · Student | With the account |
| `rated` | The student already rated this module. | Never ask twice. | Admin · Teacher · Student | With the account |
| `state` in the AI Decisions modules (AID1, 2026-12-12) | One JSON string. A lab: `{ deal, answers, log }`: the shuffled option order, the canonical answers per Case, and the clicks to replay (selectors only, never typed text). The Challenge (`aic`): `{ deal, picks }`, plus `answeredScenarioScores`, `totalChallengeScore`, `completed`, `challengeVersion`. | Resume on the same deal after a reload. | Admin · Teacher · Student | With the account |
| Continuity answers (e.g. `passwordHabit`, `passwordPrediction`) | A Digital Decisions lab's own copy of the answers it used to also put in `continuity_bank` (retired 2026-12-09). | Shows the student's earlier answer back later in the same lab. | Admin · Teacher · Student | With the account |

### `game_scores/{sessionId}`: one finished (or scored) play

| Field | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `gameName`, `completed`, `lastUpdated` | Which module, whether this play finished, when. Labs, Challenges, Take the Bait, ¿Ser o estar? and `story-tracking.js` write it. | Completion on the dashboard, Mission Control and Insider. | Admin · Teacher · Student | With the account |
| `score`, `percentage`, `finalScore`, `rank`, … | The module's score fields (vary by writer; Take the Bait adds `realOrBaitCorrect`/`Total`, `levelsWon`). | A Challenge's badge threshold; score columns. | Admin · Teacher · Student | With the account |
| `firstTryPuertas` | La Habana only (AA-74, 2026-12-09): how many of the 4 Puertas the student got right, each on its one and only try. Written only on a play the student made on their own: a class-mode play (the class vote opened) leaves it off, and plays saved before 2026-12-09 do not have it. | La Habana's **Mastered** (registry `mastery`: at least 3). | Admin · Teacher · Student | With the account |
| `user {uid, displayName, email}` | ⚠ **A second copy of the nickname** (and of the email, empty for students), written by the 11 labs and the 3 Challenges. Nothing reads it: readers take the uid from the path. A renamed student keeps the old name here. | None. | Admin · Teacher · Student | With the account |

**`game_scores/{sessionId}/scenario_attempts/{key}`**: one answered Case or scenario (`scenarioIndex`, `choiceIndex`, `score`, `effectiveness`, `attemptKey`, `labVersion`, `timestamp`). Decision: Mission Control's per-question drill-down and Insider's choice analytics. Admin · Teacher · Student. With the account.

### The rest

| Record / field | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `launches/{autoId}` `{courseName, targetUrl, timestamp}` | The student opened an item from the dashboard. | Insider's launch counts; the dashboard's "continue". | Admin · Teacher · Student | With the account |
| `continuity_bank/{moduleId}` `{<key>: value, lastUpdated}` | **Retired 2026-12-09, no reader** (AA-79): nothing writes it now. Was the Digital Decisions labs' cross-lab answers (`passwordHabit`, `sourceHabit`, `aiPrediction`, `findHabit`, `creditStory`, `firstExploredReaction`), kept for a later lab that does not exist yet. `AuthCore.recordContinuityEntry` and the rule stay; the first lesson that reads callbacks restores the labs' calls. Existing documents age out with the account or go on request. | None. | Admin · Teacher · Student | With the account |
| `comms_receipts/{autoId}` `{excerpt (≤140), source, sentAt}` | The student's copy of a Comms note they sent HQ. `readAt`: **retired 2026-12-09, no reader** (AA-79): no longer written; receipts written before then carry `readAt: null`. | "Sent" list in Comms (`id`, `excerpt`, `sentAt` only). | Admin · Teacher · Student | With the account |
| `comms_state/state` `{readIds[] (last 200), lastUpdated}` | Which Comms items the student has read (the real read state). | Unread badges in Comms. | Admin · Teacher · Student | With the account |

## 3. `sessions/{sessionId}`: one module visit

Written by `telemetry.js` at the **first interaction** of a visit (not on page load), then rewritten at most every 45 s while visible and once when hidden; never while the tab stays hidden.
**Who sees it:** Admin · Teacher (one student at a time, rule #10b, Mission Control) · Student (can write its own; cannot read back). **Retention:** 2 years from `lastSeenAt`.

| Field | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `schema` | The reporting contract the doc was written under: `1` since AA-80 (2026-12-09); absent on older docs. | Which fields a reader can rely on (`lastActionAt`). | Admin · Teacher | 2 years |
| `uid`, `role`, `isGuest`, `isTest` | Who, copied from the account. `isTest` only when true. | Segmenting; dropping teachers and test accounts. | Admin · Teacher | 2 years |
| `module`, `gameName`, `stream` | What was played; `stream` is the reporting population (`core` funnel, or `pattern-lab`, `espanol`, `help`, a sim's or Take the Bait's own). | Per-module figures; keeping off-funnel products out of the funnel. | Admin · Teacher | 2 years |
| `sessionId` | The visit (same as the doc id; matches `game_scores/{sessionId}` for the same visit). | Joining a visit to its score. | Admin · Teacher | 2 years |
| `startedAt`, `lastSeenAt` | First interaction; the last moment the page was on screen (server time). Since AA-67 (2026-12-09) an open background tab does not move it; since AA-78 (2026-12-09) neither does an idle visible one (the doc is rewritten only when `activeMs` or progress changed). | "Last active"; Mission Control's **Quiet** label. | Admin · Teacher | 2 years |
| `lastActionAt` | The visit's last **learning action** (server time): a step past the first, a `choice`, finishing, or a custom event named as one (a `_prediction`, `_attempt`, `_explanation`, `_transfer`, `soe_round`, `ev_gate_lock`, `real_or_bait`; the list is `ACTION_EVENT` in `telemetry.js`). Never set by load, a sign-in or an open tab. Rides on the next session write, so up to 45 s late. Since AA-80 (2026-12-09); absent on older docs and on a contract doc with no learning action. | **Last learning action** (`metrics.js` `lastActionMs`): active, quiet, new. | Admin · Teacher | 2 years |
| `activeMs` | Visible, attended time on the page: visible **and** within 2 minutes of an interaction, or while audio plays (the idle rule under *Time on screen*). Before 2026-12-09 (AA-78) it included idle visible time. | **Time on screen** (see definitions). | Admin · Teacher | 2 years |
| `stepsTotal`, `maxStep` | Steps in the module; furthest step reached. | Drop-off ("Stopped at"); progress. | Admin · Teacher | 2 years |
| `completed` | The visit reached the module's end (`Telemetry.complete()`). | **Finished**. | Admin · Teacher | 2 years |
| `device`, `entry` | `desktop` / `mobile` / `tablet`; where the visit started (`dashboard`, `lab-hub`, `site`, `direct`, `external`). | Device mix; whether the dashboard drives play. | Admin · Teacher | 2 years |
| `source {src, utmSource, utmMedium, utmCampaign, refHost}` | Where the visit came from (sanitised; fixed at create by the rules). | Which channels bring learners. | Admin | 2 years |
| `path` | **Retired 2026-12-09 (AA-78).** Was `location.pathname` of the visit, with no reader; `module` already names the page. Older rows keep it; new sessions don't write it. (`summary.path` below is a different field.) | None. | Admin · Teacher | 2 years (older rows only) |
| `summary {…}` | A module's end-of-visit roll-up: a game's per-category results and best score; a story's `gates`, `path`, `mode`, `checks`; a sim's `predictionsMatched`, `cases`, `checkPassed`. | What Mission Control shows for games, stories and sims (it cannot read every event). | Admin · Teacher | 2 years |

## 4. `events/{autoId}`: the event stream

Append-only, written by `telemetry.js`. Every event carries `schema` (`1` since AA-80, 2026-12-09), `uid`, `role`, `isGuest`, `isTest` (only when true), `module`, `gameName`, `stream`, `sessionId`, `event` (the name below), `step` (the visit's `maxStep` when queued), `meta` (the event's own fields), `device`, `entry`, `ts` (server time) and `clientTs`.
**Who sees it:** Admin · Teacher (one student at a time, rule #11b, Mission Control drill-down) · Student (writes only). **Retention:** 2 years from `ts`.
**`meta` is allowlisted (AA-80, 2026-12-09).** Its keys must be on the list in `public/js/event-meta.js` (the rules' #11 copy, `metaKeyPattern()`, must match; `npm run check:modules` fails when a page sends a key that is not on it, or the copies differ), and each value is a string of at most 120 characters, a number, a boolean or null. A few keys that readers depend on may carry a short list or a flat map (`listKeys` / `mapKeys` there). `telemetry.js` cleans `meta` to this shape before writing, so a stray field is dropped, not the whole event. The one free-text key is `q` (a teacher's Help search, below). Events before the cutover were not checked.
Events are forwarded to GA4 only for a non-anonymous account (a teacher) on a page that loaded gtag; never for a student.

### Core (every module, from `telemetry.js`)

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `module_open` | The page opened (`entry`, `device`; `replay: true` on Play Again). Queued until the first interaction. | Visits per module; replays. | Admin · Teacher | 2 years |
| `step` | ⚠ **No reader that computes with it** (only Insider's "Recent activity" feed lists it). The learner reached step N (`step`). Step 1 is sent on load and is not evidence of a person. | None beyond the feed; drop-off comes from `sessions.maxStep`. | Admin · Teacher | 2 years |
| `choice` | An answer. Labs: `scenarioIndex`, `choiceIndex`, `score`, `effectiveness`, `question`, `labVersion`. Challenges and games: `scenarioIndex`, `scenarioId`, `choice`/`answer`, `correct`, `category`. Stories: `category` (`gate` / `fork`), `scenarioIndex`, `score`. | Question difficulty; a student's answers in the drill-down; **Struggling**. | Admin · Teacher | 2 years |
| `module_complete` | Reached the end (`finalScore`, `maxScore`, `percentage`, `rank`, `activeMs`). | **Finished**; completion rate. | Admin · Teacher | 2 years |
| `error` | Something the student did was **not saved** (RT1, AA-101). `failReason` is a code: `rating_no_session` (no session could start), `rating_unconfirmed` (the server had not confirmed the write after 20 s; it may still land), `rating_<Firestore code>` (the write was refused); `source` is where the rating was asked (`lesson`, `end-prompt`). Never the rating or any text. Sent by `AuthCore.submitCourseFeedback` through `Telemetry.error()`; it also logs to the console. | Ratings that were lost, and why. | Admin · Teacher | 2 years |

### Labs and games

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `audio_mode` | A lab or simulation switched Jodi's voice to Listen or Read (`mode`). | Whether the recorded voice is worth extending to other labs and simulations. | Admin · Teacher | 2 years |
| `deeper_link_click` | A funnel game's "go deeper" link to its lesson was followed (`destination`). | Game → GoodBlock conversion. | Admin · Teacher | 2 years |
| `pattern_lab_start` | A Pattern Lab practice session began (`grade`, `startLevel`, `items`). Stream `pattern-lab`, off the funnel. | Which grades and starting levels learners pick; calibration of the adaptive start. | Admin | 2 years |
| `level_start` | Take the Bait level started (`level`, `speedSetting`). | Where players stop. | Admin · Teacher | 2 years |
| `real_or_bait` | A Real or Bait? answer (`level`, `itemId`, `answeredReal`, correct). | Which scam messages fool students. | Admin · Teacher | 2 years |
| `level_end` | Take the Bait level ended (`level`, `won`, `heartsLeft`, `baseHpLeft`). | Difficulty per level (`functions/rollups.js`). | Admin · Teacher | 2 years |

### AI Decisions (AID1, AA-106, 2026-12-12)

No new event names: the four labs and the Challenge send the core events above (`module_open`, `step`, `choice`, `module_complete`), the way the Digital Decisions labs and Challenge do. Three meta keys are new on the allowlist.

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `choice` (a lab: `thinking-with-ai`, `fact-checking-ai`, `ai-companions`, `creating-with-ai`) | One per Case: `scenarioIndex` (0-based), `choiceIndex` (canonical, whatever the shuffle), `score` (3/1/0, or null on an ungraded Case such as Creating with AI `c4a`), `effectiveness` (graded Cases only), `question` (the Case title), `labVersion`, `replay` (a re-answer). A Case may add counts named on the allowlist: `prediction`, `correct`, `found`, `wrong`, `firstCheck`. **`teacherView`** (new): `"class-only"` on AI Companions Case 5; teacher views then show class totals only for that Case, never one student's pick. | Per-Case results in Mission Control and Insider. | Admin · Teacher (Case 5: totals only) | 2 years |
| `choice` (the Challenge, `aic`) | One per scenario: `scenarioIndex` (1-based), `scenarioId`, `category` (`thinking` / `checking` / `connection` / `impact`), `choiceIndex`, `score`, `effectiveness`, `question` (the scenario's ask), `labVersion`. **`noAI`** (new): true when the picked option is the "not using AI" one, which always scores 3. | Category scores; whether students choose not to use AI. | Admin · Teacher | 2 years |
| `module_complete` (the Challenge, `aic`) | `finalScore`, `maxScore` (72), `percentage`, `pass` (≥ 64), `counts` (score by category), **`bestStreak`** (new: the longest run of best answers). | **Mastered** (finalScore ≥ 64); streak as an engagement signal. | Admin · Teacher | 2 years |

### Español stories (`TM.track` through each story's `T()`, and `espanol-checks.js`)

Every story event carries `v` (the story's version). No story event carries typed text: El amanecer has nothing to type.

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `ev_start` | The story began. | Starts vs finishes per story. | Admin · Teacher | 2 years |
| `ev_audio_play` | A line's audio was played. | Whether students use the audio. | Admin · Teacher | 2 years |
| `ev_gate_lock` | A Puerta (gate) answer was locked in (`gate`, `choice`). | Which gates are hard. | Admin · Teacher | 2 years |
| `ev_hint` | A hint was opened (`gate`, `category`). | Where students need help. | Admin · Teacher | 2 years |
| `ev_repair` | El Viaje's repair moment: fixed or not (`taken`). | Whether the repair step teaches. | Admin · Teacher | 2 years |
| `ev_section` | El Viaje reached a section (`id`, `step`). | Drop-off inside the story. | Admin · Teacher | 2 years |
| `ev_hum` | La selva's hum choice (`choice`). | Story-path analytics. | Admin · Teacher | 2 years |
| `ev_embarque` | The Embarque check started or finished (`phase`, `form`). | Whether students reach and finish the check. | Admin · Teacher | 2 years |
| `ev_aduana` | The Aduana check started or finished (`phase`). | Same. | Admin · Teacher | 2 years |
| `ev_transfer` | La Habana's transfer task started (`phase`). | Same. | Admin · Teacher | 2 years |
| `transfer` | A La Habana transfer sentence answered (`item`, `choice`, `score`). | Which verbs are hard. | Admin · Teacher | 2 years |
| `explore` | A field card was opened (`k`). | Which cards students open. | Admin · Teacher | 2 years |
| `fork_open` | A story fork was taken (`fork`, `path`). | Which paths students pick. | Admin · Teacher | 2 years |
| `order` | El Viaje's ordering answer (`items`). | Story-path analytics. | Admin · Teacher | 2 years |
| `resume` | A student resumed mid-story (`at`). | Whether resume is used. | Admin · Teacher | 2 years |
| `guide_open` | The teacher/student guide was opened (`gate`). | Whether the guide is used. | Admin · Teacher | 2 years |
| `save_open` | The story's save panel was opened. | Whether save is found. | Admin · Teacher | 2 years |
| `class_mode` | Presentar (class) mode used at a gate (`gate`). | How often stories are projected. | Admin · Teacher | 2 years |
| `class_vote` | A class vote was tallied at a gate (`gate`; counts only). | Same. | Admin · Teacher | 2 years |
| `historia_stop_open` | El amanecer (EA-B): story time stopped for a stop (`part`: chapter id `c1`…`c7`, `itemType`: `lamp` / `explore` / `pick` / `choose`). | Which stops students reach. | Admin · Teacher | 2 years |
| `historia_pause_answer` | El amanecer: a stop was answered (`part`, `itemType` `choose` or `pick`, `question`: the story's own fixed Spanish question, `pick`: the option or picture id, `correct`). Every try is sent; the first per stop is the first try. | Which questions are hard. | Admin · Teacher | 2 years |
| `historia_scene_explore` | El amanecer: a thing in the scene was found (`part`, `item`: a fixed scene id such as `cabana`); also each headlamp find in chapter 1. | Which words students look at. | Admin · Teacher | 2 years |
| `historia_gloss_tap` | El amanecer: a dotted key phrase was tapped for its English (`part`, `item`: the Spanish phrase, from the script). | Which phrases students need. | Admin · Teacher | 2 years |
| `historia_stop_done` | El amanecer: a stop was finished (`part`, `itemType`, `found`: things found in it). | Drop-off inside a stop. | Admin · Teacher | 2 years |
| `historia_chapter_done` | El amanecer: a chapter played to its end (`part`, `step`: chapter number). | Drop-off between chapters. | Admin · Teacher | 2 years |
| `historia_done` | El amanecer: the story ended (`score`: right first answers in the Repaso, `maxScore`, `percentage`). Sent beside `module_complete`. | Finishes, and how the Repaso went. | Admin · Teacher | 2 years |

### Estampas (AA-115, ES1, 2026-12-18)

Every nivel of an Estampas place (today Heredia, Niveles 1–3) is played by one shared player, `public/js/estampas-player.js`, which sends through `StoryTrack.TM`. Every event carries `v` (the player's version). The ids are fixed ones from the nivel's `level.json`: an item id (`heredia-n1-q2`), a line id (a scene id such as `gallo`, or `<scene>-l<n>` for one line), an option id (a picture key such as `vaca` or `pollitos:3`). **No event carries the skills**: what an item measures lives in the registry row's `items` and the skill catalog `public/data/skills.json` (§11), so a report joins them by `itemId`. Nothing is typed, and no event carries a name, audio or text. Nothing is shown to students. In class mode (Presentar) events carry `mode: "class"` and describe the class, not a student. `choice` sends no `scenarioIndex`, so an Estampas check does not count toward **Struggling** (the Struggling metric reads only choices that carry one); the Estampas report (ES2) will read these events.

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `step` | A part of the nivel was reached (`step`, `part`: a scene id, `checks`, `fork` or `end`). | Drop-off between scenes. | Admin · Teacher | 2 years |
| `choice` | A check was answered: `itemId`, `choiceId` (the picture tapped), `correct`, `firstTry` (true only on the first tap at this item), `attempt` (1, 2, …), `category` (for a wrong pick, the distractor's category from the registry `items`, such as `other-animal` or `same-family`; null when right), `pos` (where the picked option sat, 1–4, as the options are shuffled), `msToAnswer` (from the question's start to the tap). Every tap is sent. | Which items are hard, and which wrong answer students choose (the distractor category says what they confused); whether position or speed matters. | Admin · Teacher | 2 years |
| `estampas_replay` | ↻ Otra vez: a scene's lines (`lineId`) or a check or fork question (`itemId`) was played again. | Which lines students need to hear twice. | Admin · Teacher | 2 years |
| `estampas_scene_replay` | A wrong pick replayed the scene the answer is in, the reframe in place of a red X (`itemId`). | How often the reframe is needed, per item. | Admin · Teacher | 2 years |
| `estampas_fork` | The student chose a path at the fork (`forkId`, `choiceId`). Unscored. | Which paths students pick. | Admin · Teacher | 2 years |
| `estampas_hint_open` | An underlined word's picture hint was opened (`word`, the verb as spoken, such as `canta`; `lineId`). | Which words students need help with. | Admin · Teacher | 2 years |
| `estampas_hint_english` | The hint's English was shown, a second tap (`word`, `lineId`). Never in class mode. | Whether the picture alone is enough. | Admin · Teacher | 2 years |
| `module_complete` | The nivel ended (`finalScore` and `summary.firstTryCorrect`: checks right on the first tap; `maxScore` and `summary.itemsTotal`: the number of checks; `percentage`). | **Finished**; first-try accuracy per nivel. | Admin · Teacher | 2 years |

Four `meta` keys are new on the allowlist: `forkId`, `lineId`, `msToAnswer` and `word`. `word` is a fixed word from the nivel's own text, never typed.

### ¿Ser o estar? (practice game)

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `soe_start` | A game began (`classMode`, `items`, `game`). | Plays; class vs solo. | Admin · Teacher | 2 years |
| `soe_round` | A round answered (`round`, `item`, `pick`, `match`, `classMode`). | Which sentences are hard. | Admin · Teacher | 2 years |
| `soe_pista` | A hint (pista) was opened (`item`). | Where students need help. | Admin · Teacher | 2 years |
| `soe_repaso` | The review (repaso) was opened. | Whether review is used. | Admin · Teacher | 2 years |
| `soe_finish` | A game finished (`matches`, `rounds`, `pairsBoth`, `classMode`). | Scores per play. | Admin · Teacher | 2 years |
| `soe_again` | Play again (`game`). | Replays. | Admin · Teacher | 2 years |
| `soe_story_click` | Followed the link to La Habana (`destination`). | Practice → story conversion. | Admin · Teacher | 2 years |

### Watch + Answer videos (`video_*`, stream `video`, AA-129, WA1, 2026-12-19)

Every video shares the stream `video`; reports tell them apart by `module` (the registry id, `wybdt-ep1`, `wybdt-ep2`). `module_open`, `step` (1 = opened, 2–5 = the 25/50/75/95% marks) and `module_complete` (`summary.watchedPct`, `summary.mode`, `summary.stopsAnswered`) come from `telemetry.js` like every module. **Every stop is tap-to-choose: no event, field or tally carries text a student typed.** Present to class (`?clase=1`) sends none of these: it sends one `video_present` on the teacher's own stream.

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `video_start` | Play began from the start card (`mode`: `answer` Answer to finish, `watch` Just watch, `think` Watch + think). | Starts; the mode split. | Admin · Teacher | 2 years |
| `video_progress` | Playing reached a mark (`pct`: 25, 50, 75 or 95), once each per session. Seeking past it doesn't count. | How far students watch (Insider's quartiles). | Admin · Teacher | 2 years |
| `video_stop_answer` | A stop was locked in (`stop`: the stop id, `choices`: the option ids picked, `correct`: on a thinking check only, true when the picks match the answer exactly). | Per-stop answer counts; % correct per check. | Admin · Teacher | 2 years |
| `video_stop_skip` | A stop was skipped, in Watch + think (`stop`). | Which stops students skip. | Admin · Teacher | 2 years |
| `video_complete` | The video counts as finished (`mode`, `stopsAnswered`). Sent beside `module_complete`. | **Finished**, by mode. | Admin · Teacher | 2 years |
| `video_captions` | Captions turned on or off (`on`), once per session per setting. Captions start on. | Whether captions are used. | Admin · Teacher | 2 years |
| `video_speed` | A playback speed picked (`rate`: 0.75, 1, 1.25, 1.5), once per session per setting. | Whether the speed control is used. | Admin · Teacher | 2 years |
| `video_present` | A teacher presented the video to the class (`mode`: `present`), once per page load, on the `teacher` stream (`Telemetry.teacher.track`, sent only for a signed-in teacher). No student data. | How often videos are shown in class. | Admin | 2 years |

Five `meta` keys are new on the allowlist: `pct`, `stop`, `choices` (a list of option ids), `stopsAnswered` and `rate`.

### Simulations

Four sims share one vocabulary, each under its own prefix (`wc_` Water Cycle, `rs_` Reasons for the Seasons, `wd_` Wolves and Deer, `sb_` Snowball): `_step_start` / `_step_end` (a step's time), `_prediction` (the student's guess), `_reveal` (the model's answer, and whether the guess matched), `_attempt` (a try-it attempt and why it failed), `_hint`, `_mode` (Present mode), `_class_vote` (a class tally, counts only), `_explanation` and `_transfer` (the explain-it and new-situation questions). Decision: Insider's simulation page and Mission Control's sim report (`{prefix}_reveal`). Every sim event carries `v`. Admin · Teacher. 2 years.

| Sim | Events |
|---|---|
| Water Cycle | `wc_step_start`, `wc_step_end`, `wc_prediction`, `wc_reveal`, `wc_attempt`, `wc_hint`, `wc_mode`, `wc_class_vote`, `wc_explanation`, `wc_transfer` |
| Seasons | `rs_step_start`, `rs_step_end`, `rs_prediction`, `rs_reveal`, `rs_attempt`, `rs_hint`, `rs_mode`, `rs_class_vote`, `rs_explanation`, `rs_transfer`, `rs_free_city` (a city picked in the free-play step, `city`) |
| Wolves and Deer | `wd_step_start`, `wd_step_end`, `wd_prediction`, `wd_reveal`, `wd_attempt`, `wd_hint`, `wd_mode`, `wd_class_vote`, `wd_explanation`, `wd_transfer`, `wd_play` (the model played or paused), `wd_control` (food or a harsh winter changed, `control`, `value`) |
| Snowball | `sb_step_start`, `sb_step_end`, `sb_prediction`, `sb_reveal`, `sb_attempt`, `sb_hint`, `sb_mode`, `sb_class_vote`, `sb_explanation`, `sb_transfer`, `sb_play` (the roll played), `sb_bumpy` (the bumpy-lane toggle, `on`), `sb_flag_drag` (the flag dragged, `startAge`) |

**The Dig** (`dig_*`): its `log()` prefixes every event with `dig_`. Today: `dig_start`, `dig_intro_end` (`shot`), `dig_time_step` (a rock layer, `layer`), `dig_prediction`, `dig_reveal`, `dig_deep_open` (a case's deep dive, `case`), `dig_check_done`, `dig_skip_challenge`, `dig_mode`, `dig_finish`. Same decisions as the other sims. Admin · Teacher. 2 years. Jodi's voice (AA-83) sends the shared `audio_mode` unprefixed, as the Labs do.

### Help Center (`help_*`, stream `help`)

Every help event carries `mode` (`panel` / `page`), `view` and `role` (`teacher` / `student` / `unknown`).

| Event | Meaning (meta) | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `help_open` | The help panel was opened. | How often help is needed, and where. | Admin · Teacher | 2 years |
| `help_article` | An article was opened (`article`, `source`). | Which articles are used. | Admin · Teacher | 2 years |
| `help_read` | An article was read (`article`, `secs`, `scroll`). | Whether articles are read. | Admin · Teacher | 2 years |
| `help_search` | A search (`results`, `found`; the cleaned query `q` **only for a teacher**, with emails and long numbers masked). | Missing articles. | Admin · Teacher | 2 years |
| `help_shortcut` | A shortcut was followed (`shortcut`, `article`). | Which shortcuts help. | Admin · Teacher | 2 years |
| `help_tour` | A "Show me" tour step (`tour`, `event`, `step`, `source`). `event` is `start`, `step`, `skip`, `done`, `exit`, `closed`, `replaced`, `already` or `empty`, plus (AA-127) `pause` (the person stepped away from the tour, as it invited: the Welcome tour in a teacher's student view) and `resume` (they came back; the tour carries on at the same `step`). A `done` always follows a `step` event for the tour's last step. | Whether tours are finished; how often a tour is paused and resumed. Insider's tour funnel (`public/insider/help-funnel.js`) ignores `pause`/`resume` for its step percentages. | Admin · Teacher | 2 years |
| `help_vote` | "Did this help?" (`article`, `vote`). | Article quality. | Admin · Teacher | 2 years |
| `help_stuck` | "Still stuck" from an article (`article`). | Articles that fail. | Admin · Teacher | 2 years |
| `help_success` | The job the help was for got done within 10 minutes (`key`, `article`, `via`, `ms`). | Whether help works. | Admin · Teacher | 2 years |
| `ns_step` | (AA-132) The teacher's **Next step** card on Home (`public/dashboard/nextstep.js`): `step` is `try`, `class`, `code`, `assign` or `results`; `event` is `show` (the step was on screen, once per visit), `go` (its main button: Show me, or Put the code up again), `done` (the card moved past it on that device) or `later` (Not now). Recorded only from a teacher's face (`window.AgHelp.nsStep`), never from a student's or a teacher's student view. | Where new teachers stop on the way to their first student result: Insider → Help's "Next step card" funnel (`nsFunnel`, `public/insider/help-funnel.js`). | Admin · Teacher | 2 years |

### Teacher activity (`t_*`, stream `teacher`, AA-117, TA1, 2026-12-18)

A teacher's own path through the dashboard and Mission Control, for Insider's teacher profile (the Activity timeline: where teachers stop or get confused). Written by `telemetry.js`'s teacher channel (`window.Telemetry.teacher`; no session document, no page view) **only for a signed-in, non-anonymous account whose profile says `role: 'teacher'`**: never for a student, a guest or an anonymous session, and `firestore.rules` #11 (`teacherStreamOk`) refuses it from anyone else. Every one carries `stream: 'teacher'`, `role: 'teacher'`, `isGuest: false`, `module` (`mission-control` for dashboard and Mission Control views and actions; the module previewed for `t_preview`), `step` (the event's order within the page load, 1, 2, …, so two events written in the same millisecond keep their order) and a per-tab visit id as `sessionId` (for `t_preview`, the module's own session id, so it joins that session's time on screen). Mission Control's `track()` (`public/mission-control/teacher.js`, and `/mission-control/`'s sign-up page) writes every GA event it sends here too, as one `t_action`, with only the keys listed below. **Not collected:** keystrokes, typed text, pointer positions, recordings, or anything about the teacher's students; Help's search words stay in `help_search` (above). Learner figures never see these rows (they drop `role: 'teacher'` and non-core streams at the door). Cost: a view is 2 writes (open, leave) and an action 1. Measured: the TA1 walk (sign up, make a class, assign The Dig, Help, preview) is 9–10 writes; a 20-minute visit with 25 view changes and 10 actions is about 60; at most 200 per page load.
**Who sees it:** Admin only (rule #11; rule #11b never returns a teacher account's events). **Retention:** 2 years from `ts` (the events prune, `functions/upkeep.js`), and deleted with the account.

| Event | Meaning (meta) | Why we keep it | Who sees it | Retention |
|---|---|---|---|---|
| `t_view` | A view opened (`view`): `dashboard` (Home), `dashboard:<tab>` (`labs`, `games`, `sims`, `espanol`), `settings` (Profile), `mc:class:<code>` (Class overview), `mc:assign`, `mc:students`, `mc:reports` (the Reports list; `mc:reports:skills` when the Skills card shows at its top, AA-130), `mc:guides`, `mc:student` (the student panel; which student is not recorded), `mc:billing` (the Pro panel), `mc:classes` (new, rename or delete a class), `mc:poster` (Show on screen). A tab shown again after being hidden opens its view again. | Which views teachers reach, in what order, and where they stop. | Admin | 2 years |
| `t_view_end` | That view was left (`view`, `ms`: the time it was on screen, visible tab only). Written when the view changes, the tab is hidden, or the page closes; a write at page close is best-effort, so the last view of a visit can have no end (no time shown). | Time spent per view; where teachers linger or give up. | Admin | 2 years |
| `t_action` | A named action (`action`): `class_created`, `class_deleted`, `content_assigned` (`scope`: `class` / `students`, `count`: items added, `items` or `itemId`: which ones), `assignment_removed` (`scope`: `class` / `students` / `item`, `count`, `items` or `itemId`), `due_date_set` (`itemId`), `poster_printed`, `code_copied`, `guide_download` (`guide`, `via`), `pro_panel_open` (`reason`), `get_pro_click`, `terms_accepted`, `weekly_report_toggled` (`on`), `skills_open_report` (`itemId`: the lab whose report the Skills card's "Open that report" opened, AA-130), `skills_who_needs_it` (the Skills card's "Who needs it"), `share_gc` (Share to Google Classroom, AA-136: `itemId` the lesson shared, `outcome` `opened` (Google's share window opened), `fallback_copy` (Copy link for Classroom pressed) or `shared` (Google's `onsharecomplete`)), `checkin_shown`, `checkin_answered`, `checkin_dismissed` (MH1, AA-138: the teacher check-in card appeared for the first time, was sent, or got "Not now"; `row`: `level` / `again` / `time`, `moduleId`; Data health's response rate). ⚠ `student_removed` is named in AA-117 but Mission Control has no remove-a-student control today, so it is never sent. | Whether a view led to the next step (opened Assign → assigned something). | Admin | 2 years |
| `t_preview` | A teacher opened a module, simulation or story (`module`) to preview or present (`present`: `true` in a present or Presentar mode). One per page load. | Which modules teachers check before assigning or show the class. | Admin | 2 years |

| `meta` key (AA-117) | Meaning | Sent by |
|---|---|---|
| `action` | The Mission Control action name (`t_action`). | `t_action` |
| `view` | The view's name (list above). Already on the allowlist for Help. | `t_view`, `t_view_end` |
| `ms` | Milliseconds the view was on screen. Already on the allowlist. | `t_view_end` |
| `scope` | Who an assignment change was for: `class`, `students` or `item` (one item's sheet). | `t_action` (`content_assigned`, `assignment_removed`) |
| `count` | How many items were assigned or removed. Not sent to GA. | `t_action` (`content_assigned`, `assignment_removed`) |
| `items` | The module ids assigned or removed by a Save (Assign several). Already on the allowlist. Not sent to GA. | `t_action` (`content_assigned`, `assignment_removed`) |
| `itemId` | The one module assigned, removed or given a due date from its own sheet, or whose report the Skills card opened. Already on the allowlist. Not sent to GA. | `t_action` (`content_assigned`, `assignment_removed`, `due_date_set`, `skills_open_report`) |
| `guide` | The guide's id (`plan-config.js` `GUIDES`). | `t_action` (`guide_download`) |
| `reason` | What opened the Pro panel (`students`, `class`, `csv`, …). | `t_action` (`pro_panel_open`) |
| `on` | The new weekly-report setting. Already on the allowlist. | `t_action` (`weekly_report_toggled`) |
| `outcome` | How a Share to Google Classroom press ended: `opened`, `fallback_copy` or `shared` (AA-136). Already on the allowlist. Not sent to GA. | `t_action` (`share_gc`) |
| `present` | The module was opened in a present or Presentar mode. | `t_preview` |
| `row` | (MH1, AA-138) Which one question the teacher check-in asked: `level`, `again` or `time` (the survey standard, `mission-control/checkin.js`). | `t_action` (`checkin_shown`, `checkin_answered`, `checkin_dismissed`) |
| `moduleId` | (MH1, AA-138) The registry id of the module the teacher check-in asked about. | `t_action` (`checkin_shown`, `checkin_answered`, `checkin_dismissed`) |

## 5. Flat collections a student or adult writes

| Record / field | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `course_feedback/{uid}_{slug}` `{uid, name, gameName, rating, feedback, source, timestamp, updatedAt}` | An end-of-module star rating, and an optional comment (`feedback`). `name` is the nickname or "Anonymous". ⚠ `feedback` is **free text a student typed**, the one place it is stored. Since RT3 (AA-105, 2026-12-11) **one document per student per module**: the id is the uid, `_`, and the gameName as a slug (`AuthCore.feedbackDocId`); a star tap saves, a changed star overwrites `rating`, Send comment sets `feedback`: the last save wins. `timestamp` is the first save and never changes; `updatedAt` (new in RT3) is the last save. An update may change only `rating`, `feedback`, `source`, `updatedAt` (rule #8). Since AA-119 (2026-12-18) `rating` is a whole number from 1 to 5 or `null` (a comment sent with no star); `AuthCore.saveCourseRating` refuses anything else, and a later comment never replaces a real star with nothing. Rows saved before then may hold `0` for a comment-only send: every count ignores a value outside 1 to 5 and Data health says how many (`docs/ratings.md`). Rows from before RT3 have random ids (`{autoId}`), no `updatedAt`, and may hold several per student and module; every count (the rollup, `scripts/rating-audit.js`) keeps each student's latest row per module (`functions/ratings.js`). | Which modules students like; what to fix. | Admin only (rule #8) | 2 years from `timestamp` (the first save) |
| `topic_selections/{autoId}` `{uid, category, moduleId, moduleName, source, timestamp}` | **Retired 2026-12-09, no reader** (AA-79): Comms no longer writes it (`AuthCore.recordTopicSelection` is kept, not called). Was what a student picked in Comms as something to get better at. Existing documents are still deleted on request (`functions/admin-users.js`) and at 2 years (`functions/upkeep.js`). | None. | Admin only | 2 years from `timestamp` |
| `messages/{autoId}` `{senderUid, senderName, senderEmail, message, source, timestamp, isGuest, replyTo?, teaches?, pilot?}` (+ since TF1, AA-123, a teacher check-in's Inbox copy: `kind: 'checkin'`, `checkinId`, `moduleId`, `classCode`, source `Teacher check-in`; rule #7 accepts `kind` only when `checkinId` names the sender's own `teacher_checkins` document) (+ `page`, `referrer` from `/allgoodos/`; since AA-75 the admin-only `readAt`, `readBy` (set when an admin opens it in the Inbox) and `isTest` (marked as test: out of every count), all written only by `adminUpdateMessages`) | Notes to HQ from Comms and the contact form. | The Insider inbox; Español idea emails. | Admin only (rule #7) | Kept until deleted by hand (not in the prune) |

## 6. Classes

**Retention:** kept while the class exists; not in the 2-year prune. Deleting a class (Mission Control's **Delete this class**, since AA-75 the `teacherDeleteClass` callable) deletes everything that names the class: `classrooms/{code}` with its `presented_sessions` and `rubric_scores`, every `classroom_members` and `classroom_assignments` doc for the code, `class_summary/{code}`, and `classroomCode` on every profile that named it. Students' own records (profile, scores, sessions, events, messages) stay. Insider's `adminDeleteClass` does the same and can also delete the students' data.

| Record / field | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `classrooms/{code}` `{teacherUid, teacherName, name, createdAt}` | A class and its 6-character join code. | Joining; the teacher's class list. | Admin · Teacher (own) · Student (get by code) | Until the class is deleted |
| `classrooms/{code}` `firstAssignedAt` | (ON1, AA-100) When the class first got any assignment, class-wide or extras for one student. Set once by Mission Control (server time); the rules let only the class's teacher set it, only when absent, and never change or remove it. Classes from before ON1 have none and show "date unknown": it is never backfilled or estimated. | Insider People's "First assignment" step. | Admin · Teacher (own) · Student (get) | Until the class is deleted |
| `classrooms/{code}` `assignedModules`, `assignedGames`, `assignedSims`, `assignedDue` | What the whole class was assigned, and due dates (`'YYYY-MM-DD'`). | What students see as assigned; Mission Control's reports. | Admin · Teacher · Student (get) | Until the class is deleted |
| `classrooms/{code}` `checkins` `{ [moduleId]: 'later' \| 'never' \| 'sent' }` | (TF1, AA-123, 2026-12-19) Where the teacher check-in stands for each module in this class: `sent` (answered), `later` (one "Not now": asked again next visit), `never` (a second dismissal). No answer is stored here; the answers are in `teacher_checkins`. Written by Mission Control, by the class's teacher. | Mission Control asks once per class per module, and stops when told to. | Admin · Teacher (own) · Student (get) | Until the class is deleted |
| `classrooms/{code}` `checkinLog` `{ [moduleId]: {row, shownAt, out?, at?} }`, `assignedNewAt` | (MH1, AA-138, 2026-12-19) The survey standard's record, kept by Mission Control on each of the teacher's classes: which row a check-in asked (`level` \| `again` \| `time`), when it first showed (`shownAt`, ms), how it ended (`out`: `sent` \| `later` \| `never`) and when (`at`, ms); `assignedNewAt` (ms) is the last time a new item was assigned in the class. Read across all her classes (`checkin.js` `pace()`): her first check-in asks Level, then Again?, Time only once the module has 5+ Again? answers; at most one a week; none after two "Not now" in a row until she assigns something new. No answer, no student data. | Ask one question at a time, never more than once a week. | Admin · Teacher (own) · Student (get) | Until the class is deleted |
| `classrooms/{code}/presented_sessions/{autoId}` `{v, story, classroomCode, teacherUid, createdAt, puertas, forks, checks}` | A story presented to the class (Presentar). Class vote counts only, no student uid. | Mission Control's class story report. | Teacher (own) · Admin (rollup) | ⚠ Survives class deletion |
| `classrooms/{code}/rubric_scores/{uid}_{story}` `{uid, story, classroomCode, teacherUid, levels, updatedAt}` | The teacher's postcard rubric taps for one student. | The student's Español report. | Teacher (own) · Admin (rollup) | ⚠ Survives class deletion |
| `classroom_members/{code}_{uid}` `{classroomCode, uid, joinedAt}` | A student is in a class (many-to-many). No name here. | The roster; who a teacher may read. | Teacher (own class) · Student (own) · Admin (rollup) | ⚠ Survives class deletion; deleted when the student leaves |
| `classrooms/{code}` `assignedMode` `{videoId: 'answer' \| 'watch' \| 'choose'}` | (AA-129) How the class should use an assigned video: Answer to finish (the default when absent), Just watch, or Students choose. Set by the Assign sheet's "How should students use it?". | Which start card students get, and what counts as finished. | Admin · Teacher · Student (get) | Until the class is deleted |
| `classroom_assignments/{code}_{uid}` `{classroomCode, uid, modules, games, sims, due?, mode?, updatedAt}` | Extras assigned to one student. Deleted when emptied. `mode` (AA-129) is the same map as the class's `assignedMode`, for videos assigned to this student only. | What that student sees as assigned. | Teacher (own class) · Student (own) · Admin (rollup) | Deleted with the class |
| `classrooms/{code}/video_tallies/{videoId}_{stopId}` `{video, stop, n, counts, updatedAt}` | (AA-129) How the class answered one stop of a video: `n` answers and `counts {optionId: n}`. **Counts only: no uid, no name.** Each member adds exactly one answer per stop (the rules hold the tally to +1 and need the member's own `module_progress.tallied` flag set in the same write). Classmates see the bars only from 5 answers. | The class bars after a student locks in; Mission Control's per-stop bars. | Teacher (own class) · Student (members of the class) · Admin | Deleted with the class |

## 7. Teachers and billing

All Admin-readable; a teacher reads their own document. No student data. Kept until deleted.

| Record | Meaning | Decision it serves | Who sees it |
|---|---|---|---|
| `teacher_plans/{uid}` `{plan, proUntil, interval, grantedBy, note, refundedBefore, updatedAt}` | Free or Pro, and until when. | What Mission Control unlocks. | Admin · Teacher (own) |
| `teacher_pro_use/{uid}` `{lastMissionControlAt, lastProClassAt, lastGuideAt}` | When a Pro teacher last used Pro features. | Refund eligibility. | Admin · Teacher (own) |
| `teacher_free_class/{uid}` `{firstClassCode, createdAt}` | The teacher's free class. | Free-plan limit. | Admin · Teacher (own) |
| `stripe_events`, `stripe_unmatched`, `stripe_customers` | Stripe webhook log, payments with no matching teacher, customer → uid map. Written only by `stripeWebhook`. | Billing. | Admin (`stripe_customers`: nobody client-side) |
| `teacher_notices/{autoId}` `{toUid, sendId, subject, body, sentAt}` | A note from Allgood Academy to one teacher, shown in that teacher's Comms (AA-75). Written only by `adminMessageTeachers`, which refuses any uid that is not a teacher; no browser can write one. | Product news reaches teachers who don't read email. | Admin · Teacher (own, signed in with Google or email; rule 7b) |
| `teacher_checkins/{code}_{moduleId}` `{teacherUid, classCode, moduleId, time \| level \| again, comment?, createdAt}` | (TF1, AA-123, 2026-12-19) A **teacher's own opinion of a module** for one class, from Mission Control's check-in card (asked once at least half the students it was assigned to finished it, or its due date passed). Since MH1 (AA-138, 2026-12-19) the card asks **one** row, chosen by the survey standard (`classrooms.checkinLog` above), so a check-in carries exactly one of `time`, `level` and `again` (the rules refuse more or none); one from before has all three. `time`: `long` \| `right` \| `short` ("Too long · About right · Too short"); `level`: `hard` \| `right` \| `easy`; `again`: `yes` \| `maybe` \| `no` ("I'd assign it again · Maybe · No"); `comment`: optional, at most 500 characters, **free text an adult typed, to Allgood Academy only**; `createdAt`: server time. **No student data**: no student uid, name, answer or count. One per class per module (the id), create only (rule #7c); the same batch writes an Inbox copy (`messages`, `kind: 'checkin'`, `checkinId`, `moduleId`, `classCode`) and `classrooms.checkins`. Test teachers are left out of Insider's counts, as everywhere else. | **Which modules to revise**: Insider's Inbox, each module's **Teacher pulse**, and What needs attention rule 8 (`docs/insider-insights.md`). | Admin only (rule #7c; the teacher who wrote it cannot read it back) | Follows retention: kept while the teacher's account is; deleted with the teacher's data (`adminDeleteUsers`, `functions/admin-users.js`) and by hand from Insider. Not in the 2-year student prune (it is not student data). |
| `admin_audit/{autoId}` `{action, targetUids, fieldsChanged, by, at}` | Every admin change to accounts. | Accountability. | Admin |

## 8. Aggregates (no uid)

| Record | Meaning | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| `pageviews_daily/{id}` `{day, path, src, utmSource, utmMedium, utmCampaign, refHost, device, count}` | Anonymous, cookie-free page-view counter per day and path (`pageview.js`, `pageview-hub.js`). The dashboard also counts **virtual paths** (no page behind them, same fields, see the list below). | Reach; which hubs are visited; how the welcome card, teacher tour and reminders are used. | Admin | 2 years from `day` |
| `article_daily/{day}_{slug}` `{reads, up, down, down_*, try_clicks}` | How I Build article counters (`article.js`). Not written from an admin browser since 2026-12-12 (`ag_internal`, §9). | Which articles work. | Admin | 2 years from `day` |
| `insider_summary/{page}`, `insider_daily/{day}` | Roll-ups (twice a week, Monday and Thursday 09:00 UTC, plus Insider's Refresh now; hourly until AA-112) for Insider's list pages, Today (`insider_summary/today`, AA-72), Learning (`insider_summary/modules`) and Growth (`insider_summary/growth`, AA-73) (`functions/rollups.js`), the only producer of their figures. `insider_summary/blog` (BL1, AA-103) also carries, per article and range, `byDay {yyyy-mm-dd: views}` (days with a view only), `bySource {facebook, tpt, blog, direct, other}` and `byDevice {phone, tablet, laptop}`, re-read from `pageviews_daily`: counts only. `insider_summary/test_{page}` is the same with test data in, for "Show test data" (AA-77). | Insider loads fast. | Admin | Rewritten hourly (`insider_daily`: the last 35 days); a deleted class's code is taken out of every one at delete time (AA-75) |
| `insider_summary/days_0` … `days_3` (+ `test_days_*`) `{part, parts, json}`, where `json` is a JSON **string** of `{days{yyyy-mm-dd: {al[], nl, fp[], fl, ca[], ts, v, cc[], gc[], src{group: {v, s, t, c}}, mod{module: {l[], f[], s[], r[], rs, rc, sp, md}}, bz{module: {l[], f[]}}}}}` (part 0's also `classTeacher[], pro[], modules{module: [name, link]}`); part 0 also `{asOfDay, trimmedBefore}` as fields. A string because Firestore indexes every number in a list: as maps, production's days_0 needed ~99,000 index entries and Firestore allows 40,000 (HF3, AA-131). `public/insider/range.js` `mergeParts` reads both forms | (DR1, AA-124, 2026-12-19) Every figure Insider's Today, Growth and Learning show, **per UTC day**, so any range (This week, 7 / 30 / 90 days, Custom…) and the previous range of the same length come from a sum of days, with no live read. A count that adds up is a number (`nl` new learners, `ts` teacher sign-ups, `v` visits, `fl` finished plays with no session id, `rs`/`rc` the sum and count of ratings, `sp` solo finish plays, the `src` sources table). A count of different things is a sorted list of **small integers numbered afresh by each run** (`al` active learners, `fp` finished plays, `ca` classes with activity, `cc` classes created, `gc` classes with a learner's session or score, and per module `l` learners, `f` finished students, `s` solo finishers, `r` raters): a range counts their union, so one student on three days is one learner. **No uid, class code or session id**: the integers mean nothing outside the run. `md` is the day's median time on screen (ms). `classTeacher[class] = teacher` and `pro[]` (Pro teachers) let Growth count Pro schools. Newest days first; each part under 700 kB; days that fit in none of the 4 parts are dropped, oldest first (`trimmedBefore`). | Any date range in Insider, compared with the one before. | Admin (rule #17, like every `insider_summary` doc) | Rewritten each run |
| `insider_summary/path` (+ `test_path`) `{teachers, students, checkins{days, shown, answered, dismissed}}`, where `teachers` and `students` are JSON **strings** of `{yyyy-mm-dd: {n[5], a[5], g{stage: [gaps]}}}` | (MH1, AA-138, 2026-12-19) The Happy path (§10): per UTC day of each person's first stage, `n` how many reached each of the five stages and every one before it, `a` how many reached each stage at all, and `g` the gaps between stages (days, or minutes to a first finish; a day's list over 200 is thinned evenly). **Counts only: no uid, class code or session id.** Strings, like `days_*`, so the document stays a few index entries. `checkins`: the teacher check-in actions (`t_action` `checkin_*`) in the last 30 days. | Where teachers and students drop off; whether check-ins get answered (Data health). | Admin (rule #17) | Rewritten each run |
| `insider_people/{chunk}` `{rows[], chunk, asOf, accountDates}`; each row `{uid, role, via, createdMs, lastSignInMs, lastActiveMs, visits30, days30, weeks[8], startModule, steps{…}}` | (ON1, AA-100) One row per non-test person for Insider → People: account dates (from Firebase Auth), last active, visits and days active in the last 30 days, days active per week for 8 weeks, the date of each getting-started step (`docs/insider-analytics.md`), and for a student the name of the module of their first learning action (`startModule`). Chunks of at most 400 rows. **Counts only: no list of visits or sign-ins.** This one does carry a uid. | Who is getting started and who is stuck. | Admin (rule #17c; nobody writes from a browser) | Rewritten hourly; a deleted user's row is removed at delete time (`purgeUser`, the batch delete, a class deleted with its students, the monthly retention job) |
| `class_summary/{code}` `{students, active7, assigned, started, completed, items, activeMs, checkinAgain, asOf}` | A class's roll-up. `active7` is **Active** and `completed` is **Finished** (definitions below). `checkinAgain` `{ [moduleId]: n }` (MH1, AA-138): how many teacher check-ins, from every teacher, answered Again? for each module (counts only, test teachers left out), so the check-in knows when Time may be asked. | Mission Control's class tiles; the check-in's row. | Admin · Teacher (own class) | Rewritten hourly; deleted with the class |
| `insider_alltime/folded`, `insider_alltime/live` `{students, modules{m: {learners, finishers, plays, finishes, activeMs}}, ratings{game: {s1..s5}}, questions{m__vV__qI: {first{a: n}, all{a: n}}}, months{yyyy-mm: {newLearners, activeLearners, finishes}}}` (+ `asOf`, `by` on `live`) | The anonymous all-time totals (AA-86, `functions/retention.js`). `folded`: the contributions of students deleted by the 2-year retention job, only ever incremented. `live`: the same totals over everything still stored, replaced by the backfill and after each deleting run (`asOf` is its high-water time). All time = folded + live. An answer `a` is `c<choiceIndex>`, `right`/`wrong` or `score<N>`, never the answer's text. **No uid, nickname, class code or typed text** (`functions/test/retention.test.js` scans for them). Teachers and test accounts never count. | History that survives deletion: students served, finishes, ratings, answer counts. Insider's Today → All time and Learning → All time. | Admin (rule #17b) | Kept indefinitely (anonymous) |
| `config/retention` `{mode, updatedAt, updatedBy, lastRun{at, atMs, by, mode, cutoff, expired, inactive, neverActed, deleted, documents, failed, keptTeachers, keptTest, keptAdmins, scanned, emailed}}` | The retention job's mode (`preview` \| `delete`, set by the admin in Insider → Ops → Data health) and its last run (counts only, written by the function). | Whether the monthly job deletes; whether it ran. | Admin (rule #17b; the admin may change `mode` only) | Rewritten each run |
| `social_weekly`, `tpt_monthly`, `channels_daily`, `channel_config` | Reach and revenue the admin types in or a function pulls. | Channels page. | Admin | Until deleted |
| `tpt_snapshots` | TPT's lifetime totals on one date (listings, pageviews, downloads, wish lists, sales, reviews, rating, followers), up to 3 next actions with their ticks (`doneAt`), optional per-listing CSV rows; `schemaVersion`, `source` (`agent` or `manual`), `savedAt`. Our listings only, nothing about a person (AA-96). | Channels page, TPT snapshots card. | Admin | Until deleted |

**The dashboard's virtual paths** (`path` in `pageviews_daily`). Each is one +1 when a visitor does the thing, never anything about who. Built by `public/dashboard/welcome-core.js` (`pathFor`), counted at most once per path per page load.

| Path | Counted when |
|---|---|
| `/welcome/` | The welcome card shows (AA-45). |
| `/welcome/student/`, `/welcome/teacher/` | A choice is picked on the card (AA-45). |
| `/welcome/join/` | Join is pressed with a class code on the card (WL1, AA-89). The code itself is never counted. |
| `/welcome/tour/1/` … `/welcome/tour/3/` | The `teacher-welcome` tour shows step 1, 2 or 3. |
| `/welcome/tour/skip/` | The tour is left before it ends (Exit or Esc). "Keep looking" and "Make my free class" on step 3 finish it and are not skips. |
| `/welcome/remind/teacher/`, `/welcome/remind/student/` | The return-visit strip shows (teal teacher preview, or orange unsaved student). The quiet "Welcome back, {name}" strip for a saved student is not counted. |
| `/welcome/remind/teacher/signup/`, `…/signin/`, `…/later/` | A button on the teacher strip: Make my free class, Sign in, Not now. |
| `/welcome/remind/student/save/`, `…/later/` | A button on the student strip: Save my progress, Not now. |
| `/welcome/switch/student/`, `/welcome/switch/teacher/` | The account menu's "I'm a …, switch". |

## 9. Outside Firestore

| Where | What | Decision it serves | Who sees it | Retention |
|---|---|---|---|---|
| **Firebase Auth** | One anonymous uid per student device; a teacher's Google or email sign-in; a student's save code as a synthetic `@save.allgoodacademy.com` email/password linked to the same uid (the code itself never reaches Firestore); Auth `displayName` = the nickname. | Identity. | Admin (Firebase console) | Deleted with the account |
| **GA4** | Adult pages only: marketing (home, about, for teachers, How I Build), and the dashboard / Mission Control only for a signed-in teacher. `telemetry.js` forwards an event only for a non-anonymous account. **Never a student** (`check-invariants` `[ga4]`). | Teacher acquisition. | Admin (Google Analytics) | GA4 property setting |
| **Insider's IndexedDB cache** | Database `insider-cache` in the admin's browser: the rows of each loaded source (users, sessions, events, …; never `scenario_attempts`). Shown as possibly stale, then refreshed. | Insider opens instantly. | Admin, on that device | ⚠ No time limit: wiped only by Insider's Sign out |
| `localStorage` / `sessionStorage` | Device-only flags: `ag_role`, `ag_account`, `aa_jodi_voice`, `ag_src`, help's recent-use memory. | Per-device behaviour. | That device | Until cleared |
| **Registry `teacher` block** (`public/data/modules-registry.json`, AID1, 2026-12-12) | Teacher-facing facts on a lab or Challenge row: `objective` (string), `grades` (e.g. `6–8`), `cases` (= `stepsTotal`), `note` (string or null), `standards` (codes from the row's iste/ccss `skillTags`). Not student data: authored copy. Shape checked by `npm run check:modules`; copied into `functions/shared/` by `sync-functions-shared`. The dashboard product page shows it in **teacher view only**, in place of the student blurb (objective; "Grades 6–8 · 15 min · 6 Cases"; the note; a Standards row). Students see the `blurb` and never a grade level; `check:modules` fails a `blurb` or `hub.cardBlurb` that names a grade on such a row. | What a teacher reads before assigning. | Anyone (public JSON) | With the code |
| **Registry `audio` flag** (AID1 review, 2026-12-12) | `true` on a lab whose Jodi voice is recorded (`public/assets/audio/<id>/manifest.json` exists); absent otherwise. The dashboard says "Listen or read: your choice." only then, else "Jodi teaches this one." `check:modules` checks it against the file. | Not to promise audio a lab doesn't have. | Anyone (public JSON) | With the code |
| `localStorage` `aa_ns_v1` | (AA-132) The teacher's Next step card on this device: `{ tried, codeShown, reportsSeen, hidden }`, each the time it happened (tried a lesson in the preview; showed the class code on screen; opened Reports once a student had started; pressed Hide this, or a teacher from before the card). **Device-only, never sent anywhere.** "Not now" is not stored (it lasts until the page is reloaded). | Which step of the card to show. | That device | Until cleared |
| `localStorage` `ag_internal` | (BL1, AA-103) "Don't count this browser": `'1'` when an admin has signed in to Insider on this browser, `'0'` after Insider's "Count it again". While it is `'1'`, `pageview.js` and `article.js` write **no** counter (page views, reads, votes, Try it in class clicks). Read in try/catch: unreadable storage counts as before. **Never sent anywhere** and says nothing about who the reader is (`public/js/internal-browser.js`, `tests/internal-browser.test.mjs`). | Insider's figures leave out the owner's own reading. | That device | Until cleared |

---

## 10. Learning counts and ratings (AA-119, 2026-12-18)

Insider's Learning table and module pages, the rollup's `insider_summary/modules` rows (`functions/rollups.js`, "MODULES"). One row per registry module; every figure is for one **range** (7, 30 or 90 days, or all time) and leaves out teachers, test accounts (`users.isTest`) and test visits (`?src=test`). Students on both sides: no figure divides people by plays.

| Figure (rollup field) | Unit | Time window | Sources |
|---|---|---|---|
| **Learners** (`learners`) | Students (distinct uid) | Any session, saved score or saved progress on the module in the range | `sessions`, `users/{uid}/game_scores`, `users/{uid}/module_progress` |
| **Finished students** (`finished`) | Students: of the range's learners, those who finished the module at any time (**Finished** above) | The learner is of the range; the finish can be earlier | the same three, `metrics.js` `isFinished`, or a story's own `module_progress.finished` |
| **Finished plays** (Today's "Finishes"; the module page's "plays") | Plays (sessions or score rows): a replay counts again | The play is in the range | `sessions.completed`, `game_scores.completed` |
| **Solo-finishing students** (`soloFinishers`; their plays are `soloFinishPlays`, called `soloFinishes` before AA-119) | Students (uid required) with at least one solo finish | The finishing session started in the range | `sessions`: finished, and not a class play (a story whose class vote was opened, `summary.mode: 'class'`, or a simulation session with a Present-mode event) |
| **Raters** (`raters`) | Students: of the range's solo-finishing students, those with a rating saved in the range | The rating's last save (`updatedAt`, else `timestamp`) is in the range | `course_feedback`, each student's latest row per module (`functions/ratings.js`) |
| **Rating** (`rating`, `ratingCount`, `ratingDist`) | The average of whole 1 to 5 stars, one per student (their latest), over every student who rated in the range, solo or not | The rating's last save is in the range | `course_feedback.rating`; a value outside 1 to 5 (an old comment-only 0) is not a rating and is counted in `integrity.ratingsIgnored` |
| **Rating rate** (`ratingRate`) | Raters ÷ solo-finishing students, so never above 100%; `null` (Insider "—") under 5 solo-finishing students (`MIN_RATE_FINISHES`) | The range | the two above |
| **Median time on screen** (`medianMs`) | The median, over the range's learners with any time, of each learner's **Time on screen** on the module (the mean of the middle two when the count is even) | Sessions that started in the range | `sessions.activeMs`, `metrics.js` `timeOnScreen` |
| **Biggest drop-off** (`drop`, `funnel`) | Students: `funnel[k-1]` of the range's learners reached step k (a finish counts as the last step); the drop-off is the step where the most of them stopped without finishing | The learner is of the range | `sessions.maxStep`, `module_progress`, finishes |
| **Right on the first try** (a question's `firstRight` of `firstStudents`; a student's `ft`) | Students: their first pass at a graded question (replays skipped) picked the best answer (score 3), or a simulation prediction matched | The first pass is in the range | `scenario_attempts`, a simulation's `*_reveal` events; Present-mode answers never count |
| **Right eventually** (a question's `allRight` of `allStudents`, BI1) | Students right on some try in the range, the first included | Tries in the range | the same |
| **Happy path** (MH1, AA-138, `insider_summary/path`) | People, as a funnel: each stage counts those who reached it **and every stage before it**, so no stage counts more than the one before (`check-invariants` [path]); "reached it at all" counts the stage on its own terms. Teachers and test accounts are kept apart as everywhere. Under 10 at a stage, Insider says not to decide on it | A person counts in the range their **first stage** falls in (a cohort); stages after it can be later | `metrics.js` `TEACHER_PATH`, `STUDENT_PATH`, `teacherPath`, `studentPath`, `pathDays`, `pathFold`; `functions/rollups.js` `happyPath` |
| **Teachers · Try it** (stage 1) | Teacher visitors (a teacher profile, or a session marked as a teacher's) who played a lesson; a teacher who went straight to a class with a student counts too | The first lesson they opened as a teacher | `sessions` (teacher rows) |
| **Teachers · Get them in** (stage 2) | Teachers with a class that has at least one student | The first student joined | `classroom_members.joinedAt`, People's `steps.student` |
| **Teachers · First results** (stage 3) | Teachers with at least one student result: the first finish by a student in their class (after the student joined it). Median days **from sign-up** | That first finish | `sessions`, `game_scores` (`metrics.js` `isFinished`) |
| **Teachers · Second assignment** (stage 4) | Teachers who assigned another module within 14 days of their first results | The assignment's time | `events` `t_action` `content_assigned` (recorded since 2026-12-18, AA-117: earlier teachers cannot reach this stage) |
| **Teachers · Part of how I teach** (stage 5) | Teachers past stage 4 who were active (signed in or visited) in the last 30 days | Their last activity | People's `lastActiveMs` |
| **Students · Get in** (stage 1) | Student visitors who started a lesson: a learning action, not a tap | The first learning action (`metrics.js` `firstActionMs`) | `sessions`, `game_scores` |
| **Students · First finish** (stage 2) | Starters who finished one. Median **minutes** from their first start | The first finish | `metrics.js` `isFinished` |
| **Students · Keep my progress** (stage 3) | Finishers who saved: a save code or Google on their account | No date is kept | Firebase Auth (People's `via`) |
| **Students · Come back** (stage 4) | Students with a second finish in **another visit** within 14 days of their first | That second finish | `sessions`, `game_scores` (the visit is the session id) |
| **Students · Own my growth** (stage 5) | Students who started a lesson nobody assigned them (not in any of their classes' assignments or their own extras); a student in no class counts | The first such start | `sessions`, `classrooms.assigned*`, `classroom_assignments` |
| **Who it works for** (BI1) | The **Finished students** share of the range's learners, split by class (the student's class code), by device (the device most of their sessions on it used) and by mode (class: any of their sessions was a class play; else solo) | The learner is of the range | `insider_summary/learners`, the same rows as the tiles |

**The lists behind the tiles (BI1, AA-121, 2026-12-19).** `insider_summary/learners` holds one row per learner per module from the same rollup run and the same per-learner records as these tiles: uid, class code, last activity, finished and how many times, furthest step, time on screen per range, mastered, device, class play, the start of their latest solo finish, first tries and each question's mark. No name: Insider shows names from its own read of `users` (initials until **Show names**). Every Insider list filtered to a range adds up to its tile (`public/insider/drill.js` `tileTotals`); `scripts/check-invariants.js` `[drill]` runs the rollup over the canvas sample data and fails CI on any difference. Insider renders this section's terms on its **What the numbers mean** page (`#/numbers`, generated: `npm run build:insider-terms`).

The rules every row keeps, for every range: raters ≤ solo-finishing students ≤ finished students ≤ learners, and every average is `null` or between 1 and 5. `scripts/check-invariants.js` (check 14) runs the rollup's code over a fixture and fails CI on a break; on live data the rollup writes each break to `insider_summary/modules` `integrity.alarms`, shown in Insider → Ops → Data health with v1.19's quiet-module alarm (5 or more students finished on their own in 7 days and nobody rated).

## 11. Skills (AA-130, SK1, 2026-12-19)

**Nothing is collected for skills.** No event, field or document carries a skill. A skill is a read-time join over answers that are already collected (the `choice` events and `scenario_attempts` above), so adding, renaming the *name* of, or re-tagging a skill never changes what a student's device sends. How to add one: [`docs/skills.md`](skills.md).

- **The catalog.** `public/data/skills.json` (`skills`): every skill id → `name` (the teacher's), `studentName`, `canDo` (the "I can…" line), `standards` (codes only from a signed-off coverage map; `[]` until Curriculum & Learning Science fills it) and `reteach` (`{ module, step }`, the item that teaches it best). Ids are `<domain>.<area>.<skill>[.<detail>]` (`es`, `sel`, `dc` today) and **a live id is never renamed**. `public/data/skills-es.json` is a generated copy of the `es.*` skills.
- **`items`** (registry, `public/data/modules-registry.json`). A lab maps a 0-based step index to `{ skills }` (Digital Decisions: Cases 2–6, steps 1–5; Case 1 and the debrief are not counted). An Estampas nivel maps each item id to `{ skills, answer, distractors, review }` (§4, Estampas).
- **The join.** Mission Control's Skills card (Class → Reports) runs `derive.js` `skillSplits(MODULE_DATA, items, students)` over the assigned labs' `items` and the students' answers, then names each skill from the catalog. The Friday email, Insider and the rollups don't read skills yet.
- **The first-try rule.** Per student and counted step, the graded **first pass** (`firstPass`: every non-replay answer at that step, current lab version only), the same rule as the per-question Reports. An answer is right when it scored 3 (the best answer). Shown as "right on the first try"; never a grade, and never called mastery.
- **Multi-item counting.** Every graded answer in that first pass is one **check** for each skill the step names, so a Case that grades several items one by one counts each item (the Learning Engineer's call, 2026-12-19). A single-choice Case counts once, and its share equals the per-question Reports' first-try share exactly. The per-question list keeps its whole-Case rule (right only when every item in it is). The four Digital Decisions labs commit one answer per Case today (v2), so every Case there counts once.
- **"Not enough yet".** A skill with answers from fewer than 5 students (`SKILL_MIN_STUDENTS`) shows no number and sorts last. **Reteach first** is the weakest skill with 5 or more, shown only when it is under 70% (`SKILL_RETEACH_BELOW`), with the step that feeds it where the class's first-try share is lowest.
- **Who sees it.** The class's teacher, in Mission Control, for their own class (the reads `firestore.rules` already grants for Reports). Retention: whatever the answers' own is (§4).

## Metric definitions

The code for every definition below is `public/js/metrics.js` (AA-77): Insider's rollup and drill-downs, Mission Control and the Friday email all call it, and `tests/metrics.test.mjs` fails if they disagree on one fixture.

- **Active** (a student, in a window; default 7 days): did at least one learning action in the window. That means reaching a step past the first, answering, predicting or finishing something in a module. Opening a page, signing in or leaving a tab open doesn't count, and nor does anything in the Help Center: a Help visit (a session with module or stream `help`) is never a learning action, whatever it carries (AA-128, 2026-12-19; until then a student who only opened Help counted as Active, and could count as New). Teachers and test accounts never count. Source: a session's `lastActionAt` (since AA-80, 2026-12-09; older sessions fall back to `lastSeenAt`) and a saved score's `lastUpdated`.
- **New** (a student, in a window): their first learning action ever falls in the window. Signing in again is not new, and a Help visit is no learning action, so a student who has only opened Help is never New (AA-128).
- **Finished** (a student, a module): reached the module's last screen at least once (`completed === true` on a session or a score). Score doesn't matter. Replays count as plays, not extra finishes.
- **Mastered** (a student, a module): finished, and met that module's written mastery rule on a first full attempt. The rule comes from the module's Phase 0 evidence map and is the registry's `mastery` (`{ field, atLeast }` on the module's score row). The first full attempt is the earliest finished play that carries the rule's field. Today: the four Challenges (the badge threshold on `finalScore`; the AI Decisions Challenge's is 64 of 72) and **La Habana** (AA-74, 2026-12-09: right on the first try on at least 3 of the 4 Puertas, `firstTryPuertas` ≥ 3; class-mode plays don't count, and plays before 2026-12-09 carry no `firstTryPuertas`, so a student's first play after that date is their first measured attempt). Everything else shows "not measured yet".
- **Struggling** (a student, a module): evidence of difficulty, not silence. Right on fewer than half of the module's graded first tries, after at least 3 graded first tries. Silence is "Quiet": no learning action for 4 or more days.
  - *In Mission Control (AA-81)* the teacher-facing label is **"Needs support"** (the code keeps `struggling` / `isStruggling`). A student is Struggling over the first tries of **all their assigned work** together: a lab or Challenge step is right when its first pass picked the best answer (score 3), as the Reports count first tries; an Español Puerta when its earliest answer scored above 0; a simulation step when the first prediction matched. Present-mode answers are the class's, not the student's, and are skipped. A student who has finished everything assigned is "All done", not Quiet. Code: `derive.js` `studentFlags()`.
- **Time on screen** (not "time spent"): visible time on a module page while someone is there, the sum of `sessions.activeMs`. **Idle rule (AA-78, 2026-12-09):** visible time counts only while (a) there was an interaction in the last 2 minutes (pointerdown, keydown, touchstart, wheel or scroll; opening the page counts as the first), or (b) audio is playing (an `<audio>`/`<video>`, a `new Audio()` the page played, or speech synthesis). A page left open on a projector stops counting 2 minutes after the last touch. Hidden time never counts. Before 2026-12-09 it included idle visible time (`docs/insider-analytics.md` §0).

### Insider's Today (AA-72)

Today shows five figures for the last 7 days, each beside the same figure for the 7 days before. Last week's figure is the same definition computed on each learner's record as it stood a week ago (`metrics.js` `recordAsOf`), never a second formula. Written hourly to `insider_summary/today` (`functions/rollups.js`). Since DR1 (AA-124) the page shows any range from the days (below); `today.figures` stays for a rollup with no days yet, and `today.ranges` holds the same five figures for 7, 30 and 90 days, which `check-invariants` `[days]` holds the days to.

- **Active learners:** students who were **Active** in the last 7 days. Equals the Overview's "Active (7d)". Help Center visits don't count (AA-128).
- **New learners:** students who were **New** in the last 7 days. Help Center visits don't count (AA-128).
- **Finishes:** plays of any registry module (lab, Challenge, game, practice game, simulation, Español story) that reached its last screen in the last 7 days. A play is one session id: its session and its score row are the same play, finished when either is; a replay counts again. The Help Center is not a module. AA-125 (2026-12-19): from AA-72 (2026-12-09) until then this was the Overview's "Completions" (the core lab/Challenge funnel only), so simulations and stories never counted, and a week of The Dig read 0. Rule (`todayIntegrity`, checked by `check-invariants` [today] and as a Data health alarm): Finishes ≥ the finished count of any one module in Busiest modules.
- **Classes with activity:** classes with at least one **Active** student in the last 7 days. The class's own teacher, teachers and test accounts never count.
- **Teachers signed up:** teacher accounts whose teacher terms (`teacherConsent.acceptedAt`) were accepted in the last 7 days.
- **Busiest modules:** the 3 registry modules with the most students who had a session on them in the last 7 days (every stream), with how many of those students **Finished** it in the same days. Only a registry module is listed: the Help Center's own sessions (module and stream `help`) were listed as a module until AA-125 (2026-12-19).

### Insider's ranges (DR1, AA-124, 2026-12-19)

Today, Learning, Growth and People share one range control: **This week** (Monday to the rollup's day, UTC), **7 / 30 / 90 days** (ending on the rollup's day), **All time** and **Custom…** (a from–to pair of dates). Each page remembers its own choice (`localStorage` `insider_range_<page>`) and writes it into the hash (`#/today?range=custom:2026-12-01..2026-12-14`). Code: `public/insider/range.js`.

- **Every range but All time** is folded from `insider_summary/days_*` (§8): sums for counts that add up, the union of the day lists for counts of different students, classes or plays. A learner is **Active** in a range when any learning action falls in it (for a range ending on the rollup's day this is `metrics.js` `isActive`); a module's **Learners**, **Finished students**, **Solo-finishing students** and **Raters** keep §10's meanings, with "in the range" read as "on one of its days". Raters in a range are its students with their latest rating in the range ∩ its solo finishers.
- **The comparison** is always with the previous range of the same length (This week: the same weekdays of last week; a custom Dec 1–14: Nov 17–30), and names it: "Up 19% · last week: 26", "Down 43% · previous 30 days: 7", "No change · last week: 26", "New · last week: nothing" (`compareLine`). Before DR1 it read "Up 19% from 26 last week", which read as "26 weeks".
- **Medians do not add up.** For This week and a custom range, Learning's **Median time on screen** is the median of the days' medians, shown with "≈". **Mastered** and **Biggest drop-off** are not kept per day ("not kept by day"); 7, 30 and 90 days on Learning show the rollup's fixed-range rows, every column exact.
- **Days are UTC** and end on the rollup's day, so "7 days" is the rollup's day and the 6 before it, where the stored 7-day figure is the 168 hours before the run. `check-invariants` `[days]` runs the rollup at a UTC midnight, where the two are the same days, and fails on any difference for 7, 30 and 90 days (Today's five figures and Busiest modules, Growth's funnel and sources, each module's learners, finished, solo finishers, raters, ratings and rating rate).
- **People** has no rollup figures: its **New** is the people who joined in the range, compared with the previous range.

## Where today's code differs from these definitions

Fixed by AA-77 (2026-12-09): Insider's Challenge "finished" at the badge score (now *mastered*), Insider's active and new users from `users.lastLogin`, and the rollup's separate copy of these rules. See `docs/insider-analytics.md` §0.

Changelog, AA-81 (2026-12-09): Mission Control's old "needs attention" (4–7 days silent) and "at risk" (8+ days, or never started) statuses both measured silence. They are replaced by two labels, **Quiet** and **Needs support** (the Struggling definition above; William renamed the label on 2026-12-09, the code keeps `struggling`), on the roster, the student panel, Could use a check-in, the Showcase's Home and the Friday email. Quiet now reads sessions and saved scores only, as the definition says, so `module_progress` alone no longer keeps a student from being Quiet.

- **Insider's Users list** still sorts and shows "Last active" as the last sign of life of any kind, sign-ins included (the guest clean-up uses it). Its **Active 7d** filter is the definition above.
- **Español stories** also count a story as finished when its `module_progress` says `finished: true` (Insider's per-student story table and Mission Control's Español report), not only `completed`.
- **Time on task.** Some labels still say "time on task" / "active time" for `activeMs`; it is **time on screen** (idle excluded since 2026-12-09, included before). (Insider's Overview tile says "on screen" since AA-77.)

## How to add a field or event

1. **Name the decision it serves and who sees it.** If you can't name a decision someone will make with it, don't record it.
2. **Add the row here in the same PR**: field or event, meaning (and its `meta`), decision, who sees it, retention. For an event family that shares a prefix, list every name, or write the family as `prefix_*` and say what is in it.
3. **Never store text a student types.** No free text, names or answers typed by a student in a field, an event's `meta` or a summary. (`course_feedback.feedback` is the existing exception, marked above.)
4. **A new `meta` key goes on the allowlist** in `public/js/event-meta.js` and in `metaKeyPattern()` in `firestore.rules` #11, in the same PR. Values stay simple: a short string, a number, a boolean. A key that is not on the list fails `npm run check:modules`, and in production it is dropped from the event.
5. **A new module lists what it sends** in its registry row's `events` (`npm run check:modules` holds it to the page). That is all the reporting code it needs: see the contract in `docs/insider-analytics.md` §0.
6. Keep event names **literal** at the call site (`Telemetry.track('my_event', …)`, or a wrapper called with a literal), so `npm run check:invariants` can see them. A name built at run time is invisible to the check.
7. A new collection that holds student activity also goes in the retention lists (`scripts/prune-telemetry.js`, `functions/upkeep.js`) and is an ask-first change (`firestore.rules`).
