# Prompt AID1: AI Decisions Lab Pack goes live (4 labs, the Challenge, the hub)

**Work item: AA-106, https://app.notion.com/p/434ef9eef41a810a97acc0ad8c022951**

> William approved going live on 2026-12-11 at 8:36 PM: "deploy it live please. have the learning engineer and technical specialist lead the deployment. i don't need to see preview. make sure all our standards/sops/safeguards are complied with." He has also approved the parts of this prompt that the steward charter puts on the ask-first list: new telemetry on student pages for these five modules, and the registry change that `sync-functions-shared` copies into `functions/shared/`. Flag both at the top of the PR anyway. Open a PR. The team merges once every check is green and the Learning Engineer and Technical Lead & Reliability reviews pass.

## Sources

Fetch branch `staging/ai-decisions-sources` and read `docs/goodblocks/ai-decisions-sources/`. Start with `ai-decisions-launch-brief-v1.0.md`. It holds the page list, the URLs, the locked tile copy, the verified standards and the safeguards. The `*-mockup-*.html` files are the approved content. Ship their text, order, scoring, shuffles, glossary, neutral "also fine" options and ungraded items exactly. Only the wiring changes. Don't merge the staging branch: copy what you need into the real paths, and delete `docs/goodblocks/ai-decisions-sources/` from your branch before the PR, so it doesn't land on main.

## Build

1. **Four lab pages** at `public/jsh/ai-decisions-lab/<slug>/index.html` (slugs `thinking-with-ai`, `fact-checking-ai`, `ai-companions`, `creating-with-ai`), on the v2 chassis. Mirror the most recent v2 lab, Professional Brand.
   - Swap every inline base64 image for its repo path: `/assets/jodi/…`, `/assets/cast/*-v1.svg`, `/assets/brand/allgood-lightbulb.svg`. Draw nothing new.
   - Swap the inlined Lucide icon JSON for the bundled `public/assets/js/lucide.min.js`.
   - Wire the real identity and telemetry by `docs/goodblock-integration-checklist.md`:
     - `AuthCore.startSession()`;
     - `Telemetry.init({ module, gameName, stepsTotal })`;
     - one `commitCase` per Case with the canonical `choiceIndex`, `score` (null where the mockup has null) and `labVersion`;
     - `logModuleCompletion()` from `advanceFromPage` on the final Case;
     - progress saved as one JSON string holding the deal and the answers.
   - Lines go in `scripts/<slug>-jodi-lines.json`. Read mode only: no audio manifest, so no start card and no speaker toggle.
2. **The Challenge** at `/educational-games/ai-decisions/`, from `ai-decisions-challenge-mockup-v1.2.html` + `ch-scenarios.js`.
   - Keep the week design, the signals, the streak, the recaps and the Friday callbacks.
   - `BADGE_THRESHOLD = 64`, max 72.
   - Telemetry: `commitScenario {scenarioIndex,id,category,choiceIndex,score,noAI,labVersion}` and `challengeComplete {total,pass,byCategory,bestStreak}`, mapped onto the repo's existing Challenge events the way the Digital Decisions Challenge does it. A new event name needs the Learning Engineer's sign-off, so say which you used in the PR.
