# The persona demo (`/demo/`, AA-133)

**What it is.** Today's live code, running in the browser on sample students, so William and
the team can see exactly what each kind of teacher and student sees without building it in
chat each time. Open it from **Insider → Ops → Demo** ("Experience as…"): each person opens
in a new tab at `/demo/?persona=<id>`. The plain `/demo/` link opens the "Who are you today?"
picker.

**William's decision (2026-12-19):** live at `/demo/`, **not linked publicly anywhere**.
Keep it that way: no public page, sitemap, nav or feed may point to it
(`tests/demo-build.test.mjs` fails if one does). Search engines are told to skip it three
ways: `X-Robots-Tag: noindex, nofollow` on `/demo/**` (`firebase.json`), a robots meta tag in
every demo page, and `Disallow: /demo/` in `public/robots.txt`.

**It never touches real data.** Every demo page starts with an import map that sends every
`https://www.gstatic.com/firebasejs/…` import to the stand-ins in `public/demo/mock/`, so the
real Firebase SDK is never loaded. `mock/boot.js` answers Google's analytics and the
Firestore REST calls locally, and drops any Google tag script; the build also removes them
from the HTML. Writes go to this browser's localStorage only. Callables answer `{ ok: true }`
and change nothing. No rules change was needed, and none should be.

## The pieces

