# Skills: one catalog, joined at read time

Written 2026-12-19 (AA-130, SK1). The fields and the counting rules are in [`docs/data-dictionary.md`](data-dictionary.md) §11; this page is how to work with them.

**The pattern** (from Estampas, AA-115/118, generalized):

1. **One skill catalog**, `public/data/skills.json`. Every skill any item can measure, with a teacher `name`, a short `studentName`, a `canDo` line ("I can…"), `standards` and `reteach`.
2. **Items in the registry.** A registry row's `items` map each counted item to the skills it proves. A lab keys them by its 0-based step index (as in `MODULE_DATA`; Case N is step N-1); an Estampas nivel by item id; a game by round (`cat:` / `scn:`) and a video by check stop (`stop:`), AA-144.
3. **Events carry only the item** (a step's `scenarioIndex`, an Estampas `itemId`), **never a skill.**
4. **Reports join at read time.** Mission Control's Skills card: `derive.js` `skillSplits()` + the catalog. Nothing new is collected, so tagging or re-tagging never touches a student's device or `firestore.rules`.

Live today: Español (Estampas · Heredia, 11 `es.*` skills); Digital Decisions (the four labs, Cases 2–6, 16 `sel.*` / `dc.*` skills, and the Digital Decisions Challenge, 25 of its 28 scenarios, AA-142); AI Decisions (the four labs, Cases 2–5, 13 skills, `dc.ai.*` and three shared, and all 24 AI Decisions Challenge scenarios, AA-142); Real World Ready and Room to Think (the two Challenges, all 48 scenarios, 23 skills: `fin.money.*`, `sel.conflict.*`, more `sel.social.*` and `dc.info.*`, `sel.self.plan-for-others` and `sel.self.first-ten-minutes`, AA-143). Each Challenge is tagged to its labs' skills, so a lab and its Challenge make a growth pair (first try in the lab, then in the Challenge). Games and videos (AA-144): Read the Signal, Before You Send, The Rumor Mill, Money Moves, Take the Bait and ¿Ser o estar? by round, the two Why Your Brain Does That episodes by check stop (below). The five historias (AA-145): El Viaje, El Mundial, La selva and La Habana by Puerta, El amanecer by pause question, and the Embarque → Aduana of El Mundial's first version as a growth pair per skill (below); 9 new `es.*` skills, 6 reused. Sims are parked; Pattern Lab is never tagged.

**The Room to Think labs don't record per-Case answers yet; they're Practices until rebuilt.** (The three Real World Ready labs were rebuilt in AA-204: Cases 2–6 are graded, tagged with `items`, and each of their skills' `reteach` is the lab Case.) Their registry rows carry `skillRole: "practices"` and `practicesSkills` (the skills each one practises), never `items`, so nothing they do counts as evidence. Until then their skills' `reteach` is the Challenge scenario that feeds them, and Mission Control only shows those skills once a class has the Challenge assigned.

## Games and videos (AA-144)

A game deals its rounds from a shuffled bank, so its step index names a different scenario every play, and a video's evidence is a stop, not a step. So their `items` use three key forms:

| Key | Means | Example |
| --- | --- | --- |
| `cat:<category>` | every round of that category in the game's bank, the bank's `category` lowercased with dashes | `"cat:phishing"`, Money Moves' "Income vs. Expenses" is `"cat:income-vs-expenses"` |
| `scn:<scenario id>` | one scenario. **Wins over its category**, so one round can be tagged apart from the rest (Read the Signal's `social` is tagged this way, scenario by scenario) | `"scn:aiden-ai-essay-tool"`, a ¿Ser o estar? item `"scn:p1a"` |
| `stop:<id>` | one `kind: "check"` stop of a video's `watch.json`. An opinion stop sends no `correct`, so it never counts | `"stop:s3"` |

A round in no key (its scenario untagged and its category untagged) counts nowhere: that is how a round with no clear fit is left out.

- **The answers** are the events the pages already send (`derive.js` `firstRounds()`): `choice` with `scenarioId`, `category`, `correct` (the four core games); Take the Bait's `real_or_bait` (`itemId` is the level and the place in its quiz, `L2-q1`, since the message itself is not sent; category `real-or-bait`); ¿Ser o estar?'s `soe_round` (`item`, `match`; Present mode never counts); a video's `video_stop_answer` (`stop`, `correct`). All are read through the teacher's existing per-student events read (firestore.rules 11b): nothing new is collected or granted.
- **First try:** a student's **first answer to each scenario or stop** counts, once. Replaying a game that deals the same scenario again, or answering a stop again on a rewatch, adds nothing. Each first-try round is one check.
- **On the card:** a skill row that a game's rounds fed says "Includes game rounds." Reteach first names the place in words: "Use The Rumor Mill, its accuracy rounds."; "Use Why You Forget What You Studied, Stop 3."
- **Not yet:** skill badges (a student's My badges) count no game or video yet (`BADGE_TYPES_SKIPPED` in `skill-badges-core.js`); Insider's teacher demand reads `scenario_attempts` only, so it shows labs and Challenges.
- **check-modules** holds every key to something real: a `cat:` to a category in the game's own bank (`const scenarios = [` in its page), a `scn:` to a scenario id there (¿Ser o estar?: an id in `items.json`; Take the Bait: `cat:real-or-bait` only), a `stop:` to a `check` stop in the video's `watch.json`. And it fails Pattern Lab with any `items` (an aptitude-style skill score would read as a test-prep claim).

## Skills Labs (AA-166)

(Math with Jodi is not one of them since AA-237: it is on the `schoolhouse` shelf, with no `items`.)

A Skills Lab is a sim row with `shelf: "skills-labs"`. Its `items` use the page's item ids and give each its skills and level: `"l1-start": { "skills": ["sel.self.first-step"], "level": 1 }`. Start It, Plan It, Finish It feeds three: `sel.self.first-step`, `sel.self.order-and-time`, `sel.self.finish-check`, at Levels 1 and 2. Make the Call (AA-168) feeds three more at Level 1: `sel.decide.know-or-guess` (`l1-know`), `sel.decide.name-the-cost` (`l1-call`) and `sel.decide.change-course` (`l1-change`). `l1-call` is right only when the choice and its cost are both right; `l1-change` only when the new fact and the new plan are both right.

- **What counts:** the student's first try at an **on-your-own** story (`sim_check`, `firstTry: true`), right or not. Practice answers (`sim_predict`) and replays never count.
- **Badges read the progress record** (`skill-badges-core.js` `firstTriesFromRecord()`), not events, so they follow the student to another device.
- **A badge needs two different lessons.** Each lab is the only one feeding its three skills today, so they can reach "On its way", not Earned, until a second lesson does.

## A simulation with skills (AA-216)

What Did You Just Tell It? is the first simulation outside the Skills Labs whose `items` count: `mon-details` → `dc.privacy.chatbot-details`, `mon-enough` → `dc.privacy.enough-to-help`, `mon-friends` → `dc.privacy.friends-info`. The page sends one `sim_check` for each once Monday is over, and only the first Monday has `firstTry: true`. Tuesday, the practice and every live vote never count.

## A lesson played by level (AA-220)

The Whole Computer has 43 `items`, keyed `<level>:<skill>` (`"1:tabs"`), over 26 `dc.device.*` skills. The skill's `studentName` and `canDo` are the lesson's own words (`SK` in its `model.js`), held there by `tests/the-whole-computer.test.mjs`.

- **What counts:** the first try in the second job of each level, and in the big job (level 4). A wrong step or a hint settles that skill's first try there and then, so leaving and starting again is not a second first try.
- **What never counts:** the first job in each level (the tags are on), the scenes, and the quick check (`check:<level>`, which is not an item).
- **A skill in a level and in the big job** is two items of one skill, so the card can show both.

## A lesson with questions that have no right answer (AA-255)

Talking Through Conflict is played by level too, with `items` keyed `l<level>-<question>`: `l1-know` → `sel.decide.know-or-guess`, `l1-new` → `sel.social.open-question`, `l2-new` → `sel.social.past-label`, `l4-new` → `sel.social.clear-ask`, `l5-sort` and `l5-new` → `sel.self.sort-feedback`. First try only, and the conversations never count.

The Snowball (AA-291) has three `items`: `grow-curve` → `fin.save.growth`, `early-or-more-30` → `fin.save.start-early`, `debt-payment` → `fin.credit.payoff`. The first two are guesses, sent as `sim_predict`; they count only when the event itself says `firstTry: true`, so no other simulation's guess does. The race from 40 is practice.

Reasons for the Seasons (AA-292) has three `items`: `closest` → `sci.space.not-distance` (a guess, sent as `sim_predict`), `singapore` → `sci.space.latitude`, `buenos-aires` → `sci.space.predict-season` (both `sim_check`). First try only. All three carry NGSS MS-ESS1-1, the seasons part.

Wolves & Deer (AA-293) has two `items`: `no-wolves` → `sci.eco.predator-loss` (a guess, sent as `sim_predict`) and `isle-royale` → `sci.eco.predict-place` (`sim_check`). First try only. Both carry NGSS MS-LS2-2. Your turn (30 winters) is practice and has no tag.

Level 3 (Speak Up or Let It Go) has no right answer. An item in this map is read as right or wrong, so the map can't hold "practiced". Its two questions, `l3-cost` and `l3-new`, are saved and sent (`sim_predict`, no `match`) **without a skill**. `sel.decide.name-the-cost` fits them, and would be the tag if the map ever gets a "practiced" state.

## Historias (AA-145)

The five Español stories answer in shapes no lab or game uses, so their `items` use four more key forms, the ones their answers already carry:

| Key | Means | Read from |
| --- | --- | --- |
| `puerta:<n>` | a Puerta (El Viaje, El Mundial, La selva, La Habana), its `n` in the story's `report.json`. A number is never reused: one a new version drops stays in `items` with `retired: true`, so old answers count, nobody is sent there and its skills are left off the lesson's "what it practices" lists (AA-267, AA-286, AA-287, AA-288) | the `choice` event with `category: 'gate'` and `scenarioIndex` n; right when `score` > 0 (the Español report's rule). A Puerta with several blanks is one check |
| `part:<chapter>.<question>` | an El amanecer pause question (choose or pick): its chapter (`c1`…`c7`) and its fixed Spanish question, slugged (`derive.js` `questionSlug`: no accents, lowercase, dashes), since a chapter can hold several stops | `historia_pause_answer` (`part`, `question`, `correct`); every try is sent, the first counts |
| `emb:<slot>` / `adu:<slot>` | a slot of the story's Embarque or Aduana (`checks.json` `slots[].k`, lowercased: `emb:s2`) | the student's own `module_progress/{story}.checks` (`emb`, `adu`: 0 or 1 per slot), as the Español report's growth table reads it; the Aduana counts once finished (`aduDone` not false). Tag a slot's `emb:` and `adu:` to the **same** skills: the card then shows the before and the after as two items of one skill |

- **First try:** a Puerta locks after one answer, so its first `choice` is the first try; a replay adds nothing. Forks are never scored. Embarque is never repeated on resume.
- **On the card:** the card's items say "story question"; reteach names the place: "Use El Viaje, La maleta." (a story in its second version names its stops), "Use El amanecer, the stop in chapter 4." A retired item is counted but never named (AA-287).
- **Not yet:** badges count no historia (`skipsBadges` in `skill-badges-core.js`: a story with no series), as with games and videos. Embarque → Aduana was tagged on El Mundial's first version only (`retired` since AA-287; read from version 1's answers, never the new story's); no story's current checks are tagged yet.
- **check-modules** holds each key to something real (a scored Puerta in `report.json`, a graded stop in `script.js`, a slot of `checks.json`, whose slot i must be `S<i+1>`) and fails a Puerta or a graded stop with no skills.
- **Standards:** every `es.*` skill carries `ACTFL Interpretive Communication` (plus `ACTFL Interpersonal Communication` where it also asks the student to speak with someone), checked against ACTFL's World-Readiness Standards (AA-159, C&LS, 2026-12-20). The coverage map ([`docs/goodblocks/espanol-coverage-map.md`](goodblocks/espanol-coverage-map.md)) no longer limits them.

## Courses (AA-268)

An Español course (a story row with `course`) is weeks of short pieces. Only its **checkpoint** is evidence: one try, no hints, at the end. Its films, stories, games, talks, practice and reviews are never tagged and never count.

- **Key:** `cp:<id>`, a question of the course's checkpoint (`U.checkpoint` in `public/espanol/nivel-1/js/u1.js`). Read from `curso_check` with `firstTry: true`, which the page sends once per student and question, for good. A second go is sent with `firstTry: false` and is read by nothing.
- **Skills of Level 1, Unit 1:** `es.greet.names`, `es.greet.day`, `es.feeling.estar`, `es.sound.vowels` and `es.register.tu-usted` (which El Mundial's first version already used; its id and words are unchanged). Each question carries the skill of its own Can-Do line.
- **Skills of Level 1, Unit 2:** `es.number.1-10` (Estampas' own; its id and words are unchanged), `es.number.11-31`, `es.age.tener`, `es.date.calendar` and `es.date.days`. Two questions each, keys `cp:k1`…`cp:k10`.
- **On the card:** `teach` names the piece that teaches it ("Semana 2, ¿Cómo está?"), so a teacher is sent there and not to the checkpoint.
- **Not yet:** badges count no course, as with the historias (`skipsBadges`).

## The id rule, and never renaming

- Ids are `<domain>.<area>.<skill>[.<detail>]`, lowercase: `es.verb.present.3s`, `sel.social.right-room`, `dc.safety.spot-scam`. Domains today: `es` (Español; AA-145 adds `es.grammar.*`, `es.verb.*`, `es.register.*`, `es.culture.ar.*` and `es.time.*` areas), `sel` (social-emotional), `dc` (digital citizenship), `fin` (money, AA-143: `fin.money.*`; AA-291: `fin.save.*`, `fin.credit.*`), `sci` (science, AA-292: `sci.space.*`; AA-293: `sci.eco.*`). Reuse a domain before adding one.
- **A live id is never renamed.** Reports join old answers to skills through the registry, so a renamed id splits one skill's history in two. Change the `name`, `studentName` or `canDo` freely (they are only words); to retire a skill, take it off every item and leave it in the catalog.
- Reuse a skill across labs when the Can-Do line is the same ability: "Raise it in the right room" is fed by Social Intelligence Cases 2 and 3 and Professional Brand Cases 3 and 5, and the card combines them.

## How to add a skill

1. Add it to `public/data/skills.json` with `name`, `studentName`, `canDo`, `standards` and `reteach`.
   - `canDo` is what a teacher reads on its row: one sentence, "I can…", something a student does, not a topic.
   - `standards`: at least one code, in a current shape (`ISTE 1.x.y`, `CSTA MS-XXX-XX-n`, `CCSS W.6.8` to `W.8.8`, one of the five CASEL competencies, `ACTFL Interpretive/Interpersonal/Presentational Communication`, `PFE Saving 8-5`: the National Standards for Personal Financial Education, always written out where a teacher reads it, `NGSS MS-ESS1-1`), checked against the framework's own documents (`_standardsSources` in `skills.json` says which and when). Never invent one and never write a standard's statement out. `scripts/check-modules.js` fails an empty list and any code outside those shapes (old 2016 codes like `ISTE 2b` fail).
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
- A game's or a video's `items` (AA-144): every key is `cat:` / `scn:` (a game) or `stop:` (a video) and names a real category, scenario or check stop; Pattern Lab has none.
- A course's `items` (AA-268): `cp:<id>`, every checkpoint question tagged with its own Can-Do's skill, and nothing else tagged.
- A historia's `items` (AA-145): `puerta:` / `part:` / `emb:` / `adu:`, each naming something real, and every Puerta and graded stop tagged.
- An Estampas nivel's `items`: as before (AA-115), against the same catalog.
- A lab's `skillRole` (AA-143): `practices` or `introduces`, only on a lab with no `items`, with `practicesSkills` from the catalog.

## On the card (Mission Control → Class → Reports)

- **Reteach first**: the weakest skill with 5 or more students, when it is under 70% right on the first try, with the Case where the class's share is lowest, **Open that report** and **Who needs it**. Otherwise "Nothing urgent".
- **A row per skill**, weakest first: name, Can-Do line, a bar (70% or better teal, 50–69% gold, under 50% orange), the percentage, and "N students · M checks". Under 5 students: "Not enough yet", last.
- **By student** (collapsed): students × skills, ✓ every first try right · ~ some · ✗ none · · not reached, each cell with a text label for screen readers.
- Words: "right on the first try", "It's a first try, not a grade." Never "mastery", never a grade.

## Skill badges, for the student (AA-141, SB1)

A student sees their own skills as badges: in the first section of **My badges** (the dashboard, `#badges`; a "My badges →" link on Profile, "See my badges" in the My skills bar on Home, **My badges** in the avatar menu; AA-154 folded the old My skills page in, and `#skills` lands there) and on a module's finish card. The second section, **milestone badges**, is for finishing (lessons, games, packs, Challenges, historias, Estampas niveles, a video): it is drawn from progress (`badgeList()` in `public/dashboard/index.html`) and **never changes a skill badge**; skill badges come from first tries only (check-invariants `[badges]` holds both). Worked out on their device from answers already collected (`public/js/skill-badges.js` reads them; the rules are `public/js/skill-badges-core.js`); nothing new is stored, except the goal a student picks and the answer to a second question (both below).

- **Earned** ("Badge earned"): right on the first try in **two different moments**, which means two different modules: two labs, a lab and its Challenge, two Estampas niveles. Two items in one module are one moment. Only counted items (`items` here) prove a skill: graded Cases, Challenge scenarios, Estampas items. A `practices` lab never does.
- **On its way** ("1 of 2"): one moment. **Not yet**: none. My badges shows at most 4 Not yet skill badges, from modules the student's class has or they opened.
- **Never lost, never ranked.** A later wrong answer takes nothing away (only the first try counts); no leaderboard, streak or count to beat.
- **No badge** for `sel.self.trusted-adult`, `sel.self.reach-out` or any `classTotalsOnly` skill (`NO_BADGE` in the core).
- **Where to go next** (`derive.js` `nextForSkill`, the same function the teacher's What's next card uses for its rule 2): the first counted item for that skill the student has not answered, preferring a module their teacher assigned, then the skill's `reteach`, then the Challenge of a pack they started, then any other module. Never a `practices` lab; never the module where they already showed it.
- **Words:** "Badge earned", "On its way · n of 2 lessons", "Not yet" (William approved Dec 20). Never "mastered", a grade or a score.
- **How it's earned, on the badge** (AA-154): every skill card says where it was shown, or "Get it right the first time in 2 different lessons" / "Right the first time in 1 of 2 lessons. One more shows it."; every milestone says what to finish.
- **No Strong level yet** (AA-154 looked): "proved first-try in 3+ modules including a Challenge" is reachable for only 4 of today's 61 badgeable skills, so it would read as a locked tier for almost everything. Logged as a follow-up for after SD1.
- `npm run check:invariants` (`[badges]`) holds every Earned badge to two first-try-right items from two different modules, on the demo's students and 400 made-up ones.

### The My skills bar, and a student's goal (AA-206, IC1)

The bar under the hero on student Home (`public/dashboard/my-skills.js`; its rules, pure, in `my-skills-core.js`; what each view draws in `my-skills-views.js`). It opens to one panel with three views, **Chart, Growth and Cards**. All of them count with the one `loadBadges()` read My badges and the lesson tiles use, through `chart()`, so they never disagree (`tests/my-skills.test.mjs` draws every view for made-up students and compares). Students read **mission**; the stored field, the events and teachers' screens say **goal**.

- **Which skills it shows:** only badgeable skills that at least two different badge-counting lessons check (`earnableSkills()` in the badges core, worked out from the registry), plus any already earned. "4 of 68" on My badges counts the same ones. An area with none says "Lessons to try. No badges yet."
- **Chart:** three questions sort the areas and answer in one sentence worked out from the numbers. **Growth:** skills earned over time, from `earnedAt` only; a skill with no date counts from the start of the line; months are the student's own time zone. **Cards:** a card an area, its skills beside it.
- **The next mark** goes up by 5, and the last one is every skill there is. Never a percent, a rank or another student.
- **Which views are on** is `SKILL_VIEWS` in `public/js/site-config.js`; with one left the tabs hide. The last view used is remembered on the device only. `skills_view` counts which view is used, in totals.
- **A goal** is one of those skills, picked by the student: `users/{uid}.skillGoal { skill, at }`. Never a hard-feelings or `classTotalsOnly` skill, and never offered when no unanswered lesson could still count toward it.
- **Order offered:** the class's focus skills, then On its way, then a mix of areas, three at a time.
- **Earned** since they were last here: "Now you can say it:" for that visit, and the mission is cleared. **Missed**: "Not there yet, and that's okay. A new question opens tomorrow." (Try it again, below); a skill with no questions says "Here's another way.", with the other lesson.
- **Teachers** see the goal (Students, the student's panel, Reports → Skills → "Goals students picked", which shows in any class with students, even with no skill-tagged work yet) and can't set or change one. **Activity tracking off:** the goal stays in that browser; no profile field, no events.

### Try it again: a second chance (AA-208, TA1)

A skill missed in a lesson gets one new question on a later day. The rules are `secondChance()`, `missedLessons()` and `badgeStates()` in `public/js/skill-badges-core.js`, so the bar, Chart, Growth, Cards, My badges and the finish card count the same way.

- **Offered when** the badge isn't earned, the skill has an unused question, and a lesson that checks it was answered with nothing right on the first try. In the bar when it's the mission, and in the skill's own line. Never a pop-up.
- **A later day** is a later calendar date where the student is than their latest miss of that skill, in a lesson or here. One question a skill a day.
- **The first pick is final.** Right (score 3) counts as the missed lesson's moment, the one missed first, dated the day it was answered. The other two choices both read "Not there yet, and that's okay." One right answer fills one lesson; a badge still takes two different lessons. A lesson that already counts is never added to.
- **Teachers' numbers don't move.** Second chances are never first tries: no percent, "Reteach first", Skills card or gradebook number reads them (`tests/second-tries.test.mjs`). Only the student's panel does, for a goal: "2 of 2 lessons, one on a second question".
- **The questions** are `public/data/second-questions.json`, approved by William, two for each of five skills. To add some: get his yes on the words, add them with a new id, and update the hash in `tests/second-tries.test.mjs`. `check-modules` holds each to the catalog, to lessons that really check the skill, and to exactly one choice that scores 3. An id that has been live is never reused.
- **Review it first** opens the Lab's Case that teaches the skill (`#case=N`, `jsh/shared/lab-end.js`). A student who hasn't reached that Case lands where they left off.
- **Off switch:** `SECOND_TRIES` in `public/js/site-config.js`. Off, nothing is offered and badges already earned stay. Tracking off, nothing is offered, written or sent.

### The 8 areas (badge colour and icon, by id prefix)

| Area | Ids | Colour / shade | Icon (`/assets/icons/`) |
| --- | --- | --- | --- |
| People | `sel.social.*`, `sel.conflict.*` | `#357889` / `#2D6473` | messages |
| Self | `sel.self.*`, `sel.decide.*` | `#9B3B5A` / `#7A2B45` | think |
| Safe | `dc.safety.*`, `dc.privacy.*`, `dc.security.*` | `#6D5EC4` / `#5B4B8A` | privacy |
| Info | `dc.info.*` | `#2B5FA8` / `#1E4680` | perspective |
| AI | `dc.ai.*` | `#CF4616` / `#B23A0F` | hint (a placeholder until an AI icon is drawn) |
| Name online | `dc.brand.*`, `dc.ethics.*` | `#7C3D8E` / `#5E2C6E` | professional-brand |
| Money | `fin.*` | `#C97D1A` / `#A15E0D` | money |
| Science | `sci.*` | `#1C2E3A` / `#0F1923` (night) | seasons |
| Español | `es.*` | `#B0773A` / `#8B5A2B` | travel |

A new prefix needs a row here and in `AREAS` (`skill-badges-core.js`); `tests/skill-badges.test.mjs` fails while any catalog skill has no area.

## A game played by level (AA-262)

Your Move has 10 `items`, keyed `l<level>-<item>` (`"l2-price"`), over 7 skills. Each has a `label` (a teacher's report uses it), its `level`, and sometimes `teach`: the round that teaches the skill ("Level 1, Round 2"), which the Skills card names as the place to reteach instead of the round that checks it.

- **What counts:** the first try ever, right or wrong, in Round 4 of each level, Level 3 Round 1 (know or guess) and Level 5 Round 3 (news or noise).
- **What never counts, and is never sent:** which move a student plays, which dream they pick, the day they guess, taking a move back, and every round with help.
- **A hidden lesson makes no skill earnable** (`modulesBySkill`, `public/js/skill-badges-core.js`), and a skill only a hidden lesson teaches is left out of search.
