# Contributing to AllgoodAcademyGo

Notes for anyone (person or Claude Code) opening a pull request here. Repo-specific build steps live in `README.md` and `CLAUDE.md`.

## Definition of done

**User paths (AA-152, 2026-12-20).** A PR that changes a teacher-, student- or parent-facing flow names the path IDs it touched (docs/user-paths.md), walks each, and updates the index.

**Help and the Playbook (AA-33, 2026-11-29).** If a change alters what a teacher or student sees, update its Help article and Playbook entry in the same PR, or write "No help changes needed" and why in the PR description.

Help follows the ladder:

1. **Fix the UI** if a label or button change would remove the question.
2. Otherwise, a **text article** in the Help Center (`public/help/help-data.js`).
3. If text isn't enough, a guided **Show me** tour.

Never a video for a UI how-to.

- Help Center articles: `public/help/help-data.js`, checked by `node scripts/check-help.js`.
- Playbook entries: `docs/playbook/` (format in `docs/playbook/README.md`), checked by `node scripts/check-playbook.js`. They're published to Insider when the change reaches main.
- Both checks fail when a **bold** button label in an article or entry no longer exists on screen, so renaming a button means updating the help in the same PR.

PR description checklist line:

- [ ] Help and Playbook updated for anything a teacher or student sees, or "No help changes needed" and why.

## The site menu is on every page and stays on every screen (AA-219, AA-264)

**Every page carries the dashboard's menu, and it is visible on every screen of every lesson, simulation, game, story and Challenge, first screen to last.** A student can always leave: one tap on **Home**, with their place saved. (William's rule.)

- It may get slimmer on a short window. It may not hide, scroll away, or be covered by a start screen, a result, a film or a dialog the lesson opens by itself.
- Only two things may put it away, and each shows its own way out: **Present mode** (its row carries "Exit present") and **a class board or a student's live seat** (the board's End class; the seat's "Leave class").
- `nav/app-bar.js` keeps the menu at the top and its height in `--site-h` (0 while it's hidden). Pin your own bar with `top: var(--site-h, 0px)`, and size a full-height screen with `calc(100dvh - var(--site-h, 0px))`.
- `npm run test:nav-walk` plays every page in `PAGES` at four sizes and fails if the menu goes, is covered, or looks different on one page. A new module is covered as soon as it's in the registry; the test fails until it's in `PAGES` too.
- One menu, one logo, one Home. A lesson's own row goes under it and is the shared one (`nav/lesson-bar.js`). `tests/page-top.test.mjs` fails on a made-up top. How to build it: "The top of the page" in `docs/goodblock-integration-checklist.md`.

## Thumbnails (TH1, 2026-12-09)

Every item on the dashboard shows a thumbnail: a window into the moment the student steps into, not an icon on a tile. The rules (theme, the three tests, the safe zone, no text, no faces, brand tokens) are the **[Allgood Thumbnail Rules](https://app.notion.com/p/431ef9eef41a81c9a397e0b3e145c09b)** page in Notion (Sprint HQ).

- **Every new module ships its `thumb` in the same PR.** A 320×180 SVG at `public/assets/thumbs/<id>-v1.svg` (with `xmlns`, no outside images), and `"thumb": "/assets/thumbs/<id>-v1.svg"` on its row in `public/data/modules-registry.json` (sims and stories too). `node scripts/check-modules.js` fails a visible item without one, or whose file is missing.
- **New art gets a new file name** (`-v2`), never a replacement under the old name: `/assets/thumbs/` is cached for a year.
- **The storyboard names the thumbnail moment** in one line ("rock layers, a fossil, the trowel"). It's a required field, like the learning objective.
- **The Art Director signs off on the PR's screenshot of the row** the item sits in (at 1366 wide). That's the only approval step.

PR description checklist line:

- [ ] New item: `thumb` file + registry field in this PR, and a screenshot of its row for the Art Director.