| File | What it does |
|---|---|
| `scripts/build-demo.mjs` | Builds `public/demo/` from `public/` (generated, never committed; `.gitignore`). Leaves out `assets/audio`, `insider`, `admin`, `allgoodos`, `AllgoodOS_*`, `social`, `testing`, `robots.txt`, `sitemap.xml`, feeds and `.md`. Puts the import map, `boot.js` and `noindex` first in every page's `<head>`, rewrites root `src`/`href`/`action`/`poster` and CSS `url()` into `/demo/`, makes the root `index.html` the dashboard. Fails if a page imports a Firebase name the stand-ins lack, or still loads Google's tag. |
| `scripts/demo/mock/` | The stand-ins: `boot.js` (addresses, blocking, the picker, the "Viewing as" bar and banner), `fb-firestore.js` (an in-memory store kept in localStorage `aa_mockup_db_v1`, first filled from `seed.json`), `fb-auth.js` (the persona's sign-in; demo accounts below), `fb-functions.js`, `fb-storage.js`, `fb-app.js`. |
| `scripts/demo-seed/personas.json` | The people. One row each: `id`, `name`, `who`, `tip` (What to try), `user`, `flags` (localStorage keys set at start). Inlined into `boot.js` at build; Insider reads `/demo/mock/personas.json` (no tips). |
| `scripts/demo-seed/base-seed.mjs` | The teachers, classes and students before any play. |
| `scripts/demo-seed/play.mjs` | The bot: plays the four Digital Decisions Labs, Read the Signal and El Mundial as each sample student in headless Chromium against a local build, then writes `seed.json` with every time relative to "now". El Mundial (V2 since AA-287): it skips the lines and answers every question on screen, so every stop and the Aduana are really answered. The persona picker is off while it plays (`aa_mockup_nopicker`). About 9 minutes. |
| `scripts/demo-seed/refresh-person.mjs` | Puts one hand-written person (`mk_sb00`, Rae) from `base-seed.mjs` into the committed `seed.json` and leaves everyone else as they are. Use it when only that person changed: `play.mjs` plays the sample classes again, and their percents move. |
| `scripts/demo-seed/needs-reseed.mjs` | Whether the seed is stale: `seed.json` stores a hash of the bot's inputs (the pages it plays, `module-data.js`, the bot). |
| `scripts/ci/build-demo.sh` | What every deploy workflow runs before `firebase deploy`: reseed if stale (fallback: the committed seed, and an issue on the live deploy), build, then the persona walks. It runs with `continue-on-error`, so **the site deploy never waits on the demo**; a last step turns the job red if anything about the demo failed. A fresh seed is uploaded as the `demo-seed` artifact. |
| `tests/demo-personas.test.mjs` | Every persona is a walk test against the built demo (see below). |
| `tests/demo-bar-walk.test.mjs` | The bar never covers a button (below). `npm run test:demo-bar-walk`; its own workflow, `demo-bar-walk.yml`, on pull requests. |
| `tests/demo-build.test.mjs` | The build and "unlinked" checks, in `npm test`. |

## The "Viewing as" bar makes its own room (AA-179)

The bar is a strip along the bottom of the window, open or minimized, and every page is laid out
in what is left, as if the window were that much shorter. No lesson does anything for it:

- `boot.js` draws the bar in a shadow root beside `<body>`, so a lesson's styles can't reach it, and
  keeps its height in the CSS variable `--aa-bar`. `window.innerHeight` leaves the bar out too.
- `scripts/demo/room.mjs` takes `--aa-bar` off every `vh` size, every `position:fixed` box and
  everything that sticks to the bottom of the page. The build runs it over the demo's
  pages; `boot.js` runs it on shared stylesheets as they load and on styles a script adds (shared
  files stay identical to the site's, so each keeps one version).
- A media query on height still sees the whole window.

In a test, reach inside the bar with `#aa-bar [data-a="switch"]` (Playwright looks into the shadow
root); `textContent` needs `#aa-bar .bar`.

The check walkers (`check-invariants`, `check-modules`, `check-tokens`, the retired-writers
test) and the Tailwind content globs skip `public/demo/`, so a local build never doubles a check.

## The personas

Teachers: a new teacher on a first visit · back in teacher preview · **Ms. Okafor** (just
made 2nd period, `OKF2ND`, no students) · **Mr. Diaz** (assigned yesterday, 4 joined, none
started) · **Mr. Bell** (free, `BELL3P`, 20 students: 17 finished Social Intelligence, 2 on
Case 1, 1 never logged in) · **Ms. Rivera** (Pro, 4th period and Spanish 2).
Students: new with no code · new with code `BELL3P` · Faith O., returning on the same device ·
Jada B., saved with a save code · Jada on a new device with `ACORN-BADGER-BEACON-4821` (she answers "Yes, I have a save code" to the new-device question, AA-140, then joins `BELL3P` as herself) ·
**Mia**, in two classes (AA-151): Mr. Chen's Math 7 (`CHN7MA`, The Snowball, nickname "Mia T.") and Ms. Adeyemi's Advisory (`ADV6B`, Privacy & Security and a focus skill, nickname "Mia"). ·
**Rae K.**, skill badges (AA-141, `s-badges`): also in Advisory; finished Privacy & Security and played part of the Digital Decisions Challenge, and picked signing out as her mission (AA-206), so Home's My skills bar shows it (her four earned skills are spread over about five weeks, for Growth), and My badges shows 4 Earned skill badges, 3 On its way and the Not yet cards, a new question ready for signing out (Try it again, AA-208: she missed it in the Challenge two days ago) and one that opens tomorrow for “Check it first” (missed minutes ago; both answers are in `base-seed.mjs`), then her milestone badges (First Steps among them). Her answers are written straight into `base-seed.mjs` (the bot does not play her).

Demo accounts (`fb-auth.js`): Mr. Bell and Mr. Diaz sign in with `mr.bell@example.com` /
`mr.diaz@example.com` and `demo-password-1`; Ms. Rivera and Ms. Okafor with "Continue with
Google". With no Google account of the persona's own, Google signs a teacher up as Ms. Carter
and a student as Robin G. Jada's sign-in is her save code, exactly as `student-save.js` builds it.

**Starting or resetting a person** clears every `aa_`/`ag_`/`ag-`/`mc_` key (the demo's data
and accounts included) and the tab's session storage, then reloads as that person.

## Adding a persona

1. A row in `scripts/demo-seed/personas.json`.
2. If it needs its own people or classes, a few docs in `base-seed.mjs` (sample names,
   `@example.com` only), then `node scripts/demo-seed/play.mjs` and commit the new `seed.json`.
3. Its one check in `CHECKS` in `tests/demo-personas.test.mjs` (the test fails without one).

## Running it locally

```bash
node scripts/build-demo.mjs
```

```bash
node --test tests/demo-personas.test.mjs
```

Then serve `public/` (any static server) and open `/demo/`. To remake the sample data:
`node scripts/demo-seed/play.mjs` (needs Playwright with Chromium), and commit
`scripts/demo-seed/seed.json`.

## Not in the demo

Audio (left out to keep it small), Insider, the admin pages, and viewing a **real** teacher's
account (Security & Compliance: that needs read-only mode, masked names and an audit log; to
be revisited only for a real support case).
