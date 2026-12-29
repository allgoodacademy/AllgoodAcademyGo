# Notes for Claude Code: AllgoodAcademyGo

## Steward charter (AA-55, 2026-12-09)

**Read this first, every session.** Claude Code is the steward of this repo: its code health, its infrastructure, and how well it holds up a year from now. You start each session with no memory of the last one, so the charter lives here. The map of how the pieces fit is `docs/architecture.md`; read it before any change that crosses more than one page.

### 1. Who decides what
- **William decides:** the vision, what students and teachers see, copy, pricing, and anything about student data. He doesn't approve each merge. You merge your own PR once every check is green and the right seat has signed off (§2).
- **You decide, and say what you decided in the PR:** code structure, refactors, tooling, tests, performance, dependency updates, and paying down tech debt.

### 2. Sign-off before you merge (write it at the top of the PR)
Each area below needs the named seat's sign-off, with one line of reasoning per sign-off, at the top of the PR.
- `firestore.rules`, `storage.rules`, auth (`public/js/auth-core.js`, `student-save.js`), anything that collects, stores or shows student data, and analytics on student pages (telemetry fields, GA4, page views): **Security & Compliance**, plus the **Learning Engineer** for data and telemetry.
- Cloud Functions (`functions/`, **including `functions/shared/`**, which `scripts/sync-functions-shared.js` copies from the registry and Mission Control; a merge that changes it redeploys the functions), CSP and headers, and deploy workflows: **Technical Lead & Reliability**.
- What teachers and students see (screens, copy, flows): **Product Designer**, plus the **Art Director** for visuals and the **Spanish Teacher** for Spanish.
- Lesson content and pedagogy: **Instructional Designer** or **Curriculum & Learning Science**.

### 2a. Stop and ask William instead
- Anything that costs money (paid services, new hosting, API usage such as ElevenLabs renders).
- Anything public in his name (posts, emails, store listings).
- Deleting content or student data.
- A check that's still red after one fix attempt.

### 3. Never
- Push to `main` directly, or merge with a red check or a missing sign-off.
- Add a path by which an adult types free text that reaches a student. Comms (`public/js/message-hq.js`) has none on purpose; see its header.
- Weaken accessibility. **WCAG 2.1 AA is the floor; 2.2 AA is the target.**

### 4. Think long term
Every PR description ends with a **"Steward notes"** section: anything you noticed that will bite later (duplication, drift, a missing check, a stale comment), even if it is out of scope. **Log it; don't fix it** in that PR.

### 5. Keep the map current
If a PR changes how the pieces fit together (a new data file, a new shared script, a page moving family, a new check), update `docs/architecture.md` in the same PR.

### 6. After you merge
Confirm the deploys succeed, walk the live site for what changed (and `/demo/` for the personas it touches), fix forward or revert if anything broke, then report in one line.

## When something gets its own page (AA-191)

A page gets its own address only if someone outside Allgood Academy needs it as a link or a formal document. Everything else is a Help article (`public/help/help-data.js`).

## Test accounts on the live site (AA-169)

- Prefer the emulators or `/demo/` when they can prove the same thing.
- Any account, message or form made on the live site uses the **UAT-TEST** name and a `UAT-TEST-<date>@example.com` email.
- **Open the live site only through `scripts/uat/live-visit.mjs`** (AA-199): `openLive()`, then `live.browser()` and `visit('/path/')`. It puts `?src=test` on every page and tab. For one quick guest: `node scripts/uat/live-visit.mjs /path/`. By hand in a browser, add `?src=test` to the first address.
- A new guest made on a `?src=test` visit marks itself (`isTest`, `public/js/auth-core.js`), and so does a profile named or emailed UAT-TEST (`functions/test-mark.js`). A returning student, saved student or teacher who opens a test link is never marked.
- **Close-out: check that no unmarked account was left.** End with `await live.close()`: it checks every account the run made, marks any that didn't mark itself, and throws if one is still unmarked. Put its result in the PR. A message is not covered: mark it in the Inbox.

## Definition of done

The full list is in `CONTRIBUTING.md` (Help and Playbook, thumbnails, and the rest). One line is easy to miss:

- A PR that changes a teacher-, student- or parent-facing flow names the path IDs it touched (docs/user-paths.md), walks each, and updates the index.

---

## Español audio (every story with a lines.json)
- A story's voices are pre-rendered ElevenLabs MP3s in public/assets/audio/espanol/<story>/, looked up by that folder's manifest.json. The source of truth is scripts/espanol-audio/<story>.lines.json. Today: El Viaje (`el-viaje-v2`; its page is `story.js` + `player.js`, AA-288), La selva (`la-selva-v2`; its page is `story.js` + `player.js`, AA-286), El Mundial (`el-mundial-v2`; its page is `story.js` + `player.js`, AA-287), La Habana (`la-habana-v2`; its page is `story.js` + `player.js`, AA-267; the old `la-habana` folder stays for ¿Ser o estar?), El amanecer (`el-amanecer`, EA-B), Estampas · Heredia (`estampas-heredia`, AA-115: its lines come from each nivel's `level.json`, not a page; see docs/estampas.md) and Español, Level 1 (`nivel-1-hola`, AA-268: clips delivered approved, the render script refuses it; its lines come from `public/espanol/nivel-1/js/`) and its Unit 2 (`nivel-1-numeros`, AA-268: the same, from `public/espanol/nivel-1/unidad-2/js/`). See docs/espanol-audio.md.
- The practice game ¿Ser o estar? (`/espanol/ser-o-estar/`) has no lines.json: it plays La Habana clips by exact text, so its sentences in `items.json` must stay word for word in `la-habana.lines.json`.
- Styling or layout work must not change say(), the audio player, the manifest or the MP3s.
- If you change any text a story speaks, update its <story>.lines.json to match, then run `npm run audio:<story>`. It only renders changed lines. La selva: every `es` in `public/espanol/la-selva/story.js` and every dotted word `{palabra|English}` in it (`npm run audio:la-selva-v2`); its passport sentences are read, never heard, so they have no clip. El Mundial: the same, in `public/espanol/el-mundial/story.js` (`npm run audio:el-mundial-v2`). El Viaje: the same, in `public/espanol/el-viaje/story.js` (`npm run audio:el-viaje-v2`). La Habana: every `es` in `public/espanol/la-habana/story.js` and every dotted word `{palabra|English}` in it (`npm run audio:la-habana-v2`). El amanecer: its `script.js` (every caption's Spanish without the {phrase|gloss} braces, the culture card, every stop's question, hint, options, feedback and pick prompts, the headlamp finds) and the explore labels in `scenes.js`.
- Rendering needs a session on the **AllgoodAcademyGo** environment (the only one with the ElevenLabs network secret). If you're not on it, say so in the PR and leave the re-render for a session there.
- `npm run test:espanol-audio` must pass. It covers every story with a lines.json, and a new one fails until its page extractor is added to tests/espanol-audio.test.mjs. Never change a line's wording just to make the test pass.
- No slow version; no Jodi voice in Español; never commit or print an API key.

## Firebase PR previews
- A red "Deploy to Firebase Hosting on PR" check with `channel quota reached` (429) means old preview channels are filling the quota. It's not a code problem: run the "Clean up Firebase preview channels" workflow (`firebase-preview-cleanup.yml`, workflow_dispatch), then re-run the check.
