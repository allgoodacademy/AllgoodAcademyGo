# Mission Control (the teacher home)

`public/mission-control/` — a teacher's live view of their own class (who is moving, who
has stalled, and, per assignment, where the class got stuck and which choice each student made)
and the only place they act on it.

It shows one class at a time: the ACTIVE class, `users/{uid}.classroomCode` on the signed-in
teacher's profile, validated against that classroom's `teacherUid`. Since 2026-11-25 a teacher
may own more than one class (Mission Control Pro); the class name in the header is a switcher,
and switching writes the new code to that same field. `firestore.rules` (`teacherCodeOk`) only
accepts a class whose `teacherUid` is the teacher, so every existing teacher grant follows the
active class without any rule learning about more than one.

## One dashboard (2026-11-27, storyboard v2.0)

Mission Control now lives **inside `/dashboard/`**, as the teacher section of its left rail.
"My dashboard" is the one home for everyone; a student's dashboard is unchanged.

| Where | What |
| --- | --- |
| `public/mission-control/teacher.js` | Mission Control's page script, **moved, not rewritten**. `/dashboard/` imports it only after reading `users/{uid}` and finding `role === 'teacher'` with a class (`startTeacher()`); it inserts the class card, the rail headings, the views below, the overlays (student panel, Pro panel, class dialogs, Show on screen, poster) and Try it / Assign on the cards. |
| `public/mission-control/teacher.css` | the additions in the dashboard's own style, then Mission Control's old rules scoped under `.mcx` so they never reach a dashboard element with the same class name. |
| `public/mission-control/classes.js` | `createClass()`, shared by first-class setup and "+ New class". |
| `public/mission-control/index.html` | teacher **sign-in, sign-up, consent and the first class**, unchanged. A teacher with a class is sent to `/dashboard/#class`, keeping the query string (Stripe's `?pro=welcome`). |

The rail for a teacher: the **class card** (switcher, code, Copy, Show on screen, plan), then
**Learn** (Home, Lab Packs, Games, Simulations, Español) and **Mission Control** (Class
overview `#class`, Students `#students`, Reports `#reports`), then
Profile. The old tabs map onto those views: Overview → Class overview; Students → Students;
the drill-downs → Reports; Teacher guides → `/for-teachers/` (AA-261; `#guides` goes there). **Assign is no longer a tab**: every
Lab Pack, game and simulation card has **Assign** (toggles to "Assigned ✓", writing the same
class fields), and Class overview has **Assign several** — the old Assign tab's catalog with
one Save bar. Assigning to one student or a group from Students opens that same catalog,
scoped, exactly as before. Home leads with the class (the four numbers, Assigned work, Could
use a check-in), then "Your own practice".

While one of the teacher's classes is live, **Live now** (`#live`, AA-217) comes first among the
Class tabs: who has answered, who the class is waiting on, then the report. It stores nothing
and never shows a choice. See `docs/live-kit.md`.

Analytics: `teacher.js` loads no GA; its `track()` events go to the dashboard's own
`ag_account`-gated property. `/mission-control/` (sign-in) keeps the marketing property.
`check-invariants.js` enforces both, and that the dashboard imports `teacher.js` only behind
the teacher check. The section below describes the tabs as they were before the move; the
behavior inside each is unchanged.

## Redesign (2026-11-25)

The page sits under the shared pill nav (`nav/nav.js`, `npm run build:nav`) on the site's cream
canvas, Georgia headings and Verdana body. Plain language throughout: students, class code,
the student panel; no "at risk", no class average.

| Tab | What it is |
| --- | --- |
| **Overview** | four stat tiles (students, active this week, finished at least one, time on task this week), **Assigned work** (each row opens its drill-down), **Could use a check-in**: everyone **Quiet** or **Needs support** (AA-81; the code's `struggling` flag), each with the label(s) and a plain detail line ("Hasn't started yet", "Stopped at step 4 of 7 in …", "No activity in 6 days", "1 of 5 right on the first try"), and the class counts ("2 quiet · 1 needs support", "13 quiet · 5 need support") under the heading. A class with no students shows the three setup steps instead. |
| **Students** | one table: search, Everyone / Could use a check-in / Quiet (N) / Needs support (N) / All done, a checkbox per row; the last column shows the Quiet / Needs support labels (and All done). The student panel shows the same labels and detail line under the name. Ticking shows **Assign to these N**, which opens Assign scoped to them. CSV and the choice-level CSV (Pro). |
| **Assign** | the full catalog from the registry: each Lab Pack, then Games, then Simulations. Tap to toggle; a sticky **Save assignments (N changes)** bar. Scoped to students, class-wide items show greyed as "Whole class". |
| **Teacher guides** (since AA-261 at `/for-teachers/`: `hub.js`, rows in `hub-data.js`, clicks in `/js/guide-actions.js`; also on each lesson's page) | every guide in `plan-config.js`, one row per lesson: free guides → "Free on TPT" for everyone, or "Get the plan" for one the site hosts itself (`pdfUrl`, under `public/for-teachers/guides/`, AA-218); paid guides → "Download" on Pro (a Storage download link), or "$X on TPT" with "Included with Pro" on Free, with a Pro banner above and the TPT bundle below. |

The header carries the class switcher, the class code with **Copy**, **Print poster** (the QR
poster below) and **Show on screen** (a full-screen view of only the code and the join
address — never a student name). The student panel slides in from the right (× or Escape).

### The drill-down (free on every plan)

Pure functions in `derive.js` (`drillLesson`, `drillChallenge`, `drillGame`, `drillSim`,
`worthFiveMinutes`), tested in `tests/mission-control.test.mjs`:

- **Lessons:** the furthest step each student reached, with who stopped where (real step titles
  from `module-data.js`), and the first-try rate per scored step.
- **The Challenge:** progress in groups of seven, or, for a Challenge with registry `topics`
  (Digital Decisions, AA-176), how many students finished each topic, since topics are taken in
  any order (`topicProgress`; each student's row and panel name theirs; finished is still all 28);
  **where the class split** — the scenarios
  with the highest share of risky picks, hardest first, the real scenario text, each option
  tagged BEST / OK / RISKY by its score (3 / 1 / 0), the share who picked it, and who picked the
  risky one. "Risky", never "wrong".
- **Games:** the spread of best scores, who scored under 50%, and a one-tap **Assign [the lesson
  the game points to] to these N** (per-student extras).
- **Simulations:** steps reached (from the sim's own sessions), prediction-matched rate per step
  and whether Present mode was used (from its own `<prefix>_*` events).
- **Worth five minutes tomorrow:** one sentence from a template and real labels. No AI.

Choices come from telemetry `events` (rule **11b**: a teacher may read the events of students in
their own class, queried one uid at a time, exactly like sessions in 10b). Where events cannot
be read, lessons and the Challenge fall back to the `scenario_attempts` each student's own
records hold (rule #6); only simulation predictions need events.

### The Pro plan

- The plan lives in `artifacts/{appId}/teacher_plans/{uid}` (`plan`, `proUntil`, `grantedBy`,
  `note`): written by the Stripe webhook after a payment (see "Pro turns on automatically"
  below) and by the admin allowlist (Insider's Plan control in the user drawer, the manual
  override). A teacher reads their own. Pro = `plan == 'pro' && proUntil > now`.
- **Classes:** the free plan has one, enforced in the rules — a free teacher's class create must
  write their create-only `teacher_free_class/{uid}` marker in the same batch (`getAfter`), and
  can only do so while no marker exists. Pro creates any number.
- **Students shown:** the first `FREE_STUDENT_LIMIT` (30) by join time on the free plan. This is
  page-level by design: joining is never refused and every student's progress is recorded, so
  upgrading shows everyone at once.
- **When Pro lapses:** nothing is deleted. Extra classes stay visible and become read-only
  (rules `classWritable`: only the marker's class takes assignment writes); the free class keeps
  working.
- Limits, prices, checkout links and the guide list are in `public/mission-control/plan-config.js`.
  Since AA-34 (2026-11-29) Pro is **$49/year** (default, "best value") or **$7.17/month**, two
  prices on the one Stripe product (`PRO_PLANS`). The Pro panel has a **Yearly** / **Monthly**
  choice; **Get Pro** opens that option's Payment Link (`STRIPE_PRO_YEARLY_LINK`,
  `STRIPE_PRO_MONTHLY_LINK`) in a new tab with `prefilled_email` (the teacher's sign-in email,
  if any) and `client_reference_id` (their uid), which the Stripe webhook uses to find the
  teacher. Both links are live since 2026-11-29. An option with no link hides the button and
  says "coming soon"; with no link at all,
  Get Pro becomes "Email us to get Pro" (a mailto). Under the button: the 30-day money-back
  promise (`PRO_PROMISE`) and a **Refund policy** link to the Help article.
- **Manage billing** (Pro teachers, on the class card) opens Stripe's customer portal login link
  (`STRIPE_PORTAL_LOGIN_URL`, live since 2026-11-29), where a teacher cancels at the end of the
  paid period or switches monthly ↔ yearly (monthly → yearly is prorated and charged at once;
  yearly → monthly starts when the year ends). With it blank, it is an email to learning@.
- **Pro use** (`teacher_pro_use/{uid}`, rules #13b): Mission Control stamps the teacher's own
  Pro use (opened Mission Control, in a class beyond the free one, downloaded a Pro guide), at
  most once a day per field. The teacher can only stamp "now", never back-date or wipe. Insider's
  **Refund check** line reads it, never any student data.
- Paid guides live in Firebase Storage at `facilitator-guides/` (`storagePath` in
  `plan-config.js`), uploaded in the Firebase console. `storage.rules` lets only an active Pro
  teacher read them; Mission Control asks for a download link on click. The PDFs are not in
  `public/` and not in this repo (the repo is public). `storage.rules` is published by hand in the
  Firebase console (Storage → Rules); the CI deploy can't find the bucket. Tests still run in CI.
- On the free plan the plan chip reads "FREE · Upgrade $49/yr" and opens the Pro panel.

### Pro turns on automatically (the Stripe webhook)

`functions/` holds one 2nd-gen Cloud Function, `stripeWebhook` (Node 22), at
`https://us-central1-allgood-academy.cloudfunctions.net/stripeWebhook`. Stripe calls it; it
verifies the signature with the `STRIPE_WEBHOOK_SECRET` secret and never calls the Stripe API.

| Stripe event | What happens |
| --- | --- |
| `checkout.session.completed` (paid) | teacher by `client_reference_id`, else the Auth user with that email; `proUntil` = one year (or one calendar month for the monthly price) from max(now, current `proUntil`), `interval: 'year' \| 'month'`, `grantedBy: 'stripe'`, `note: 'Stripe <session id>'`; customer id saved in `stripe_customers` |
| `invoice.paid`, `billing_reason: subscription_cycle` | renewal: uid via `stripe_customers` (else email), extended a year or a month the same way. The first invoice of a subscription is ignored (checkout already granted that period) |
| `invoice.paid`, `billing_reason: subscription_update` (paid) | a plan switch in the customer portal: Pro runs to the latest period end on the invoice, never earlier than it was |
| `customer.subscription.deleted` | nothing: Pro runs to `proUntil` and lapses on its own |
| `charge.refunded` | full refund: takes back the period the **refunded payment** bought (a month for a monthly payment, a year for a yearly one; AA-36), never earlier than now and never below the end of a period another payment still covers; note `Refunded <charge id>`. Partial: a note only |
| anything else | 200, ignored |

- Monthly or yearly is read from the signed event alone: a price id or interval on the line
  items, else the amount before discounts ($7.17 = monthly), else yearly. The price ids are in
  `PRO_PRICES` (functions/stripe-webhook.js), mirroring `PRO_PLANS` in plan-config.js.
- Every event id is recorded in `stripe_events/{eventId}` in the same transaction as the plan
  change, so a Stripe retry changes nothing.
- **Which payment a refund gives back (AA-36).** A `charge.refunded` event carries the charge
  only, no invoice lines, and the webhook never calls Stripe. So each payment's event record
  keeps what a refund needs: `interval`, `invoice`, `paymentIntent`, `charge`, `paidAt`, and
  `periodEnd` when the payment's period starts at the payment itself (not when it is stacked
  on Pro the teacher already had). A refund finds its payment by payment intent, invoice or
  charge id, else by the same amount within a day, and records `refunds` (that payment's event
  id), `interval` and `intervalFrom` (`charge`, `payment`, `amount`, or `plan` as the last
  resort). A second event for a charge already fully refunded is `refund_already_applied`.
- A payment with no matching account (or a checkout not paid yet) goes to
  `stripe_unmatched/{eventId}` (email, amount, date, reason). Insider shows it as **Payments to
  match** on the Tools page and inside the matching teacher's Plan control.
- Rules #15: no client reads or writes `stripe_events`, `stripe_customers`, `stripe_unmatched`,
  except the admin allowlist may read `stripe_unmatched`.
- Mission Control opened with `?pro=welcome` (the Payment Link's after-payment redirect) shows
  "Payment received — turning on Pro…" and re-reads the plan every 4 s for up to 60 s.
- Tests: `npm run test:functions` (Firestore + Auth emulators, signed test payloads).
- Deploy is manual: `firebase deploy --only functions` (not in any workflow).

### Simulations are assignable

The four simulations are `type: "sim"` entries in `modules-registry.json` (id = their
`Telemetry.init({ module })`, plus `stream`, `eventPrefix`, `stepsTotal`, `simulationId`).
Class-wide they are stored in `classrooms/{code}.assignedSims`, per student in
`classroom_assignments` `.sims` — their own array, for the same reasons games got
`assignedGames` (see below): `assignedModules` feeds a fixed-step model filtered through
`MODULE_DATA`, where a simulation would sit untracked. The student dashboard's "Assigned by
[teacher]" (`/js/classroom-join.js`) reads all three arrays.

**It is no longer read-only.** Every teacher function used to be split between here and
`/dashboard/`, which also held the only place to assign a module, see a Task Force code, or
export a roster. All of that moved here, and since the identity reset (2026-11-24) so did the
rest: **this page is also Teacher sign in** (Google, or email and password for a teacher
without Google — the site nav's "Teacher sign in" points here) **and the one-time setup** (the consent notice, then creating the class). A
signed-out visitor sees "Continue with Google" and an email form (sign in, create a teacher
account, forgot password); a signed-in non-teacher sees the consent
notice and "I Agree — Continue"; an existing teacher goes straight to their class, however
they first signed in. `/dashboard/` is the student's own "My dashboard" page and asks nobody
to sign in.

## What it writes

| Target | Written by |
| --- | --- |
| `classrooms/{code}.assignedModules` | the Assign tab, class scope (rule #5 — only that classroom's own teacher) |
| `classrooms/{code}.assignedGames` | the Assign tab, class scope — see below |
| `classrooms/{code}.assignedSims` | the Assign tab, class scope (simulations) |
| `classrooms/{code}.name` | the class switcher's create and rename |
| `users/{uid}.classroomCode` (the teacher's own) | the class switcher (rule `teacherCodeOk`) |
| `teacher_free_class/{uid}` | once, with the first class (or backfilled on first load for a class that predates the plan). Moved or removed only by the server, when the class it names is deleted (AA-181) |
| `classroom_assignments/{code}_{uid}` | the Assign tab, per-student scope (rule #6c) |
| `teacher_checkins/{code}_{moduleId}`, a `messages` doc (`kind: 'checkin'`) and `classrooms/{code}.checkins` / `checkinLog` | the teacher check-in card, in one batch (rules #7c and #7); "Not now" writes only `checkins` and `checkinLog` |
| `classrooms/{code}.checkinLog`, `.assignedNewAt` | the check-in's first showing; assigning something new (MH1, AA-138) |

Nothing else. It never writes to a student's records.

### The teacher check-in (TF1, AA-123, 2026-12-19)

A small card at the top of the Class tab's **Overview** (never a pop-up; it blocks nothing) asks
**"How did [module] go with [class]?"** once per class per module, when **at least half** of the
students the module was assigned to have finished it, **or** its due date has passed, whichever comes
first. Never at the moment of assigning. One card at a time, in the order Assigned work lists them.

- **One row per check-in (MH1, AA-138, the survey standard)**, a radio group drawn as chips with the
  question as its `<legend>`: **Level** "How was the level for your class?" Too hard · About right ·
  Too easy on her first check-in ever; **Again?** "Would you assign another one?" I'd assign it again ·
  Maybe · No on every one after; **Time** "How was the length?" Too long · About right · Too short only
  once the module has 5+ Again? answers from teachers (`class_summary/{code}.checkinAgain`), and then on
  every 3rd check-in. Then **Anything else?** (optional, 500 characters, placeholder "Anything else?
  Please don't include student names.").
- **At most one a week per teacher, across all her classes**: each showing is logged on the class doc
  (`checkinLog[moduleId] = {row, shownAt, out?, at?}`); a card she hasn't answered stays (same row) for
  that week; after two "Not now" in a row none shows until she assigns something new (`assignedNewAt`).
- **Send** needs the one answer; it shows "Thanks, this goes straight to the person who builds these."
- **Not now** hides it and stores `later`; the next time it is shown the button
  then reads **Don't ask about this one again** (`never`). A read-only class (Pro lapsed) never asks.
- Mission Control records `checkin_shown` (first showing), `checkin_answered` and `checkin_dismissed`
  (`t_action`, `{row, moduleId}`), which Insider → Ops → Data health turns into a response rate.
- When to ask and what is stored: `public/mission-control/checkin.js` (pure, `tests/teacher-checkin.test.mjs`).
  Where it goes: Insider → Inbox (kind **Teacher check-ins**) and the module's **Teacher pulse**, and
  What needs attention rule 8 (`docs/insider-insights.md`). Only the admin reads a check-in; the teacher
  cannot read it back. Walk: `npm run test:checkin`.

### Per-student extras

A teacher can give **one named student** work on top of the class-wide set — the "Jamal also
gets Money as a Skill because he's stuck" case. Reached from that student's Agent Detail page,
or from the triage list's **Assign more** (which is about the one agent who finished
everything, so it opens *their* extras, not the whole class's).

**Additive, never a replacement**, and that is load-bearing. If each student's set were wholly
their own: the roster grid would lose its shared columns (every row a different shape),
`classAverage` would be averaging students who were set different work, and changing what the
class does would mean rewriting N documents instead of one. Extras keep the class set as the
spine. The picker shows class work ticked and **disabled** — removing class work from one
individual would be an *exemption*, which is a different feature with different consequences.

**Why it is not a field on the classroom document.** The obvious design is
`classrooms/{code}.assignedByStudent = { uid: [...] }`, and it is a privacy bug: rule #5 grants
`get` on a classroom document to **any signed-in user**, deliberately, so a student can
validate a code before joining — and the code is read out loud in class. Per-student
assignments there would be readable by every classmate. Hence its own collection with a narrow
read grant (the student it is about, or that classroom's teacher).

The document stores **only the delta**, never the merged set. Storing the merge would fossilise
the class assignment at the moment the extra was given, so changing what the Task Force does
next week would silently leave that student on last week's list. The merge happens at read time
in `assignmentFor()`.

**How the aggregates cope with ragged sets:**

| Reads | Which list | Why |
| --- | --- | --- |
| `buildStudent` | that student's own | an extra is real work for them and invisible to everyone else |
| `stallPoints`, `attentionList` | the **union** | self-filtering — `s.modules` only holds a student's own assignment, so nobody is judged on work that was never theirs |
| `classAverage` | the **class set** | an average is a comparison; averaging in work only some students were given compares them on different assignments |
| roster grid columns | the **class set** | shared columns are what make a roster scannable; a student with extras gets a `+N just for them` marker instead |
| CSV columns | the **union** | a module only one student has still belongs in an export |

The CSV therefore has three non-progress states, and the distinction matters to anyone reading
it as a compliance record: `not_assigned` (never given it), `assigned_no_progress_data`
(assigned, but see the limitation below), and `not_started` (given it, hasn't opened it).

### Why games are a separate field

`assignedModules` is consumed by code that assumes every id in it has a fixed step sequence:
`state.assigned` feeds `buildStudent()`, whose per-module shape is `(stepsTotal, maxStep, pct,
attemptsByStep)`, and a student's overall completion is the **mean of each assigned module's
pct**. The four standalone games have a randomized bank and no fixed sequence — which is why
`derive.js` already kept them out of `s.modules` — so a game in `assignedModules` would sit at
0% forever and drag every student's headline number down. It would not even be inert today:
`state.assigned` filters on `MODULE_DATA`, so a game id there is silently dropped.

Both are fields on the same document, so `assignedGames` costs no extra read or write.

## The Assign tab is registry-driven

Every row comes from `public/data/modules-registry.json` via `buildCatalog()` in `derive.js`.
Nothing in `index.html` or `derive.js` enumerates a module, so **adding a GoodBlock, Challenge
or game to the registry makes it assignable with no code change** — including in a Lab Pack
that does not exist yet (an unrecognised `pack` slug renders title-cased; adding it to
`PACK_NAMES` only improves the label). `retired` entries are excluded.

A game's pack is the pack of the lab in its `defaultDestination`, and the "routes to …" line
under it is every lab claiming one of its `skillTags` codes, resolved through the same shared
module the games themselves use (`public/js/skill-routing.js`).

One current limitation, pre-dating this: `module-data.js` covers the Digital Decisions and
AI Decisions labs and all four Challenges (the Real World Ready and Room to Think Challenges
since AA-143), but not the seven Real World Ready and Room to Think labs, which are assignable
but have no step-by-step data for the roster to render. Extending the generator needs its
`CASE_CHOICES.length === stepsTotal` invariant loosened — those labs have `CASE_TITLES` and
`stepsTotal` but no `CASE_CHOICES` — so it is its own change, not a side effect of this one.

Because of that gap, `assignmentFor()` returns **two** views of the same assignment: the
trackable set (`modules`, filtered through `MODULE_DATA`, which is what `buildStudent` gets)
and the full set (`allModules`). Counts, badges, the CSV and the "can't chart this yet" note
all read the *full* view. Filtering to the trackable set and stopping there is what made an
extra from another Lab Pack vanish silently — it saved, and the teacher saw nothing change,
which is indistinguishable from a failed write.

## What it reads

| Source | Used for |
| --- | --- |
| `users/{uid}` | the teacher's own `role` + `classroomCode` (the gate) |
| `classrooms/{code}` | `teacherName`, `assignedModules`, `assignedGames` |
| `classroom_members` where `classroomCode == code` | the roster's join-table half (rule #6b) |
| `users` where `classroomCode == code, role == 'student'` | the roster's legacy half (rule #4 `list`) |
| `users/{uid}/game_scores/{id}` | completion flag, `finalScore` / `percentage` (rule #6) |
| `…/game_scores/{id}/scenario_attempts/{n}` | the per-step choice drill-down (rule #6) |
| `users/{uid}/game_scores/{sessionId}` with `soe` fields | ¿Ser o estar?: item ids, `es`/`esta` picks, 0/1 matches, `pairsShown`, `pairsBoth`, `classMode` (see below) |
| `users/{uid}/module_progress/{slug}` | in-progress position — the only such signal for a lab |
| `sessions` where `uid == studentUid` | `activeMs` (time on task), most accurate `maxStep`, simulation progress |
| `events` where `uid == studentUid` | the drill-down's choices and simulation predictions (rule 11b) |
| `classrooms` where `teacherUid == uid` | the class switcher (rule #5's list grant) |
| `teacher_plans/{uid}` | the plan (rule #13), re-read every 4 s for a minute after `?pro=welcome` |

Three of those overlap on purpose, because each holds something the others do not, and a
module's progress takes the **highest** step any of them can prove. `game_scores` alone would
show a mid-lab student as "not started": a lab writes that document only on completion.

## Two things that are easy to get wrong

**`scenarioIndex` is not one convention.** The Challenge writes it **1-based**; every lab
writes it **0-based** (it is the same `pageIndex` `markReady()` takes). `module-data.js`
records this per module as `indexBase`, and `attemptsByStep()` normalises it. Get it wrong and
every choice in the drill-down shifts by one row — still plausible-looking, and wrong.

**`highestUnlocked` is not a step count.** It is a 0-indexed page number: `0` means Case 1 is
merely open. The step a teacher reads is one higher.

**Rule #4's `list` and `get` cannot share a condition.** On a `list` the rule is matched
against the *collection*, so the trailing `{userId}` wildcard is unbound — null — and a
condition taking it raises a null-value error before returning any verdict (`userId is string`
errors on null too). That denied `list` for every teacher and took the whole page down with a
permission error, including for a brand-new teacher with an empty classroom. The `list` grant
is therefore written against `resource.data` (which *is* populated per returned document on a
list) while `get` keeps the wildcard. Two consequences to know before editing it: the roster
query must filter on **both** `role == 'student'` and the classroom code or it returns a
document the rule denies and the whole query fails; and document access stays O(1) rather than
O(students) because every returned document resolves the same classroom path.

**Per-step timing is an approximation and is labelled as one.** Telemetry records `activeMs`
per visit but never a per-step duration, so a step's time is the gap between consecutive graded
answers — reported only when both ends fall inside one visit and the gap is under
`STEP_GAP_CEILING_MS`, and omitted entirely otherwise. The UI says "between answers, within one
visit", never "time on task".

**A class-wide weakest skill needs enough players.** `WEAK_SKILL_MIN_PLAYERS` (5) different
students must have played a game before the strip states its weakest skill; below that it says
so. The count is of *students*, not sessions, and accuracy is pooled rather than averaged per
student.

## Choice text is generated, never hand-copied

`public/mission-control/module-data.js` is produced by
`node scripts/build-mission-control-data.js` from the modules themselves — `SCENARIO_DATA` in
each of the four Challenges (Digital Decisions, AI Decisions, Real World Ready, Room to Think),
and `CASE_TITLES` / `CASE_CHOICES` in each lab it covers.

Re-run it after touching any of those arrays. `node scripts/check-modules.js` fails if the
generated file has drifted, because the failure mode is silent: a reworded option leaves the
dashboard confidently attributing a sentence to a student that nobody was ever shown.

## Tests

    node --test tests/mission-control.test.mjs   # the shaping layer (public/mission-control/derive.js)
    ./scripts/run-rules-tests.sh                 # includes the ROSTER LIST + MISSION CONTROL blocks

The rules suite runs in CI on **every pull request and every push to main, with no path
filter**, plus a weekly cron. That breadth is deliberate and was bought the hard way: the
workflow used to run only on pushes to `main` touching `firestore.rules` or `firebase.json`,
and the roster-list denial above reached production through all three of the gaps that leaves —
a client change issuing a query the rules never allowed, a dependency change moving the rules
engine itself, and drift with no commit behind it at all. `firebase-tools` is exact-pinned in
`devDependencies` for the same reason: the rules engine lives in the emulator JAR that CLI
downloads, so an unpinned CLI meant an unpinned verdict. `scripts/run-rules-tests.sh` asserts
the JAR version rather than assuming it, and fails loudly if it drifts.

Deploy is still main-only, but it is no longer path-filtered: `firebase deploy --only
firestore:rules` is idempotent and takes seconds, so a redundant deploy costs nothing, while a
rules change that silently does *not* deploy is the expensive failure — and a path filter is
exactly how you get one.

The shaping layer lives in `derive.js` rather than inside `index.html` specifically so it can
be tested: the mistakes that matter here are arithmetic, and none of them are visible by
looking at the page.

## Printing the Task Force code

The Roster tab's "Print for the wall" is a real print path, not `window.print()` on a dark
dashboard. The `@media print` block hides the whole app and emits a single page — the class
name, the code at 96pt, and how to join — forced to black on white, because a printer will not
reliably paint the dark theme's background and a light-on-dark design otherwise prints as white
on white.

The poster's instruction is **"Go to allgoodacademy.com/join and type this code."** — and
nothing else, because it has to match what actually happens. `/join/` (`public/join/index.html`)
is a permanent address: it is on classroom walls and in the TPT facilitation guide, so it must
never move. Under the code the poster prints a QR code for `/join/?c=CODE` (the join page with
the code pre-filled), drawn by `public/assets/js/qrcode-generator.js`, vendored locally so the
poster adds no third-party script host. If the generator fails to load the QR is simply left
off; the address and the code are enough on their own.

Before 2026-09-29 the poster told students to "start any lesson and enter this code when it
asks for a Task Force". No lesson ever asked, so a class following it played a whole period
and the roster stayed empty (UAT 2026-09-27). Joining now lives in one shared module,
`public/js/classroom-join.js`, used by `/join/` and by the dashboard's Profile join box.

## Time on task came from a rules grant (deployed)

`activeMs` exists only on a telemetry `session` document, and rule #10 opens `sessions` to the
admin allowlist only. So `firestore.rules` gained a **10b** grant (2026-11-28, #114) letting a
teacher read the sessions of students in a classroom they demonstrably own: the same pivot as
#4/#6, read-only, covered by `tests/firestore-rules.test.mjs` ("MISSION CONTROL — a teacher
reads their own students' telemetry sessions").

**It is deployed.** The rules workflow (`firebase-firestore-rules.yml`) deploys the whole rules
file on every push to `main`, with no path filter, and its `deploy_rules` job succeeded on the
latest `main` push checked (2026-12-09). Before that, the dashboard degraded rather than broke,
and the fallback is still there: the first denied read flips `state.sessionsReadable`,
time-on-task reads "—", and every other figure, which comes from the student's own records,
is complete and correct.

The page queries sessions **one uid at a time**, and that is load-bearing. Rules allow at most
10 document access calls per query, cached per distinct path within a request; pinned to a
single uid every returned document resolves the same two paths. A classroom-wide query would
need a fresh user lookup per document and would begin failing once a classroom passed a
handful of students.

## Teacher email choices (2026-11-25)

- **Product updates (opt-in).** `users/{uid}.productUpdates = { optedIn, source: 'setup'|'settings', updatedAt }`, written by the teacher only (`AuthCore.setProductUpdates`). Offered unchecked on the setup screen and as a toggle at the bottom of Mission Control. No field means "not asked yet", which is **not** opted in. Privacy policy, "How we use it" describes it.
- **Counting teachers.** `scripts/report-teacher-accounts.js` (or Actions → "Teacher accounts report") is read-only and prints counts only; per-account detail goes to the gitignored `reports/` folder. The same workflow's second step, `scripts/report-teacher-funnel.js`, breaks down who Insider's teacher funnel counts as a teacher (counts only; the rule is `isTeacherAccount` in `functions/rollups.js`).
- **Refunds.** A full Stripe refund takes back only the time the refunded payment bought: `proUntil` goes back one year for a yearly payment and one month for a monthly one, whatever plan the teacher is on today (AA-36), never earlier than now. A Founding Teacher who paid and was refunded keeps their free months; a teacher who switched monthly → yearly and is refunded an old monthly charge keeps the year.

## Reports opens with Skills (AA-130, SK1, 2026-12-19)

Above the Reports tabs, when the class has any assigned lab whose registry row tags its steps
with skills (`items`; Digital Decisions today), a **Skills** card answers "What do I reteach,
and to whom?": **Reteach first** (the weakest skill with 5+ students, when under 70%, with the
Case where the class's first-try share is lowest, **Open that report** and **Who needs it**),
then a row per skill, weakest first ("Not enough yet" under 5 students, last), then **By
student** (collapsed). Numbers come from `derive.js` `skillSplits()`, built on
`gradedFirstPass()`, which the per-question list (`drillLesson`) uses too, so a single-item
Case shows the same share in both. Nothing new is collected. Views: `mc:reports:skills` while
the card shows; actions `skills_open_report` (`itemId`) and `skills_who_needs_it`. Rules and
how to tag a new build: `docs/skills.md`; fields: `docs/data-dictionary.md` §11.

## Reports by kind of work, and Español (2026-11-27)

**Reports** has one tab per kind of work: Lessons, Challenges, Games, Simulations, Español.
Each lists that kind's assigned items (Español also lists a story the class played without
it being assigned, or presented) and opens the same drill-down as before. The last tab is
remembered per teacher in `localStorage` (`mc_reports_tab_<uid>`).

**The Español report** (`espanol-report.js`, pure, unit-tested) shows first tries per Puerta:
- Prompts, options, right answers and grammar labels come from
  `public/espanol/<story>/report.json`. A new story adds that file; `check:modules` fails if a
  scored Puerta has no entry.
- A student's first try is their earliest `choice` event per Puerta (`category: 'gate'`).
  Puertas with several blanks send each blank's pick in `meta.picks`, so a replay never
  overwrites it. Where events can't be read it falls back to the session summary and
  `module_progress`.
- Under five students who answered, counts are shown, not percentages.
- Wording rule: "picked" and "right answer". Never score, grade, wrong or at risk. A unit
  test reads the template and fails on those words.

**Presentar en clase** (`/js/story-presentar.js`, `?mode=presentar&class=<code>`) is the same
story page driven as slides with a class vote. Saving the recap writes one document to
`classrooms/{code}/presented_sessions/{id}` (rule 6d: the class's own teacher creates and
reads; no updates): `story`, `createdAt`, `puertas` (per row: `mode` quick or exact,
`counts`, `shares`, the `pick` played), `forks`, and `checks` when the flag is on. No student
is in it. Quick votes are approximate shares and are labelled that way.

**Embarque → Aduana** (`/js/espanol-checks.js`) is behind `ESPANOL_CHECKS_ON` in
`/js/site-config.js`. The founder reviewed the item bank (`public/espanol/<story>/checks.json`)
on 2026-11-27 and set `PRODUCTION_ESPANOL_CHECKS = true`, so it is on for all students in
production as well as on staging, preview channels and localhost. If that switch is set back to
false, production goes dark again. With the flag off nothing is loaded or shown: no Embarque, no Aduana, no growth view,
no rubric.
- Stored on the student's own `module_progress/{story}.checks`: `form` (the Embarque form;
  Aduana is the other), `emb` and `adu` (0 or 1 per skill slot), `embDone`, `aduDone`.
- Form order: even or odd from the student's anonymous uid, so it is stable on reload.
- The growth view counts only students who did both checks.
- Postcard rubric taps: `classrooms/{code}/rubric_scores/{uid}_{story}` (rule 6e: the class's
  own teacher reads and writes; students cannot read them). Only the taps are stored. There
  is no text box for the postcard anywhere.

**One Present mode (AA-60 VS2).** The four stories and ¿Ser o estar? show a "Present mode"
button to a signed-in teacher account and to nobody else. It is off unless the link asks
(`?mode=presentar`, with `&class=<code>` from the dashboards, or `#present`; ¿Ser o estar? also
still takes `?clase=1`) or that teacher left it on last time on this device (localStorage
`ag-present`, `/js/present-mode.js`). `?mode=solo` always plays solo. Opening a story from the
/espanol/ hub no longer turns it on. Pressing the button in a story reloads it in the other mode
and keeps `&class=`; it asks first only when class votes have not been saved.

**Presentar is teachers only.** `?mode=presentar` on its own turns nothing on.
`/js/story-tracking.js` checks that the signed-in user is not anonymous and that their own
profile says `role: 'teacher'` (`StoryTrack.presentar`, a promise). For anyone else, or when
the profile can't be read, the parameter is ignored and the story runs normally and is
tracked. So a student can't add it to skip progress or completion records.

**Admin preview of the checks in production.** While `ESPANOL_CHECKS_ON` is off, an account
on the admin list (the two addresses `firestore.rules` and Insider use, verified email) can
add `?checks=preview` to a story or to `/dashboard/` to see Embarque / Aduana, the growth
view and the rubric. Both are needed: the parameter does nothing for anyone else, and an
admin without it sees what everyone sees. Unit tests cover who gets it and keep the three
admin lists the same.

**Verifying locally.** Staging cannot create anonymous sessions (the API key's referrer
list), so student saves are verified in the emulators: `firebase emulators:start --only
auth,firestore,storage --project allgood-academy`, then `node scripts/uat/seed-emulator.mjs`
(the `uat-es@example.com` teacher has a 22-student El Mundial class and a 3-student one).

## ¿Ser o estar? report (AA-66, 2026-12-09)

Reports → Games → **¿Ser o estar?** has its own drill-down (`drillSoe` in `derive.js`,
`drillSoeHtml` in `teacher.js`).
- **Where the data comes from.** A finished game sends `summary.soe` = `{ v, items, picks,
  matched, pairsShown, pairsBoth, classMode }` on its session, and a signed-in class member
  also writes `users/{uid}/game_scores/{sessionId}` with the same fields (no name, nothing
  typed). `soeSessionsFromScores` turns those docs into sessions and drops any whose
  `sessionId` the session list already has, so one game is never counted twice.
- **Each student:** Plays, Best (of 10), **Both meanings** (the most pairs, of the 3 a game
  shows, where the student matched both halves in one game: the mean dog *and* the sick dog),
  Last played.
- **Reteach this one:** one line, only once `SOE_RETEACH_MIN_PLAYERS` (5) students played.
  It names the sentence with the lowest first-try match (each student's first answer to it;
  at least `SOE_RETEACH_MIN_ANSWERS` answers), what it means, and the other sentence most of
  the rest said. The "both work" casa round is never named.
- Wording rule as the rest: "match", "picked", never score or wrong.
- The sentence text, meanings and pictures come from `public/espanol/ser-o-estar/items.json`
  (fetched once per teacher session), so they are not copied into Mission Control.
