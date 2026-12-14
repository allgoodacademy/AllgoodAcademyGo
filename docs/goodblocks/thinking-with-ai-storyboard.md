# Thinking with AI (AI Decisions): Storyboard v1.11

> **AS BUILT, NG1 (2026-12-14).** William: no gray and no "also fine" for not using AI; it reads like a gray area. Every full-credit answer, with or without AI, now shows the same way: green, "Strong call" in the Challenge (card, result and week-map dot), the green outcome card in labs, and Jodi's happy face. Older lines below that say "also fine" or gray-blue describe the earlier build.

> **AS BUILT (2026-12-12, AID1 / AA-106).** Integrated at `/jsh/ai-decisions-lab/thinking-with-ai/` on the
> v2 chassis (Professional Brand), from `thinking-with-ai-mockup-v1.13.html`. The mockup's text, order, scores, shuffles,
> glossary, "also fine" options and ungraded items ship unchanged; only the wiring differs:
> - **URL** is `/jsh/ai-decisions-lab/thinking-with-ai/` (registry id `thinking-with-ai`), not the proposed URL below.
> - **Read mode only.** No audio manifest, so no start card and no speaker toggle. Jodi's lines live in `scripts/thinking-with-ai-jodi-lines.json`; `tests/thinking-with-ai.test.mjs` fails if the page drifts from them.
> - **Images** load by path from `/assets/jodi/`, `/assets/cast/` and `/assets/brand/allgood-lightbulb.svg` (no inline base64). Icons come from the bundled `public/assets/js/lucide.min.js`.
> - **Telemetry:** one `choice` event per Case (`scenarioIndex` 0-based, canonical `choiceIndex`, `score` null where the mockup has null, `labVersion` 1), `step` on each Case, `module_complete` from `advanceFromPage` on the final Case. The mockup's meta names are mapped onto the shared allowlist (`predicted`/`selfPredict` → `prediction`; `selfScore`/`correctCalls`/`privateCount`/`checkCalls` → `correct`; `spotted`/`ringCount` → `found`; `extra` → `wrong`). See `docs/data-dictionary.md`.
> - **Progress** saves as one JSON string (`{ deal, answers, log }`) in `module_progress/thinking-with-ai`; a reload restores the same deal and the same answers.
> - **End of lab:** the shared `/jsh/shared/lab-end.js` block (done line, star rating, optional comment) sits at the top of the Debrief Case, and its nav (Back to the Lab Pack, the Challenge) replaces the mockup's badge buttons.

