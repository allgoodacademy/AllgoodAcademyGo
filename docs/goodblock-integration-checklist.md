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
  `<script type="module" src="/js/auth-core.js"></script>`, then `telemetry.js` and
  `message-hq.js`. There is no identity gate to load — `identity-gate.js` is deleted, and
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

## Registry registration

- [ ] Add an entry to **`public/data/modules-registry.json`** (`id`, `name`, `type`, `pack`,
  `url`, `gameNames`, `skillTags`, `status`, and for a lab a `hub` block with its icon,
  accent and card copy). This is the single list: the dashboard, all three Lab Pack hubs,
  `/js/skill-routing.js` and `scripts/check-modules.js` all read it. Until 2026-09-13 the
  dashboard's `MODULE_REGISTRY` was a hand-maintained array here and four live games
  appeared in no list at all — that is the failure this file replaced.
- [ ] If the module needs a completion rule other than `completed === true` (a Challenge
  with a score threshold), add the predicate to `MODULE_COMPLETION` in
  `public/dashboard/index.html`, keyed by the registry id. JSON cannot hold a function, so
  that map is the one thing that stays in code; `check-modules.js` asserts its threshold
  matches the registry's `badgeThreshold`.
- [ ] `url` uses a **trailing-slash directory path** (`/jsh/lab-pack/goodblock-name/`), never
  a literal `.../index.html`. Firebase Hosting serves the same file either way, but the
  literal form shows an ugly URL in the address bar — this exact bug shipped once
  (`/jsh/digital-decisions-lab/social-intelligence/index.html`) and had to be fixed across
  four separate hardcoded links pointing at the same page.
- [ ] If launched directly from the main dashboard (not just the Lab Pack hub), confirm the
  launch uses same-tab navigation. `window.launchCourse()`'s fallback path (for any course
  name not in `LAUNCH_TRANSITIONS`) is `window.location.href`, not `window.open` — it was
  originally `window.open(..., '_blank')` and every new-tab launch bug traces back to that
  one line. Don't reintroduce a new-tab fallback.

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

## Message HQ ("Direct Line")

This used to be ~100 lines of copy-pasted button/modal/JS in every single module —
which is exactly how Privacy & Security shipped with **no** Message HQ at all: nobody
copied it forward. It's now standardized in `/js/message-hq.js`.

- [ ] Add one script tag, after `auth-core.js`:
  ```html
  <script src="/js/message-hq.js" data-message-source="Jodi's Schoolhouse: <Module Name>"></script>
  ```
  That's it — no modal markup, no `openMessageModal`/`closeMessageModal`/`submitHQMessage`
  to write. The script injects the modal into the DOM at runtime and defines all three
  as `window` functions.
- [ ] Add a navbar button that calls `window.openMessageModal()` (copy the icon/button
  markup from an existing module, e.g. Social Intelligence's navbar — the button itself
  isn't shared since navbar layout/theming differs per module). **This step was written
  down here already and still got skipped shipping Professional Brand** — the script tag
  was added, the button never was, so the feature was silently unreachable. Run
  `node scripts/check-modules.js` before calling any module done: it now fails if a module
  loads `message-hq.js` without a matching `window.openMessageModal()` call anywhere on
  the page. A checklist item nobody re-checks doesn't catch this; a script that runs before
  ship does.
- [ ] **Don't** re-implement the modal, the send handler, or the identity check —
  `data-message-source` is the only per-module config. If a fix is needed (styling, copy,
  a new field to capture), fix it once in `message-hq.js`, not in each module.
- [ ] If a page needs a side effect on successful send (the main dashboard unlocks an
  "Intel Badge" this way), listen for the `messagehq:sent` event on `document` rather than
  editing the shared send logic:
  ```js
  document.addEventListener('messagehq:sent', () => { /* page-specific side effect */ });
  ```
- [ ] Writing to the team is for signed-in teachers only; a student (always anonymous)
  can read every Comms item but sees "Writing a note to the team is for teachers" on
  compose. That check lives in `message-hq.js` — don't re-implement it.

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

Shipping one GoodBlock is mostly one edit now — the registry — plus the two lists that
still live elsewhere. Update them in one pass and run `node scripts/check-modules.js` (also
run by the `Module registry check` GitHub Actions workflow on every push and pull request)
before calling it done:

- [ ] `public/data/modules-registry.json` — the module's entry. Dashboard cards, both hub
  surfaces and skill-based routing all follow from it. A pack's dashboard status pill and
  "N live • M coming soon" counter are derived from the registry entries with that pack
  plus that pack's planned list (`LAB_PACK_PLANNED` / `RWR_PACK_PLANNED` /
  `RTT_PACK_PLANNED`, wired together in `LAB_PACKS`), so do not hand-edit the pill or
  counter text. When a lab that was only planned ships, its name is already in the planned
  list; when a brand-new lab is planned, add it there.
- [ ] `COURSES` in `public/insider/index.html` — Insider analytics (`stepsTotal`,
  `stepLabel`, `isComplete`, `progressStep`). Still hand-maintained; `check-modules.js`
  checks it entry-by-entry against the registry, and `stepsTotal` must equal the module's
  own `Telemetry.init({ stepsTotal })` call.
- [ ] Any "Coming Soon" placeholder for the module on its pack hub — still hand-written
  markup, and the one hub thing a shipping lab has to remove.
- [ ] The completion badge's "N scenarios" figure must equal the count of that module's
  category in its pack's Challenge `SCENARIO_DATA` (`scripts/check-modules.js` counts it).
  Privacy & Security once shipped "9" against a real count of 8 — an inferred number that
  no structural check could catch until this one existed.
- [ ] "Steps per module" table in `docs/insider-analytics.md`.
- [ ] The hardcoded `3` above `MODULES` in the dashboard stat block counts dashboard
  *cards* (Jolene's, Digital Decisions, Lab Pack), not registry entries. A new lab inside
  the pack does not change it; a new card does.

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
