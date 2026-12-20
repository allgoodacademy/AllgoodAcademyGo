# Skill coverage audit v1.0 (2026-12-19)

**Who:** Curriculum & Learning Science and the Instructional Designer, with the Learning Engineer on the data, the Spanish Teacher on Español.
**Why:** William, 2026-12-19: every asset should be mapped to the skill catalog and tagged, so growth can be shown from what students actually did.
**Plan it serves:** Happy Path Map v1.0 (student stage 5, "Own my growth": skill badges). Data rules: [`docs/skills.md`](skills.md) and [`docs/data-dictionary.md`](data-dictionary.md) §11.

Committed from the Notion page of the same name by AA-142 (SK2, batch A), unchanged except for the corrections listed in the changelog at the bottom. Batches B–D (AA-143, AA-144, AA-145) build on this file.

---

## The short version

- **The catalog has 27 skills** (12 digital citizenship, 11 Spanish, 4 social-emotional). **7 of 42 modules are tagged.** *(Before batch A. After it: 40 skills, 13 of 42 modules.)*
- **What already records graded answers:** 29 of 42 modules. They can prove skills once they're tagged (7 already are).
- **What can't prove a skill yet:** 13 modules: the 7 Real World Ready and Room to Think labs, the 5 simulations and Jolene's Lemonade. They don't record a right-or-wrong answer per step, so they are mapped as *Practices* or *Introduces* until they do.
- **Growth comes from pairs.** Each Lab Pack's Challenge re-tests the labs' ideas with new scenarios. Tagging a Challenge to the **same skills** as its labs gives us "first try in the lab → first try in the Challenge" per student, per skill. That's growth, without collecting anything new.
- **This audit proposes about 40 new skills** and reuses existing ones wherever the Can-Do line is the same ability (for example, "raise it in the right room" is fed by Digital Decisions, Room to Think and the Before You Send game).

## The three roles

| Role | What it means | Counts in reports and badges? |
| --- | --- | --- |
| **Proves** | A graded moment with a best answer, recorded per student (a lab Case, a Challenge scenario, a game round, a Puerta, a video check stop) | Yes |
| **Practices** | The student uses the skill, but we can't fairly grade it, or the page doesn't record a graded answer yet | No (shown as "practiced", never as a score) |
| **Introduces** | Sets up a skill (a story, a video without checks, a cold open) | No |

