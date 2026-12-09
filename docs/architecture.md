# How AllgoodAcademyGo fits together

A two-minute map for a new session. Written 2026-12-09 (AA-55). **Keep it current:** a PR that changes how the pieces fit updates this file in the same PR (Steward charter, `CLAUDE.md`).

The site is static. Every page is a standalone HTML file under `public/` (Tailwind bundles + vanilla JS + Firebase Auth/Firestore), served by Firebase Hosting exactly as committed. Generators (`build:css`, `build:nav`, `build:founder`, `build:how-i-build`, `build:playbook`) write their output into the repo, and a `--check` mode fails CI when a page drifts from its generator. There is no build step between a commit and a deploy.

- `main` → production (`firebase-hosting-merge.yml`).
- Any `claude/**` push → the **one shared** `staging` channel (`staging-deploy.yml`; the last push wins).
- Each PR → its own preview channel (`firebase-hosting-pull-request.yml`).
- `functions/**` on `main` → Cloud Functions deploy (`deploy-functions.yml`).
- `firestore.rules` → tested on every PR, deployed from `main` (`firebase-firestore-rules.yml`).

## 1. Data sources

Plain JSON in `public/data/`, served `no-cache`, read by browser pages with `fetch()` and by Node scripts with `fs`. **Add a module here and it appears on every surface.** Hand-typing a module into a page fails `check-modules`.

| File | What it is | Who reads it |
|---|---|---|
| `modules-registry.json` | **The** list of every game, Lab (GoodBlock), Challenge, simulation and Español story: id, name, type, pack, url, stepsTotal, skillTags, hub card styling, `hidden` / `retired`, `stream`, `thumb` (the card art, see below) and, on a game, `practiceFor` (see below). Its `_comment` is the field reference. | The dashboard (`/`); the three Lab Pack hubs (`public/jsh/*-lab/index.html`); the games hub; Read the Signal and Money Moves; `js/skill-routing.js` (game → GoodBlock routing); `js/game-finish.js`, `js/save-offer.js`, `js/rating-prompt.js`; Mission Control (`mission-control/teacher.js`, `derive.js`); Insider (`insider/registry.js`); Pattern Lab; **Cloud Functions** through a committed copy in `functions/shared/` (see below); `scripts/check-modules.js`; several tests. |
| `simulations.json` | Card text for the five simulations (subject, optional `topic`, grades, minutes, standard, `present`, optional `added`), and `steps`: each step's name, in order, so a teacher report says "Stopped at: Predict", never "Step 3" (AA-58). Each also has a `type: 'sim'` registry row for tracking and assigning. | The dashboard; the Simulations hub (`public/simulations/`); `mission-control/teacher.js`; `check-modules`. |
| `espanol.json` | Card text for the four Español stories (place, level, focus, `art`, `added`). Each also has a `type: 'story'` registry row. `art` points at `/assets/espanol/cards/*.svg` (cached a year: a new picture gets a new file name). | The dashboard; the Español hub (`public/espanol/`); `check-modules`. |
| `how-i-build-articles.json` | The How I Build blog's article list. | `scripts/build-how-i-build.js`. |

