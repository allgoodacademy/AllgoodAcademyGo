# GoodBlock Site-Integration Checklist

This is the "hook it into the live site correctly" companion to the `goodblock-builder-v1`
skill, which covers the creative side (interview → storyboard → chassis implementation) but
stops once a GoodBlock's content is built. Everything below is the separate list of wiring
steps that make a finished GoodBlock actually work in production — identity, progress,
navigation, completion tracking. Every item here was either learned or *broken* shipping
Social Intelligence, the first real GoodBlock. Update this file the same way
`technical-chassis.md` gets updated: when a new GoodBlock's integration reveals a new gotcha,
add it here so the next one doesn't repeat it.

## Identity

Students never sign in (identity reset, 2026-11-23). Nothing is asked before a lesson and
there is no startup / power-up screen: the content is the first thing on the page.

- [ ] Loads the shared modules before any inline module script:
  `<script type="module" src="/js/auth-core.js"></script>`, then `telemetry.js`.
  There is no identity gate to load — `identity-gate.js` is deleted, and
  `check:invariants` fails a page that references it.
- [ ] Starts the student's session on load, with nothing in front of it:
  ```js
  if (window.AuthCore) window.AuthCore.startSession();
  ```
  Guarded, because a classic script's `DOMContentLoaded` handler must not die if the
  Firebase SDK was blocked — the lesson still plays, it just can't save.
- [ ] No save offer, no "Save my progress", no end-of-module sign-in. Progress saves itself
  to the anonymous session (`AuthCore.saveModuleProgress`); a student who wants their work
  to reach a teacher joins at `/join/` with a class code and a nickname.
- [ ] The header has no sign-in button. Where older modules had one, there is a "My
  progress" link to `/dashboard/` instead.

## The top of the page

Every lesson has the same two rows on top. You don't design either one.

**Row 1: the site menu** (`nav/app-bar.js`). The same on every page. A lesson adds nothing to it and changes nothing about it.

- [ ] The page is in `nav/nav.js` `PAGES` with `activity: true`, its first thing in `<body>` is the pair of `GENERATED NAV`
  markers, and `npm run build:nav` has written the menu in. Its tab comes from the lesson's registry row.
- [ ] It is on screen on **every screen, first to last** (`CONTRIBUTING.md`). Only Present mode, a class board and a live seat put it away.
- [ ] No second menu, no logo and no Home link of your own near the top. No CSS of yours names an `.ab-` class.

**Row 2: the lesson's own row** (`nav/lesson-bar.js`). In this order: the lesson's name, where you are ("Case 2 / 7", with a
line along the bottom), then **Sound**, **Present** and **Jump to**. 62px high, 58px on a phone, right under row 1.

- [ ] Put `row: { name: '…', step: 'Case', sound: true, present: true, jump: true }` on the page's line in `PAGES`, put
  `<!-- BEGIN GENERATED LESSON ROW -->` and `<!-- END GENERATED LESSON ROW -->` straight after the menu's markers, and run
  `npm run build:nav`. The lesson then talks to it with `LessonBar.progress()`, `.sound()`, `.present()` and `.jump()` (the
  top of `nav/lesson-bar.js` shows each call). Present is for a signed-in teacher only (`/js/present-mode.js` says when).
- [ ] **A lesson may choose:** its name, the word for a step, which of the three buttons it has, and `accent`, the row's
  color (white words on it at 4.5 to 1 or better).
- [ ] **A lesson may not change:** the order, the height, the place, the fonts, or add another button. Restart, a map of
  levels, settings: put those in the lesson.
- [ ] Older lessons have rows of their own, listed in `tests/page-top.test.mjs` `OWN_ROW`. Don't copy one, and don't add
  to that list: it only gets shorter.

**Under both rows**

- [ ] Bars of your own sit at `top: var(--site-h, 0px)` (the menu's height, 0 while it's put away) plus row 2's height; a
  full-height screen is `calc(100dvh - var(--site-h, 0px))` less row 2; a scroll to the top of a step leaves room for both.
- [ ] Nothing is cut off under them at 1366x650, 1024x768, 1000x560 and 390x844.
- [ ] Home, pressed in the middle of the lesson, goes to `/`, and coming back lands in the same place.
- [ ] `node --test tests/page-top.test.mjs` and `NAV_ONLY=<folder> npm run test:nav-walk` pass. If the walk's student can't
  play your page by tapping, teach `tests/helpers/nav-walk.mjs` the new control; don't add the page to `CANNOT_PLAY`.