3. **Lab Pack hub** at `/jsh/ai-decisions-lab/`, rendered from the registry by `pack: "ai-decisions"` like the other three hubs. `hub-index.html` is the approved look for the layout and the Challenge band. Add the pack wherever the other Lab Packs are listed (the JSH landing page, nav, dashboard filters), with no grade level in pack-wide branding.
4. **Registry rows** in `public/data/modules-registry.json` for `thinking-with-ai`, `fact-checking-ai`, `ai-companions`, `creating-with-ai` (type `lab`) and `aic` (type `challenge`, `badgeThreshold` 64, `maxScore` 72, `mastery` finalScore ≥ 64).
   - `pack: "ai-decisions"`; `url` with a trailing slash; `stepsTotal` equal to the Case count (24 for the Challenge); `durationMinutes` 15 (Challenge 25).
   - `blurb` = the **student tile** text from the brief, word for word. Each lab's `hub.cardBlurb` uses the same student text.
   - `status: "reviewed"`; `skillTags` from each lab's Cases (`framework: "internal"`), plus the ISTE/CCSS codes from the brief (`framework: "iste"` / `"ccss"`). Each carries an `evidence` note naming the Cases, and "opened live 2026-12-11".
   - A `thumb` at `/assets/thumbs/<id>-v1.svg`, drawn to the thumbnail rules in `docs/architecture.md`, matching the style of the existing `public/assets/thumbs/*-v1.svg`. Use the hub accent colors.
   - **Teacher tile data:** add a `teacher` block per row: `{ objective, grades: "6–8", cases, note, standards: [codes] }`, with the text from the brief. Document the field in `docs/data-dictionary.md` and in `scripts/check-modules.js`. The registry row for the teacher view only. Showing it on the teacher dashboard is the next prompt (AID2), so don't build that UI here.
   - `BADGE_WITHOUT_COUNT` for any badge that states no count.
5. Run `node scripts/build-mission-control-data.js` and `node scripts/sync-functions-shared.js`. Add all four labs to `GOODBLOCKS` in `scripts/check-invariants.js`.
6. **Class totals only for AI Companions Case 5.** It commits with meta `{ teacherView: "class-only" }`. Make sure Mission Control and Insider never show one student's pick for that Case: aggregate only, or hide it. If that needs more than a small change, hide that Case's per-student cell and say so in the PR.
7. **Docs:**
   - `docs/goodblocks/ai-decisions-coverage-map.md`, from the coverage map plus the brief's standards section (code, exact text, URL, "opened live 2026-12-11").
   - The four storyboards and the Challenge storyboard into `docs/goodblocks/`, marked AS BUILT.
   - The new events in `docs/data-dictionary.md`.
   - `docs/architecture.md`, if the new pack adds anything structural.
   - Help and Playbook: follow the definition of done, or write "No help changes needed" and why.

## Safeguards (Learning Engineer checks every one in the PR)

- No network call to any AI service: no live AI anywhere.
- No free text in telemetry meta or in progress. List every meta key you send.
- Scores exactly as in the mockups. "Not using AI" options score 3. Creating with AI `c4a` is null.
- Prompt cards stay off unless `?prompts=on`.
- No gate before the content (`check-invariants [no-gate]`).
- Every source URL is unchanged.
- The only lightbulb is the brand SVG.
- WCAG 2.1 AA: keyboard-only, visible focus, reveals in `aria-live="polite"`, reduced motion, 200% zoom.

## Proof (Technical Lead & Reliability)

- `tests/<slug>.test.mjs` per lab, plus one for the Challenge:
  - lines match the JSON;
  - icons exist in the bundled Lucide;
  - 200 seeded deals pass the "best answer never in the same slot 3× running" check;
  - canonical indices read back to the clicked words;
  - the scores table matches the mockup.
- `tests/<slug>-walk.test.mjs`: best and miss runs at 1366×768 and 390×844, with:
  - no console errors;
  - no sideways scroll;
  - Restart gives a fresh Case 1;
  - a reload keeps the deal.
- Challenge walk: a 72/72 pass run and a fail run, with the badge only at ≥ 64.
- axe: 0 violations on every page and the hub.
- `npm test`, `npm run check:invariants`, `npm run check:modules` and the external-links check all pass.
- Screenshots of each page's Case 1 and end screen at both sizes, plus the hub, go in `docs/pr-assets/aid1/`.

## Skip

- Audio or voice of any kind (it's a later prompt).
- The teacher-dashboard display of the `teacher` block (AID2).
- Teacher guide PDFs and a TPT listing.
- Parity bots.
- Any polish that takes more than ~20 minutes ships as a follow-up.

## Notion

Don't use Notion in this session. When the PR is open, reply with its link, the preview link, the screenshots' paths and the test results.