**Thumbnails (TH1, 2026-12-09).** Every visible registry row, sims and stories included, has `thumb`: `/assets/thumbs/<id>-v<n>.svg`, a 320×180 SVG drawn to the Allgood Thumbnail Rules (Notion, Sprint HQ; "The Window"). It is the card art everywhere the dashboard draws an item (rows, hero, product page, the teacher's Assign sheet and report list) and on Mission Control's Teacher guides tiles, as `<img alt="" decoding="async">`. Sims and stories carry it on their registry rows, not in `simulations.json` / `espanol.json` (one place to change it). `/assets/thumbs/**` is cached a year (`firebase.json`): new art is a new file name (`-v2`). `check-modules` fails a visible item with no `thumb` or no file. The generated scenes in `showcase.js` are only a dev fallback. The Español hub still uses `espanol.json` `art` (the same pictures, at their old paths).

**`practiceFor` (TH1).** Optional on a game: the id of the Español story it practises (`"practiceFor": "la-habana"`). Such a game shows in the Games tab and Quick games like any game, **and** in the Español tab's "Práctica" row (under the historias, hidden when empty); its product page says "Una práctica de *<story>*" with a link to that story's page. `check-modules` fails a `practiceFor` on a non-game or one naming no live story. `tests/showcase-practice.test.mjs` renders the real `showcase.js` with a fake such game.

**The first practice game: ¿Ser o estar? (AA-66, 2026-12-09).** `/espanol/ser-o-estar/` lives in the Español folder, not under `/educational-games/`. Its registry row is `type: "game"` with `pack: "espanol"`, `stream: "espanol"`, `practiceFor: "la-habana"`, `level`, `durationMinutes` and `present: true`. `check-modules` lets **only** such a row (a `practiceFor` game with a stream and `pack: "espanol"`) skip the games' `pack: null` rule and the Lab Pack lookup, and fails if the Español hub (`public/espanol/index.html`, its "Práctica" row) does not link it. `present: true` on a game means **Show on screen** opens `<url>?clase=1` (Modo clase on). The page reads its 24 sentences from `items.json` beside it and deals each game with `deal.js` (pure; `tests/ser-o-estar.test.mjs` deals 1,000 seeded games). Its voices are La Habana's clips, looked up in that story's manifest (`docs/espanol-audio.md`). A signed-in class member's finished game also writes one `users/{uid}/game_scores` doc with an `soe` block; Mission Control reads it (`docs/mission-control.md`).

**`functions/shared/` is a copy.** `scripts/sync-functions-shared.js` copies `modules-registry.json`, `insider/registry.js` and three Mission Control files into `functions/shared/`. `npm test` and CI run it with `--check`. So **any registry change is also a Cloud Functions change**: the copy must be re-synced, and merging it redeploys the functions.

## 2. Shared scripts (`public/js/`)

Each is one file loaded by script tag; none is bundled. Read a file's header comment before you change it. They are long and record the decisions behind them.

| Script | Job | Loaded by |
|---|---|---|
| `auth-core.js` | Firebase config and identity. A silent anonymous session on every page load (`startSession`); teacher sign-in (Google / email). **Students never sign in.** Exposes `window.AuthCore`. | Every page (module script). |
| `telemetry.js` | Learning analytics: one session doc per visit plus events (`artifacts/{appId}/sessions`, `events`). `Telemetry.init/step/choice/complete/track`. Works out the visit's **entry** (`detectEntry`: `'dashboard'` when the referrer path is `/` or `/dashboard…`). Lazily loads `save-offer.js`, `game-finish.js`, `rating-prompt.js` and `pageview.js`. See `docs/insider-analytics.md`. | Every module page. |
| `message-hq.js` | **Comms**, the typed inbox (topic nudges, acknowledgements, a pinned "send a note to HQ"). A modal today. **No adult free-text path to a student, by design** (see its header). `window.openComms()` / `openMessageModal()`. | 29 pages, including the dashboard (`data-message-source`). |
| `student-save.js` (+ `save-words.js`) | Optional "Keep your progress": links a save code or (13+) Google onto the same anonymous uid. The save code never reaches Firestore. | The dashboard only (lazy import). |
| `save-offer.js` | The one-time "Save your progress?" card after a first finished lesson. Links to `/#save`. | `telemetry.js`, on `complete()`. |
| `classroom-join.js` | Join a class (code + nickname) and read what that class assigned, with each item's due date (class doc `assignedDue`, or the student's own `classroom_assignments` doc `due`). |
| `due-date.js` | Due dates as `'YYYY-MM-DD'` strings in the teacher's local day: `dueLabel` ("Due Fri"), `dueChoices` (the next three school days). No time zones, no clock times. | The dashboard, `showcase-teacher.js`, `mission-control/teacher.js`. | `/join/` and the dashboard. |
| `reduced-motion.js` | The JS half of reduced motion (smooth scroll → instant, SMIL and Web Animations stopped). Reads **only** the OS setting (`prefers-reduced-motion`) and sets `window.AG_REDUCED_MOTION`. The CSS half is the `@media` block in `assets/css/design-tokens.css`, plus about 30 pages' own `@media (prefers-reduced-motion)` blocks. | Every page, in `<head>`. |
| `site-config.js` | Staging-vs-production feature flags, decided by hostname. | The dashboard (and so Mission Control inside it), the Español stories. |
| `skill-routing.js` | Game → GoodBlock: finds the lab whose `skillTags` teach a game's weakest category. | The core-funnel games. |
| `pageview.js` / `pageview-hub.js` | Cookie-free daily page-view counters. | Module pages (via telemetry), hubs, the dashboard (welcome-screen virtual paths). |
| `game-finish.js`, `rating-prompt.js` | Per-student "finished this game" record; the end-of-module star rating for pages without their own. | `telemetry.js`. |
| `story-tracking.js`, `story-presentar.js`, `story-rating.js`, `espanol-checks.js` | The Español stories' tracking, projector mode, rating box and Embarque → Aduana checks. | The four stories. |
| `time-limits.js`, `canvas-fonts.js`, `article.js`, `contact-form.js`, `welcome-video.js` | Narrow helpers (timers, canvas font loading, How I Build articles, the adult contact form, the click-to-load YouTube modal). | A few pages each. |

