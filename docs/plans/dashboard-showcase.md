# Plan: the student dashboard "Showcase" overhaul

**Work item:** AA-55 (planning). **Source:** storyboard v1.1 (`student-dashboard-showcase-storyboard-v1.1.md`) and mockup (`student-dashboard-showcase-v1.1.html`), approved by William on 2026-12-08: full screen, the tablet frame retired, the orbit photo in the hero.
**Written:** 2026-12-09 by Claude Code as repo steward. A plan, not code. Read `docs/architecture.md` first.
**Status (2026-12-09):** (a)–(c) shipped as SC1 (#154). **(f, part 1) shipped as SC2 (AA-57): the Showcase is now the student default** at `/` with no query string; `?showcase=0` opts out for the tab's visit; **(e) shipped as SC3 (AA-58): teachers and Teacher preview get the Showcase** (storyboard v1.3: class pill, Home hero, the Assign sheet with due dates, the Class tab with Overview / Students / Reports / Teacher guides); `?showcase=0` still opts anyone out. **(g) and (h) shipped together as SC4 (AA-61, 2026-12-09): the old dashboard is deleted, `?showcase=0` / `?showcase=1` no longer do anything, and Help and the Playbook describe the Showcase** (help-and-playbook-redesign-v1.4.md: the ? button in the top bar for everyone, teacher Comms, the three tours re-plotted, the new `assigning` Playbook page; Mission Control keeps its name). The plan is complete; what's left is the games' copied chassis (section 5), any time.
**Was in flight:** Prompt SC1 (a parallel session) is building steps **(a)–(c)**: thumbnails and registry fields, the Showcase dashboard behind `?showcase=1`, and the Comms drawer, account menu and Profile. Section 3 lists what each of those must satisfy, so SC1's PR(s) can be reviewed against it whatever file layout SC1 chose.

---

## 0. The short version

- The chat's first pass was mostly right. **Seven corrections** matter (section 1, marked ⚠):
  1. Any registry field is also a **Cloud Functions** change (`functions/shared/`).
  2. The dashboard carries the **generated site nav**.
  3. `check-help` and `check-modules` are **blind to the Showcase** while both dashboards live side by side.
  4. `mission-control/teacher.js` is **not a light touch**: it reaches into the rail.
  5. The **Motion** setting cannot just "turn on the styles we already have".
  6. The Jodi **Listen/Read default** needs almost no GoodBlock code: the four labs already share the key.
  7. `firebase.json` needs a cache rule for the thumbnails.
- **Thumbnails:** static, versioned SVG files under `/assets/thumbs/`, named by a `thumb` path on each row (like Español's `art`), drawn once from the mockup's five family templates by a small generator. `check-modules` fails a visible module without one.
- **Order:** (a)–(c) as SC1 → (d) is a one-line write plus one product question → (f) student default on (SC2, done) → (g) student Help and Playbook → (e) after storyboard v1.2 → (h) old dashboard deleted → Help and Playbook land with each PR, not at the end. The games' copied chassis gets its **own refactor PR, any time**, independent of all of this.
- **Decisions for William** are collected in section 6.

---

## 1. What it touches

Checked against the code on `main` at `6a02b1f`. ✓ = the chat's first pass was right. ⚠ = corrected or added.

### Must change

| File | Why | Step |
|---|---|---|
| `public/dashboard/index.html` ✓ | Rebuilt. Served at `/` by a `firebase.json` rewrite, so `?showcase=1` is `/?showcase=1`. | b, f |
| **New** `public/assets/thumbs/*.svg` ✓ | **23 files:** 11 Labs, 3 Challenges, 5 visible games, 4 simulations. Pattern Lab is `hidden` and Jolene's Lemonade is `retired`, so they get none. The four Español cards already exist (`espanol.json` `art`) and are reused. | a |
| `public/data/modules-registry.json` ✓ | A `thumb` field on every visible lab, Challenge and game row. Document it in the file's `_comment`. | a |
| `public/data/simulations.json` ✓ | A `thumb` field on each of the four rows (the sim cards render from this file, not the registry). | a |
| ⚠ `functions/shared/modules-registry.json` | **A committed copy** of the registry (`scripts/sync-functions-shared.js`; `--check` runs in CI and `npm test`). Any registry edit must be re-synced, and merging it **redeploys Cloud Functions** (`deploy-functions.yml` runs on `functions/**`). The functions ignore unknown fields, so it's harmless, but Cloud Functions are on the charter's **ask-first** list: flag it in the PR. | a |
| ⚠ `firebase.json` | A `/assets/thumbs/**` header: `public, max-age=31536000, immutable`, the same as `/assets/espanol/cards/**`. Without it the SVGs get Hosting's short default cache. | a |
| `scripts/check-modules.js` ✓ | The thumbnail check (section 2). ⚠ Also: its dashboard checks match **text in `public/dashboard/index.html`**. If the Showcase's logic moves into separate `.js` files, extend those checks to read them. ⚠ Its Español rule needs the tab `data-view="espanol"` right after Simulations, with the `languages` icon `aria-hidden` and a visible "Español" label. The Showcase tab bar (Home · Labs · Games · Sims · Español) keeps that order, so keep the markup shape too, or update the rule in the same PR. | a, b, f |
| `public/js/message-hq.js` ✓ | The drawer layout on the dashboard; the modal stays on the other 28 pages. Recommended: an opt-in attribute on the script tag (`data-comms-layout="drawer"`), so no other page changes. Same typed items, same compose box, **still no adult free-text path**. | c |
| `public/help/help-data.js` ✓ | 15 mentions of the dashboard. 7 student articles (`join`, `find-assigned`, `save`, `other-device`, `sign-out`, `badges`, `message-us`) describe the rail, "Profile" and "the left menu". ⚠ The `save` tour opens `view: 'profile'`, and the teacher tours target `a.tab[data-view="packs"]` / `"class"` / `"students"`. The Showcase must keep those selectors, or the tours change in the same PR. | b, c, f |
| Playbook ✓ | `where-things-live`, `save-progress`, `class-codes`, `progress-missing`, `what-we-collect`, `help-signals`. Checked: the "profile" in `deletion-request` and `insider-guide` is Insider's, not the student's, so those two are untouched. | per PR |
| ⚠ `nav/nav.js` (+ `npm run build:nav`) | The dashboard is in `PAGES` (`slug: 'dashboard'`), so it carries the **generated site nav** between `GENERATED NAV` markers. The Showcase's own top bar (logo, tabs, Comms, avatar) would sit **under** it, giving two bars. Either the dashboard leaves `PAGES` (and `check:nav` stops guarding it), or the nav gets a `showcase` skin. **This is William's call:** does a student on `/` still see "Labs · Español · Games · … · Teacher sign in"? | b |
| ⚠ `scripts/ui-source.js` | `check-help` and `check-playbook` search one string made from the dashboard and shared JS. While **both** dashboards are in the repo, an old label (**Lab Packs**, **Profile**) still "exists", so Help can go stale without failing. Add any new Showcase source files to `SOURCES` in (b). In (h), deleting the old dashboard makes the check bite again. | b, h |
| `docs/architecture.md` | The dashboard row, the Comms row and known drift. | b, c, f |

### Light touch

| File | What, and how small | Step |
|---|---|---|
| The four Digital Decisions GoodBlocks with Jodi audio ✓ (Privacy & Security, Social Intelligence, Digital Citizenship, Professional Brand) | ⚠ **Already done in code.** All four read `localStorage['aa_jodi_voice']` (`'listen'` / `'read'`) on load as their starting value. Their start card pre-selects it, and the navbar toggle writes it back. The dashboard's "Jodi's voice in Labs" setting only has to **write that key**. The one open question is product, not code: should a lab **skip** its opening Listen/Read card when a choice is already saved? Today it still shows, with the choice highlighted. If yes, that's about a 3-line change per lab (four copies, see drift #2). | c, d |
| `public/js/reduced-motion.js` ✓ + `public/assets/css/design-tokens.css` | ⚠ **Not "just turn on the existing styles".** Reduced motion today is a `@media (prefers-reduced-motion: reduce)` block. A page setting can't switch a media query on. The fix: a class on `<html>` (e.g. `ag-less-motion`) that `reduced-motion.js` sets from a stored choice, defaulting to the OS setting, plus the design-tokens rules repeated under that class. That covers the shared CSS and every JS behaviour. It does **not** reach the roughly 30 pages that carry their own `@media` blocks. Those pages keep following only the OS. The honest label: "Motion: Less" calms the site's shared animations; your device's own setting still covers everything. Making it reach every page is a 30-page codemod: its own PR, if William wants it. | c |
| ⚠ `public/mission-control/teacher.js` | **Bigger than the first pass said.** It queries `.rail`, `.tabs`, the Profile tab, `#main` and `.view-foot`, and inserts its class card and rail headings there. The Showcase has no rail. It needs a small mount API from the dashboard (`addNav`, `addViews`, `setCardActions`, `renderCatalog`; the last two already exist) instead of DOM queries. Until (e), **a signed-in teacher and Teacher preview get the old dashboard, whatever the flag says.** | e |
| `public/js/telemetry.js` | **No change, if** the Showcase stays at `/` and Profile is a hash view (`/#profile`), not a new path. `detectEntry()` returns `'dashboard'` for a referrer path of `/`, with or without `?showcase=1`. See risk 3. | none |
| `public/js/save-offer.js`, Mission Control, the Español hub | No change, if the Showcase routes the hashes they link to: `/#save` (opens Save my progress), `/#reports` (teacher), `/#espanol`. | b |

### Untouched ✓

Every Lab, game, Challenge, simulation and historia page. They're separate pages linked by URL. Also untouched: `auth-core.js`, `student-save.js`, `classroom-join.js` (the Showcase calls them the same way), `firestore.rules`, `storage.rules`, Insider, `/join/`, the marketing pages. The four games' copied chassis keeps the old tablet look (section 5).

---

## 2. Thumbnails

### Where the art lives
`public/assets/thumbs/<id>.v1.svg`, one per visible card, 320×180 (16:9). A changed picture gets a **new** name (`.v2.svg`) and the row points at it; a file is never replaced in place. This is the rule `espanol.json` `art` already follows, for the same reason: it's cached for a year.

### How a card picks its art
- **Labs, Challenges, games:** a `thumb` path on the registry row, e.g. `"thumb": "/assets/thumbs/privacy-security.v1.svg"`.
- **Simulations:** a `thumb` path on the `simulations.json` row (its cards render from there).
- **Español stories:** their existing `art`. No new field and no second file.
- No fallback art. A missing thumbnail is a build failure, not a grey box.

**Why a path, not `icon` + family composed in the browser?** The mockup composes each picture at runtime from five family templates (Lab, Challenge, game, sim, story), the pack colour and an `aa-icon-*.svg`. That's right for a mockup and wrong for the page:
- it's JavaScript drawing on every load;
- it nests icons as `data:` URIs;
- a broken template breaks 23 cards at once;
- nothing can check that a picture exists.

A static file is cached for a year, costs nothing to render, and `check-modules` can test it. The templates still matter: they're how the art stays one family. So **(a) commits a small generator**, `scripts/build-thumbs.js`. It draws `<id>.vN.svg` from the five templates plus each row's pack, icon and colours, and it writes a file only when asked for that id. Adding a lab is then one command, and the result is reviewed like any other file. Section 4's "no new tooling" applies to this planning PR, not to (a).

### Rules for every thumbnail SVG
- **No `<text>`.** Fonts don't load inside an SVG shown by `<img>`, and text in a picture is invisible to a screen reader. The mockup's Lab template writes the topic in Gelasio; drop that, because the card already shows it.
- **No outside or nested references.** Inline the icon's paths; no `href` to anything.
- Shown with `alt=""` (decorative): the card's visible name is its accessible name.
- Under about 6 KB each. The four Español cards are 2.6–22 KB; La selva is the outlier.
- Icon choices, from the mockup:
  - Read the Signal: perspective
  - Before You Send: messages
  - The Rumor Mill: think
  - Money Moves: money
  - Take the Bait: privacy
  - Challenges: challenge
  - Labs: the icon for their topic (e.g. Privacy & Security: privacy, Ten Voices: data)
  - Sims: their own scene, no icon

  All of these already exist in `/assets/icons/`.

### The check (`scripts/check-modules.js`)
It fails when:
- a visible (not `hidden`, not `retired`) lab, Challenge or game has no `thumb`, a simulation row has no `thumb`, or a story has no `art`;
- the file doesn't exist under `public/`;
- the name isn't `<id>.v<N>.svg`;
- a thumbnail SVG contains `<text`, `http`, or `href="data:`.

It warns on a file in `/assets/thumbs/` that no row uses.

---

## 3. The order to ship it in (one goal per PR)

Help and Playbook land **in the same PR as the label change** (`CONTRIBUTING.md`), never as a final sweep. Every PR ends with Steward notes.

### (a) Thumbnails and registry fields: SC1
- **Goal:** every card has key art; nothing visible changes yet.
- **Files:**
  - `assets/thumbs/*.svg` (23);
  - `thumb` in `modules-registry.json` and `simulations.json`;
  - the `_comment` field docs;
  - re-synced `functions/shared/modules-registry.json`;
  - the `firebase.json` cache header;
  - the `check-modules` rule;
  - `scripts/build-thumbs.js`.
- **Ask first:** the `functions/shared/` copy means merging redeploys Cloud Functions. Say so at the top of the PR.
- **Help/Playbook:** none (nothing a student sees changes).

### (b) The Showcase dashboard behind `?showcase=1`: SC1
- **Goal:** a student who opts in sees the full-screen Showcase; everyone else sees today's page, byte for byte the same.
- **Flag behaviour:**
  - `?showcase=1` turns it on for this device (`localStorage['ag_showcase']`), because links back from a lab drop the query string. `?showcase=0` turns it off.
  - It's **student-only**: a signed-in teacher or Teacher preview ignores it until (e).
  - The Showcase is still the page at `/`, so the URL, telemetry's referrer, the welcome screen, `help.js` and the hash links keep working.
- **Structure (recommended):**
  - The registry/progress/profile code currently inline in `index.html` moves into a module both views import, e.g. `/dashboard/data.js`. That way, catalog filtering (`!m.retired && !m.hidden`), `STATUS`, Challenge thresholds and the story join exist **once**.
  - The Showcase view and its CSS are separate files, loaded only when the flag is on.
  - Update `check-modules` (dashboard rules) and `ui-source.js` (`SOURCES`) to read the new files.
- **Must keep:**
  - the `<head>` welcome-screen script and `#welcome` with its `pageview` virtual paths;
  - the `ag_account` GA4 gate (students never load GA4);
  - hash routes `#home #packs #games #sims #espanol #profile #save`;
  - the Español tab rule;
  - zero outside requests beyond what the page makes today (Firebase SDK from gstatic, and teacher-only GA4);
  - Comms reachable.
- **Decide with William:** the generated site nav (section 1, `nav/nav.js`).
- **Help/Playbook:** only if a label a student sees in the **default** view changes. Under the flag, write "No help changes needed: Showcase is opt-in behind `?showcase=1`; Help moves in (f)" in the PR.

### (c) The Comms drawer, account menu and Profile: SC1
- **Goal:** the avatar menu (Profile & badges, Save my progress, Join/Change class, Jodi's voice, Motion, Sign out), the Profile page, and Comms as a drawer.
- **Files:**
  - the Showcase view;
  - `message-hq.js` (an opt-in drawer layout);
  - `reduced-motion.js` and `design-tokens.css` (the `ag-less-motion` class, as in section 1).
- **Settings:**
  - Jodi's voice writes `aa_jodi_voice`.
  - Motion writes its own key (e.g. `ag_motion`: `full` / `less`; unset means follow the device).
  - Both are device-only, in localStorage. They are not student data in Firestore, so the data rule isn't triggered. If anyone proposes syncing them to `users/{uid}`, that **is** student data: ask first.
- **Must keep:**
  - **no adult free-text path in Comms**;
  - the save code never written to Firestore (this PR doesn't touch `student-save.js`);
  - the drawer and menu are keyboard-operable with focus held inside, closed by Escape, and focus returns to the button that opened them;
  - the unread count is announced.
- **Help/Playbook:** same as (b).

### (d) The Jodi Listen/Read default, read by the GoodBlocks
- Probably **no code**: (c)'s setting writes the key the four labs already read (section 1). What's left is William's call on whether a saved choice **skips** a lab's opening Listen/Read card. If yes, it's a small PR touching the four labs' `StartCard` logic. Write one shared helper (`/js/jodi-voice.js`) only if it's being touched four times anyway (drift #2).
- **Help/Playbook:** yes if the start card's behaviour changes (a student-visible change).

### (e) The teacher view: after storyboard v1.2
- **Goal:** a signed-in teacher gets the Showcase look; Mission Control mounts through an API instead of querying the rail.
- **Files:** `mission-control/teacher.js` (and `teacher.css`), the dashboard's mount API, the teacher tours in `help-data.js`, and the teacher Playbook entries (`where-things-live`, `class-codes`, `progress-missing`).
- Teacher preview (`ag_role = 'teacher'`, not signed in) moves at the same time.
- **Blocked on:** storyboard v1.2.

### (f) The Showcase becomes the student default: SC2, done (AA-57, 2026-12-09)
- **Done:** with no query string, anyone who is not a teacher gets the Showcase at `/` and `/dashboard/`, a fresh device too ("I'm a student" on the welcome screen lands in it).
- `?showcase=0` opts out for the tab's visit (`sessionStorage ag_showcase = '0'`), the escape hatch to the old student layout; `?showcase=1` opts back in.
- A signed-in teacher and Teacher preview ("I'm a teacher", not signed in) still get the old dashboard, unchanged, until (e).
- The old student layout's code **stays**; it goes in (h). Help and Playbook were **not** updated here (William accepted): a few student articles describe the old layout until (g).

### (g) Help and Playbook for the Showcase ✓ done in SC4 (AA-61)
- The student articles listed in section 1 (`join`, `find-assigned`, `save`, `other-device`, `sign-out`, `badges`, `message-us`) and the student Playbook entries, rewritten for the Showcase. Teacher Help moves with (e).
- `check-help` is still blind while both faces live (section 1, `ui-source.js`): check each bold label against `showcase.js` by hand.

### (h) The old dashboard is deleted ✓ done in SC4 (AA-61), in the same PR as (g)
- **Goal:** one dashboard.
- **Removals:** the old view, its CSS (`.dev`, the bezel, the rail), the flag code, and the `localStorage` flag (read once and dropped).
- `assets/css/tablet-chassis.css` **stays** while the four games use it (section 5).
- Run the full Help/Playbook pass here. With the old source gone, `check-help` / `check-playbook` **fail on every stale bold label**: that's the point.
- Update `README.md`'s dashboard lines and the page comment at the top of the dashboard, which still says "The Tablet".
- **Deleting content** is on the ask-first list. The deletion is the old dashboard's code, which William approved by approving the redesign, but say so in the PR.
- Screenshot the default view at the sizes in risk 1, and put them in `docs/pr-assets/`.
- **How it went (SC4):** `index.html` went from ~2,100 lines to ~1,100: the rail, the tablet `.dev`, the old views, the guest callout and the flag script are gone; the page's module keeps data, save, class, sign-out, the launch log and `window.agDash`. `teacher.js` lost its rail mount, class card and card actions (it mounts only into `#sc-class-host`); `teacher.css` lost the rail rules. `ui-source.js` now reads `showcase.js` and `showcase-teacher.js`, `check-help` checks `ON_VIEW` against Showcase tabs and Class sections and the ? / Comms buttons, and `check-modules` checks the Español tab in the Showcase's `TABS`. Run against the new source, the old Help content failed 13 checks (tour targets, shortcuts, views), which is the check biting again as planned. `tablet-chassis.css` stays (the four games).



---

## 4. Risks

1. **Chromebook 1366×768.** Real viewport is about 1366×650 once ChromeOS's shelf and the browser's tabs are counted.
   - The mockup's hero is `min-height: clamp(380px, 58vh, 520px)` under a 68 px top bar. At 650 px tall that's about 380 px of hero, leaving about 270 px for the first row's heading and 16:9 cards, so the first row is cut off.
   - Fix: cap the hero on short screens (`@media (max-height: 720px)`) so a full row of cards shows without scrolling.
   - The sticky top bar uses `backdrop-filter: blur(14px)`, which scrolls slowly on low-end school Chromebooks. Use a solid colour under `@media (max-height: 800px)` or on scroll.
   - **Verify** with screenshots at 1366×650, 1280×720 at 125% zoom, 1920×1080 and 390×844 (the bottom tab bar). Also check WCAG reflow at 320 px wide and focus not hidden behind the sticky top bar or bottom tab bar (2.4.11, a 2.2 target).
2. **School filters (no outside requests).**
   - The mockup makes none: its only URLs are embedded images. Keep it that way: self-hosted thumbnails, fonts, icons (Lucide is already self-hosted) and photo (`/assets/dashboard/orbit.jpg`, 184 KB; consider a smaller hero crop).
   - `check-tokens` already blocks Google Fonts. `check-invariants` blocks unpkg / cdn.tailwindcss but **not image hosts**: the four games hotlinked `images.unsplash.com` until AA-198 (section 5, Steward notes).
   - The page's existing outside requests are the Firebase SDK from gstatic (all students) and GA4 (signed-in teachers only). Add nothing.
3. **Telemetry's `'dashboard'` referrer.**
   - `detectEntry()` returns `'dashboard'` when the referrer path is `/` or `/dashboard…`. Insider's entry figures depend on it.
   - Keep the Showcase, and its Profile, **at `/`**. A new path (`/profile/`, `/showcase/`) would count a card opened from there as `'site'`.
   - Insider will **not** be able to tell Showcase visits from old-dashboard visits during the flag. If William wants that comparison, it's an analytics change on a student page: **ask first**. Recommended: don't. Judge the flag period by watching it in use, not by counts.
4. **The welcome screen.**
   - "Unchanged" means the same content and the same once-per-device rule: the `<head>` script reading `ag_role` / `ag_account`, the hash/`help-` deep-link exception, and the `/welcome/` page-view paths.
   - Its **container** changes, because today it is the tablet's dark screen inside the bezel. Restyle it as a full-screen panel over the hero. The two choices stay focusable buttons, and nothing renders behind it until a choice is made (`html.ag-welcome`).
   - `?showcase=1` on a brand-new device shows the welcome screen first. That's correct; don't treat `showcase` as a "deep link" that skips it.
5. **A signed-in teacher's import of `mission-control/teacher.js`.**
   - It's imported only after `users/{uid}.role === 'teacher'`, and then it edits the rail directly.
   - Under the flag, that page must be the **old** dashboard, or a teacher gets a broken layout. So (b) checks the role before choosing the view; the Showcase never loads for a teacher until (e).
   - `check-modules` also lists `teacher.js` as a surface where Pattern Lab must be absent. That rule is unaffected.
6. **Also:**
   - **The shared staging channel.** Every `claude/**` push deploys to the one `staging` channel, so this planning PR's push can overwrite SC1's staging preview. Review SC1 on its **PR preview** URL, or re-run its staging deploy.
   - **Help is blind during the flag** (section 1, `ui-source.js`). Mitigated in (h).
   - **The Badges shelf moves to Profile.** The `badges` Help article and Comms' new-badge note must point there (the board's Curriculum condition).
   - **Hash deep links** (`/#save` from `save-offer.js`, `/#reports`, `/#espanol`) must still work.
   - **Accessibility of the rows.** Sideways-scroll rows need a keyboard path (every card tabbable; prev/next buttons for mouse users without a trackpad). Use `scroll-snap` only where it doesn't trap focus, and no smooth scrolling under reduced motion. Spanish names keep `lang="es"`, as the mockup does. Targets are at least 24×24 px (2.5.8).

---

## 5. Recommendation: the copied game chassis

**Replace it with a shared stylesheet, in its own small PR, independent of the Showcase. Change nothing visible.** Then let William decide separately whether the games go full screen to match.

Why not leave it:
- **Its source is gone.** Each copy says "change the dashboard, then re-copy", but the dashboard no longer has `.tablet-frame`: it became `.dev` plus `tablet-chassis.css`. Step (h) deletes even that. The comment now points at nothing.
- **It has already drifted.** Read the Signal's block differs from the other three.
- **It breaks a rule the dashboard already fixed.** All four games load the orbit photo from `images.unsplash.com`, which school filters block (the dashboard self-hosts it for exactly that reason). Today a filtered Chromebook gets the plain dark fallback in four of the site's main games.

The PR:
- move the copied rules into `/assets/css/tablet-chassis.css` (already loaded by all four games, and already the "tablet" file), or a `game-chassis.css` beside it;
- delete the four copies;
- point `#bg-image` at `/assets/dashboard/orbit.jpg`;
- show before/after screenshots of each game at 1366×650 and 390×844, which should be identical apart from the photo now coming from our host;
- add an image-host rule to `check-invariants` so a hotlink can't come back. That's a new check, so it goes in that PR's description as the steward's decision.

It touches four game pages under `public/`. That's why it's a separate PR, and why this planning PR only recommends it.

---

## 6. Decisions for William

1. **The site nav on the dashboard:** keep the generated site nav above the Showcase's own top bar, or replace it there? (Section 1, `nav/nav.js`.)
2. **Jodi's saved voice:** should it skip a lab's opening Listen/Read card, or only pre-select it as today? (Step d.)
3. **Motion: Less:** shared animations only (recommended for (c)), or every page (a 30-page follow-up)? (Section 1.)
4. **Cloud Functions redeploy** in (a): a data-only redeploy caused by the registry copy. OK to proceed?
5. **The games:** after the chassis refactor, keep the tablet look or go full screen to match? (Section 5.)