## Registry registration

- [ ] Add an entry to **`public/data/modules-registry.json`** (`id`, `name`, `type`, `pack`,
  `url`, `gameNames`, `skillTags`, `status`, and for a lab a `hub` block with its icon,
  accent and card copy). This is the single list: the dashboard, all three Lab Pack hubs,
  `/js/skill-routing.js` and `scripts/check-modules.js` all read it. Until 2026-09-13 the
  dashboard's `MODULE_REGISTRY` was a hand-maintained array here and four live games
  appeared in no list at all — that is the failure this file replaced.
- [ ] A Challenge counts as done only at its score threshold: give its registry entry a
  `badgeThreshold`. The dashboard reads it from there (the old `MODULE_COMPLETION` map in
  the dashboard is gone), and `check-modules.js` fails a Challenge without one, or one whose
  threshold differs from its page's `BADGE_THRESHOLD`.
- [ ] `url` uses a **trailing-slash directory path** (`/jsh/lab-pack/goodblock-name/`), never
  a literal `.../index.html`. Firebase Hosting serves the same file either way, but the
  literal form shows an ugly URL in the address bar — this exact bug shipped once
  (`/jsh/digital-decisions-lab/social-intelligence/index.html`) and had to be fixed across
  four separate hardcoded links pointing at the same page.
- [ ] If launched directly from the main dashboard (not just the Lab Pack hub), confirm the
  launch uses same-tab navigation. The old dashboard's `window.launchCourse()` once used
  `window.open(..., '_blank')`, and every new-tab launch bug traced back to that one line;
  the Showcase (`public/dashboard/showcase.js`) links each card to its registry `url` in the
  same tab. Don't reintroduce a new-tab launch.

## Lab Pack hub wiring

- [ ] **Nothing to do by hand.** Each hub renders its live cards and its "Jump to a Lab"
  entries from the registry filtered by `pack`, so a correct registry entry with a `hub`
  block puts the module on the right hub, in both places, automatically. The two separate
  hardcoded lists per hub are gone — they were how a hub came to disagree with the
  dashboard about what was live.
- [ ] Remove the module's "Coming Soon" placeholder from the hub, if it had one. A
  placeholder is still hand-written markup, and `check-modules.js` fails when a live lab
  still has one.
- [ ] `url` uses the trailing-slash form (see above) — the registry validates this.
- [ ] The GoodBlock's own "back to hub" button/link (`returnToLabPack()` or equivalent) also
  uses the trailing-slash form.

## Progress save/restore

A GoodBlock that doesn't do this **restarts a student from Case 1 every time they leave and
come back** — this shipped as a real gap in Social Intelligence's first version, not caught
until a user reported it after cases were already live.

- [ ] On sign-in (`onAuthStateChanged`), call `window.AuthCore.loadModuleProgress('<slug>')`
  and, if it returns data, apply it via a `window.restoreModuleProgress(data)` function that
  rehydrates in-memory state and re-renders (unlock overlays, progress bar/header, any
  "ready" completion prompts).
- [ ] Call `window.AuthCore.saveModuleProgress('<slug>', {...})` at every real progress
  checkpoint (each case/scenario advance) — not just once at the very end. Include whatever
  state is cheap and meaningful to restore (an unlocked-through index, a completion map,
  small callback-relevant flags); it does not need to capture every UI pixel.
- [ ] The "Restart Lab" control (if one exists) also calls `saveModuleProgress` with the
  reset shape — otherwise a restart springs back to the old progress on the next reload.
- [ ] `<slug>` is unique across all modules (it's the Firestore doc ID under
  `module_progress/`) and matches what completion-writing code uses, so a future read/write
  is unambiguous.

- [ ] **No guessable answer patterns** (William's rule, Privacy & Security v2 storyboard
  v1.2, applies to every GoodBlock). Where a Case has a run of questions or a set of choices,
  shuffle the order once per playthrough with the Digital Decisions Challenge's `shuffled()`
  deal, reject the patterns a student could game (a strict a/b alternation, three of a kind
  in a row, every right answer in one column), and keep ordered scales, an "About the same"
  anchor, warm-ups and labeled buttons (Legit/Scam, Allow/Deny) fixed. **Save the deal in
  module_progress** so a reload or resume never reshuffles mid-Case, and **log each answer by
  its canonical index (tied to its `data-v`), never its on-screen position**, or Mission Control
  shows teachers the wrong words. Reference: `newDeal()` / `COMMIT` in
  `public/jsh/digital-decisions-lab/privacy-security/index.html`.