**Nav and footer.** The top bar and footer are generated from `nav/nav.js` and `nav/footer.js` into every page listed in `nav/nav.js` `PAGES` (the dashboard included, `slug: 'dashboard'`) by `npm run build:nav`. Never hand-edit between the `GENERATED NAV` markers: `check:nav` fails. The founder line is generated the same way from `nav/founder.js`.

**Styling.** Tailwind bundles in `public/assets/css/` are built by `npm run build:css` (content globs scan `public/**/*.html` and `public/js/**/*.js`, **not** `.json`). Hand-written CSS uses the custom properties in `assets/css/design-tokens.css`; `check-tokens` keeps those equal to `tailwind/theme.js`. Fonts are self-hosted (`assets/css/fonts.css`). Icons: Lucide, self-hosted at `/assets/js/lucide.min.js`; brand icons at `/assets/icons/aa-icon-*.svg` (cached a year).

## 3. The page families

| Family | Where | How it's built |
|---|---|---|
| **The dashboard** | `public/dashboard/index.html`, served at **`/`** (a rewrite in `firebase.json`; `/dashboard/` redirects to `/`). | **One face since SC4 (AA-61, 2026-12-09): the Showcase.** The old tablet-and-rail layout and its `?showcase=0` / `?showcase=1` flag are deleted. `index.html` (~1,100 lines) keeps the welcome screen (once per device, `ag_role`), the data (the three data files, progress from `users/{uid}`, the class), the save sheet, sign-out, the launch log and telemetry, and publishes it all as `window.agDash`; it loads `dashboard/showcase.js` (+ `showcase.css` + generated `showcase-art.js`: the 24 brand icons and Jodi's avatar), which DRAWS everything: tabs across the top (a bottom tab bar on phones), Home, the catalog tabs, product pages, Profile, the avatar menu, Comms in a drawer (students and teachers), and the **?** button (`#sc-help`) that opens `help/help.js`'s panel. The generated nav stays in the page, hidden, because its script records the visit's source (`ag_src`). **Teachers:** `<html class="ag-sc-teacher">` (set by the `<head>` script from `ag_account` / `ag_role`) turns on the teacher face, drawn by `dashboard/showcase-teacher.js` (class pill, Home hero "Mission Control · <class>" and rows, the product page's Assign/Present, the **Assign sheet**, the yellow "Assigning to…" banner, the avatar menu). A **signed-in teacher** also gets `/mission-control/teacher.js`, imported only after `users/{uid}.role === 'teacher'` (`startTeacher()`). **The Showcase draws; `teacher.js` writes.** `teacher.js` publishes `window.agTeacher` (plus an `ag:teacher` event): read-only getters (roster, progress, check-ins, reteach) and the only write paths (`assign`, class switch/rename/delete). `showcase.js` publishes `window.agShowcase.teacherHooks()` (`addViews`, `showView`, `renderCatalog`, `startAssignFor`) for teacher.js to mount Mission Control's Overview / Students / Reports / Teacher guides into the Class tab (`#sc-class-host`, hashes `#class`, `#students`, `#reports`, `#guides`, heading "Mission Control · <class>"). `teacher.js` calls `renderCatalog()` when its data changes, and the Showcase re-renders. See `docs/plans/dashboard-showcase.md`. |
| **Lab Pack hubs + GoodBlocks** | `public/jsh/<pack>-lab/` (Digital Decisions, Real World Ready, Room to Think) and one folder per lesson; `/jsh/` is the Labs page. | Hubs render their cards from the registry. Each GoodBlock is a standalone page. The four Digital Decisions labs share a "v2 chassis" by **copying** it, including Jodi's Listen/Read voice (pre-rendered MP3s under `/assets/audio/<lab>/`, choice remembered in `localStorage['aa_jodi_voice']`). |
| **Games** | `public/educational-games/` (hub + Read the Signal, Before You Send, The Rumor Mill, Money Moves, Take the Bait; Pattern Lab is `hidden`). | Each is a standalone page. The four funnel games route a weak student into a GoodBlock via `skill-routing.js`. Take the Bait reports on its own stream, off the funnel. |
| **Challenges** | `public/educational-games/digital-decisions/`, `real-world-ready/`, `room-to-think/`. | One per pack, `badgeThreshold` in the registry. `check-challenge-copy` enforces the Voice Standard on their scenarios. |
| **Simulations** | `public/simulations/` (hub + watercycle, seasons, wolves-and-deer, snowball, the-dig). | Hub cards from `simulations.json`; `#present` projector mode where `present: true`, with an optional A–D class vote tally (counts only). Each sim is one standalone page with its own palette in its `:root` (listed in `docs/brand-locker.md`); sim photos and other binary art live under `public/assets/simulations/<sim>/`. The Showcase draws each sim's thumbnail from its registry `thumb` (`/assets/thumbs/`), like every other item. |
| **Español** | `public/espanol/` (hub + El Viaje, El Mundial, La selva, La Habana; Práctica: ¿Ser o estar?). | Pre-rendered ElevenLabs audio (`CLAUDE.md`, `docs/espanol-audio.md`), the `story-*.js` scripts, `checks.json` per story. A practice game (`practiceFor`) is a standalone page in the same folder that reuses its story's clips and is a `type: 'game'` registry row (see §1). |
| **Mission Control** | `public/mission-control/`: `index.html` is teacher sign-in and first-class setup; `teacher.js` + `derive.js` + `module-data.js` + `plan-config.js` are the teacher views. | The name of the teacher dashboard (William, SC4: it keeps the name; the Pro plan is Mission Control Pro). Mounted **inside the dashboard** for a signed-in teacher (see above): its views live in the Showcase's **Class** tab, the class pill is the Showcase's, and the Showcase calls it through `window.agTeacher`. `teacher.js` mounts only that (`mountShowcase()`) plus the overlays (student panel, Pro panel, class dialogs, poster, Show on screen). Assignments are the class doc's `assigned*` arrays (whole class) or per-student `classroom_assignments` docs (just for some), each with an optional due-date map. `plan-config.js` `GUIDES` is the Teacher guides list (4 Pro PDFs, 5 free TPT links) and `GUIDE_FOR_ITEM` points an item at its guide. `derive.js`, `module-data.js` and `plan-config.js` are also copied into `functions/shared/`. See `docs/mission-control.md`. |
| **Insider** | `public/insider/`. | The owner's BI dashboard. Builds its course lists from the registry (`registry.js`), shows the Playbook. Admin-only by `firestore.rules`. |
| **Help** | `public/help/` (`help-data.js` holds every article, tour and shortcut; `help.js` is the engine and the panel behind the dashboard's **?** button). | Ladder: fix the UI → a text article → a "Show me" tour (`CONTRIBUTING.md`). On the dashboard, "Help on this page" lists `ON_VIEW` for the Showcase tab on screen (for a teacher, the Class tab's sections count separately); tours and the panel trap focus and Esc exits; a tour's ring and card move into an open modal dialog (product page, Assign sheet). |
| **Playbook** | `docs/playbook/*.md`. | Built by `scripts/build-playbook.js` and published to Insider when it reaches `main`. |
| Marketing and the rest | `/home/`, `/for-teachers/`, `/about/`, `/how-i-build/`, `/join/`, legal pages. | Generated nav and footer; GA4 marketing property only on adult pages. |

