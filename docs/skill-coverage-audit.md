# Skill coverage audit v1.0 (2026-12-19)

**Who:** Curriculum & Learning Science and the Instructional Designer, with the Learning Engineer on the data, the Spanish Teacher on Español.
**Why:** William, 2026-12-19: every asset should be mapped to the skill catalog and tagged, so growth can be shown from what students actually did.
**Plan it serves:** Happy Path Map v1.0 (student stage 5, "Own my growth": skill badges). Data rules: [`docs/skills.md`](skills.md) and [`docs/data-dictionary.md`](data-dictionary.md) §11.

Committed from the Notion page of the same name by AA-142 (SK2, batch A), unchanged except for the corrections listed in the changelog at the bottom. Batches B–D (AA-143, AA-144, AA-145) build on this file.

---

## The short version

- **The catalog has 27 skills** (12 digital citizenship, 11 Spanish, 4 social-emotional). **7 of 42 modules are tagged.** *(Before batch A. After it: 40 skills, 13 of 42 modules. After batch B: 63 skills, 15 of 42.)*
- **What already records graded answers:** 29 of 42 modules. They can prove skills once they're tagged (7 already are).
- **What can't prove a skill yet:** 10 modules *(13 before AA-204)*: the 4 Room to Think labs, the 5 simulations and Jolene's Lemonade. They don't record a right-or-wrong answer per step, so they are mapped as *Practices* or *Introduces* until they do.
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
| 7 | Fact-Checking AI | lab · AI | ✅ | Proves | ✅ `dc.ai.check-claims`, ✅ `dc.info.verify-citations`, ✅ `dc.ai.keep-fix-drop`, ✅ `dc.info.check-accuracy` (Case 4) | A ✅ AA-142, AA-156 |
| 8 | AI Companions | lab · AI | ✅ | Proves | ✅ `dc.ai.agreeable-vs-helpful`, ✅ `dc.ai.built-to-keep-you`, ✅ `dc.privacy.chatbot-details`, ✅ `sel.self.trusted-adult` (class totals only) | A ✅ AA-142 |
| 9 | Creating with AI | lab · AI | ✅ (one values Case ungraded) | Proves | ✅ `dc.ai.likeness-consent`, ✅ `dc.ai.say-how-ai-helped`, ✅ `dc.ai.include-with-check` | A ✅ AA-142 |
| 10 | AI Decisions Challenge | challenge · AI | ✅ 24 scenarios | Proves (growth for 6–9) | the AI skills above, each scenario by its teaching Case (one, C3, by Digital Citizenship's) | A ✅ AA-142 |
| 11 | Money as a Skill | lab · Real World Ready | ✅ Cases 2–6 | Proves | ✅ `fin.money.*` (6 skills) | B ✅ AA-143, AA-204 |
| 12 | Conflict Has a Winner | lab · RWR | ✅ Cases 2–6 | Proves | ✅ `sel.conflict.*` (5) | B ✅ AA-143, AA-204 |
| 13 | Reading the Room | lab · RWR | ✅ Cases 2–6 | Proves | ✅ `sel.social.*` (5) | B ✅ AA-143, AA-204 |
| 14 | Real World Ready Challenge | challenge · RWR | ✅ 24 scenarios | Proves (growth for 11–13) | the 16 RWR skills, all 24 scenarios: see the [coverage map](goodblocks/real-world-ready-coverage-map.md) (AA-204) | B ✅ AA-143, AA-204 |
| 15 | Ten Voices, One Source | lab · Room to Think | ❌ | Practices (`skillRole`) | ✅ `dc.info.count-origins`, ✅ `dc.info.go-to-origin` | B ✅ AA-143 |
| 16 | The Question Decides the Answer | lab · RTT | ❌ | Practices (`skillRole`) | ✅ `dc.info.neutral-question`, ✅ `dc.info.look-another-way` | B ✅ AA-143 |
| 17 | Where You Say It | lab · RTT | ❌ | Practices (`skillRole`) | ✅ `sel.social.right-room`, ✅ `sel.social.who-needs-to-know` | B ✅ AA-143 |
| 18 | The Cost of Later | lab · RTT | ❌ | Practices (`skillRole`) | ✅ `sel.self.plan-for-others`, ✅ `sel.self.first-ten-minutes` *(`sel.self.quiz-yourself` dropped, see changelog)* | B ✅ AA-143 |
| 19 | Room to Think Challenge | challenge · RTT | ✅ 24 scenarios | Proves | the 8 RTT skills, all 24 scenarios | B ✅ AA-143 |
| 20 | Read the Signal | game | ✅ per round, with category | Proves | ✅ `dc.safety.spot-scam` (phishing, safe, safe-recognition), ✅ `dc.privacy.app-permissions` (permissions); `privacy` and `social` by scenario: see [Games and videos matches](#games-and-videos-matches-cls-seat-aa-144) | C ✅ AA-144 |
| 21 | Before You Send | game | ✅ | Proves | ✅ `sel.social.right-room` (audience-choice), ✅ `sel.social.clear-ask` (self-advocacy, escalation-language), ✅ `sel.self.pause-reply` (tone-under-emotion, and the public-insult round), ✅ `sel.self.reach-out` (vulnerability, class totals only) | C ✅ AA-144 |
| 22 | The Rumor Mill | game | ✅ | Proves | ✅ `dc.info.verify-before-acting` (misinformation, reputation), ✅ `dc.info.check-accuracy` (accuracy) | C ✅ AA-144 |
| 23 | Money Moves | game | ✅ | Proves | ✅ `fin.money.ask` (financial-conversations, one store-credit round), ✅ `fin.money.pressure-sale` (predatory-offer), ✅ `dc.safety.spot-scam` (the gift-card text); 7 categories untagged | C ✅ AA-144 |
| 24 | Take the Bait | game | ✅ Real or Bait | Proves | ✅ `dc.safety.spot-scam` | C ✅ AA-144 |
| 25 | Pattern Lab | game | ✅ choice events | Practices (never tagged) | none: an aptitude-style score would read as a test-prep claim (board ethics rule) | C ✅ AA-144 |
| 26 | Ser o Estar | game · Español | ✅ per round | Proves | ✅ `es.grammar.ser-estar` (all 24 items) | C ✅ AA-144 |
| 27 | Why Your Brain Does That, ep. 1 | video | ✅ check stops | Proves (checks) | ✅ `sel.self.first-ten-minutes` (stops s2, s3) | C ✅ AA-144 |
| 28 | Why Your Brain Does That, ep. 2 | video | ✅ check stops | Proves (checks) | ✅ `sel.self.quiz-yourself` (stops s2, s3) | C ✅ AA-144 |
| 29 | El Viaje | story · Español | ✅ Puertas | Proves | ✅ `es.grammar.past.background-event` (all 4 stops, `puerta:6` to `9`, since AA-288; the first version also proved `es.register.tu-usted`, `es.verb.conditional` and `es.verb.subjunctive.unknown`) | D ✅ AA-145 |
| 30 | El Mundial | story · Español | ✅ | Proves | ✅ `es.verb.past.meaning-change` (all 4 stops, `puerta:6` to `9`, since AA-287; the first version also proved `es.culture.ar.vos` and `es.grammar.past.background-event`) | D ✅ AA-145 |
| 31 | La Selva | story · Español | ✅ | Proves | reused: `es.plural.article` (all 4 stops, `puerta:5` to `8`, since AA-286; the first version also proved `es.adj.color` and `es.number.1-10`) | D ✅ AA-145 |
| 32 | La Habana | story · Español | ✅ | Proves | reused: `es.grammar.ser-estar` (all 4 stops; V2 since AA-267) | D ✅ AA-145 |
| 33 | El Amanecer | story · Español | ✅ pause answers | Proves | ✅ `es.grammar.tener-que`, ✅ `es.grammar.hay`, ✅ `es.time.day-parts`; reused `es.listen.question-words`, `es.adj.size`, `es.adj.color` (all 9 graded stops) | D ✅ AA-145 |
| 34–36 | Estampas · Heredia N1–N3 | story · Español | ✅ | Proves | ✅ tagged (AA-115/118); `es.verb.present.3p` has no item yet | done |
| 37 | Water Cycle | sim | ❌ steps only | Practices | science skills to write (NGSS) | parked |
| 38 | Reasons for the Seasons | sim | ✅ first tries | Proves | ✅ `sci.space.not-distance` (`closest`), ✅ `sci.space.latitude` (`singapore`), ✅ `sci.space.predict-season` (`buenos-aires`) | ✅ AA-292 |
| 39 | Wolves & Deer | sim | ✅ first tries | Proves | ✅ `sci.eco.predator-loss` (`no-wolves`), ✅ `sci.eco.predict-place` (`isle-royale`); Your turn is practice | ✅ AA-293 |
| 40 | The Snowball | sim | ✅ first tries | Proves | ✅ `fin.save.growth` (`grow-curve`), ✅ `fin.save.start-early` (`early-or-more-30`), ✅ `fin.credit.payoff` (`debt-payment`) | ✅ AA-291 |
| 41 | The Dig | sim | ❌ | Practices | social studies / evidence skills to write | parked |
| 42 | Jolene's Lemonade | challenge (picture book) | ❌ pages only | Introduces | early money ideas, to write | parked |
| 43 | What Did You Just Tell It? | sim | ✅ first Monday, per skill | Proves | ✅ `dc.privacy.chatbot-details` (`mon-details`), ✅ `dc.privacy.enough-to-help` (`mon-enough`), ✅ `dc.privacy.friends-info` (`mon-friends`) | ✅ AA-216 |
| 44 | The Whole Computer | sim | ✅ second job in each level + the big job, per skill | Proves | ✅ 26 `dc.device.*` skills (`<level>:<skill>`): 26 in the levels, 17 of them again in the big job | ✅ AA-220 |
| 45 | Talking Through Conflict | sim | ✅ the questions around each talk, per skill; the talks and level 3 never | Proves | ✅ `sel.decide.know-or-guess` (`l1-know`), ✅ `sel.social.open-question` (`l1-new`), ✅ `sel.social.past-label` (`l2-new`), ✅ `sel.social.clear-ask` (`l4-new`), ✅ `sel.self.sort-feedback` (`l5-sort`, `l5-new`) | ✅ AA-255 |
| 46 | Your Move | sim | ✅ Round 4 of each level, Level 3 Round 1 and Level 5 Round 3 | Proves | ✅ 7 skills over 10 items (`l1-mine` … `l5-plan`), 2 of them new | ✅ AA-262 (hidden until YM2) |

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

Live since AA-143. Standards are the CASEL competencies the live For Teachers table claims for each GoodBlock (C&LS seat, 2026-12-19); no ISTE, which isn't claimed for this pack. The audit's `fin.<skill>` ids had two parts and the id rule needs three, so they ship as `fin.money.<skill>`. Challenge items are the coverage map's ids; the code's scenario order is the same (M1–M8, C1–C8, R1–R8 are steps 0–23).

| id | Teacher name | Can-Do | CASEL (live For Teachers table) | Challenge items |
| --- | --- | --- | --- | --- |
| `fin.money.fair-split` | Split costs by use | I can split a shared cost by how much each person uses it, not just down the middle. | Responsible Decision-Making · Self-Management | M1, M2 |
| `fin.money.real-price` | Count the wait in the price | I can count waiting longer for my goal as part of what something really costs. | Responsible Decision-Making · Self-Management | M3 |
| `fin.money.pressure-sale` | Stick to the plan in a sale | I can spot a "sale ends tonight" push and stick to my own plan. | Responsible Decision-Making · Self-Management | M4 |
| `fin.money.terms-first` | Agree terms on money | I can agree on clear terms before I hold or lend money, and raise it plainly when nobody did. | Responsible Decision-Making · Self-Management | M5, M6 |
| `fin.money.enough` | Know when more isn't better | I can tell when paying more stops getting me anything more. | Responsible Decision-Making · Self-Management | M7 |
| `fin.money.ask` | Ask about the price | I can ask about a price or a flaw, because asking is just getting information. | Responsible Decision-Making · Self-Management | M8 |
| `sel.conflict.third-option` | Find the option for both | I can look for an answer that gives both sides what they really need. | Relationship Skills · Self-Management | C1, C3 |
| `sel.conflict.name-pattern` | Name the pattern calmly | I can name a pattern calmly instead of trying to win the argument. | Relationship Skills · Self-Management | C2 |
| `sel.conflict.stay-out` | Don't be the judge | I can decline to take a side when two friends both want me to. | Relationship Skills · Self-Management | C4 |
| `sel.conflict.effective-over-right` | Choose what works over being right | I can choose what will work over proving I'm right, even with people watching. | Relationship Skills · Self-Management | C6, C7 |
| `sel.conflict.repair` | Repair after a fight | I can say what a weak apology left out without holding a grudge, and admit it when I'm the one who's wrong. | Relationship Skills · Self-Management | C5, C8 |
| `sel.social.check-the-read` | Check the read first | I can check what's really going on before I react to a signal. | Social Awareness | R1, R2, R6, R8 |
| `sel.social.more-than-first-impression` | Look past a first impression | I can wait for more than a first impression before deciding what someone is like. | Social Awareness | R3 |
| `sel.social.not-about-me` | Not everything is about me | I can notice when someone's mood probably isn't about me. | Social Awareness | R4 |
| `sel.social.adjust-live` | Adjust when it lands badly | I can notice when something I said lands badly and adjust right away. | Social Awareness | R5 |
| `sel.social.check-in-gently` | Check in without pushing | I can notice when "I'm fine" doesn't sound fine, and check in without pushing. | Social Awareness | R7 |

### Room to Think (batch B)

Live since AA-143. Standards as for Real World Ready (the live table names a CASEL competency per GoodBlock; ISTE is not claimed). S1–S6, Q1–Q6, A1–A6 and L1–L6 are steps 0–23.

| id | Teacher name | Can-Do | CASEL (live For Teachers table) | Challenge items |
| --- | --- | --- | --- | --- |
| `dc.info.count-origins` | Count the sources, not the repeats | I can count how many real sources are behind a claim, not how many times it's repeated. | Responsible Decision-Making · Social Awareness | S1, S2, S3, S6 |
| `dc.info.go-to-origin` | Go to the original source | I can go to the original source a post names, or someone who'd really know, before I believe it. | Responsible Decision-Making · Social Awareness | S4, S5 |
| `dc.info.neutral-question` | Ask a question that doesn't answer itself | I can search, or ask, with a question that doesn't already contain the answer. | Responsible Decision-Making | Q1, Q3, Q5, Q6 |
| `dc.info.look-another-way` | Look another way too | I can check whether my sources all came from looking one way, and look another way too. | Responsible Decision-Making | Q2, Q4 |
| ✅ `sel.social.right-room` | (existing, now also fed by Room to Think; standards from Social Intelligence) |  |  | A1, A2, A3, A4, A5 |
| `sel.social.who-needs-to-know` | Tell who needs to know | I can decide who actually needs to know something, without making it a secret. | Relationship Skills · Social Awareness | A6 |
| `sel.self.plan-for-others` | Leave room for other people | I can start early enough to leave room for other people's schedules and a second try. | Self-Management · Responsible Decision-Making | L1, L2, L3, L5, L6 |
| `sel.self.first-ten-minutes` | Do the first ten minutes now | I can do the first ten minutes of a job now, so I find problems while there's still time to fix them. | Self-Management · Responsible Decision-Making | L4 |

### RWR and RTT matches (C&LS seat, AA-143)

> **The RWR rows below are the first build's questions.** AA-204 replaced all 24; the live matches are in the [coverage map](goodblocks/real-world-ready-coverage-map.md). The RTT rows are current.

The maps' ids are not in the code, so each `SCENARIO_DATA` scenario was matched to its map row by content, reading the premise and the best answer (score 3) in `public/educational-games/real-world-ready/index.html` and `public/educational-games/room-to-think/index.html`. Every scenario matched its row in order (the pages also label them in comments). Code index is the 1-based `scenarioIndex` students' answers carry; the registry key is index − 1. **48 of 48 tagged.**

| Code index | Map id | Best answer (as built) | Skill | Reason |
| --- | --- | --- | --- | --- |
| RWR 1 | M1 | Say you'd rather put in less | `fin.money.fair-split` | Split a one-off cost by use. |
| RWR 2 | M2 | Pass, chip in if you use it more | `fin.money.fair-split` | The same split, recurring. |
| RWR 3 | M3 | Leave it, come back in a couple of days | `fin.money.real-price` | The wait is part of the price. |
| RWR 4 | M4 | Skip it, you didn't want it an hour ago | `fin.money.pressure-sale` | A deadline push on an unplanned buy. |
| RWR 5 | M5 | Say yes, with the conditions | `fin.money.terms-first` | Terms before holding the money. |
| RWR 6 | M6 | Mention it lightly and directly | `fin.money.terms-first` | No terms were set; raising it plainly is the repair. Can-Do widened to cover it. |
| RWR 7 | M7 | Read what the extra $27 buys | `fin.money.enough` | Where more money stops buying more. |
| RWR 8 | M8 | Point out the damage and ask | `fin.money.ask` | Asking is information. |
| RWR 9 | C1 | Ask what they're worried about, say yours | `sel.conflict.third-option` | Needs under positions, to find an option for both. |
| RWR 10 | C2 | Name the pattern plainly, once | `sel.conflict.name-pattern` | Naming the pattern, not winning. |
| RWR 11 | C3 | Ask what would have to be true for a yes | `sel.conflict.third-option` | Interests under the standoff. |
| RWR 12 | C4 | Don't be the judge, stay there for both | `sel.conflict.stay-out` | Decline the frame. |
| RWR 13 | C5 | Name one thing missing from the apology | `sel.conflict.repair` | Repair without holding out. Can-Do reworded: the best answer isn't plain acceptance. |
| RWR 14 | C6 | State it once, then leave the thread | `sel.conflict.effective-over-right` | Effective over right. |
| RWR 15 | C7 | Ask what specifically wouldn't work | `sel.conflict.effective-over-right` | The idea, not the person, with an audience. |
| RWR 16 | C8 | Say you're wrong straight away | `sel.conflict.repair` | Admitting it is the repair. |
| RWR 17 | R1 | Wait for more before deciding | `sel.social.check-the-read` | A thin signal isn't a conclusion. |
| RWR 18 | R2 | Ask one person lightly | `sel.social.check-the-read` | Check the read before acting. |
| RWR 19 | R3 | Update the first read | `sel.social.more-than-first-impression` | Newer evidence over day one. |
| RWR 20 | R4 | It's aimed at the whole room | `sel.social.not-about-me` | Not about me. |
| RWR 21 | R5 | Check in with them privately afterwards | `sel.social.adjust-live` | Noticed it landed badly; adjust. |
| RWR 22 | R6 | Note it, stay normal, see what fits later | `sel.social.check-the-read` | Sitting with an ambiguous signal is checking the read, not adjusting live (audit corrected). |
| RWR 23 | R7 | Accept what they said, leave a door open | `sel.social.check-in-gently` | Check in without pushing. |
| RWR 24 | R8 | Notice 'cool' doesn't tell you much | `sel.social.check-the-read` | Don't act on an uncorrected first read. |
| RTT 1 | S1 | Open the study the three link to | `dc.info.count-origins` | Four articles, one origin. |
| RTT 2 | S2 | Message the coach | `dc.info.count-origins` | Six repeats, no source: one rumour. |
| RTT 3 | S3 | Look for a review that describes a problem | `dc.info.count-origins` | Forty reviews, one actor. |
| RTT 4 | S4 | Find the paper's article and read it | `dc.info.go-to-origin` | Go to the named origin. |
| RTT 5 | S5 | Ask someone who has had her | `dc.info.go-to-origin` | Go to someone with access. |
| RTT 6 | S6 | Keep both accounts as two | `dc.info.count-origins` | The honest count can be higher. |
| RTT 7 | Q1 | Search "Nexa 7 review", read best and worst | `dc.info.neutral-question` | Drop the answer from the question. |
| RTT 8 | Q2 | Search "does homework help" too | `dc.info.look-another-way` | The list records how you looked; look another way. |
| RTT 9 | Q3 | Search the name alone, read the leaflet | `dc.info.neutral-question` | Searching a category returns it. |
| RTT 10 | Q4 | Ask someone who dropped it | `dc.info.look-another-way` | Sampling the people another way. |
| RTT 11 | Q5 | Search the company name alone | `dc.info.neutral-question` | An empty "scam" search isn't a result. |
| RTT 12 | Q6 | Reword to "How is it working for you?" | `dc.info.neutral-question` | The same move in a question you write. Can-Do widened to "search, or ask". |
| RTT 13 | A1 | Tell him in the car | `sel.social.right-room` | Private, with the person who can fix it. |
| RTT 14 | A2 | One sentence to him only | `sel.social.right-room` | Private, not soft. |
| RTT 15 | A3 | Catch her in the stockroom | `sel.social.right-room` | Not in front of the queue. |
| RTT 16 | A4 | Something true and small now, properly later | `sel.social.right-room` | Honest, and the real talk in private: right room (audit had who-needs-to-know). |
| RTT 17 | A5 | Tell your partner quietly first | `sel.social.right-room` | Escalation in order: the person first. |
| RTT 18 | A6 | Tell the group the date moved, not why | `sel.social.who-needs-to-know` | Quiet is not secret. |
| RTT 19 | L1 | Play it to her badly this Thursday | `sel.self.plan-for-others` | Her Thursdays are the constraint. |
| RTT 20 | L2 | Fill it in now | `sel.self.plan-for-others` | A stated duration is no guarantee. |
| RTT 21 | L3 | Ask her today, with a note | `sel.self.plan-for-others` | Late requests get thin answers. |
| RTT 22 | L4 | Pick the menu now, read the labels | `sel.self.first-ten-minutes` | The last useful moment to check. |
| RTT 23 | L5 | Take it in this week | `sel.self.plan-for-others` | Buffer for a second finding. |
| RTT 24 | L6 | Take it to a Tuesday drop-in | `sel.self.plan-for-others` | Someone else's slot and a second try (Case 3), not self-quizzing (audit had quiz-yourself). |

### Games and videos (batch C)

| id | Can-Do | Fed by |
| --- | --- | --- |
| `dc.info.check-accuracy` | I can check whether a claim is accurate before I repeat it. | The Rumor Mill, `accuracy` rounds; Fact-Checking AI, Case 4 (AA-156) |
| `es.grammar.ser-estar` | I can choose ser or estar to match what a sentence means. | Ser o Estar rounds |
| `sel.self.reach-out` | I can send the honest message that matters, like asking a friend for support, instead of deleting it out of fear. | Before You Send, `vulnerability` rounds (class totals only). Still one module: no second module has a Case that fits (AA-156) |

### Games and videos matches (C&LS seat, AA-144)

A game round counts once per scenario, its first answer; a video counts its `check` stops only. Keys: `cat:<category>`, `scn:<scenario id>` (wins over its category), `stop:<id>` ([docs/skills.md](skills.md#games-and-videos-aa-144)). Each mapping was checked against the bank's real rounds; where a round didn't fit its category's skill, it is tagged on its own or left out, below.

| Game | Rounds | Skill | Why |
| --- | --- | --- | --- |
| Read the Signal | `social`: jordan-group-chat-screenshot, dominic-old-screenshots, jasmine-rumor-forward | `sel.social.upstander` | Screenshots and a rumor aimed at a person (the C&LS rule). |
| Read the Signal | `social`: anonymous-ngl-bullying | `dc.safety.report-block` | Anonymous harassment. |
| Read the Signal | `social`: sofia-license-home-address | `dc.safety.data-grab` | A post showing a home address. |
| Read the Signal | `social`: aiden-ai-essay-tool | `dc.ai.follow-class-rule` | "Use this AI to write your essay." |
| Read the Signal | `social`: kalani-coach-cuts-rumor | `dc.info.verify-before-acting` | A rumor about a decision, not someone picked on: its feedback is "don't forward unverified information". |
| Read the Signal | `social`: class-groupchat-lab-answers | untagged | Asking for lab answers fits no skill. |
| Read the Signal | `privacy`: priya-bereal-location | `dc.safety.data-grab` | A post tagging her room: the same rule as Sofia's address. |
| Read the Signal | `privacy`: tiktok-contacts-permission | `dc.privacy.app-permissions` | An app asking for contacts is a permission request. |
| Read the Signal | `privacy`: tyler-venmo-request | `dc.safety.spot-scam` | "Could be someone who got into Tyler's account": a money ask under pressure. |
| Read the Signal | `privacy`: maya-netflix-login | untagged | Sharing a login with a friend fits no skill (`dc.security.passwords` is passphrases). |
| Before You Send | twitter-public-insult (`escalation-language`) | `sel.self.pause-reply` | The best move is to delete an angry public reply, not a clearer ask. |
| Before You Send | `vulnerability`, all 8 | `sel.self.reach-out` | The C&LS decision. One round (instagram-vulnerable-post) is best deleted: choosing not to post a public vent is the same judgment about which honest message to send, so it stays in. |
| The Rumor Mill | `reputation`, all 10 | `dc.info.verify-before-acting` | Correction: the audit had `dc.brand.audience`. Every reputation round is an unverified accusation about a real person, scored on forward-if-true / stop-if-false: checking before sharing, not predicting who sees your own post. |
| Money Moves | `financial-conversations` (4); you-you-re-offered-a-store-credit (`taking-ownership`) | `fin.money.ask` | Each best answer asks (the W-4, a pay offer, FAFSA, a fee; the card's interest rate). |
| Money Moves | `predatory-offer` (4 of its 5) | `fin.money.pressure-sale` | A "now" offer (0% for 12 months, instant cash, same as cash) against your own plan. |
| Money Moves | you-a-text-says-you-ve-won (`predatory-offer`) | `dc.safety.spot-scam` | A gift-card text asking for bank details is a scam. |
| Money Moves | first-paycheck, investment-curiosity, peer-pressure, long-term-thinking, credit-basics, income-vs-expenses, taking-ownership | untagged | No `fin.money.*` skill names saving first, investing or credit; new skills for them are a later batch. |
| Take the Bait | every Real or Bait? answer (`cat:real-or-bait`) | `dc.safety.spot-scam` | Its events carry the level and place (`L2-q1`), not the message, so a first try is a student's first answer at that place. |
| ¿Ser o estar? | all 24 items | `es.grammar.ser-estar` | Every round is choosing ser or estar. Present mode never counts. |
| Ep. 1 | stops s2 (future you is a stranger), s3 (an if-then plan) | `sel.self.first-ten-minutes` | The episode's two checks are why you put off starting and how to start. |
| Ep. 2 | stops s2 (the memory is stored, the path faded), s3 (practice testing and spacing) | `sel.self.quiz-yourself` | The episode's two checks are why quizzing yourself works and that it does. |

### Español historias (batch D)

The Spanish Teacher writes the `es.*` skills from each story's Puertas and pause questions (same style as the 11 Estampas skills: one comprehension ability per line, "I can understand… when I hear it"). Claude Code drafts them from the story files; each ships `standards: []` until a signed-off map names ACTFL / Georgia codes.

### Historias matches (Spanish Teacher + C&LS seats, AA-145)

Keys: `docs/skills.md`, "Historias". 9 new skills, 6 reused. Few, clear skills: one comprehension ability per line, reused wherever the ability is the Estampas' own (plurals, colors, size, numbers, question words) or ¿Ser o estar?'s.

| Story | Item | Question (short) | Skill | New or reused |
| --- | --- | --- | --- | --- |
| El Viaje | `puerta:1` | facturé vs. facturaba | `es.grammar.past.background-event` | new |
| El Viaje | `puerta:2` | usted with someone you just met | `es.register.tu-usted` | new |
| El Viaje | `puerta:3` | escucharía (would) vs. escuché and escucho | `es.verb.conditional` | new |
| El Viaje | `puerta:4` | usted, then tú after “háblame de tú” | `es.register.tu-usted` | new |
| El Viaje | `puerta:5` | esté (still looking) vs. está | `es.verb.subjunctive.unknown` | new |
| El Mundial | `puerta:6` En el hostal | conocí (met) vs. conocía (already knew) | `es.verb.past.meaning-change` | reused, AA-287 |
| El Mundial | `puerta:7` En el tren | tenía (had) vs. tuvo (got) | `es.verb.past.meaning-change` | reused, AA-287 |
| El Mundial | `puerta:8` En el estadio | supe (found out) vs. sabía (already knew) | `es.verb.past.meaning-change` | reused, AA-287 |
| El Mundial | `puerta:9` El final | no conocía (didn't know) vs. no conocí (didn't meet) | `es.verb.past.meaning-change` | reused, AA-287 |
| El Mundial | `puerta:1` | vos (Argentina) means tú | `es.culture.ar.vos` | retired AA-287: old answers still count |
| El Mundial | `puerta:2` | tenía vs. tuvo | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `puerta:3` | background (imperfect) vs. event (preterite) | `es.grammar.past.background-event` | retired AA-287: old answers still count |
| El Mundial | `puerta:4` | conocía vs. conocí | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `puerta:5` | telling a past story with both tenses | `es.grammar.past.background-event`, `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `emb:s1` | Embarque S1: sabía (knew) vs. supe (found out) | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `emb:s2` | Embarque S2: tenía (had, a state) vs. tuvo (got, an event) | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `emb:s3` | Embarque S3: Background (imperfect) vs. event (preterite) | `es.grammar.past.background-event` | retired AA-287: old answers still count |
| El Mundial | `emb:s4` | Embarque S4: conocía (knew) vs. conocí (met) | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `emb:s5` | Embarque S5: Tell a short past story with both tenses | `es.grammar.past.background-event` | retired AA-287: old answers still count |
| El Mundial | `adu:s1` | Aduana S1: sabía (knew) vs. supe (found out) | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `adu:s2` | Aduana S2: tenía (had, a state) vs. tuvo (got, an event) | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `adu:s3` | Aduana S3: Background (imperfect) vs. event (preterite) | `es.grammar.past.background-event` | retired AA-287: old answers still count |
| El Mundial | `adu:s4` | Aduana S4: conocía (knew) vs. conocí (met) | `es.verb.past.meaning-change` | retired AA-287: old answers still count |
| El Mundial | `adu:s5` | Aduana S5: Tell a short past story with both tenses | `es.grammar.past.background-event` | retired AA-287: old answers still count |
| La selva | `puerta:5` En la roca | las ranas (more than one) vs. la rana (one) | `es.plural.article` | reused, AA-286 |
| La selva | `puerta:6` En la puerta | la mariposa (one) vs. las mariposas | `es.plural.article` | reused, AA-286 |
| La selva | `puerta:7` La hora de comer | el tucán (one) vs. los tucanes | `es.plural.article` | reused, AA-286 |
| La selva | `puerta:8` La carreta | los bueyes (more than one) vs. el buey | `es.plural.article` | reused, AA-286 |
| La selva | `puerta:1` | las ranas means more than one | `es.plural.article` | retired AA-286: old answers still count |
| La selva | `puerta:2` | la mariposa azul: one, and the color agrees | `es.plural.article`, `es.adj.color` | retired AA-286: old answers still count |
| La selva | `puerta:3` | tres (3) vs. trece (13) | `es.number.1-10` | retired AA-286: old answers still count |
| La selva | `puerta:4` | dos ranas y un tucán: every word agrees on how many | `es.plural.article`, `es.number.1-10` | retired AA-286: old answers still count |
| La Habana | `puerta:5` La cena | está lista (ready) vs. es lista (smart) | `es.grammar.ser-estar` | reused, AA-267 |
| La Habana | `puerta:6` El mango | está verde (not ripe) vs. es verde (green) | `es.grammar.ser-estar` | reused, AA-267 |
| La Habana | `puerta:3` El wifi | estar for where something is | `es.grammar.ser-estar` | reused |
| La Habana | `puerta:4` Yoel | está aburrido (bored) vs. es aburrido (boring) | `es.grammar.ser-estar` | reused |
| La Habana | `puerta:1` | ser for where you are from | `es.grammar.ser-estar` | retired AA-267: old answers still count |
| La Habana | `puerta:2` | está rica (tasty) vs. es rica (rich) | `es.grammar.ser-estar` | retired AA-267: old answers still count |
| El amanecer | `part:c2.que-animal-es` | c2: ¿Qué animal es? | `es.listen.question-words` | reused |
| El amanecer | `part:c3.que-tenemos-que-hacer-con-la-basura` | c3: ¿Qué tenemos que hacer con la basura? | `es.grammar.tener-que` | new |
| El amanecer | `part:c4.toca-la-roca-grande` | c4: Toca la roca grande. | `es.adj.size` | reused |
| El amanecer | `part:c4.toca-la-roca-gris` | c4: Toca la roca gris. | `es.adj.color` | reused |
| El amanecer | `part:c6.que-tenemos-que-hacer` | c6: ¿Qué tenemos que hacer? | `es.grammar.tener-que` | new |
| El amanecer | `part:c7.hace-mucho-frio-que-tenemos-que-llevar` | c7: Hace mucho frío. ¿Qué tenemos que llevar? | `es.grammar.tener-que` | new |
| El amanecer | `part:c7.no-hay-luz-que-tenemos-que-usar` | c7: No hay luz. ¿Qué tenemos que usar? | `es.grammar.hay`, `es.grammar.tener-que` | new, new |
| El amanecer | `part:c7.en-el-parque-no-hay-basureros-donde-ponemos-la-basura` | c7: En el parque no hay basureros. ¿Dónde ponemos la basura? | `es.grammar.hay` | new |
| El amanecer | `part:c7.vamos-a-ver-el-amanecer-cuando-es-el-amanecer` | c7: Vamos a ver el amanecer. ¿Cuándo es el amanecer? | `es.time.day-parts` | new |

The seats' calls, one line each:
- **La Habana → `es.grammar.ser-estar` only.** All its stops, in both versions, are the same ability ¿Ser o estar? proves (it plays La Habana's own clips); a second ser/estar skill would split one history in two.
- **La selva V2 is one ability at all four stops:** one or more than one, heard and read in el / la / los / las and the ending. Colors and numbers are in the story but not scored, so they are not tagged.
- **La selva's first version reused the Estampas skills.** "las ranas" is the article-and-ending plural; "tres vs. trece" is hearing the right number from one to ten (the answer is tres), so `es.number.1-10`, not a teens skill.
- **El Mundial V2 is one ability at all four stops:** what conocer, tener and saber mean in each past tense. Its vos (Facu, Lucía) is heard, never scored, so it is not tagged. Since then no story proves vos, and only El Viaje proves scene-or-event.
- **El Mundial's first version, Puerta 5** (the postcard: conocí, tenía, fui, llegamos, llovía) mixes both past-tense abilities, so it feeds both. Its Embarque/Aduana slot S5 (scene vs. event in one sentence) is `background-event` only.
- **El Viaje V2 is one ability at all four stops** (AA-288): what was going on, or what finished. Since then no story proves tú or usted, the conditional or the subjunctive. Valeria's usted, and her háblame de tú, are heard, never scored.
- **El Viaje Puerta 1** (facturaba: what was going on when the gate changed) is the same ability as El Mundial's Puerta 3, so one skill, two stories.
- **Vos** is its own skill, like `es.culture.cr.regional-words`: understanding a regional form, not register. Tú vs. usted (El Viaje 2 and 4) is register.
- **El amanecer c2** ("¿Qué animal es?") is `es.listen.question-words`: a qué-question answered from what's on screen. **c7's "¿Cuándo es el amanecer?"** gets `es.time.day-parts` rather than stretching `question-words` (its Can-Do names quién, dónde, qué and is shown on the Estampas pages).
- **Standards:** ACTFL mode per skill in [`goodblocks/espanol-coverage-map.md`](goodblocks/espanol-coverage-map.md).

---

## Batches (prompts queued in Notion)

| Batch | Work item | What | Why this order |
| --- | --- | --- | --- |
| A | AA-142 · SK2 | Tag the 4 AI labs and the AIC; tag the DDC to the existing DD skills | Everything is already recorded and in Mission Control's data. Gives the first two growth pairs. |
| B ✅ | AA-143 · SK3 | Add the RWR and RTT Challenges to Mission Control's data; add their skills; tag them | The Challenges record answers; the labs don't yet, so they're mapped as Practices. |
| C ✅ | AA-144 · SK4 | Tag games (by round category) and video check stops; extend the skills join to those event shapes | Needs a small change to how reports read evidence. |
| D ✅ | AA-145 · SK5 | Draft and tag `es.*` skills for the five historias | Needs the Spanish Teacher's skill writing. |

## Parked (not prompted yet)

- **Rebuild the 7 RWR and RTT labs to record a graded answer per Case** (v2 chassis, goodblock-builder rebuild path). Until then, those labs can't be the "before" half of a growth pair.
- **Science and social studies skills for the 5 simulations**, and a graded check in each sim.
- **Jolene's Lemonade** skills (early money ideas).
- **A growth view** (lab first try → Challenge first try, per skill) in Mission Control and Insider, once batch A is live.
- **Skill badges** (AA-141), designed by the Art Director, built once batches A–B are live.

## Open for C&LS

- Standards for every `standards: []` skill above (`dc.info.check-accuracy` and `es.grammar.ser-estar` ship with none, AA-144; the `es.*` skills' ACTFL modes: `goodblocks/espanol-coverage-map.md`, AA-145).
- *(Closed by AA-144: Read the Signal's `social`, Pattern Lab, `vulnerability`.)*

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
- 2026-12-20 · AA-143 · batch B live: the Real World Ready and Room to Think Challenges are in Mission Control's data (`module-data.js`) and all 48 scenarios are tagged; 23 skills added with their GoodBlock's CASEL competencies from the live For Teachers table; the seven RWR and RTT labs carry `skillRole: "practices"` and `practicesSkills` until they record per-Case answers.
- 2026-12-20 · AA-143 · ids: the audit's `fin.fair-split`, `fin.real-price`, `fin.pressure-sale`, `fin.terms-first`, `fin.enough` and `fin.ask` ship as `fin.money.*`. A two-part id fails the `<domain>.<area>.<skill>` rule `check-modules` enforces; none was live, so nothing was renamed.
- 2026-12-20 · AA-143 · correction: RWR **R6** (the conversation stops when you walk over; best: "Note it, stay normal, and see whether anything else fits") moves from `sel.social.adjust-live` to `sel.social.check-the-read`. It is sitting with an ambiguous signal, not adjusting something you said; `adjust-live` is fed by R5 alone.
- 2026-12-20 · AA-143 · correction: RTT **A4** (the haircut; best: "Say something true and small now, and talk properly later") moves from `sel.social.who-needs-to-know` to `sel.social.right-room`. The move is keeping the real conversation for a private moment; `who-needs-to-know` is fed by A6 alone.
- 2026-12-20 · AA-143 · correction: RTT **L6** (the draft finished early; best: "Take it to a Tuesday drop-in") moves from `sel.self.quiz-yourself` to `sel.self.plan-for-others`. It is using someone else's time slot for a second try, which The Cost of Later teaches in Case 3 (the map's "Taught by"); it is not retrieval practice. The Cost of Later's Case 4 is a process journal ("Ask your own notebook"), not quizzing, so `sel.self.quiz-yourself` is no longer listed for that lab; it stays the AI Decisions skill (and AA-144's Ep. 2 videos).
- 2026-12-20 · AA-143 · Can-Do reworded before going live: `fin.money.terms-first` adds "and raise it plainly when nobody did" (M6's best answer is raising an unpaid loan that had no terms); `sel.conflict.repair` is "I can say what a weak apology left out without holding a grudge, and admit it when I'm the one who's wrong." (C5's best answer is naming what was missing; accepting it as-is scores 1); `dc.info.neutral-question` is "I can search, or ask, with a question…" (Q6 is a survey question you write); `dc.info.go-to-origin` adds "or someone who'd really know" (S5's best answer is asking someone who has had the teacher).
- 2026-12-20 · AA-144 · batch C live: the six games and the two videos are tagged (keys `cat:` / `scn:` / `stop:`, first answer per scenario only); `sel.self.reach-out`, `dc.info.check-accuracy` and `es.grammar.ser-estar` added; Pattern Lab stays untagged.
- 2026-12-20 · AA-144 · correction: The Rumor Mill's `reputation` moves from `dc.brand.audience` to `dc.info.verify-before-acting` (see [Games and videos matches](#games-and-videos-matches-cls-seat-aa-144)).
- 2026-12-20 · AA-144 · correction: Read the Signal's `privacy` is tagged by scenario, not as a category: the audit's `dc.safety.data-grab` fits one of its four rounds (Priya's tagged room); the TikTok contacts round is `dc.privacy.app-permissions`, Tyler's Venmo ask `dc.safety.spot-scam`, Maya's login untagged.
- 2026-12-20 · AA-156 · second module for two skills (tags only; no UI, skill or badge change). Read as built, first-try graded answers only:
  - `dc.info.check-accuracy` is now also fed by **Fact-Checking AI Case 4** (Marcus checks the Great Wall claim; best: "Search other sources", 3 points; the other two options, ask the AI again and ask Jordan, score 0). The student looks up what NASA says before the claim goes into Marcus's project: the Rumor Mill's move (check the claim somewhere other than where it came from, before repeating it). The item keeps `dc.ai.check-claims`; it now carries both. The skill is proved by two modules.
  - Fact-Checking AI **Case 2** (Sarah; best: "Fix line 2") is not tagged: the check is shown to the student, and the graded choice is what to do with the flagged line, which is `dc.ai.check-claims`'s call (AA-142). **Case 3** stays `dc.info.verify-citations` (opening sources, not checking a claim). **Case 5** stays `dc.ai.keep-fix-drop` (sorting lines; the Check buttons are optional and ungraded).
  - `sel.self.reach-out`: no Case fits, so it stays on Before You Send alone. AI Companions **Case 5** (a lunch fight; best: "Talk to a trusted adult") picks a person over a chatbot or a hurt text. That is `sel.self.trusted-adult`; there is no honest message to a friend to send or delete. AI Companions **Case 2** (Jordan; best: "Talk to Coach first") tests a person over a chatbot's agreement. Social Intelligence **Case 2** (message Marcus privately) is `sel.social.right-room`; **Case 5** (report it, then message Sarah) is `sel.social.upstander`; **Case 6** (three seconds) is `sel.self.pause-reply`. None asks a student to send their own vulnerable message, and tagging one would count a trusted-adult or audience answer twice. `sel.self.reach-out` stays class totals only.
- 2026-12-20 · AA-145 · batch D live: the five historias are tagged (keys `puerta:` / `part:` / `emb:` / `adu:`): every Puerta and every graded El amanecer stop, and El Mundial's Embarque and Aduana slot by slot to the same skills; 9 `es.*` skills added, 6 reused. El Viaje's, La selva's and La Habana's own Embarque → Aduana are not tagged yet (follow-up).
- 2026-12-24 · AA-204 · the three Real World Ready labs were rebuilt and record a graded answer in Cases 2–6, so they move from *Practices* to *Proves*, and each of the 16 skills is retaught in its lab Case instead of a Challenge scenario. The Real World Ready Challenge has 24 new situations on the same 16 skills. No skill was added, renamed or reworded.
- 2026-12-25 · AA-216 · What Did You Just Tell It? added. `dc.privacy.chatbot-details` has a second lesson, so its badge can now be earned from two. `dc.privacy.enough-to-help` and `dc.privacy.friends-info` are new, each fed by this lesson alone, so they stop at "On its way" until a second lesson feeds them. Only the first Monday counts; Tuesday and the practice never do.
- 2026-12-26 · AA-220 · The Whole Computer added, with a new group: 26 `dc.device.*` skills, one for each "I can" line in the lesson, word for word. This lesson alone feeds them, so their badges stop at "On its way" until a second lesson does. The first job in each level, the scenes and the quick check never count.
- 2026-12-27 · AA-255 · Talking Through Conflict added (out the same day, AA-266). New: `sel.social.open-question`, `sel.social.past-label`, `sel.self.sort-feedback`, each fed by this lesson alone, so they stop at "On its way" until a second lesson does. `sel.decide.know-or-guess` and `sel.social.clear-ask` get another lesson. Level 3 has no right answer, so its two questions carry no skill.
- 2026-12-27 · AA-262 · Your Move added, hidden until YM2. It gives five skills another lesson (`sel.decide.name-the-cost`, `sel.decide.know-or-guess`, `sel.social.clear-ask`, `sel.self.first-step`, `sel.decide.change-course`). `sel.decide.mine-or-not` and `sel.self.plan-for-blockers` are new, each fed by this lesson alone, so they stop at "On its way" until a second lesson feeds them. While it is hidden, neither can be earned or found in search. Which move a student plays is never judged.
