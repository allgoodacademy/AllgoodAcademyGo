# Fact-Checking AI (AI Decisions): Storyboard v1.5

> **AS BUILT, NG1 (2026-12-14).** William: no gray and no "also fine" for not using AI; it reads like a gray area. Every full-credit answer, with or without AI, now shows the same way: green, "Strong call" in the Challenge (card, result and week-map dot), the green outcome card in labs, and Jodi's happy face. Older lines below that say "also fine" or gray-blue describe the earlier build.

> **AS BUILT (2026-12-12, AID1 / AA-106).** Integrated at `/jsh/ai-decisions-lab/fact-checking-ai/` on the
> v2 chassis (Professional Brand), from `fact-checking-ai-mockup-v1.6.html`. The mockup's text, order, scores, shuffles,
> glossary, "also fine" options and ungraded items ship unchanged; only the wiring differs:
> - **URL** is `/jsh/ai-decisions-lab/fact-checking-ai/` (registry id `fact-checking-ai`), not the proposed URL below.
> - **Read mode only.** No audio manifest, so no start card and no speaker toggle. Jodi's lines live in `scripts/fact-checking-ai-jodi-lines.json`; `tests/fact-checking-ai.test.mjs` fails if the page drifts from them.
> - **Images** load by path from `/assets/jodi/`, `/assets/cast/` and `/assets/brand/allgood-lightbulb.svg` (no inline base64). Icons come from the bundled `public/assets/js/lucide.min.js`.
> - **Telemetry:** one `choice` event per Case (`scenarioIndex` 0-based, canonical `choiceIndex`, `score` null where the mockup has null, `labVersion` 1), `step` on each Case, `module_complete` from `advanceFromPage` on the final Case. The mockup's meta names are mapped onto the shared allowlist (`predicted`/`selfPredict` → `prediction`; `selfScore`/`correctCalls`/`privateCount`/`checkCalls` → `correct`; `spotted`/`ringCount` → `found`; `extra` → `wrong`). See `docs/data-dictionary.md`.
> - **Progress** saves as one JSON string (`{ deal, answers, log }`) in `module_progress/fact-checking-ai`; a reload restores the same deal and the same answers.
> - **End of lab:** the shared `/jsh/shared/lab-end.js` block (done line, star rating, optional comment) sits at the top of the Debrief Case, and its nav (Back to the Lab Pack, the Challenge) replaces the mockup's badge buttons.



## v1.5 changes: outside review fixes (approved Dec 11)
- **"Try this prompt" cards are off by default for every grade** (outside review 🔴2). OpenAI's terms, checked live, require age 13+ and a parent's permission under 18. A teacher turns the cards on with `?prompts=on` after confirming the school's approved tool and its age rules. This replaces the 6th-grade-only setting.

## v1.4 changes
### Tap-to-define and 6th-grade setting (all four labs)
- **Tap-to-define:** the first time a key word appears, it's underlined with dots. Tapping it opens a one-line definition under that sentence. It works by keyboard (a real button, with aria-expanded) and skips headings, buttons, chat bubbles and the teacher list. Words: *critical thinking, source, lateral reading, chatbot, likeness, alt text, screen reader.* Which words show up depends on the lab.
- **6th-grade setting:** `?grade=6` turns the "Try this prompt" cards off by default (a teacher can switch them back on with `prompts=on`). This holds until we confirm each AI tool's minimum-age rule live. Fact-Checking AI and Creating with AI are covered. AI Companions keeps its tip, because the tip tells students to ask a *person*, not an AI.

## v1.3 change: renamed (Dec 11, 2026)
- **Title:** "Confident ≠ Correct" is now **Fact-Checking AI**. Per Donald's naming recommendation, titles say the topic, and the old name lives on inside the lab as the hook.
- **Hook:** Case 1's heading is now "Sounding sure isn't evidence".
- **Changed to match:** tab title, navbar pill, badge "Fact-Checking AI: done", footer and proposed web address `/jsh/ai-decisions-lab/fact-checking-ai/`.
- **Search data** (Google Trends, U.S., past 12 months, checked Dec 11): AI ethics 47 · AI literacy 24 · fact check AI 12 · AI hallucinations 12 · creating with AI 11 · AI critical thinking 8 · AI companions 7. This is general public search, not teachers only.
**Status:** v1.0, built by the board in one pass (research → verify → storyboard → build), Dec 10, 2026. Read mode only, no voiceover (whole pack voiced at the end).
**Pack:** AI Decisions · **Lab 2:** Confident ≠ Correct · **Grades:** 6–8 (asset level) · **Length:** 6 Cases, about 15–20 minutes.
**Proposed URL:** `/jsh/ai-decisions-lab/confident-not-correct/` · **Prototype:** `confident-not-correct-mockup-v1.0.html`
**Coverage map:** category `checking` (Verification), scenarios C1–C6.