- [ ] Rebuilding a lab in place whose old answers may be real student data: keep the old
  `CASE_TITLES_V1` / `CASE_CHOICES_V1` beside a `const LAB_VERSION = N;` and send
  `labVersion` with every commit. `scripts/build-mission-control-data.js` emits them as
  `versions`, and Mission Control reads an older attempt in its own words (Privacy &
  Security v2, AA-38).

## Completion tracking

- [ ] Completion write uses the same `game_scores` doc shape as every other module
  (`gameName`, plus either a numeric score or `completed: true`, `lastUpdated`, `user`).
- [ ] `gameName` here matches an entry in `MODULE_REGISTRY`'s `gameNames` array, and
  `isComplete` checks whatever field this GoodBlock actually writes (a flag vs. a score
  threshold) — these three things silently drift out of sync if written in different
  sessions without cross-checking.
- [ ] **`logModuleCompletion()` fires on *reaching* the final Case, from the final-Case
  branch of `advanceFromPage()` — never from inside `finalizeCaseRating()`.** The rating is
  optional feedback; it must never decide whether the roster write happens. Five of the
  first seven GoodBlocks got this wrong, and the `Skip — show me the badge` button made it
  worse: it goes straight to `revealCompletion()`, so it awarded a badge for a run the
  teacher never saw as finished. Copy the shape from
  `public/jsh/digital-decisions-lab/social-intelligence/index.html`.
- [ ] Completion is written **exactly once** — adding it to `advanceFromPage()` without
  removing it from `finalizeCaseRating()` double-writes for every student who does rate.

## No way to write to us (AA-193, 2026-12-24)

- [ ] **No message button, comment box or text field that reaches us**, on any lesson, game,
  simulation or story. Don't load `/js/message-hq.js` (Comms is the teacher's side of the
  dashboard only). `check:modules` and `check:invariants` (`[no-student-messages]`) fail a page
  that does, and `firestore.rules` #7 and #8 refuse a student's message or rating comment.
- [ ] The rating is stars only (`docs/ratings.md`).

## Firestore rules

- [ ] If this GoodBlock writes to a new top-level collection (rare — `game_scores`,
  `course_feedback`, and the per-uid `module_progress` subcollection already cover most
  needs), add a rule for it in `firestore.rules` and confirm the deploy actually reached
  production: check the `Deploy Firestore Rules` GitHub Actions run succeeded. That
  pipeline's first run failed with a 403 on the Rules API (service account lacked
  permission); the permission was fixed and the re-run on 2026-09-06 released the rules
  (including the telemetry `sessions` / `events` rules) successfully. If it ever fails
  again, the fallback is to manually paste `firestore.rules` into Firebase Console →
  Firestore Database → Rules and publish it directly, since CI failing silently here means
  the rule is simply never live.

## Chrome sizing & mobile viewport

