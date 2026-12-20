# Skills: one catalog, joined at read time

Written 2026-12-19 (AA-130, SK1). The fields and the counting rules are in [`docs/data-dictionary.md`](data-dictionary.md) §11; this page is how to work with them.

**The pattern** (from Estampas, AA-115/118, generalized):

1. **One skill catalog**, `public/data/skills.json`. Every skill any item can measure, with a teacher `name`, a short `studentName`, a `canDo` line ("I can…"), `standards` and `reteach`.
2. **Items in the registry.** A registry row's `items` map each counted item to the skills it proves. A lab keys them by its 0-based step index (as in `MODULE_DATA`; Case N is step N-1); an Estampas nivel by item id.
3. **Events carry only the item** (a step's `scenarioIndex`, an Estampas `itemId`), **never a skill.**
4. **Reports join at read time.** Mission Control's Skills card: `derive.js` `skillSplits()` + the catalog. Nothing new is collected, so tagging or re-tagging never touches a student's device or `firestore.rules`.

Live today: Español (Estampas · Heredia, 11 `es.*` skills); Digital Decisions (the four labs, Cases 2–6, 16 `sel.*` / `dc.*` skills, and the Digital Decisions Challenge, 25 of its 28 scenarios, AA-142); AI Decisions (the four labs, Cases 2–5, 13 skills, `dc.ai.*` and three shared, and all 24 AI Decisions Challenge scenarios, AA-142); Real World Ready and Room to Think (the two Challenges, all 48 scenarios, 23 skills: `fin.money.*`, `sel.conflict.*`, more `sel.social.*` and `dc.info.*`, `sel.self.plan-for-others` and `sel.self.first-ten-minutes`, AA-143). Each Challenge is tagged to its labs' skills, so a lab and its Challenge make a growth pair (first try in the lab, then in the Challenge). Next to tag, in order (`docs/skill-coverage-audit.md`): C, games and videos (AA-144); D, the historias (AA-145). Sims are parked.

**RWR and RTT labs don't record per-Case answers yet; they're Practices until rebuilt.** Their registry rows carry `skillRole: "practices"` and `practicesSkills` (the skills each one practises), never `items`, so nothing they do counts as evidence. Until then their skills' `reteach` is the Challenge scenario that feeds them, and Mission Control only shows those skills once a class has the Challenge assigned.

## The id rule, and never renaming

- Ids are `<domain>.<area>.<skill>[.<detail>]`, lowercase: `es.verb.present.3s`, `sel.social.right-room`, `dc.safety.spot-scam`. Domains today: `es` (Español), `sel` (social-emotional), `dc` (digital citizenship), `fin` (money, AA-143: `fin.money.*`). Reuse a domain before adding one.
- **A live id is never renamed.** Reports join old answers to skills through the registry, so a renamed id splits one skill's history in two. Change the `name`, `studentName` or `canDo` freely (they are only words); to retire a skill, take it off every item and leave it in the catalog.
- Reuse a skill across labs when the Can-Do line is the same ability: "Raise it in the right room" is fed by Social Intelligence Cases 2 and 3 and Professional Brand Cases 3 and 5, and the card combines them.

## How to add a skill

1. Add it to `public/data/skills.json` with `name`, `studentName`, `canDo`, `standards` and `reteach`.
   - `canDo` is what a teacher reads on its row: one sentence, "I can…", something a student does, not a topic.
   - `standards`: **only** codes a signed-off coverage map names for the Cases that feed it (CASEL competencies, ISTE, CSTA 2026). Never invent one. If the map names none, ship `[]` and list the skill in the PR under "C&LS to complete".
   - `reteach`: `{ module, step }`, the item that teaches it best: a registry row id and the key of that row's `items` (a step index for a lab, an item id for an Estampa). Default: its first item.
2. If it's an `es.*` skill, run `node scripts/sync-skills-es.js` (the dashboard's Estampas pages read the `es.*` copy, `skills-es.json`).
3. Name it from an item (below). `node scripts/check-modules.js` holds it all together.

## How to tag a new build

A GoodBlock's **Phase 0** (the goodblock-builder skill) already writes the evidence map: the event that proves each claim. Add one line to it: **the skills each counted Case proves**, as catalog ids (new ones added as above). Then:

- In the registry row, add `items`: `{ "<step>": { "skills": ["…"] } }` for every counted Case (not the warm-up or the debrief, and not an ungraded values question). A Challenge is keyed the same way by scenario, 0-based (scenarioIndex − 1), and tagged only to skills its pack's labs teach, so it forms a growth pair.
- A skill whose answers a teacher may see only as class totals (a hard-feelings question) gets `"classTotalsOnly": true` in the catalog. A step the page commits with `teacherView: "class-only"` makes this automatic, and `tests/mission-control.test.mjs` fails a skill fed by such a step without it.
- The page needs nothing new. Its `choice` events already carry `scenarioIndex` (the step) and `score`; a Case that grades several items one by one sends one `choice` per item, and each counts.
- Mission Control shows the lab on the Skills card as soon as a class has it assigned.

## What check-modules enforces

- Every skill: a good id, a `name`, a `studentName`, a `canDo`, a `standards` list, and a `reteach` that is one of its own items (or `null` while no item names it).
- `skills-es.json` equals the `es.*` skills in `skills.json`.
- A lab's `items`: every key is a step inside `0…stepsTotal-1`, every listed step names at least one skill, and every skill is in the catalog.
- An Estampas nivel's `items`: as before (AA-115), against the same catalog.
- A lab's `skillRole` (AA-143): `practices` or `introduces`, only on a lab with no `items`, with `practicesSkills` from the catalog.

## On the card (Mission Control → Class → Reports)

- **Reteach first**: the weakest skill with 5 or more students, when it is under 70% right on the first try, with the Case where the class's share is lowest, **Open that report** and **Who needs it**. Otherwise "Nothing urgent".
- **A row per skill**, weakest first: name, Can-Do line, a bar (70% or better teal, 50–69% gold, under 50% orange), the percentage, and "N students · M checks". Under 5 students: "Not enough yet", last.
- **By student** (collapsed): students × skills, ✓ every first try right · ~ some · ✗ none · · not reached, each cell with a text label for screen readers.
- Words: "right on the first try", "It's a first try, not a grade." Never "mastery", never a grade.