---

## 0. Continuous improvement: what Lab 1 taught us (applied before drafting)

Lab 1 took eight versions to approve. The Chief of Staff grouped the fixes into rules and checked each one against this draft before handing it over.

| # | Lab 1 problem (version fixed) | Rule for Lab 2 | Lab 2 check |
|---|---|---|---|
| 1 | Too wordy; lecture (v1.1) | Jodi ≤ 2 short sentences per line; ~25 words max | ✅ longest line 31 words (`c3a.journal`, kept: it's the key reveal) |
| 2 | Two Jodi bubbles in a row (v1.1) | One bubble per beat; no "bridge" lines | ✅ tested: 0 adjacent bubbles |
| 3 | Contradiction: "AI can help you think" vs. the lesson (v1.2) | One rule for the lab, checked line by line | ✅ rule: "Sounding sure isn't evidence. To check AI, leave the AI." |
| 4 | Best answer longest / only one with a sub-line (v1.2) | Every option in a group has the same shape; best never longest | ✅ checked by script |
| 5 | Overclaimed a study (hint tutor "helped") (v1.4) | State findings exactly, including what *didn't* happen | ✅ Walters & Wilder numbers given by model version; Stanford result stated as "twice as likely," with its limits in the teacher notes |
| 6 | 2013 source felt dated (v1.2) | Prefer recent; keep classics only where they're the origin | ✅ newest: OpenAI help page (2026), NPS, CDC, USGS, Stanford 2022, Scientific Reports 2023 |
| 7 | Unclear what to click (Send, "study first") (v1.7) | Every interaction has a visible cue | ✅ orange Send + "Tap Send ↑"; "Open all three sources"; "Leave the AI" buttons |
| 8 | Animations felt off (v1.7–1.8) | Student-paced reveals; no count-ups | ✅ every reveal is a tap |
| 9 | "That's the one" when another choice was fine (v1.7) | Reserve "that's the move" for research-backed bests; say when another choice is fine | ✅ over-caution picks get "safe, but…" |
| 10 | Assumed every kid uses AI (v1.5) | Inclusive opener; skipping AI never "wrong" | ✅ "AI answers show up everywhere" (true whether or not you use AI) |
| 11 | Unrealistic distractors (v1.3) | Wrong answers = what kids actually do | ✅ "it named a source," "ask the AI if it's sure," "my friend saw a video" |
| 12 | Second question assumed the first pick (v1.1) | Follow-ups stand on their own | ✅ |
| 13 | Byline / "William's take" (v1.8) | No founder voice in JSH; lightbulb pill only | ✅ |
| 14 | Theme added late (v1.6) | "Two Worlds" from v1.0 | ✅ AI = dark screen; your checking = paper |

---

## 1. Research (verified Dec 10, 2026)

| Fact used in the lab | Source | Verified |
|---|---|---|
| Lexington Green, April 19, 1775: **8 militiamen killed, 10 wounded** | National Park Service, Minute Man NHP ("Rebellion") | ✅ page read |
| The fighting ran along the road between Concord and Boston the same day | NPS, "Rebellion" ("the road from Concord to Boston") | ✅ opened live |
| British troops confronted the militia on Lexington Green | NPS, "Rebellion" | ✅ opened live (Smithsonian dropped: not used in the lab) |
| **Fabricated citations: 55% of GPT-3.5's, 18% of GPT-4's**; real citations with substantive errors: 43% / 24% (636 citations, 84 papers) | Walters & Wilder, *Scientific Reports* 13 (2023) | ✅ (DOAJ record) |
| AI makers tell users to verify quotes, data and references, and say it can sound confident when wrong | OpenAI Help Center, "Does ChatGPT tell the truth?" | ✅ opened live in Chrome, Dec 10 |
| Cite AI only after you "vet the secondary sources it cites" | MLA Style Center | ✅ |
| Teens 13–18 need **8 to 10 hours** of sleep per 24 hours (American Academy of Sleep Medicine, via CDC) | CDC Healthy Schools, "Sleep" | ✅ |
| Great Wall: not visible from the Moon; difficult or impossible to see from Earth orbit without high-powered lenses | NASA, "Great Wall" image article (web page, replaces the PDF) | ✅ opened live |
| The Great Wall generally isn't visible to the unaided eye from low Earth orbit, and certainly not from the Moon | NASA, "China's Wall Less Great in View from Space" (archived feature) | ✅ |
| The May 18, 1980 Mount St. Helens eruption was the most destructive in U.S. history | USGS FAQ, "What was the most destructive volcanic eruption…?" | ✅ opened live |
| The May 18, 1980 Mount St. Helens eruption was the most destructive in U.S. history | USGS FAQ | ✅ |
| The U.S. ranks **third** in historically active volcanoes, behind Indonesia and Japan | USGS FAQ | ✅ |
| ~~"Evaluate whether AI outputs should be accepted, revised or rejected"~~ | ~~OECD / EC AILit Framework 2026~~ | ❌ removed in v1.1: link 404'd; accept/fix/drop is labeled as Jodi's tip |

**Not used, on purpose:** AI accuracy percentages (they change with every model); the DIG/EdWeek Lexington chatbot example (we wrote our own error so it can't be mistaken for a quote).

---

## 2. Phase 0

- **Enduring understanding:** AI can sound completely sure and still be wrong, and it can list sources that don't exist or don't say what it claims. Checking means leaving the AI.
- **Essential question:** How do I know when an AI answer is actually right?
- **Objective:** Given an AI answer, a student can pick out what to check first (numbers, names, sources), check it outside the AI, and decide line by line to accept, fix or drop it.
- **Misconception overturned:** "If it sounds sure and gives a source, it's probably right."
- **Two directions of wrong:** over-trusting (keep it, it named a source) and over-rejecting (throw out the whole answer / drop the true-but-surprising fact).

| # | Evidence | Case | Commit before reveal | Event |
|---|---|---|---|---|
| E1 | Picks what to check first in an AI answer | 2 | Yes (c2a) | `commitCase(1, …)` meta `firstCheck` |
| E2 | Fixes the wrong line instead of keeping or dropping all | 2 | Yes | `commitCase(1, choiceIndex, score)` |
| E3 | Predicts which AI sources are citable, then opens each | 3 | Yes | `commitCase(2, …)` |
| E4 | Checks by leaving the AI (lateral reading) | 4 | Yes | `commitCase(3, …)` |
| E5 | Accepts / fixes / drops four AI lines correctly, including a surprising true one | 5 | Yes (all calls before results) | `commitCase(4, …)` meta `correctCalls` (0–4) |

---

## 3. Cases

| # | Title | Commit before reveal | Then | Takeaway (source chip) | Coverage |
|---|---|---|---|---|---|
| 1 | Hey there | How often do you check an AI answer's source? (fixed, ungraded) | Jodi reply | none | callback |
| 2 | Sarah's history project | Send; then "Which line would you check first?" (the three lines, fixed) | "Leave the AI" → NPS result; then fix / keep / drop (shuffled) | *Sounding sure isn't evidence. Check numbers, names and quotes first.* (NPS; OpenAI Help) | C1, C5 |
| 3 | Jordan's three sources | "Which can Jordan cite right now?" (shuffled) | Open all three: one real, one made up, one real | *AI can make up sources that look real. Open every one before you cite it.* (Walters & Wilder 2023; MLA) | C2 |
| 4 | Marcus checks the Great Wall | "How should Marcus check?" (shuffled) | Three results side by side + "Who did the checking?" slider | *To check AI, leave the AI. Fact-checkers call it lateral reading.* (Stanford / DIG 2022; NASA) | C3 |
| 5 | Your volcano slides ("You") | Accept / Fix / Drop each of 4 lines (optional "Check" on each), then "See how I did" | Line-by-line results | *Not all or nothing: accept what checks out, fix what's wrong, drop what isn't a fact.* (AILit 2026; USGS) | C5, C6 |
| 6 | Debrief | — | One Jodi bubble (callback), rule box, checking map, Class talk, cards, badge | all sources in the teacher list | — |

### Case details
- **Case 2.** Dark Study Helper panel; Sarah's question typed in; orange Send with "Tap Send for Sarah ↑". The answer streams in (≈2 s, "Show it all"): (1) British troops met the town's militia on Lexington Green on April 19, 1775. (2) Eighteen militiamen were killed in the fighting there. (3) Fighting spread along the road between Boston and Concord the same day. "Source: National Park Service." Then the line pick, then a paper "Leave the AI" button that opens a search card from the NPS page: eight killed, ten wounded. The AI added the two together. Decision (shuffled): fix (3) / keep, it named a source (0) / throw out the whole answer (1).
- **Case 3.** Jordan's health report. Study Helper: "Teens 13–18 need 8 to 10 hours of sleep a night." with three source chips: [1] CDC, Healthy Schools: Sleep; [2] Ramos, L. (2021), "Screen Glow and the Teen Brain," *Journal of Adolescent Sleep Science* 14(2); [3] American Academy of Sleep Medicine recommendation. Prediction (shuffled): all three (0) / only the ones he opens and checks (3) / the journal one, it sounds most official (0). Then "Open all three": [1] opens, says 8–10 hours; [2] "No results: this article and this journal don't seem to exist"; [3] the CDC page credits this recommendation to the AASM. `c3.after` after the third opens.
- **Case 4.** Study Helper: "Yes! The Great Wall of China is the only human-made thing you can see from space with your own eyes." Options (shuffled): ask Study Helper "are you sure?" (0) / ask Jordan, he saw a video (0) / search what NASA and other sources say (3). All three results shown (your pick marked), then the slider: ask → "The AI checked itself," friend → "Nobody really checked," lateral → "Marcus checked." Lightbulb pill: a search tip, not an AI prompt.
- **Case 5.** Four lines (order fixed): "The U.S. ranks third in the world in historically active volcanoes, behind Indonesia and Japan." (accept: surprising but true) · "Mount St. Helens erupted on July 4, 1980." (fix: May 18, 1980) · "The May 18, 1980 eruption of Mount St. Helens was the most destructive in U.S. history." (accept) · "Volcanoes are the scariest natural disaster there is." (drop: an opinion, nothing to check). Each line: Accept / Fix / Drop and an optional "Check" that shows the USGS result. "See how I did" appears once all four are marked. Score: 4 correct = 3, 3 = 1, ≤2 = 0. Jodi: all correct / over-cautious (dropped the true one) / too trusting.
- **Debrief.** One bubble: `c6.a.<c1>` + `c6.b`. Rule box: "Sounding sure isn't evidence. To check AI, leave the AI." "Your checking map" (Case 2, 4, 5 results). Class talk: "Think of something you believed because it sounded sure. How could you have checked it?"

## 4. Cast
Sarah (Case 2: trusts the confident answer), Jordan (Case 3: about to paste made-up sources; also the "saw it in a video" friend in Case 4), Marcus (Case 4: checks the wrong way first), You (Case 5). No background names needed.

## 5. Answer order
Shuffled: c2b, c3a, c4a. Fixed: c1 (scale), c2a (the AI's own line order), c5 (the AI's line order; each line's three buttons always Accept / Fix / Drop).

## 6. Mission Control
`LAB_VERSION = 1`. Commits: c1 `[i, null]`; c2b fix 3 / keep 0 / drop 1 (meta `firstCheck`); c3a opened 3 / all 0 / journal 0; c4a lateral 3 / ask 0 / friend 0; c5 score from `correctCalls`. New keys for the data dictionary: `firstCheck`, `correctCalls`.

## 7. Board review
- **Instructional Designer:** each Case practices a different checking move (find the shaky line, open the sources, leave the AI, sort line by line). Accept/Fix/Drop reuses a v1 "three-way verdict" pattern on purpose: they are the AILit framework's own three verbs, and the content calls for it.
- **Curriculum & Learning Science:** every fact checked against an official page; the made-up source is clearly ours, and the teacher guide says so. The Stanford result is stated with its limit (students still scored only half the points) in the teacher list.
- **Veteran Teacher:** history, health and earth science in one lab, so it fits ELA, social studies or science. Case 5 works as a whole-class poll.
- **Student Voice:** the "it's the 8 plus the 10" reveal in Case 2 is a good "oh!" moment. The fake journal in Case 3 is the one they'll talk about.
- **Skeptical Parent:** no live AI; Case 3's health fact comes from the CDC, and nothing tells kids to look up health info with AI.
- **Art Director / LXD:** AI = dark screen; every check happens on paper ("leaving the AI" is literally moving to the paper world).
- **Where they disagree:** C&LS wanted the actual percentages of made-up citations on screen; Student Voice said a number that changes with every model will feel like a lecture. On screen: "In one study, nearly 1 in 5 sources from a newer chatbot didn't exist." Exact numbers by model are in the source chip and the teacher list.

## v1.2 change: choosing not to use AI is never marked wrong
Standing rule: a student who chooses not to use AI is never marked wrong or "less than best." That option is shown green, exactly like the best answer (no "also fine" tag; changed 2026-12-14). It gets full credit (score 3), and Jodi explains only the trade-off.
- Case 2 "Start over without AI" (was "Throw it all out", score 1) is now neutral with score 3. New `c2b.drop`: "Totally fair to start over without AI. The trade-off: two of those lines were already right, so it takes longer. Your call."
- Case 4 outcome text now matches NASA's web page wording.

## v1.1 changes
1. Case 5: line 3 no longer states the date (it gave away line 2).
2. Case 2: Jodi no longer says which line is wrong before the student checks.
3. Case 5: "most destructive" now cites the USGS page that says it.
4. Case 5: opinion line's card says "No source needed", not "usgs.gov".
5. Case 3 question: "Jordan's about to paste all three. What should he cite?"
6. "Open ↗" is now "Open"; arrow removed from "Leave the AI".
7. New Jodi line `c5.dropped3` for dropping the true Mount St. Helens line.
8. After "See how I did", every line shows its proof.
9. Sources rebuilt to the source standard below (OpenAI page now opened live; NASA PDF and AILit removed).

## Source standard (new in v1.1, applies to every lab from now on)
Lab 2 v1.0 broke the rule it teaches: one link was a PDF that opened a sign-in page, and one source was "verified by search" only. Never again:
1. **Open it live.** Every source is opened in a real browser and the exact claim is found on the page. Search snippets, cached or stored copies, and "verified by search" don't count.
2. **No sign-in, no paywall, no download.** If a student on a school Chromebook can't read it in one click, we don't use it.
3. **Web pages over PDFs.** PDFs can open in another app, ask for a sign-in or download. Use the source's own web page.
4. **The claim matches the page.** Each source chip says only what that page says. One claim needs one page; if the fact is on another page, link that page.
5. **If we can't open it, we don't use it.** No "check later" sources in student copy.
6. **Log it.** Each source gets the exact sentence it backs up, the date, and "opened live" in the storyboard.

## Live source log (opened in Chrome, Dec 10, 2026)
| Source | Exact text found | Used for |
|---|---|---|
| [NPS: Rebellion](https://www.nps.gov/mima/rebellion.htm) | "opened fire on the retreating militia. Eight militiamen were killed and ten wounded." · "the road from Concord to Boston" | Case 2 |
| [OpenAI Help: Does ChatGPT tell the truth?](https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth) | "it might sound confident—even when it's wrong" · "Always verify quotes, data…" | Case 2 |
| [Scientific Reports (Walters & Wilder 2023)](https://www.nature.com/articles/s41598-023-41032-5) | 55% of GPT-3.5 citations fabricated; GPT-4 fewer (18%) | Case 3 |
| [MLA Style Center](https://style.mla.org/citing-generative-ai/) | "take care to vet the secondary sources it cites" | Case 3 |
| [CDC Healthy Schools: Sleep](https://www.cdc.gov/healthy-schools/sleep/) | 13–18 years: "8 to 10 hours per 24 hours"; American Academy of Sleep Medicine | Case 3 |
| [Stanford GSE news, 2022](https://ed.stanford.edu/news/it-doesn-t-take-long-learn-how-spot-misinformation-online-stanford-study-finds) | about 500 students; six 50-minute lessons; "twice as likely to spot questionable websites"; fact checkers read "laterally" | Case 4 |
| [NASA: Great Wall](https://www.nasa.gov/image-article/great-wall/) | "isn't visible from the moon, and is difficult or impossible to see from Earth orbit without the high-powered lenses" | Case 4 (replaces NASA PDF) |
| [USGS: volcano rank](https://www.usgs.gov/faqs/where-does-united-states-rank-number-volcanoes) | "ranks third, behind Indonesia and Japan" | Case 5 |
| [USGS: most destructive eruption](https://www.usgs.gov/faqs/what-was-most-destructive-volcanic-eruption-history-united-states) | "The May 18, 1980 eruption of Mount St. Helens (Washington) was the most destructive in the history of the United States." | Case 5 (new) |

**Removed:** NASA PDF (opened in a sign-in viewer); DOAJ link (swapped for the journal's own open page); AILit framework (its web page link 404'd; accept/fix/drop is now labeled as Jodi's tip).
**Not tested:** whether each page loads when signed out of every account on a school Chromebook. Do this on a real Chromebook before ship.

## Script (every Jodi line, by id)
| id | Line |
|---|---|
| `c1.intro` | Hey there. AI answers show up everywhere now, and they always sound sure of themselves. Today's question: how do you know when one is actually right? |
| `c1.always` | Always, huh? Good habit. Let's see if it holds up when the answer looks this polished. |
| `c1.sometimes` | Sometimes. Honest, and pretty normal. By the end you'll know which times matter most. |
| `c1.never` | Never. I appreciate the honesty. Most folks don't, and that's exactly why we're here. |
| `c2.intro` | Sarah's doing her history project on the Battle of Lexington. She typed her question to Study Helper. Hit Send for her. |
| `c2a.l1` | Line 1, the start of the battle. Let's leave the AI and see what the Park Service says. |
| `c2a.l2` | Line 2, the number. Let's leave the AI and see what the Park Service says. |
| `c2a.l3` | Line 3, where the fighting went. Let's leave the AI and see what the Park Service says. |
| `c2b.fix` | That's the move. She kept what checked out and fixed what didn't, with a real source behind it. |
| `c2b.keep` | Mm, let's sit with that one. The AI named a source, but the source says something different. A name on it isn't the same as checking it. |
| `c2b.drop` | Safe, but it throws out two true lines. Check what matters, then keep what's right. |
| `c3.intro` | Jordan's health report is due Friday. Study Helper answered his question and listed three sources. He's about to paste them in. |
| `c3a.all` | All three, you figure. That's what Jordan was about to do. Let's open them before he does. |
| `c3a.opened` | Only the ones he opens. That's it. You can't cite what you haven't seen. |
| `c3a.journal` | The journal one sounds the most official. That's exactly what a made-up source is built to sound like. Let's open them. |
| `c3.after` | One of those sources doesn't exist. It looked as real as the other two. |
| `c4.intro` | Marcus asked Study Helper about the Great Wall of China, and it sounded very sure. Marcus isn't. How should he check? |
| `c4a.ask` | Asking the same AI if it's sure is like asking someone to grade their own test. It said yes, and nothing got checked. |
| `c4a.friend` | Jordan's sure, but he saw it in a video. Now two people believe it, and nobody checked. |
| `c4a.lateral` | That's the move. He left the AI and looked at what NASA says. That's how fact-checkers do it. |
| `c5.intro` | Your turn. You're making slides about volcanoes, and Study Helper gave you four facts. Decide what to do with each one. |
| `c5.all` | Four for four. You kept the surprising one that's true, fixed the date, and dropped the one that's just an opinion. |
| `c5.overcautious` | Look at the one you dropped. It sounds made up, but the U.S. Geological Survey says it's true. Check it before you toss it. |
| `c5.trusting` | One of the ones you kept isn't right, or isn't a fact at all. That's the line to go back to. |
| `c6.a.always` | You started out saying you always check. Now you know where to look: numbers, sources, and anything that sounds too sure. |
| `c6.a.sometimes` | You started out saying you check sometimes. Now you know which times: numbers, sources, and anything that sounds too sure. |
| `c6.a.never` | You started out saying you never check. You just checked four different ways, and it didn't take long. |
| `c6.b` | Sounding sure isn't evidence. To check AI, leave the AI. Go on now. Go be somebody's good day. |
| `c5.dropped3` | Look at the Mount St. Helens line you dropped. The U.S. Geological Survey backs it up, so it stays. |

## Lessons self-check (measured on v1.1)
- Adjacent Jodi bubbles: **0** on three playthroughs (best, miss, mixed).
- Words on screen per run: about 1,250–1,300. Longest Jodi line: **27** words.
- Best answer never the longest (c2b 32/37, c3a 38/42, c4a 40/48 characters).
- No JS errors; no sideways scroll at 390 px.

## Teacher-guide notes
- Case 3's journal article is invented on purpose (exact-name search found no such journal). Say so in the guide.