The header/footer chassis every module shares used to be two 60px strips, and on phones the
footer (which holds nothing but a copyright line in the Jodi's Schoolhouse labs) sat
mid-screen with a dead band under it. Root cause: `<body>` carries Tailwind's
`min-h-screen overflow-y-auto`, and on iOS `100vh` is the toolbar-collapsed height, so the
document could scroll by the toolbar height and push the header off the top. The fix
shipped across all five live modules at once. A new GoodBlock should copy the chassis from
one of the three labs (Social Intelligence, Privacy & Security, Digital Citizenship), not
from an older reference, and check:

- [ ] `.navbar-content` is `flex: 0 0 48px; position: relative` and `.footer-content` is
  `flex: 0 0 36px` (labs, copyright-only footer) or `52px` (challenges, whose footer carries
  the Back / Next buttons). Don't go back to 60px. The Lab Pack hub and the main dashboard
  keep their own 60px headers on purpose - they scroll normally and aren't on this chassis.
- [ ] `#flex-progress-bar` lives **inside the `<header>`** as its first child, pinned to the
  bottom edge (`position: absolute; bottom: 0`), not in the footer. That's what lets the
  footer be hidden on phones without losing the bar. The JS that sets `#flex-progress-fill`'s
  width is unchanged.
- [ ] Phone block, labs (`@media (max-width: 767px)`): size to the initial containing block
  and make the document unscrollable (`html { height: 100%; overflow: hidden }`, `body {
  height: 100%; min-height: 0 !important; overflow: hidden !important }`, `.app-shell {
  height: 100% }`), hide the footer (`footer.footer-content { display: none !important }`),
  and keep the header at `.navbar-content { flex: 0 0 auto; min-height: 52px; padding-top:
  env(safe-area-inset-top) }`. **Do not use `position: fixed` on html/body in the labs**: it
  was tried and Safari stopped delivering taps to the Message HQ button. The copyright line
  is therefore not rendered on phones in the labs; the challenges already hid theirs below
  `sm`, so this is parity.
- [ ] Phone block, challenges (`@media (max-width: 768px)`): same pinned document (DDC and
  Jolene's had it first), `header.navbar-content { flex: 0 0 auto; min-height: 48px;
  padding-top: max(env(safe-area-inset-top), 4px); padding-bottom: 4px }`. DDC hides its
  footer (its mobile HUD pill supplies Next); Jolene's keeps it because Back / Next live
  there. Apply the safe-area inset **once**, on the header rule - not also as a
  `pt-[env(...)]` class on the inner div, and never with a fixed `flex-basis` that would
  make the padded header overflow instead of grow.
- [ ] Never put a control (Next, Back, submit) in the footer of a lab - on phones it's gone.
  In-page continue prompts are the pattern.
- [ ] After any chassis edit, confirm on a real phone that the header stays put when the
  browser toolbar collapses/expands, and that the page cannot be rubber-band scrolled to
  reveal background under the shell.

## Assets & icons

- [ ] Reuse Jodi's mood SVGs from `public/assets/jodi/*.svg` by URL — don't re-embed them
  inline in a new GoodBlock file.
  The set (see [brand-locker.md](brand-locker.md) → Jodi for when to use each):
  - Expressions: `jodi-neutral`, `jodi-happy`, `jodi-concerned`, `jodi-thinking`,
    `jodi-surprised`, `jodi-proud`, `jodi-encouraging`, `jodi-listening`
  - Talking mouths (swap with neutral while her bubble types): `jodi-talk-ah`,
    `jodi-talk-ee`, `jodi-talk-oo`
  - Round avatar (nav, dashboards, bubble icons; down to 32px): `jodi-avatar`
- [ ] Reuse the recurring cast from `public/assets/cast/*.svg` by URL (added 2026-11-29 for
  Social Intelligence v2; see [brand-locker.md](brand-locker.md) → Recurring cast): Marcus,
  Sarah and Jordan, each as `<name>-v1`, `<name>-happy-v1`, `<name>-upset-v1`,
  `<name>-worried-v1`; and "You" (never a face) as `you-name-tent-v1` (crew card) and
  `you-name-tent-chat-v1` (chat avatar). These are cached for a year: a redrawn file gets a
  new name (`-v2`), never an overwrite.
- [ ] Verify every new Lucide icon name via web search ("lucide icons `[name]`") before
  using it — a wrong or renamed icon fails silently (no error, just missing icon), and this
  has happened more than once.
- [ ] `data-lucide` is only safe for markup **present at page load**. Anything injected into
  the DOM *after* load (a dynamically-rendered checkmark, a badge added on the fly) should be
  hand-drawn inline SVG instead — Privacy & Security shipped checkboxes that rendered as
  empty boxes on a real device this way, with static checks finding nothing wrong. Relatedly,
  `createIcons()` replaces an `<i data-lucide>` with a rendered `<svg>`, so mutating
  `data-lucide` on that element later doesn't reliably re-render it — rewrite the container's
  `innerHTML` instead if an icon must change after load. Keep the retry ladder
  (100/400/1000/2000ms `createIcons()` calls after `DOMContentLoaded`) regardless — it's cheap
  insurance against an unrelated CDN load-timing race.

## Publishing a module: every list that has to change together

Shipping one GoodBlock is mostly one edit now — the registry — plus the few lists that
still live elsewhere. Update them in one pass and run `node scripts/check-modules.js` (also
run by the `Module registry check` GitHub Actions workflow on every push and pull request)
before calling it done:

- [ ] `public/data/modules-registry.json` — the module's entry. Dashboard cards, both hub
  surfaces, Insider's course lists and skill-based routing all follow from it. Each pack's
  planned labs are listed in `PACKS[<pack>].planned` in `scripts/check-modules.js` (they
  used to be `LAB_PACK_PLANNED` / `RWR_PACK_PLANNED` / `RTT_PACK_PLANNED` on the old
  dashboard): when a lab that was only planned ships, its name is already there; when a
  brand-new lab is planned, add it there. `check-modules.js` fails a live lab missing from it.
- [ ] Insider needs nothing by hand: it builds `COURSES` (and `SIMS`, `ESPANOL`, `GAMES`) from
  the registry at load (`public/insider/registry.js`, since 2026-11-28). `check-modules.js`
  fails if it stops doing so, and `stepsTotal` must equal the module's own
  `Telemetry.init({ stepsTotal })` call.
- [ ] Any "Coming Soon" placeholder for the module on its pack hub — still hand-written
  markup, and the one hub thing a shipping lab has to remove.
- [ ] A row in `docs/data-dictionary.md` for every new `Telemetry.track('…')` event name the
  module emits (`check-invariants.js` `[dictionary]` fails without one).
- [ ] The completion badge's "N scenarios" figure must equal the count of that module's
  category in its pack's Challenge `SCENARIO_DATA` (`scripts/check-modules.js` counts it).
  Privacy & Security once shipped "9" against a real count of 8 — an inferred number that
  no structural check could catch until this one existed.
- [ ] "Steps per module" table in `docs/insider-analytics.md`.

Why not one manifest: the three code consumers need different fields (completion
predicates, step counts, card icons and copy), Insider and the dashboard already disagree
on Jolene's completion rule on purpose, and the hub cards are static HTML with per-lab
accent colours. Merging them into one runtime-loaded file would mean rendering the hub
from JS and reconciling those predicates, which is more risk than the duplication costs.
The check script is the compromise: the lists stay where they are, but cannot silently
disagree.

## Before calling a GoodBlock's integration done

- [ ] Open it in a fresh browser profile (never visited before) — confirm the lesson is
  playable on the first tap, with no screen, question or prompt in front of it.
- [ ] Reach partway through, then simulate a return visit (reload after re-establishing the
  session) — confirm progress actually restores instead of restarting from the top.
- [ ] Confirm every launch point (dashboard card, hub card, hub menu entry) opens in the
  same tab and lands on a clean trailing-slash URL.
- [ ] `node --check` every inline `<script>` block after structural edits.

---

## `npm run check:invariants` must pass

**This is not optional and it is not advisory.** GoodBlock #8 does not ship with this
failing.

```
npm run check:invariants
```

It asserts the behaviours that have silently regressed in this repo before, and it is
wired into CI (`.github/workflows/invariants-check.yml`) on pushes to `main` and
`claude/**`, and on every pull request. Each check exists because the thing it checks
actually broke in production once:

| Check | What it will fail you for |
|---|---|
| `[completion]` | Coupling the completion write to the optional star rating, or leaving the `Skip` path with no completion write at all. See the Completion tracking section above. |
| `[ga4]` | Loading the GA4 library on any surface a student (always anonymous) can reach. COPPA, not preference. |
| `[cdn]` | Pulling layout or icons from `unpkg` / `cdn.tailwindcss.com`. School firewalls block both; bundle locally. |
| `[standards]` | Adding a GoodBlock to a marketing standards table with no coverage map behind it, or with one that is DRAFT, unsigned, or has no readable Status line. |
| `[no-gate]` | Bringing back anything in front of content: `identity-gate.js`, `window.AuthGate`, a `#startup-screen`, a `/dashboard/?signin=1` link, or a student sign-up / Recruit Code claim path in `auth-core.js`. |

**When you ship GoodBlock #8, two lists need it added, not one:**

1. `GOODBLOCKS` in `scripts/check-invariants.js` — otherwise the new module is simply not
   checked, and the suite passes by not looking.
2. A row in a coverage map under `docs/goodblocks/`, if the GoodBlock is named in the
   For Teachers standards table — with Case-level evidence, written from the lesson
   content upward rather than from the competency down.

**If a check fires and you believe it is wrong, fix the check — do not weaken it.** A
check that has been loosened to go green is worse than no check, because it still reads
as coverage. The `[standards]` check was strengthened on 2026-09-11 for exactly this
reason: it had been treating "not marked DRAFT" as "signed off," which would have
reported a marketing claim as backed by a document nobody had reviewed.

**One violation is expected to stand for now**: `[standards] awaiting sign-off`. The two
coverage maps are written and evidenced but need a human reviewer — Instructional Design
and Curriculum & Learning Science — to sign them. That is not closable in code and is not
yours to close by editing the Status line yourself.