> **AS BUILT, AIF1 (2026-12-14, AA-109).** `LAB_VERSION = 2`; the v1 words stay in `CASE_TITLES_V1` / `CASE_CHOICES_V1`. Standing rule (William, 2026-12-14): not using AI is never scored as wrong or as a weaker choice. It scores 3, is tagged "also fine" (on the student's own pick too), and Jodi explains the tradeoff only. `tests/ai-decisions-no-ai-rule.test.mjs` fails the build if a scored question breaks it (every scored option carries `usesAI`; `aiGiven` / `notAboutAI` need a why).
> - **Case 3 (`c3a`):** `reasons` (1) is replaced by `self`, 3, neutral: "Skip AI for this one. Ask a classmate to argue the other side." (its card label reads "Sarah decides", not "Sarah types"). Meter `self` `[8, "All Sarah"]`; outcome card "A classmate argues back" (the classmate makes the buses-and-sports point; left for her: answer it in her words). `c3a.self`: "That works fine. A classmate plays the other side, and the argument stays all hers." `c3.intro` now says "She's thinking about asking AI for help."
> - **Case 4 (`c4b`):** the ask is "Quizzing yourself beat rereading in the research. How should Jordan study tonight?" `shorter` (1) is replaced by `cards`, 3, neutral: "Make his own flashcards" / "Quiz himself, no AI"; outcome "Takes longer to make. Round 2: 9 of 10." `c4b.cards`: "That works just as well. Same idea: he pulls it out of his own head. It just takes longer to make."
> - Scores now: c2b hint 3 / copy 0 / close 3; c3a write 0 / counter 3 / self 3; c4b quiz 3 / reread 0 / cards 3; c5b feedback 3 / reword 0 / skip 3. `NEUTRAL` = close, skip, self, cards.
> - The answer-length check has one named exception: in c4b the best answer (46 characters) is now longer than the new flashcards option (42), both worded as AIF1 set them.



## v1.11 changes: outside review fixes (approved Dec 11)
- **"Try this prompt" cards are off by default for every grade** (outside review 🔴2). OpenAI's terms, checked live, require age 13+ and a parent's permission under 18. A teacher turns the cards on with `?prompts=on` after confirming the school's approved tool and its age rules. This replaces the 6th-grade-only setting.

## v1.10 changes: trimmed for class time (Donald's rec, approved)
- **Words on screen:** about 1,700 → **1,455** per playthrough.
- **Case 3:** the second question ("Does she mention it?") is cut. Saying how you used AI is already Ms. Lin's "Always" rule in Case 5, and the Case 5 takeaway now says so (sources: RAND, MLA). Case 3 now commits on the message choice: write 0, counter 3, reasons 1.
- **Case 5:** the "Is 'AI drafts it, I rewrite it' OK?" question is cut. The plan question already tests that exact choice through Remy's idea, which is now the question's lead-in.
- **Jodi lines** are shorter throughout. "Go on now. Go be somebody's good day." stays.
- **Smaller trims:** crew blurbs, the AI's answer list, outcome cards, debrief cards and one Ms. Lin rule line.
- **Why it's still the longest lab:** what's left is activity text (the math worksheet, the study guide and a 3-question quiz), not reading. It now has 9 decisions, up from 11, and the other labs have 6–9.

### Tap-to-define and 6th-grade setting (all four labs)
- **Tap-to-define:** the first time a key word appears, it's underlined with dots. Tapping it opens a one-line definition under that sentence. It works by keyboard (a real button, with aria-expanded) and skips headings, buttons, chat bubbles and the teacher list. Words: *critical thinking, source, lateral reading, chatbot, likeness, alt text, screen reader.* Which words show up depends on the lab.
- **6th-grade setting:** `?grade=6` turns the "Try this prompt" cards off by default (a teacher can switch them back on with `prompts=on`). This holds until we confirm each AI tool's minimum-age rule live. Fact-Checking AI and Creating with AI are covered. AI Companions keeps its tip, because the tip tells students to ask a *person*, not an AI.

## v1.9 change: renamed (Dec 11, 2026)
- **Title:** "Who Did the Thinking?" is now **Thinking with AI**. Per Donald's naming recommendation, titles say the topic, and the old name lives on inside the lab as the hook.
- **Hook:** Case 1's heading is now "Who did the thinking?".
- **Changed to match:** tab title, navbar pill, badge "Thinking with AI: done", footer and proposed web address `/jsh/ai-decisions-lab/thinking-with-ai/`.
- **Not-using-AI rule:** "Close the AI for tonight" (Case 2) and "Leave AI out tonight" (Case 5) are now neutral, tagged "also fine," with full credit (were 1). Jodi's lines already explained only the trade-off, so they stay.
- **Search data** (Google Trends, U.S., past 12 months, checked Dec 11): AI ethics 47 · AI literacy 24 · fact check AI 12 · AI hallucinations 12 · creating with AI 11 · AI critical thinking 8 · AI companions 7. This is general public search, not teachers only.
**Status:** v1.0, built by the board in one pass (William's rule: storyboard + full HTML, no Phase 0 gate). Read mode only, **no voiceover** (William, Dec 10, 2026).
**Lab Pack:** AI Decisions (working name). **Lab:** Who Did the Thinking? **Grades:** 6–8 (asset level only). **Length:** 6 Cases, about 15–20 minutes.
**Proposed URL:** `/jsh/ai-decisions-lab/who-did-the-thinking/` · **Prototype:** `who-did-the-thinking-mockup-v1.8.html`

**v1.8 (William's v1.7 notes, Dec 10, 2026):**
- **"Send" in Jodi's Case 2 line is an orange pill** matching the Send button (display only; the line text stays plain for audio). `c2.intro` now capitalizes "Send".
- **Scoreboard is student-paced, no counting.** Laid out as a table (rows: Practice, Test with no AI; columns: AI that gave answers, AI tutor that gave hints), every tile starts as "?". The student taps "Show practice scores" (both go up: ▲48%, ▲127%), then "Show test scores" (they split: ▼17% vs ≈ Same). Each tile simply fades in. "Answer: Worse," the source chip and Jodi's reply appear after the test row. Showing the rows together keeps the contrast while the 127% no longer races ahead of the others.
- **Tips are just the lightbulb pill:** "Try this prompt" with the Allgood Academy lightbulb, collapsed; opens to the prompt, Copy, and "Only in AI tools your school allows." No founder byline (this is Jodi's Schoolhouse); the "takes" placeholders are gone.

**v1.7 (William's v1.6 notes, Dec 10, 2026):**
- **Send is obvious now:** an orange Send button with a soft pulse ring (off for reduced motion) and "Tap Send for Marcus ↑" under it; the reply bubble stays hidden until Send.
- **Scoreboard calibrated:** tiles rise and fade in over 0.6 s on an ease-out curve; numbers count up over 0.9 s with easing (no jumpy steps) and fixed-width digits so nothing jitters; reveal order 48% → pause → 17% → 127% → same.
- **Case 4 is two clear steps:** "1 · Study Jordan's guide" (guide outlined) with an "I've studied it. Flip it over." button, then "2 · Predict, then answer." The prediction can't be answered before studying.
- **Best-answer lines no longer sound like the only right answer when another choice is also fine:** `c2b.hint` ("Solid plan…"), `c5b.feedback` ("That works, and it's exactly what her rule is built for…"). `c4b.quiz` keeps "That's the move" (the research does favor it).
- "Try this prompt" became a collapsed lightbulb tip (superseded in v1.8: no byline, no takes).

**v1.6 (William: "build the 3," Dec 10, 2026; Art Director + LXD, with ID / Learning Science guardrails):**
- **Case 4 is now a real pop quiz (replaces "How ready is Jordan?").** The student studies Jordan's AI-made guide as long as they like, predicts how many of 3 they'll get (All 3 / 2 / 1 or none), the guide flips face-down, and they answer 3 questions (correct answer in a different spot each time). A predicted-vs-got scoreboard and one Jodi line (`c4q.over` / `c4q.exact` / `c4q.under`) follow, then the research strip and Jordan's decision. No timer: the student flips it by answering the prediction. Removed: `c4a.*`. Commit meta is now `{ selfPredict, selfScore }` (fixed keys, no typed text; Learning Engineer sign-off needed in the build).
- **AI replies stream in like real AI.** Case 2: the Study Helper panel is now dark mode; the student hits Send for Marcus, all ten answers stream in about 2 seconds (ID won the 2-vs-5-second clash) and fill the worksheet, "All ten, done in 2 seconds." The prediction question appears only after. "Show it all" skips the stream. Case 3: the AI replies stream in after Sarah's message is picked. Reduced motion shows everything at once.
- **Scoreboard beat.** Case 2's tiles reveal in order: ▲48% counts up, a pause, then ▼17% drops in, then the hint tutor's ▲127% and ≈ same.
- `c2.intro` now ends "Go ahead, hit send for him."; `c4.intro` ends "Your turn: study it as long as you like."
- ⚠️ **Open (Learning Science):** right after reading five bullets, most students will get 3 of 3, so the "feeling ≠ knowing" gap shows up less than it would overnight. v1.6 keeps it (the retrieval itself is the lesson, and Jodi's "exact" line names it). A future option: show the guide at the start of Case 2 and quiz in Case 4.

**v1.5 (skeptic review: an AI-skeptic teacher, parent and student, guest personas, Dec 10, 2026):**
- `c1.intro` no longer assumes every student uses AI ("Some of y'all use AI every day, and some won't touch it").
- Debrief rule line: "If AI comes in at all, it comes after."
- **Teacher switch for prompt cards:** the prototype hides every "Try this prompt" card with `?prompts=off`. In the real build this is a per-class Mission Control setting ("Show AI prompt cards": on by default), so a no-AI classroom can run the lab as is.
- **For the guide:** a one-page family letter (what the lab teaches, no live AI, no student data sent anywhere, "skip AI" is never marked wrong).

**v1.4 (William's note on Case 2, Dec 10, 2026):** "If practicing with AI isn't helpful, why tell students how to practice with AI?"
- **What the study actually says:** answer-giving AI hurt the test (−17%). Hint-only AI didn't hurt it, but didn't beat textbook-only either (about the same). So "use AI for hints" isn't the win by itself; it's the safe way to get unstuck.
- **What does beat rereading and other studying:** pulling it out of your own head (Yang et al. 2021, 222 classroom studies). So the takeaway now ends on that: *"Stuck? Ask for a hint, not the answer. Then do one more on your own."* Sources: the Penn study + Yang 2021.
- **Prompt card** is now for the stuck moment only: "I'm stuck on [problem]. Here's what I tried: [your steps]. Give me one hint, not the answer." (Telling the AI what you tried keeps you going first.)
- `c2b.hint` and `c2b.close` updated; `close` now says plainly that textbook-only students did just as well on the test.

**v1.3 (William's notes + Veteran Teacher, Student Voice, guest district AI curriculum specialist, Dec 10, 2026):**
- **Case 2 chart rebuilt as a scoreboard:** four big numbers (▲48% practice, ▼17% test for the answers AI; ▲127% practice, ≈ same test for the hint tutor), each against textbook-only students. The diverging bars were hard to read.
- **Case 5's wrong answer is now the one kids actually try:** "AI drafts it, I rewrite it in my own words" (was "change some words"). Remy's text, the rule question, the plan option, the outcome and `c5a.yes`, `c5a.kinda`, `c5b.reword` updated.
- **"Class talk" card** in the debrief for teachers running it whole-class: "Where's the line between AI helping you and AI doing it for you? Use one example from your own week."
- **For the facilitator guide (not on the student screen):** standards mapping (OECD/EC AILit Manage AI; state AI guidance), a printable prompt-card sheet, a blank "Our class AI rule" card, and a note that many AI tools have age limits, so the prompt cards say "Only in AI tools your school allows."

## Reviews on v1.2 → v1.3
- **Veteran Teacher:** would use it as an early-finisher lab and on the first day of an AI-policy conversation. It needs no AI accounts, which matters. Wants the prompt cards and a class rule card in the guide. Fixed: added the Class talk card.
- **Student Voice:** the slider is the best part. The old chart lost them. The wrong answers in Case 5 were too obvious; nobody pastes and swaps a few words, they "rewrite it in their own words." Fixed.
- **District AI curriculum specialist (guest):** no live AI in the lab means no vendor data agreement, which makes district approval easy; lead with that. Wants an alignment one-pager in the guide. Glad the lab never mentions AI detectors. Cautioned that prompt cards must never read as a push to use AI in class; the "school allows" line handles it.
- **Clash:** Student Voice wants Case 5's outcome to show a real consequence (a zero); the Veteran Teacher says consequences vary by school and a zero would read as a threat. Kept: "Breaks her rule. Can't explain the argument."

**v1.2 (William's notes + guest AI-learning specialist, Art Director, LXD, Dec 10, 2026):**
- **One rule runs the whole lab: "You go first. AI comes second."** Marcus tries before a hint; Sarah writes her argument before AI challenges it; Jordan answers from memory before AI checks; you write before AI gives feedback. The debrief opens with that rule.
- **Removed the contradiction William caught.** v1.1 penalized Sarah for getting reasons from AI (Case 3), then rewarded "brainstorm with AI" in Case 5, and Jodi said "AI can help you think." Ms. Lin's rule is now: OK = feedback on a draft you wrote, AI quizzing you; not OK = any sentence AI wrote. Best plan is now "Write it, get feedback" (`feedback`, replacing `brainstorm`). `c5a.no` now says "You write it first. The AI only comes in after."
- **No answer-length tells.** Every option in a group now has a title and a sub-line, and the best answer is never longer than the others (checked by script: best ≤ the longest in every graded group). Prompts in Case 3 now all open the same way.
- **"Try this prompt" cards** after Cases 2, 3, 4 and 5, with a Copy button and "Only in AI tools your school allows." Teachers can also print them.
- **"Who did the thinking?" meter** after the decisions in Cases 2, 3 and 5: the student's pick lands somewhere between the crew member and the AI. Qualitative labels only (no fake percentages).
- **AI looks like AI.** Anything the AI made is cool slate with a "Study Helper" tag; the student's own work stays warm paper.
- **Case 2 chart** now says "Answer: Worse" at the top.
- **Newer research for Case 4:** the takeaway now cites Yang et al. 2021 (Psychological Bulletin; 222 classroom studies, 48,478 students). Agarwal, Nunes & Blunt 2021 added to the teacher list. Dunlosky 2013 stays only for the "rated high / rated low" strip. All new links checked Dec 10, 2026.
- Words on a full run: about 1,610 (v1.0 ≈ 2,130; v1.1 ≈ 1,370). The extra since v1.1 is the prompt cards and meters, which are things to use, not lecture.

## Guest review: AI-learning specialist (are we teaching the right thing?)
- **Yes, and now it says one thing.** The research behind this lab (the Penn study, the retrieval-practice reviews) all points the same way: learning happens in the effort you put in before the help arrives. "You go first" is that finding in four words.
- **Why not "AI helps with research"?** Research is thinking too: choosing sources and judging them is the skill. AI is also often confidently wrong, which is its own lab ("Confident ≠ correct"). So this lab doesn't teach AI-for-research; it teaches AI-after-you.
- **What AI's job is here:** challenger (Case 3), quizzer (Case 4), checker (Case 5), hint-giver (Case 2). All four come second.
- **Clash:** the specialist wanted to drop Case 1's ungraded opener to save time; the Instructional Designer kept it because the debrief calls it back. Kept.

## Art Director + LXD: is this our best?
- **Better, not best yet.** v1.2 adds a visual language that matches the topic (warm paper = you, slate = AI, the thinking meter), and the copy is tight.
- **Before ship, the Art Director wants:** a real "Study Helper" character mark (a simple flat slate device, not a robot face), the lab thumbnail ("The Window": Marcus's worksheet with the helper open), and the pack accent approved.
- **The LXD wants:** Case 2's bars to hold a beat before the −17% drops; the meter to slide from the middle on reveal (done); and the Study Helper chat in Case 2 to actually answer Marcus in the style he picked.
- **Clash:** the LXD wants an animated Study Helper; the Art Director says keep it still so it never looks like a mascot students should trust.

**v1.1 (William's notes, Dec 10, 2026):** too wordy, Jodi had two speech bubbles in a row, too much lecture; will students read the citations, will teachers use them, do the links work? LXD, Learning Engineer, Instructional Designer and Learning Science weighed in.
- **One Jodi bubble per beat.** The four "bridge" lines (`c2.after`, `c3.after`, `c4.after`, `c5.after`) are cut; what they said now lives in the question or the visual. The debrief's two callback lines now share one bubble. Adjacent bubbles: 4 → 0 (tested).
- **About 36% fewer words.** Student-facing words on a full run: about 2,130 → 1,370 (measured in the browser; closed source chips not counted). Every Jodi line is 1–2 short sentences; outcome cards are one line; takeaways are a headline only.
- **Sources behind a "Source" chip.** Takeaways and visuals show a small chip; opening it gives one plain-language sentence and a link. The full citations sit in a collapsed **"For teachers: every source in this lab"** list in the debrief, and go in the facilitator guide.
- **One sources registry** (`SOURCES` in the page; `scripts/wdtt-sources.json` in the repo), read by the chips, the teacher list and the guide. Learning Engineer adds a link-check test so a dead link fails the build.
- Case 3's second question no longer assumes the student's pick ("Say Sarah asks for the other side…").
- **The per-Case copy in §4 is v1.0.** The HTML v1.1 and `wdtt-jodi-lines-v1.1.json` are authoritative for v1.1 wording.

**v1.0 (board, Dec 10, 2026):** first build.

---

## 1. Why this lab first (Chief of Staff, CRO, Curriculum & Learning Science)

William asked for the lab with the most demand, the best shot at market share, and a clear opening against competitors.

**Demand (what students and schools are already asking about)**
- RAND (Mar 2026): homework use of AI rose from 48% (May 2025) to 62% (Dec 2025) among middle school, high school and college students, mostly driven by middle and high schoolers. 67% said AI for schoolwork harms critical thinking. About a third said their school has a schoolwide AI policy; many said rules vary by teacher. RAND's researcher: schools need to be explicit about when and how AI can be used.
- EdWeek Research Center (Mar 2026): 73% of educators say grades 6–8 students are being taught AI literacy. The barrier they name is time and ready-to-use resources, not interest.
- **Search volume: not measured.** We have no keyword tool in this session. The demand case rests on survey data, not search data.

**Competitors (checked Dec 10, 2026)**
- **Common Sense Education:** 11 free AI lessons for grades 6–8 (What is AI, training, bias, fair use, chatbots, friendship, algorithms, facial recognition, deepfakes). **None is about using AI for homework, or learning vs. offloading.** Companions/chatbots are covered twice, which is why that lab is not first.
- **MIT RAISE Day of AI:** free, hands-on, 30–60 min blocks; has had a "ChatGPT in School" module since 2023. Closest competitor on topic. Not inspected lesson by lesson in this pass.
- **Google "Basics of AI Literacy" (grades 2–8):** understanding-first, not a decision lab.
- **TPT/TES:** many static worksheet packs ("responsible AI", "ChatGPT literacy"). Paper, not interactive, mostly unsourced.

**The opening:** nobody ships an interactive, sourced lab where a 6th–8th grader *decides* how much thinking to hand to AI and sees the cost. That is the Allgood Academy format.

**Why not the others first:** Companions (well covered by Common Sense, and sensitive enough to need a careful second pass). Confident ≠ correct (strong, but checking AI's facts is a closer neighbor to the existing Digital Decisions sourcing labs). Shape it / AI for good (lovely, lowest teacher pull).

---

## 2. Phase 0 (folded in, per William's one-pass rule)

- **Enduring understanding:** AI can finish the work without you doing the learning. Before you hand a task to AI, decide what the task is for.
- **Essential question:** When does AI help me learn, and when does it do the learning for me?
- **Learning objective:** Given a school task and an AI tool, a student can choose a use of AI that keeps the thinking the task is meant to build with them, and say how they used it, citing what the task is for.
- **Framework anchor:** OECD / European Commission, *Empowering Learners for the Age of AI: AI Literacy Framework* (2026), Manage AI domain: "Decide whether to use AI systems based on the nature of the task"; "Decompose a problem to determine when and how AI systems should be used to automate or augment tasks"; "Monitor and evaluate AI use throughout a problem-solving process." The framework's introduction names the risk directly: without guidance, learners may rely on AI in ways that diminish reflection, persistence or independent reasoning.

**Evidence map**

| # | Evidence (what the student does) | Case | Commit before reveal? | Event that proves it |
|---|---|---|---|---|
| E1 | Predicts how answer-giving AI affects a later unassisted test, then sees the result | 2 | Yes (c2a) | `commitCase(1, …)` meta `predicted` |
| E2 | Picks hints-after-trying over answers for skill practice | 2 | Yes | `commitCase(1, choiceIndex, score)` |
| E3 | Picks an AI prompt that leaves the task's core thinking with the student | 3 | Yes | `commitCase(2, …)` meta `prompt`, `promptScore` |
| E4 | Discloses AI use when AI-made content is used | 3 | Yes | `commitCase(2, choiceIndex, score)` |
| E5 | Picks a study use of AI that makes them retrieve, not reread | 4 | Yes (c4a prediction first) | `commitCase(3, …)` meta `readiness` |
| E6 | Classifies "AI writes, I reword" against a written class rule, then plans within it | 5 | Yes | `commitCase(4, …)` meta `classified` |

Case 1 is an ungraded opener (`commitCase(0, idx, null)`); Case 6 is the debrief (no commit; `logModuleCompletion()` on reaching it).

---

## 3. Cases table

| # | Title | Commit before the reveal | Then | Takeaway (source line) | Evidence · Challenge | Event |
|---|---|---|---|---|---|---|
| 1 | Hey there | If AI helped you get it right, did you learn it? (fixed, ungraded) | Jodi replies; RAND fact strip | none (fact strip carries RAND source) | sets up debrief callback | `commitCase(0, i, null)` |
| 2 | Marcus's practice set | Predict: answer-giving AI → later test better / same / worse (fixed scale) | Chart reveal, then Marcus's plan (shuffled) | *When the point is the skill, try it first and ask for a hint, not the answer.* Bastani et al., PNAS (2025), Univ. of Pennsylvania | E1, E2 | `commitCase(1, i, s, {predicted})` |
| 3 | Sarah's essay | Pick the message Sarah sends the AI (shuffled) | AI replies side by side; does she mention it? (shuffled) | *Decide what the task is for, then give AI a job that leaves the thinking with you. If you use what it made, say so.* OECD/EU AILit Framework (2026); MLA Style Center | E3, E4 | `commitCase(2, i, s, {prompt, promptScore})` |
| 4 | Jordan's test tomorrow | How ready is Jordan? (fixed scale) | Research strip, then his study move (shuffled) | *Make AI quiz you instead of reading to you.* Dunlosky et al., Psychological Science in the Public Interest (2013) | E5 | `commitCase(3, i, s, {readiness})` |
| 5 | Your call, 10:40 p.m. ("You") | Is "AI writes it, I change some words" brainstorming under Ms. Lin's rule? (fixed) | Your plan (shuffled) | *Your teacher's rule is the rule. Read it first, and ask before you start if it isn't clear.* RAND (2026) | E6 | `commitCase(4, i, s, {classified})` |
| 6 | Debrief | — | Callbacks (Case 1 + Case 2 prediction), takeaway cards, badge, optional stars | all four sources above | — | `logModuleCompletion()` |

---

## 4. Per-Case detail

### Case 1 · Hey there: "Who did the thinking?" (cream)
- **Scene:** crew cards (Marcus, Sarah, Jordan, You name tent, from `public/assets/cast/*-v1.svg`). Fact strip under the crew: "In a national survey, 62% of middle school, high school and college students said they use AI for homework (Dec 2025). 67% said it can hurt critical thinking." Source: RAND American Youth Panel, Mar 2026.
- **Jodi:** `c1.intro` (happy).
- **Commit (fixed, ungraded):** "Real talk: if AI helped you get your homework right, did you learn it?" · `yes` Yes, I got it right · `again` Only if I could do it again without AI · `depends` Depends what I used it for.
- **Reveal:** `c1.yes` / `c1.again` / `c1.depends` (thinking). **Completion:** any pick → Next.

### Case 2 · Marcus's practice set (white)
- **Scene:** worksheet "Unit 4 practice · Solving equations · 10 problems · due tomorrow" with three sample problems, plus an AI helper panel where Marcus has typed "give me the answers to 1–10". The AI is a generic, invented helper ("Study Helper"), no real brand.
- **Jodi:** `c2.intro` (neutral).
- **Commit 1 (fixed scale):** "Real study: nearly 1,000 high school math students. One group practiced with an AI that gave answers. On the test afterward, with no AI, how did they do compared with students who practiced with just the textbook and notes?" · `better` Better · `same` About the same · `worse` Worse.
- **Reveal:** bar chart against the textbook-only baseline (0): *AI that gave answers:* practice **+48%**, test **−17%**. *AI tutor that gave hints:* practice **+127%**, test **about the same**. Source: Bastani et al., PNAS 122(26), 2025; figures as reported by Wharton (Univ. of Pennsylvania). Jodi `c2a.*` (thinking), then `c2.after`.
- **Then (shuffled):** "What should Marcus do tonight?" · `hint` Try each one first, then ask the AI for a hint, not the answer (3) · `copy` Have it solve them all and copy the steps to study later (0) · `close` Close the AI and use the textbook (1).
- **Outcomes:** hint: "Gets 7 on his own. Two hints, one he still misses. He knows exactly what to ask about Friday." · copy: "All ten done in four minutes. On Friday's quiz he recognizes the problems and can't start them." · close: "Slower, and he's stuck on number 8 with nobody to ask. He gets there in the morning."
- **Jodi:** `c2b.*` (happy for hint, thinking otherwise).
- **Takeaway:** *When the point is the skill, try it first and ask for a hint, not the answer.* Bastani et al., PNAS (2025), Univ. of Pennsylvania. Checked Dec 10, 2026.
- **Completion:** Then pick → Next.

### Case 3 · Sarah's essay (cream)
- **Scene:** Mr. Hale's assignment card: "Persuasive essay: Should our school start later? Your argument, your words. Answer at least one point from the other side. AI rule: OK to get feedback or test your argument." Sarah's notes: "My side: YES. Reason 1: we'd be more awake in first period. Reason 2: fewer kids late."
- **Jodi:** `c3.intro` (neutral).
- **Commit 1 (shuffled):** "Which message should Sarah send the AI?" · `write` "Write my essay arguing school should start later." (0) · `counter` "Here's my side and my two reasons. What's the strongest point someone would make against me?" (3) · `reasons` "Give me three reasons school should start later." (1)
- **Reveal:** three AI reply previews side by side, each with "Left for Sarah to do": write → a full five-paragraph essay; *left for Sarah: nothing, and none of it is hers.* counter → one opposing point (buses and after-school schedules); *left for Sarah: answer it, in her words. That's the graded part.* reasons → three reasons; *left for Sarah: the writing, but the argument came from the AI.* Jodi `c3a.*`, then `c3.after`.
- **Then (shuffled):** "She used the AI's other-side point in her essay. Does she mention it?" · `note` Yes, one line saying what she asked and how she used it (3) · `no` No, every sentence is hers (1) · `ask` Only if Mr. Hale asks (0).
- **Jodi:** `c3b.*`.
- **Takeaway:** *Decide what the task is for, then give AI a job that leaves the thinking with you. If you use what it made, say so.* OECD/EU AILit Framework (2026): "Decide whether to use AI systems based on the nature of the task." MLA Style Center: cite AI content you use, and acknowledge functional uses. Checked Dec 10, 2026.
- **Commit:** on `c3b`, meta `{ prompt: <c3a canonical idx>, promptScore }`. **Completion:** c3b pick → Next.

### Case 4 · Jordan's test tomorrow (white)
- **Scene:** an AI-made study guide ("Cell Structure: Study Guide" with five bullet facts) and Jordan's text to the crew: "read it 3 times. im ready". A confidence meter: "Jordan feels: 9/10 ready".
- **Jodi:** `c4.intro` (neutral).
- **Commit 1 (fixed scale, ungraded prediction):** "How ready is Jordan?" · `ready` Ready · `maybe` Probably ready · `not` Not as ready as he feels.
- **Reveal:** Jodi `c4a.*` (her familiarity point is labeled as her own two cents), then the research strip: **Rated high:** practice testing (quizzing yourself), spacing it out. **Rated low:** rereading, summarizing, highlighting. Source: Dunlosky et al. (2013). Jodi `c4.after`.
- **Then (shuffled):** "How should Jordan use the AI tonight?" · `quiz` Have it quiz him: answer from memory, then check (3) · `reread` Read the guide one more time (0) · `shorter` Have it make the guide shorter (1).
- **Outcomes:** quiz: "Misses 4 of 10 the first round. Studies those 4. Second round: 9 of 10." · reread: "Feels even more sure. Question 3 asks it a new way and he blanks." · shorter: "Less to read. Same problem: he still hasn't tried to remember any of it."
- **Takeaway:** *Make AI quiz you instead of reading to you.* Dunlosky et al., Psychological Science in the Public Interest (2013): practice testing rated high utility; rereading and summarization rated low. Checked Dec 10, 2026.
- **Commit:** on `c4b`, meta `{ readiness }`.

### Case 5 · Your call, 10:40 p.m. (cream, "You" owns it)
- **Scene:** Ms. Lin's class guide card: "History · AI rule. OK: brainstorming ideas, feedback on your draft. Not OK: any sentence you turn in written by AI. Always: one line at the bottom saying how you used it." A phone text from Remy (lettered avatar, background classmate): "just have it write it then change some words lol". The prompt: "Explain one cause of the American Revolution. 1 paragraph. Due first period."
- **Jodi:** `c5.intro` (neutral).
- **Commit 1 (fixed):** "Under Ms. Lin's rule, is 'have AI write it, then change some words' brainstorming?" · `yes` Yes · `kinda` Kind of · `no` No.
- **Reveal:** Jodi `c5a.*`, then `c5.after` ("Whether anybody can tell isn't really the question"). The lab never discusses AI detectors or how to avoid them.
- **Then (shuffled):** "What's your plan?" · `brainstorm` Ask AI for a few questions to get you going, write it yourself, add the line (3) · `reword` Have AI write it, then change some words (0) · `skip` Skip AI and write it yourself (1).
- **Outcomes:** brainstorm: "Twenty minutes. Your paragraph, your line at the bottom. In class, Ms. Lin asks you to explain it. You can." · reword: "Five minutes. Breaks the one rule she wrote down. In class, she asks you to explain it." · skip: "Twenty-five minutes, all yours. Allowed, and fine. You just skipped help she said was OK."
- **Takeaway:** *Your teacher's rule is the rule. Read it first, and ask before you start if it isn't clear.* RAND (2026): about a third of students say their school has a schoolwide AI policy; many say rules vary by teacher. Checked Dec 10, 2026.
- **Commit:** on `c5b`, meta `{ classified }`.

### Case 6 · Debrief (white)
- Jodi callbacks: `c6.a.<c1 answer>` then `c6.b.<c2 prediction>` (fixed clips per combination, no splicing).
- Four takeaway cards (no left-border stripes; per the Brand Locker): hint not answer · decide what it's for, say so · quiz, don't reread · read the rule. Each with its source line.
- Badge: "Who Did the Thinking?: done" with the `brain` Lucide icon. **No count on the badge** (`BADGE_WITHOUT_COUNT`).
- Optional stars + optional comment (the comment box goes to `course_feedback` only, never to telemetry meta).
- Buttons: Back to the Lab Pack (primary), AI Decisions Challenge (secondary, once it exists; hidden in v1.0).

---

## 5. Cast line
- **Marcus** (moves fast): wants the answers (Case 2). **Sarah** (means every word): tempted to hand off her argument (Case 3). **Jordan** (fastest thumbs): rereads and feels ready (Case 4). **You:** Case 5.
- Mistakes spread: one per crew member; none is humiliated, and each gets a fix. **Remy** (lettered avatar, background) sends the "change some words" text. Teachers Mr. Hale and Ms. Lin are named but undrawn (zero name hits in `public/` and `docs/`, checked).
- Only Jodi speaks. The lab never mentions another lab.

## 6. Answer-order line
- **Shuffled once per playthrough, saved with progress:** c2b, c3a, c3b, c4b, c5b. Best answer's position never repeats three times in a row (`dealOk`).
- **Fixed on purpose:** c1 (no right answer), c2a (natural better/same/worse scale), c4a (natural readiness scale), c5a (yes/kind of/no scale).

## 7. Mission Control line
- `LAB_VERSION = 1`. `CASE_TITLES` and `CASE_CHOICES` in canonical `data-v` order (see the prototype's script header).
- `COMMIT`: c1 `[i, null]`; c2b hint 3 / copy 0 / close 1; c3b note 3 / no 1 / ask 0; c4b quiz 3 / reread 0 / shorter 1; c5b brainstorm 3 / reword 0 / skip 1.
- Meta keys (fixed, never typed text): `predicted`, `prompt`, `promptScore`, `readiness`, `classified`. ⚠️→ resolved: `promptScore` is a new key. The Learning Engineer approves it because Case 3's first move is graded evidence (E3) and would otherwise be lost.
- No `continuity_bank` writes. Completion on reaching Case 6.

## 8. Board review (script pass)
- **Veteran Teacher:** 15–20 minutes fits a class period with discussion. Teachers will like Case 5 because it puts *their* rule at the center. Wants a printable "Our class AI rule" card in the facilitator guide.
- **Skeptical Parent:** good that the lab uses **no live AI tool** (every AI reply is pre-written), so no student accounts, no data sent anywhere, and no age-gate issues with chatbot terms of service. Good that "skip AI" is never treated as wrong.
- **Student Voice:** it doesn't preach "AI bad." Case 2's chart is the hook. Cut any line that sounds like a poster. ("im ready" and "lol" stay; they're how kids text.)
- **Curriculum & Learning Science:** claims stay inside what the sources say. The PNAS study is high school math in one country. Jodi says "a real study," never "science proves." Familiarity vs. remembering is labeled as Jodi's own point.
- **Art Director:** new pack accent **proposed: Slate `#3D5366`** (8.0:1 on white, 7.4:1 on cream). Not claimed in the Brand Locker; not green; distinct from teal, indigo, blue, plum. Icon: Lucide `brain` (exists in the bundled lucide.min.js, checked). Scenes are flat, house style, no real AI brand logos.
- **Learning Engineer:** every Case commits once on its deciding move. Nothing typed is stored except the optional rating comment, which follows the existing course_feedback path.
- **Security & Compliance (lens, not legal opinion):** no new data types. No live AI. No student text in telemetry.

**Where they clash**
- **Student Voice vs. Curriculum & LS** on the chart: Student Voice wants bigger, punchier numbers; C&LS refuses to round 17% up or drop "in one study."
- **Veteran Teacher vs. Learning Experience Designer** on length: LXD wants Case 2's chart animated with a beat of suspense; Veteran Teacher wants it fast on a Chromebook. v1.0: a short bar-grow (off under reduced motion).

## 9. Checked / not yet
- **Sources reread Dec 10, 2026:** RAND press release (Mar 2026); Wharton Knowledge summary of Bastani et al. (PNAS 2025) (PNAS itself blocked our fetch, so figures are taken from the university's own write-up); OECD/EU AILit Framework PDF (approved Apr 8, 2026); MLA Style Center "How do I cite generative AI"; APS / Duke record of Dunlosky et al. (2013); Common Sense 6–12 AI collection (competitor scan).
- **Prototype walked:** 1366×768 and 390×844, best run and miss run (see QA notes in the delivery).
- **Not yet:** facilitator guide; Challenge; the other three labs; audio (deferred by William); search-volume data.

## 10. Open
- **Board decides:** accent (Art Director proposes Slate); thumbnail ("The Window": Marcus's worksheet with the AI panel open).
- **This one's actually yours (William):** the Lab Pack name. "AI Decisions" is a working name. Alternatives the board liked: *Thinking Partner*, *Who's Thinking?*


---

## 11. Script v1.8: every Jodi line by stable id

Word for word, also in `wdtt-jodi-lines-v1.8.json`. Changed in v1.8: `c2.intro`.

| id | line |
|---|---|
| `c1.intro` | Hey there. Some of y'all use AI for schoolwork every day, and some won't touch it. Either way, today's question is the same: when AI helps you finish, who did the thinking? |
| `c1.yes` | You got it right, so you learned it. Fair start. Let's test that on Marcus. |
| `c1.again` | Only if you could do it again without AI. Sharp. Let's see if the research agrees. |
| `c1.depends` | Depends on what you used it for. You're onto something. By the end you'll know what. |
| `c2.intro` | Marcus has ten problems due tomorrow and a quiz Friday. He just typed: give me the answers. Go ahead, hit Send for him. |
| `c2a.better` | Natural guess. But look at the bars: practice went up, and the test went down. |
| `c2a.same` | That's what happened to the hint group. The answers group did worse. |
| `c2a.worse` | You called it. Practice up, test down. The hint group held steady. |
| `c2b.hint` | Solid plan. He does the work, a hint gets him unstuck, and one more on his own shows him he's got it. |
| `c2b.copy` | Let's see why there may be a stronger choice here. Copying the steps is what the answers group did, and their test scores dropped. |
| `c2b.close` | That works fine. The textbook kids did just as well on the test. He just gives up a hint when he's stuck at ten o'clock. |
| `c3.intro` | Sarah knows her side and her two reasons. She means every word. Now she wants AI's help. Which message should she send? |
| `c3a.write` | Fast, and not Sarah's. Mr. Hale asked for her argument. |
| `c3a.counter` | There it is. She keeps her argument, and the AI plays the other side. Answering it is the graded part. |
| `c3a.reasons` | Closer. But she already had reasons, and now her argument's backbone came from the AI. |
| `c3b.note` | One honest line, and nothing to explain later. |
| `c3b.no` | Every sentence is hers, but the AI's point is in there. Style guides say to credit what you use. |
| `c3b.ask` | By the time he asks, it sounds like hiding. Saying it up front costs one sentence. |
| `c4.intro` | Jordan's science test is tomorrow. The AI made him a study guide, he read it three times, and he feels ready. Now it's your turn to study it. |
| `c4q.over` | You figured on more than you got. That gap between feeling ready and being ready? That's right where Jordan is. |
| `c4q.exact` | Right on the money. And notice what you just did: you pulled it out of your own head. Jordan never tried that. |
| `c4q.under` | Better than you thought. That's what pulling it out of your head does: it shows you what you really know. |
| `c4b.quiz` | That's the move. He misses four, and now he knows which four to study. |
| `c4b.reread` | It'll feel even better, and that's the trouble. The test asks it a new way. |
| `c4b.shorter` | Easier to read, but it's still reading. Nothing makes him pull it out of his own head. |
| `c5.intro` | Your turn. It's 10:40 on a school night, your history paragraph is due first period, and your phone just buzzed. |
| `c5a.yes` | I see why it feels OK. But the ideas and their order came from the AI. Rewording doesn't make the thinking yours. |
| `c5a.kinda` | That's the honest gray area, and it's why rules get written down. Her rule says you go first. Here, the AI went first. |
| `c5a.no` | Right. You write it first. The AI only comes in after. |
| `c5b.feedback` | That works, and it's exactly what her rule is built for: your thinking first, then a check, and you said so. |
| `c5b.reword` | Mm, let's sit with that one. The words are yours, but the thinking was the AI's, and her rule says you go first. |
| `c5b.skip` | Allowed, and fine. You just skipped a second set of eyes she said was OK. |
| `c6.a.yes` | You started out saying a right answer means you learned it. Marcus's practice was right too. Then came the test. |
| `c6.a.again` | You started out saying it only counts if you could do it again without AI. That's this whole lab in one sentence. |
| `c6.a.depends` | You started out saying it depends. Now you know on what: what the task is for, and who goes first. |
| `c6.b.better` | And you thought answers would help on the test. They helped practice. Go on now. Go be somebody's good day. |
| `c6.b.same` | And you guessed about the same. True for hints, not answers. Go on now. Go be somebody's good day. |
| `c6.b.worse` | And you called Marcus's test before you saw it. Go on now. Go be somebody's good day. |

---

## 12. Source links (checked Dec 10, 2026)

| Source | Student link (in the chip) | Checked | Journal / full text (teacher list) | Checked |
|---|---|---|---|---|
| RAND American Youth Panel (Mar 17, 2026) | rand.org/pubs/research_reports/RRA4742-1.html | ✅ loads | — | — |
| Bastani et al., PNAS 2025 | knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education | ✅ loads | doi.org/10.1073/pnas.2422633122 | ⚠️ our checker was refused by PNAS (bot protection); Penn's own page links to it, but not confirmed in a browser |
| OECD / EU AILit Framework (2026) | ailiteracyframework.org/pdfs/framework_pdf/AILF_en.pdf | ✅ loads | (DOI goes to a Crossref chooser page, so not used) | — |
| MLA Style Center | style.mla.org/citing-generative-ai/ | ✅ loads | — | — |
| Yang et al. 2021 (Psych. Bulletin) | scholars.hkbu.edu.hk record | ✅ loads | — | — |
| Agarwal, Nunes & Blunt 2021 | retrievalpractice.org/review | ✅ loads | link.springer.com/10.1007/s10648-021-09595-9 | ✅ loads |
| Dunlosky et al. 2013 (strip only) | psychologicalscience.org news release ("Which Study Strategies Make the Grade?") | ✅ loads | psychologicalscience.org/journals/pspi/1529100612453266/ | ✅ loads (abstract) |

## 13. Board notes on v1.1
- **Learning Experience Designer:** one voice, one beat. The chart and the outcome cards carry the news; Jodi reacts in a sentence. Next pass: make Case 2's bars the moment (hold, then drop the −17%).
- **Instructional Designer:** cut the bridges, kept every commit-before-reveal. Outcome cards say what happened; Jodi says why. They no longer repeat each other.
- **Curriculum & Learning Science:** Mayer's coherence and redundancy principles: extra words that don't serve the decision cost learning. Students won't read citations, and they don't need to. The chip is for the curious kid and for the teacher who gets asked "says who?"
- **Learning Engineer:** sources are data now, with a link-check test. No event for opening a chip in v1.1: no decision needs it yet. If we later want to know whether chips are worth the space, an anonymous count is the most we'd add, and that goes through Security & Compliance first.
- **Veteran Teacher:** teachers use citations when a parent or principal asks, and for standards paperwork. The teacher list and the facilitator guide are where those live, not the student's screen.

## v1.9 back-apply pass (lessons from Labs 2–4)
| Lesson | Lab 1 result |
|---|---|
| Source standard: every link opened live, exact claim found | ✅ Re-opened all 7 in Chrome, Dec 11. RAND (1,214 youth, ages 12–29, Dec 2025 ✓) · Wharton/Penn (nearly 1,000 students; 48% better in practice, 17% worse on exam; tutor group 127% better in practice, about the same on the exam ✓) · Yang 2021 (222 studies, 48,478 students ✓; the page shows a short "Just a moment" bot check first, then loads) · Agarwal 2021 (50 experiments ✓; link updated to the page it now redirects to) · APS on Dunlosky (practice testing high, rereading low ✓) · MLA (cite AI content; acknowledge functional uses like editing ✓) |
| No PDFs, no dead links | ❌→✅ The AILit framework PDF is removed. "Ask what the task is for" is now labeled **Jodi's tip**, and MLA still backs "say how you used it." |
| Choosing not to use AI is never wrong | ✅ Case 2 "Close the AI for tonight" and Case 5 "Leave AI out tonight" are neutral, tagged "also fine," score 3 |
| Topic title, hook inside | ✅ "Thinking with AI"; Case 1 heading is still "Who did the thinking?" |
| Real visuals where students judge something visual | ✅ No change needed. Lab 1's judgments are about text (essay prompts, a study guide, a quiz) |
| Best answer never longest; no spoilers before commit; one bubble per beat | ✅ Already met in v1.3–v1.8; 0 adjacent bubbles on both runs |
| No errors, no sideways scroll at 390 px | ✅ |

**Still open for every lab:** test each link signed-out on a real school Chromebook.