Only **Proves** becomes evidence. A module can mix roles (a lab's warm-up Case introduces; Cases 2–6 prove).

---

## Every module

| # | Module | Type · pack | Graded answers recorded today | Role | Skills (✅ = in catalog, ➕ = proposed below) | Batch |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Social Intelligence | lab · Digital Decisions | ✅ per Case | Proves | ✅ tagged (AA-130) | done |
| 2 | Privacy & Security | lab · DD | ✅ | Proves | ✅ tagged | done |
| 3 | Digital Citizenship | lab · DD | ✅ | Proves | ✅ tagged | done |
| 4 | Professional Brand | lab · DD | ✅ | Proves | ✅ tagged | done |
| 5 | Digital Decisions Challenge | challenge · DD | ✅ 28 scenarios | Proves (growth for 1–4) | ✅ the same 16 DD skills. Each scenario matched to the lab Case that teaches the same move by the C&LS seat: see [DDC matches](#ddc-matches-cls-seat-aa-142) | A ✅ AA-142 |
| 6 | Thinking with AI | lab · AI Decisions | ✅ | Proves | ✅ `dc.ai.hints-not-answers`, ✅ `dc.ai.task-purpose`, ✅ `sel.self.quiz-yourself`, ✅ `dc.ai.follow-class-rule` | A ✅ AA-142 |
| 7 | Fact-Checking AI | lab · AI | ✅ | Proves | ✅ `dc.ai.check-claims`, ✅ `dc.info.verify-citations`, ✅ `dc.ai.keep-fix-drop` | A ✅ AA-142 |
| 8 | AI Companions | lab · AI | ✅ | Proves | ✅ `dc.ai.agreeable-vs-helpful`, ✅ `dc.ai.built-to-keep-you`, ✅ `dc.privacy.chatbot-details`, ✅ `sel.self.trusted-adult` (class totals only) | A ✅ AA-142 |
| 9 | Creating with AI | lab · AI | ✅ (one values Case ungraded) | Proves | ✅ `dc.ai.likeness-consent`, ✅ `dc.ai.say-how-ai-helped`, ✅ `dc.ai.include-with-check` | A ✅ AA-142 |
| 10 | AI Decisions Challenge | challenge · AI | ✅ 24 scenarios | Proves (growth for 6–9) | the AI skills above, each scenario by its teaching Case (one, C3, by Digital Citizenship's) | A ✅ AA-142 |
| 11 | Money as a Skill | lab · Real World Ready | ❌ no per-Case answers | Practices | ➕ `fin.*` (6 skills) | B (proved by #14) |
| 12 | Conflict Has a Winner | lab · RWR | ❌ | Practices | ➕ `sel.conflict.*` (5) | B |
| 13 | Reading the Room | lab · RWR | ❌ | Practices | ➕ `sel.social.*` (5) | B |
| 14 | Real World Ready Challenge | challenge · RWR | ✅ 24 scenarios | Proves | the 16 RWR skills | B |
| 15 | Ten Voices, One Source | lab · Room to Think | ❌ | Practices | ➕ `dc.info.count-origins`, ➕ `dc.info.go-to-origin` | B |
| 16 | The Question Decides the Answer | lab · RTT | ❌ | Practices | ➕ `dc.info.neutral-question`, ➕ `dc.info.look-another-way` | B |
| 17 | Where You Say It | lab · RTT | ❌ | Practices | ✅ `sel.social.right-room`, ➕ `sel.social.who-needs-to-know` | B |
| 18 | The Cost of Later | lab · RTT | ❌ | Practices | ➕ `sel.self.plan-for-others`, ✅ `sel.self.quiz-yourself` (shared with #6), ➕ `sel.self.first-ten-minutes` | B |
| 19 | Room to Think Challenge | challenge · RTT | ✅ 24 scenarios | Proves | the 9 RTT skills | B |
| 20 | Read the Signal | game | ✅ per round, with category | Proves | ✅ `dc.safety.spot-scam` (phishing, safe), ✅ `dc.privacy.app-permissions`, ✅ `dc.safety.data-grab` (privacy); `social` unmapped | C |
| 21 | Before You Send | game | ✅ | Proves | ✅ `sel.social.right-room` (audience-choice), ✅ `sel.social.clear-ask` (self-advocacy, escalation-language), ✅ `sel.self.pause-reply` (tone); `vulnerability` stays unmapped (open C&LS decision since 2026-09-14) | C |
| 22 | The Rumor Mill | game | ✅ | Proves | ✅ `dc.info.verify-before-acting` (misinformation), ➕ `dc.info.check-accuracy` (accuracy), ✅ `dc.brand.audience` (reputation) | C |
| 23 | Money Moves | game | ✅ | Proves | the `fin.*` skills, by its categories | C |
| 24 | Take the Bait | game | ✅ Real or Bait | Proves | ✅ `dc.safety.spot-scam` | C |
| 25 | Pattern Lab | game | ✅ choice events | to check | C&LS to name its skill from the game | C |
| 26 | Ser o Estar | game · Español | ✅ per round | Proves | ➕ `es.grammar.ser-estar` | C |
| 27 | Why Your Brain Does That, ep. 1 | video | ✅ check stops | Proves (checks) | ➕ `sel.self.first-ten-minutes` (shared with #18), C&LS to confirm per stop | C |
| 28 | Why Your Brain Does That, ep. 2 | video | ✅ check stops | Proves (checks) | C&LS to name from the episode's checks | C |
| 29 | El Viaje | story · Español | ✅ Puertas | Proves | ➕ `es.*` from the story's Puertas (Spanish Teacher) | D |
| 30 | El Mundial | story · Español | ✅ Puertas + Embarque → Aduana | Proves (growth built in) | ➕ `es.*` (Spanish Teacher) | D |
| 31 | La Selva | story · Español | ✅ | Proves | ➕ `es.*` | D |
| 32 | La Habana | story · Español | ✅ | Proves | ➕ `es.*` | D |
| 33 | El Amanecer | story · Español | ✅ pause answers | Proves | ➕ `es.*` | D |
| 34–36 | Estampas · Heredia N1–N3 | story · Español | ✅ | Proves | ✅ tagged (AA-115/118); `es.verb.present.3p` has no item yet | done |
| 37 | Water Cycle | sim | ❌ steps only | Practices | science skills to write (NGSS) | parked |
| 38 | Reasons for the Seasons | sim | ❌ | Practices | science | parked |
| 39 | Wolves and Deer | sim | ❌ | Practices | science | parked |
| 40 | Snowball | sim | ❌ | Practices | to write | parked |
| 41 | The Dig | sim | ❌ | Practices | social studies / evidence skills to write | parked |
| 42 | Jolene's Lemonade | challenge (picture book) | ❌ pages only | Introduces | early money ideas, to write | parked |

---

## Proposed catalog additions

Rules from `docs/skills.md`: ids `<domain>.<area>.<skill>`, never renamed; `canDo` is one "I can…" sentence about something a student does; `standards` only where a signed-off coverage map names them, otherwise `[]` and listed for C&LS to complete. Claude Code checks each line against the actual Case or scenario before tagging, and drops or rewords a skill that doesn't match what the item really tests.

### AI Decisions (batch A) — new area `dc.ai.*`, plus two shared skills

Live since AA-142. "Fed by" names the built lab Cases (Case N is step N−1) and the AIC scenario ids as built in `public/educational-games/ai-decisions/index.html` (step = position in `SCENARIO_DATA`).

| id | Student name | Can-Do | Standards (AI coverage map §10) | Fed by |
| --- | --- | --- | --- | --- |
| `dc.ai.hints-not-answers` | Hints, not answers | I can ask AI for a hint instead of the answer when doing the work myself is the point. | ISTE 1.1.a | Thinking Case 2; AIC T1, T6 |
| `dc.ai.task-purpose` | Know what the task is for | I can figure out what an assignment is testing before I decide whether to use AI on it. | ISTE 1.1.a | Thinking Case 3; AIC T2 |
| `sel.self.quiz-yourself` | Quiz yourself | I can study by quizzing myself instead of just rereading. | ISTE 1.1.a (AI Case 4 only) | Thinking Case 4; AIC T3; The Cost of Later Case 4 |
| `dc.ai.follow-class-rule` | Follow the class AI rule | I can read my teacher's AI rule and use AI only the way it allows. | ISTE 1.1.a | Thinking Case 5; AIC T4 |
| `dc.ai.check-claims` | Check what AI says | I can check a confident AI answer somewhere else before I trust it. | ISTE 1.3.b; CCSS W.6.8, W.7.8, W.8.8 | Fact-Checking Cases 2, 4; AIC C1, C4 *(C3 moved, see changelog)* |
| ✅ `dc.info.verify-citations` | (existing) |  |  | Fact-Checking Case 3; AIC C2 |
| ✅ `dc.info.check-source` | (existing, Digital Citizenship) |  |  | AIC C3 *(added, see changelog)* |
| `dc.ai.keep-fix-drop` | Keep, fix or drop | I can decide which parts of an AI answer to keep, fix or drop. | ISTE 1.3.b | Fact-Checking Case 5; AIC C5, C6 |
| `dc.ai.agreeable-vs-helpful` | Agreeing isn't helping | I can tell a chatbot that just agrees with me from advice that actually helps. | ISTE 1.2.c | Companions Case 2; AIC E1 |
| `dc.ai.built-to-keep-you` | Built to keep you chatting | I can spot when a chatbot is built to keep someone chatting, and choose time with real people instead. *(reworded)* | ISTE 1.2.c | Companions Case 3; AIC E2, E3, E6 *(E6 moved here)* |
| `dc.privacy.chatbot-details` | Keep details out of bots | I can keep my school, address and photos out of a chatbot. | ISTE 1.2.d | Companions Case 4; AIC E4 |
| `sel.self.trusted-adult` | Bring it to a person | I can take hard feelings to a trusted adult, not only to a bot. | ISTE 1.2.c | Companions Case 5; AIC E5 *(E6 moved out)*. **Reported to teachers as class totals only** (the lab's existing rule; catalog `classTotalsOnly: true`). |
| `dc.ai.likeness-consent` | Ask before using someone's face | I can get a person's OK before I use their face or voice with AI. | ISTE 1.2.b | Creating Case 2; AIC I1, I5 *(I5 moved here)* |
| `dc.ai.say-how-ai-helped` | Say how AI helped | I can follow the rules for AI in my work and say honestly when something was made with AI. *(reworded)* | ISTE 1.6.b | Creating Case 3; AIC T5, I2, I3 *(I3 added)* |
| `dc.ai.include-with-check` | Use AI to include others | I can use AI to make something work for more people, and check it before I share it. | ISTE 1.2.b, 1.6.b | Creating Case 5; AIC I4, I6 *(I5 moved out)* |

Creating with AI Case 4 (Jordan's apology) is the ungraded values question: **not tagged**.

### DDC matches (C&LS seat, AA-142)

No scenario-to-Case map existed, so each Digital Decisions Challenge scenario was matched to the lab Case that teaches the same move, reading both (`public/educational-games/digital-decisions/index.html` `SCENARIO_DATA`, and each lab's Cases). Scenario numbers are 1-based as students see them; the registry key is the 0-based step (scenario − 1). 25 of 28 tagged.

| Scenario | Premise (best answer) | Matched Case | Skill | Reason |
| --- | --- | --- | --- | --- |
| 1 | Jalen posted the group's project without names (message Jalen to add them) | Social Intelligence 2 (message privately) | `sel.social.right-room` | Raise it privately with the person who can fix it, not in his comments. |
| 2 | Three replies deep with a stranger, a good reply typed (close the app unsent) | Social Intelligence 6 (three seconds) | `sel.self.pause-reply` | The move is not sending the heated reply. |
| 3 | A joke post about a classmate has turned cruel (report, tell a teacher, message the student) | Social Intelligence 5 (report + message Sarah) | `sel.social.upstander` | Help the target without piling on, and bring in an adult. |
| 4 | Classmate's wrong date on the class board (correct it on the board, with a source) | none | untagged | The best answer is a public correction and the private message scores 1, the opposite of "Raise it in the right room"'s Can-Do; no other DD skill is about correcting a fact kindly. |
| 5 | Friend posts "don't talk to me today" (one short message: you're around) | none | untagged | A gentle check-in; no DD skill teaches it (closest is batch B's `sel.social.check-in-gently`, not in the catalog yet). |
| 6 | A fake account in Rosa's name posts insults (tell Rosa, report, tell a teacher) | Social Intelligence 5 | `sel.social.upstander` | Back up the person targeted, report, tell an adult; posting a warning piles on. |
| 7 | Project chat argument, 20 minutes, nothing decided (post a split and ask if it works) | Social Intelligence 4 (the clear ask) | `sel.social.clear-ask` | Say what you want plainly, without taking sides or threats. |
| 8 | New app requires name, birthdate, town (ask a parent first) | Privacy & Security 3 (Marcus's new app) | `dc.privacy.app-permissions` | Weigh what an app asks for against what it needs; when it won't let you say no, bring in a parent. |
| 9 | "Your phone's infected" pop-up with a timer (close the tab) | Privacy & Security 2 (Jordan's phone) | `dc.safety.spot-scam` | Pressure and a countdown are the scam tells. |
| 10 | "Wrong number, but you seem cool, what's your name?" (don't reply, block, report) | Privacy & Security 5 (the friendly message) | `dc.safety.data-grab` | A stranger fishing for who you are: block and report. |
| 11 | Password box wants a capital, number, symbol (five unrelated words) | Privacy & Security 4 (Sarah's campaign page) | `dc.security.passwords` | Passphrase over a short tricky password. |
| 12 | Friend request from a stranger, no mutuals (delete it, check who sees your posts) | Privacy & Security 5 | `dc.safety.data-grab` | Unknown contact reaching in; decline and close what they could see. |
| 13 | Gift-card survey asks parents' names, phones, income (close it, tell a parent) | Privacy & Security 5 and 2 | `dc.safety.data-grab`, `dc.safety.spot-scam` | Fishing for family info, and a prize lure: both moves. |
| 14 | Library Chromebook still signed in at the bell (sign out) | Privacy & Security 6 (signed in at Jordan's) | `dc.security.sign-out` | Closing the lid isn't signing out. |
| 15 | A site with no author and more detail (search its name in a new tab) | Digital Citizenship 2 (Sarah's history project) | `dc.info.check-source` | Leave the site to find out who's behind it. |
| 16 | Best photo from an image search, no license (licensed-for-reuse images, with credit) | Digital Citizenship 4 (Jordan's drawing) | `dc.ethics.credit-creators` | Use what the rules allow, and credit it. |
| 17 | A drawing reposted without its artist (find the artist, share the original) | Digital Citizenship 4 | `dc.ethics.credit-creators` | The same move as Jordan's drawing. |
| 18 | A chatbot gives three facts with sources (look up each one) | Digital Citizenship 3 (Marcus's three sources) | `dc.info.verify-citations` | Look up every source an AI gives. |
| 19 | A friend's fundraiser for an unknown charity (look it up first) | Digital Citizenship 5 (Sarah's fundraiser) | `dc.info.verify-before-acting` | Check before you give or share. |
| 20 | Slurs in a game's voice chat (block and report) | Digital Citizenship 6 (the lobby) | `dc.safety.report-block` | Report and block, don't answer back. |
| 21 | A fake-looking headline screenshot shared 40 times (check the outlet's site, tell your friend) | Digital Citizenship 5 | `dc.info.verify-before-acting` | Check a post yourself before it spreads; tell the friend, not the replies. |
| 22 | A form asks for your social accounts; an old one is unread for two years (read it back first) | Professional Brand 2 (the old account) | `dc.brand.audience` | Predict what a reader will see before you list it. |
| 23 | An app lost your work; an angry review is ready (send it as a bug report) | Professional Brand 3 (Marcus's review) | `sel.social.right-room` | The same facts to the people who can fix it. |
| 24 | Partner's section copied from Wikipedia (tell him, offer to rewrite it together) | Professional Brand 4 (Jordan's section) | `dc.ethics.credit-creators` | The lab tags this Case to credit; the same move. |
| 25 | Cade's side-chat jokes with the screen share on (message Cade now) | Professional Brand 5 (the screen share) | `dc.brand.audience`, `sel.social.right-room` | Know who can see it, and tell him privately; the lab tags both. |
| 26 | Tagged in a party video that tops your search results (untag, ask her to take it down) | Professional Brand 6 (the tag) | `dc.brand.fix-at-source` | Fix it at the source. |
| 27 | An old post you no longer agree with is going around (say so once, in your own words) | none | untagged | Owning an old post is not taught by any DD Case; "Fix it at the source" is untagging and takedowns. |
| 28 | The recommending teacher follows you (keep posting as yourself, deciding before each post) | Professional Brand 2 | `dc.brand.audience` | Decide each post knowing who can see it. |

### Real World Ready (batch B) — new domain `fin`, new area `sel.conflict`, more `sel.social`

Standards: the RWR coverage map claims CASEL competencies at the GoodBlock level only, so every skill ships `standards: []` and is listed for C&LS (CASEL: Money → Responsible Decision-Making · Self-Management; Conflict → Relationship Skills · Self-Management; Reading the Room → Social Awareness).

| id | Can-Do | Challenge items |
| --- | --- | --- |
| `fin.fair-split` | I can split a shared cost by how much each person uses it, not just down the middle. | M1, M2 |
| `fin.real-price` | I can count waiting longer for my goal as part of what something really costs. | M3 |
| `fin.pressure-sale` | I can spot a "sale ends tonight" push and stick to my own plan. | M4 |
| `fin.terms-first` | I can agree on clear terms before I hold or lend money. | M5, M6 |
| `fin.enough` | I can tell when paying more stops getting me anything more. | M7 |
| `fin.ask` | I can ask about a price or a flaw, because asking is just getting information. | M8 |
| `sel.conflict.third-option` | I can look for an answer that gives both sides what they really need. | C1, C3 |
| `sel.conflict.name-pattern` | I can name a pattern calmly instead of trying to win the argument. | C2 |
| `sel.conflict.stay-out` | I can decline to take a side when two friends both want me to. | C4 |
| `sel.conflict.effective-over-right` | I can choose what will work over proving I'm right, even with people watching. | C6, C7 |
| `sel.conflict.repair` | I can accept an imperfect apology, and admit it when I'm the one who's wrong. | C5, C8 |
| `sel.social.check-the-read` | I can check what's really going on before I react to a signal. | R1, R2, R8 |
| `sel.social.more-than-first-impression` | I can wait for more than a first impression before deciding what someone is like. | R3 |
| `sel.social.not-about-me` | I can notice when someone's mood probably isn't about me. | R4 |
| `sel.social.adjust-live` | I can notice when something I said lands badly and adjust right away. | R5, R6 |
| `sel.social.check-in-gently` | I can notice when "I'm fine" doesn't sound fine, and check in without pushing. | R7 |

### Room to Think (batch B)

Standards: `[]`, listed for C&LS (the live For Teachers table names a CASEL competency per GoodBlock; ISTE is not claimed).

| id | Can-Do | Challenge items |
| --- | --- | --- |
| `dc.info.count-origins` | I can count how many real sources are behind a claim, not how many times it's repeated. | S1, S2, S3, S6 |
| `dc.info.go-to-origin` | I can go to the original source a post names before I believe it. | S4, S5 |
| `dc.info.neutral-question` | I can search with a question that doesn't already contain the answer. | Q1, Q3, Q5, Q6 |
| `dc.info.look-another-way` | I can check whether my sources all came from looking one way, and look another way too. | Q2, Q4 |
| ✅ `sel.social.right-room` | (existing, now also fed by Room to Think) | A1, A2, A3, A5 |
| `sel.social.who-needs-to-know` | I can decide who actually needs to know something, without making it a secret. | A4, A6 |
| `sel.self.plan-for-others` | I can start early enough to leave room for other people's schedules and a second try. | L1, L2, L3, L5 |
| ✅ `sel.self.quiz-yourself` | (shared with AI Decisions) | L6 |
| `sel.self.first-ten-minutes` | I can do the first ten minutes of a job now, so I find problems while there's still time to fix them. | L4 |

### Games and videos (batch C)

| id | Can-Do | Fed by |
| --- | --- | --- |
| `dc.info.check-accuracy` | I can check whether a claim is accurate before I repeat it. | The Rumor Mill, `accuracy` rounds |
| `es.grammar.ser-estar` | I can choose ser or estar to match what a sentence means. | Ser o Estar rounds |

### Español historias (batch D)

The Spanish Teacher writes the `es.*` skills from each story's Puertas and pause questions (same style as the 11 Estampas skills: one comprehension ability per line, "I can understand… when I hear it"). Claude Code drafts them from the story files; each ships `standards: []` until a signed-off map names ACTFL / Georgia codes.

---

## Batches (prompts queued in Notion)

| Batch | Work item | What | Why this order |
| --- | --- | --- | --- |
| A | AA-142 · SK2 | Tag the 4 AI labs and the AIC; tag the DDC to the existing DD skills | Everything is already recorded and in Mission Control's data. Gives the first two growth pairs. |
| B | AA-143 · SK3 | Add the RWR and RTT Challenges to Mission Control's data; add their skills; tag them | The Challenges record answers; the labs don't yet, so they're mapped as Practices. |
| C | AA-144 · SK4 | Tag games (by round category) and video check stops; extend the skills join to those event shapes | Needs a small change to how reports read evidence. |
| D | AA-145 · SK5 | Draft and tag `es.*` skills for the five historias | Needs the Spanish Teacher's skill writing. |

## Parked (not prompted yet)

- **Rebuild the 7 RWR and RTT labs to record a graded answer per Case** (v2 chassis, goodblock-builder rebuild path). Until then, those labs can't be the "before" half of a growth pair.
- **Science and social studies skills for the 5 simulations**, and a graded check in each sim.
- **Jolene's Lemonade** skills (early money ideas).
- **A growth view** (lab first try → Challenge first try, per skill) in Mission Control and Insider, once batch A is live.
- **Skill badges** (AA-141), designed by the Art Director, built once batches A–B are live.

## Open for C&LS

- Read the Signal's `social` category, and Pattern Lab's skill.
- `vulnerability` (open since 2026-09-14): build content for it or fold it into an existing skill.
- Standards for every `standards: []` skill above.

## Decided by the C&LS seat (2026-12-19)

There is no outside curriculum reviewer; the Curriculum & Learning Science seat makes these calls, and they override anything above that says "for C&LS" or "Open for C&LS".

- **Read the Signal `social`:** tagged by scenario, not category (rumors about a person → `sel.social.upstander`; anonymous harassment → `dc.safety.report-block`; home address or location → `dc.safety.data-grab`; AI-written essay → `dc.ai.follow-class-rule`; no fit → untagged).
- **`vulnerability`:** becomes `sel.self.reach-out` ("I can send the honest message that matters, like asking a friend for support, instead of deleting it out of fear."), proved by Before You Send's 8 rounds, reported to teachers as class totals only.
- **Pattern Lab:** Practices, not tagged. A skill score from adaptive aptitude-style items would read as a test-prep claim we can't support.
- **Videos:** Ep. 1 check stops → `sel.self.first-ten-minutes`; Ep. 2 → `sel.self.quiz-yourself`. Pulse and think-deeper stops are never evidence.
- **Standards:** Real World Ready and Room to Think skills get the CASEL competency the live For Teachers table already claims for their GoodBlock. Español skills get ACTFL modes from a new `docs/goodblocks/espanol-coverage-map.md`, sources opened live. Nothing is guessed.
- **DDC matches:** decided by the C&LS seat in the AA-142 session and recorded in this doc ([DDC matches](#ddc-matches-cls-seat-aa-142)).

---

## Changelog

- 2026-12-19 · v1.0 · the audit, in Notion.
- 2026-12-20 · AA-142 · committed to the repo. Batch A marked live in "Every module".
- 2026-12-20 · AA-142 · correction: AIC **C3** (an energy-drink group's ".org" site; best answer "Search who's behind the group") moves from `dc.ai.check-claims` to the existing `dc.info.check-source`. It tests who is behind a source, not an AI claim. It is Digital Citizenship Case 2's move, so C3 pairs with that lab.
- 2026-12-20 · AA-142 · correction: AIC **E6** as built is a friend spending lunches on a chatbot app (best: "Pull them into the conversation"), not the coverage map's practice-an-apology scenario. It moves from `sel.self.trusted-adult` to `dc.ai.built-to-keep-you`.
- 2026-12-20 · AA-142 · correction: `dc.ai.built-to-keep-you` Can-Do reworded from "I can spot when an app is designed to keep me talking, and step away." to "I can spot when a chatbot is built to keep someone chatting, and choose time with real people instead." AIC E2 (the cousin whose chatbot "gets her better": invite her out) and E6 are about choosing real people, for a friend as well as yourself, and "step away" didn't describe them. Companions Case 3 and AIC E3 still fit.
- 2026-12-20 · AA-142 · correction: AIC **I5** as built is a teammate who doesn't want her face on an AI-styled poster (best: "Use her jersey number instead"), not the coverage map's school-AI-rules scenario. It moves from `dc.ai.include-with-check` to `dc.ai.likeness-consent`.
- 2026-12-20 · AA-142 · correction: AIC **I3** as built is a realistic AI picture of the school flooded (best: "Skip it, or label it AI-made"), not the coverage map's AI-apology scenario. The audit had left it untagged; it is now tagged to `dc.ai.say-how-ai-helped`.
- 2026-12-20 · AA-142 · correction: `dc.ai.say-how-ai-helped` Can-Do reworded from "I can say honestly when and how AI helped make my work." to "I can follow the rules for AI in my work and say honestly when something was made with AI." AIC I2 (poetry night says "a poem you wrote") scores reading the AI poem with a disclosure as only 1, so the item tests following the rule, not only disclosing. Creating Case 3 ("Check the rules and say AI made it") teaches both halves, and I3 is labeling something AI-made.
- 2026-12-20 · AA-142 · note, not a change: the coverage map's C4 (a sports-injury health answer) is AIC C4 as built, and Fact-Checking AI Case 4 as built is Marcus checking the Great Wall claim. Both are checking a confident AI answer elsewhere, so both are `dc.ai.check-claims`, as the audit said.
- 2026-12-20 · AA-142 · `sel.self.trusted-adult` carries `classTotalsOnly: true` in the catalog. The AIC's E5 isn't a class-only step in the page, but its skill's results show as class totals only wherever the skill appears.