## 4. The checks

Run them all before a PR: `npm test` (unit tests + `check-modules` + `check:how-i-build` + `check-tokens` + `sync-functions-shared --check`), then the ones below. **CI does not run `npm test` as a whole**; the table says what CI runs.

| Check | Protects | In CI? |
|---|---|---|
| `scripts/check-modules.js` | Every surface (dashboard, hubs, Insider, Mission Control, docs Steps table, each page's `Telemetry.init`) agrees with the registry; every visible item has a `thumb` whose file exists; `practiceFor` names a live story, and the Español hub links each practice game; nothing hand-links a module; the dashboard still reads all three data files; the Español tab (Showcase `TABS`, right after Simulations); `hidden` modules are absent from every surface; skill routing resolves. | Yes (Module registry check) |
| `scripts/check-help.js` | Every **bold** label in a Help article, and every tour target, still exists in the UI source (`scripts/ui-source.js`: the dashboard page, `showcase.js`, `showcase-teacher.js`, Mission Control, `public/js/*`, the nav); `ON_VIEW` names a Showcase tab (`data-v`) or Class section (`data-pane`); the Showcase still has its ? and Comms buttons. Since SC4 the old dashboard's markup is gone, so a stale label fails. | Yes |
| `scripts/check-playbook.js` | Playbook entries: structure, Help links, **bold** labels still on screen, no prices outside the billing policy, no images. | Yes |
| `scripts/check-tokens.js` | Brand values agree between `tailwind/theme.js` and `design-tokens.css`; no brand literals in `<style>`; no Google Fonts link. | Yes |
| `scripts/check-invariants.js` | Behaviour that regressed before: completion writes, GA4 never on student pages, no CDN scripts (unpkg / cdn.tailwindcss), no gate before content, retention job exists, Pattern Lab disclaimer, `/join/`, the save code stays out of Firestore, the founder's employer unnamed, CASEL claims. | Yes (Invariants check) |
| `scripts/check-challenge-copy.js` | The Challenge Voice Standard (setup length, sentences, standalone options). | Yes |
| `build-nav` / `build-founder` / `build-how-i-build` `--check` | Generated markup matches its generator. | Yes |
| `scripts/sync-functions-shared.js --check` | `functions/shared/` matches the site files it copies. | Yes |
| `build-css --check`, `check-js-classes` | The Tailwind bundles are current; every class built in a JS string is in the bundle its pages ship. | **No**, run them by hand. |
| `npm run test:rules` (`tests/firestore-rules.test.mjs`, `storage-rules.test.mjs`, emulators) | Who can read and write what. | Yes, on every PR |
| `npm run test:functions` | Cloud Functions. | Yes |
| `test:espanol-audio`, `test:presentar` | Español audio matches the text; Presentar mode in a real browser. | Yes, on Español paths |
| `test:ps-walk`, `test:dc-walk`, `test:pb-walk` | Playwright walks through three labs. | **No** |
| `scripts/uat/*` | UAT helpers: `seed-emulator.mjs` (browser UAT against emulators), the audio UATs (`si/ps/dc-audio.cjs`), Insider scale tests, local function servers. | Manual |

## 5. Known drift: code copied instead of shared

Logged so nobody "fixes" one copy and leaves the rest. Each is a candidate for its own steward PR.

1. **"DASHBOARD CHASSIS — copied verbatim"** in four games: `read-the-signal`, `before-you-send`, `the-rumor-mill`, `money-moves` (`.tablet-frame`, `.screen-container`, the space background, the mobile collapse, about 100 lines each). It has already drifted:
   - its source is gone, because the dashboard replaced `.tablet-frame` with `.dev` (see `tablet-chassis.css`);
   - the copies differ from each other (Read the Signal's comment block is not in the other three);
   - all four still **hotlink the orbit photo from `images.unsplash.com`**, which the dashboard stopped doing because school filters block image hosts.
2. **Jodi's Listen / Read voice** (about 400 lines) is copied into the four Digital Decisions labs with per-lab differences. They agree on the `aa_jodi_voice` key, which is the only contract between them.
3. **The Digital Decisions lab "v2 chassis"** (Privacy & Security → Digital Citizenship, Professional Brand; Social Intelligence) is copied page to page, not shared.
4. **`functions/shared/`** is a deliberate, checked copy (`sync-functions-shared --check`). It's listed here because a registry edit silently becomes a functions deploy.
5. **The Firebase SDK version** (`firebasejs/11.6.1`) is typed into 57 imports across 33 files. An upgrade is a 33-file edit.
6. **Reduced-motion CSS** lives in one shared `@media` block plus about 30 pages' own blocks. A site setting that overrides the OS (a class on `<html>`) reaches none of the per-page blocks.
