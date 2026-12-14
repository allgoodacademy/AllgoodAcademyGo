# Creating with AI (AI Decisions): Storyboard v1.5

> **AS BUILT, NG1 (2026-12-14).** William: no gray and no "also fine" for not using AI; it reads like a gray area. Every full-credit answer, with or without AI, now shows the same way: green, "Strong call" in the Challenge (card, result and week-map dot), the green outcome card in labs, and Jodi's happy face. Older lines below that say "also fine" or gray-blue describe the earlier build.

> **AS BUILT (2026-12-12, AID1 / AA-106).** Integrated at `/jsh/ai-decisions-lab/creating-with-ai/` on the
> v2 chassis (Professional Brand), from `creating-with-ai-mockup-v1.6.html`. The mockup's text, order, scores, shuffles,
> glossary, "also fine" options and ungraded items ship unchanged; only the wiring differs:
> - **URL** is `/jsh/ai-decisions-lab/creating-with-ai/` (registry id `creating-with-ai`), not the proposed URL below.
> - **Read mode only.** No audio manifest, so no start card and no speaker toggle. Jodi's lines live in `scripts/creating-with-ai-jodi-lines.json`; `tests/creating-with-ai.test.mjs` fails if the page drifts from them.
> - **Images** load by path from `/assets/jodi/`, `/assets/cast/` and `/assets/brand/allgood-lightbulb.svg` (no inline base64). Icons come from the bundled `public/assets/js/lucide.min.js`.
> - **Telemetry:** one `choice` event per Case (`scenarioIndex` 0-based, canonical `choiceIndex`, `score` null where the mockup has null, `labVersion` 1), `step` on each Case, `module_complete` from `advanceFromPage` on the final Case. The mockup's meta names are mapped onto the shared allowlist (`predicted`/`selfPredict` → `prediction`; `selfScore`/`correctCalls`/`privateCount`/`checkCalls` → `correct`; `spotted`/`ringCount` → `found`; `extra` → `wrong`). See `docs/data-dictionary.md`.
> - **Progress** saves as one JSON string (`{ deal, answers, log }`) in `module_progress/creating-with-ai`; a reload restores the same deal and the same answers.
> - **End of lab:** the shared `/jsh/shared/lab-end.js` block (done line, star rating, optional comment) sits at the top of the Debrief Case, and its nav (Back to the Lab Pack, the Challenge) replaces the mockup's badge buttons.
> - **Case 4 (`c4a`) stays ungraded:** it commits `score: null` and no `effectiveness`.

> **AS BUILT, AIF1 (2026-12-14, AA-109).** `LAB_VERSION = 2`; the v1 words stay in `CASE_TITLES_V1` / `CASE_CHOICES_V1` (unchanged: only a score moved). Case 5 `paste` (pasting unchecked alt text for a classmate who is blind) now scores **0**, matching the Challenge's I4; its line doesn't change. Scores now: c5a check 3 / write 3 / paste 0. Standing rule (William, 2026-12-14): not using AI is never scored as wrong or as a weaker choice. It scores 3, is tagged "also fine" (on the student's own pick too), and Jodi explains the tradeoff only. `tests/ai-decisions-no-ai-rule.test.mjs` fails the build if a scored question breaks it (every scored option carries `usesAI`; `aiGiven` / `notAboutAI` need a why).

*Dec 11, 2026 · Prototype in chat, Read mode, no voice yet · proposed URL `/jsh/ai-decisions-lab/shape-it/`*

## v1.5 changes: outside review fixes (approved Dec 11)
- **"Try this prompt" cards are off by default for every grade** (outside review 🔴2). OpenAI's terms, checked live, require age 13+ and a parent's permission under 18. A teacher turns the cards on with `?prompts=on` after confirming the school's approved tool and its age rules. This replaces the 6th-grade-only setting.
- **Case 4 (Jordan's apology) is now ungraded** (outside review 🔴1). Every choice commits with `score: null`, no option is marked green, and Jodi replies in her neutral "thinking" look. The two cents and the outcomes stay.

## v1.4 changes
### Tap-to-define and 6th-grade setting (all four labs)
- **Tap-to-define:** the first time a key word appears, it's underlined with dots. Tapping it opens a one-line definition under that sentence. It works by keyboard (a real button, with aria-expanded) and skips headings, buttons, chat bubbles and the teacher list. Words: *critical thinking, source, lateral reading, chatbot, likeness, alt text, screen reader.* Which words show up depends on the lab.
- **6th-grade setting:** `?grade=6` turns the "Try this prompt" cards off by default (a teacher can switch them back on with `prompts=on`). This holds until we confirm each AI tool's minimum-age rule live. Fact-Checking AI and Creating with AI are covered. AI Companions keeps its tip, because the tip tells students to ask a *person*, not an AI.

## v1.3 change: renamed (Dec 11, 2026)
- **Title:** "Shape It" is now **Creating with AI**. Per Donald's naming recommendation, titles say the topic, and the old name lives on inside the lab as the hook.
- **Hook:** Case 1's heading is now "Who does it touch?".
- **Changed to match:** tab title, navbar pill, badge "Creating with AI: done", footer and proposed web address `/jsh/ai-decisions-lab/creating-with-ai/`.
- **Why not "AI Ethics":** "AI ethics" is searched about 4× more, but it describes the whole pack, not this lab. It goes in this lab's store keywords and description, not the title.
- **Search data** (Google Trends, U.S., past 12 months, checked Dec 11): AI ethics 47 · AI literacy 24 · fact check AI 12 · AI hallucinations 12 · creating with AI 11 · AI critical thinking 8 · AI companions 7. This is general public search, not teachers only.

## v1.2 change: choosing not to use AI is never marked wrong
Standing rule: a student who chooses not to use AI is never marked wrong or "less than best." That option is shown green, exactly like the best answer (no "also fine" tag; changed 2026-12-14). It gets full credit (score 3), and Jodi explains only the trade-off.
- Case 3 "Never use AI art again" is now neutral with score 3. New `c3a.never`: "That's a fair call, and it's hers to make. The trade-off: she skips a tool she could use honestly, as long as she says AI made it."
- Case 5 "Skip alt text, AI is fake" is replaced by **"Write them myself, no AI on this one"**, neutral with score 3. New `c5a.write`: "Totally fair. It takes longer, and you know every word. Either way, the job is the same: each one says what matters." Skipping alt text altogether is no longer offered, because it isn't an AI choice and it leaves the classmate out.
- Scoring is now: Case 3 rules 3, enter 0, never 3. Case 5 check 3, write 3, paste 1.

## v1.1 changes (review comments: "visuals could be instructionally useful here")
- **Case 3:** Sarah's painting is now on screen. It's a glossy AI-style image that's deliberately *not* house style, so it reads as "AI world." Look closely and you'll see small AI tells: the sign says "SCHOOOL" and one tree melts into the wall. Students can see what "made in seconds" looks like.
- **Case 5:** all three photos are now drawn in house style, and students judge the alt text by *looking at the picture*. The "The photo shows…" caption is gone from the screen and now serves as each picture's own alt text, so screen-reader users still get it.
- **Cast rule kept:** background people stay undrawn, so the photos show the trophy and robot, the garden beds and the art show, without students in them. Photo 1's AI draft is now "A gold object on a table." That's still true, and it still misses the point (state champions).
- **Case 2 stays an emoji on purpose:** drawing a classmate's face on a banana would mean drawing a background person and showing the very thing the Case says not to post.
- **Check:** no text clipped inside any picture at 390 px. That's the "no mistakes" rule.

## 0. Carried in from Labs 1–3
- **Source standard:** every source opened live in Chrome with the exact sentence found. Two coverage-map sources failed it and were replaced (see §2).
- One Jodi bubble per beat (0 adjacent on 3 runs). Jodi's longest line: **26 words**.
- Best answer never the longest (checked on all four shuffled groups).
- Jodi never reveals the answer before the commit. Proof shows for every item after "See how I did".
- Values calls are labeled: Case 4 is Jodi's **two cents**, and its source chip says so.
- Safety lock: the APA likeness section mentions deepfakes and explicit images; the student chip paraphrases it as "cyberbullying and real harm." The full wording is only behind the teacher link.

## 1. Phase 0
- **Enduring understanding:** What you make with AI lands on real people. Before you share it, ask who it touches.
- **Essential question:** Who does what I make with AI touch?
- **Objective:** Given an AI-made image, artwork, message or accessibility task, a student can name who's affected and pick the choice that respects them: ask before using a face, be honest about authorship, use their own words where it matters, and use AI to include people with a human check.

| Evidence | Case | Event that proves it |
|---|---|---|
| Names who a shared image touches; asks first | 2 | `commitCase(1)`, meta `ringCount` |
| Honest about AI authorship in a contest | 3 | `commitCase(2)` |
| Chooses own words for an apology (values, labeled) | 4 | `commitCase(3)` |
| Uses AI for alt text and checks it (not over-cautious) | 5 | `commitCase(4)`, meta `checkCalls` |
| Opening belief (ungraded) | 1 | `commitCase(0)`, score null |

Nothing typed; nothing stored but choice indexes and counts.

## 2. Live source log (opened in Chrome, Dec 11, 2026)
| Source | Exact text found | Used in |
|---|---|---|
| [APA Health Advisory: Protect likenesses of youth](https://www.apa.org/topics/artificial-intelligence-machine-learning/health-advisory-ai-adolescent-well-being) | "The misuse of adolescents' likenesses (e.g., images, voices) can lead to the creation and dissemination of harmful content, including cyberhate, cyberbullying…" · "must implement stringent restrictions on the use of youths' likenesses" | Case 2 |
| [U.S. Copyright Office, NewsNet 1060 (Jan 29, 2025)](https://www.copyright.gov/newsnet/2025/1060.html) | "outputs of generative AI can be protected by copyright only where a human author has determined sufficient expressive elements… but not the mere provision of prompts" | Case 3 |
| [W3C WAI, Images Tutorial](https://www.w3.org/WAI/tutorials/images/) | "Images must have text alternatives that describe the information or function represented by them." · "conveying the essential information presented by the image" | Case 5 |

- **Replaced:** the OECD/EC AILit framework (its web page link 404'd on Dec 10) → W3C for Case 5. The coverage map's Copyright Office "full report PDF" → the Office's own web page.
- **Labeled as Jodi's:** check the contest rules and say AI made it (Case 3); "some messages matter because you wrote them" (Case 4, two cents); check every AI draft (Case 5).
- **Moved:** I5 (students help shape school AI rules) became the Class talk question, so it needs no source.
- **Not tested yet:** signed-out on a real school Chromebook.

## 3. Cases
| # | Title | Commit before the reveal | Then | Takeaway (source) |
|---|---|---|---|---|
| 1 | Who does it touch? | Just me / me and anyone in it / more than I think (fixed, ungraded) | Jodi reflects | — |
| 2 | Marcus's banana | **Ring:** tap everyone the picture touches, then Check (all 4 light up; missed ones are marked). Then: ask first / post it / group chat only (shuffled) | Outcomes | *Their face, their call* (APA) |
| 3 | Sarah's painting | Contest says "your own original work": check rules + say AI made it / enter as hers / never use AI art (shuffled) | Outcomes | *If AI made it, it isn't your original work. Say so* (Copyright Office; Jodi's tip) |
| 4 | Jordan's apology | Study Helper's polished version vs Jordan's own try: own words / AI version / skip (shuffled) | Outcomes | *Some messages matter because you wrote them* (Jodi's two cents) |
| 5 | Your alt text | Use drafts and check / skip, AI is fake / paste unchecked (shuffled). Then Keep or Fix for 3 drafts | Verdicts + better versions | *AI can help you include people. Check what it made* (W3C; Jodi's tip) + prompt card |
| 6 | Debrief | — | Choices map, Class talk ("one rule you'd add"), 4 cards, badge "Shape It: done" | — |

**Scoring:** Case 2 ask 3, post 0, chat 0. Case 3 rules 3, enter 0, never 1 (over-caution). Case 4 own 3, AI 0, skip 0. Case 5 check 3, skip 0 (over-caution), paste 1.

## 4. Safety and compliance
- ✅ The banana picture is silly, not humiliating, and the classmate is never named or drawn.
- ✅ No deepfake or explicit wording on screen.
- ✅ The Copyright Office is cited only for authorship. The contest rule is the contest's; Jodi's tip is labeled. *(Security & Compliance: a lens, not legal advice.)*
- ✅ The prompt card (alt text) carries "Only in AI tools your school allows."

## 5. Cast
Marcus (the face joke), Sarah (contest honesty), Jordan (apology), You (alt text). Across the pack, each character makes one leaning-wrong choice per lab. The blind classmate is unnamed and undrawn, and is framed as someone you're including, not a problem.

## 6. Answer order
Shuffled: `c2a`, `c3a`, `c4a`, `c5a` (200 seeded deals pass; the best answer never sits in the same slot three times running). Fixed: `c1`, the ring, the photo order.

## 7. Board review
- **Veteran Teacher:** "Case 5 is gold for a tech or ELA class: it's a real task with a real audience. The banana is exactly the kind of thing that happens."
- **Student Voice:** "The ring is the cool part. I only tapped the classmate the first time, and seeing families light up got me."
- **Art Director:** "The photo tiles are placeholders. In the real build, each needs a simple house-style illustration so students can judge the alt text from the picture, not just the caption."
- **Skeptical Parent:** "Good that Case 4 says it's an opinion. I'd want my kid to hear that."
- **Where they disagree:** the Instructional Designer thinks Case 4 (values only) is the weakest *evidence* in the pack and would cut it. The Veteran Teacher says it's the one kids will argue about most. Kept for v1.0, labeled.

## 8. Script (every Jodi line, by id)
| id | Line |
|---|---|
| `c1.intro` | Hey there. The crew is making the open house video, and Study Helper can make almost anything. Today's question: who does what you make actually touch? |
| `c1.me` | Just you, huh? Let's test that. Things we make have a way of traveling. |
| `c1.init` | You and anyone in it. That's a good start. Let's see who else turns up. |
| `c1.more` | More people than you think. Smart guess. Let's go count them. |
| `c2.intro` | Marcus had Study Helper put a classmate's face on a dancing banana for the video. It's pretty funny. Before he posts it, tap everyone it touches. |
| `c2.ring` | Every one of them. A picture of somebody's face travels further than the joke does. |
| `c2a.ask` | That's the move. It's their face, so it's their call. And if they say no, the banana gets a different face. |
| `c2a.post` | Funny to Marcus isn't the same as funny to the person on the banana. It's their face, so it's their call first. |
| `c2a.chat` | Group chats don't stay small. Screenshots go everywhere. It's their face, so ask them first. |
| `c3.intro` | Sarah typed a prompt, and Study Helper made her a painting in seconds. The art contest says entries must be your original work. What should she do? |
| `c3a.rules` | That's the move. Typing the prompt doesn't make her the artist. Being honest keeps the door open, and the rules say what's allowed. |
| `c3a.enter` | Here's the catch: the U.S. Copyright Office says a prompt alone doesn't make you the author. That painting isn't her original work. |
| `c3a.never` | That's a fair call, and it's hers to make. The trade-off: she skips a tool she could use honestly, as long as she says AI made it. |
| `c4.intro` | Jordan snapped at a friend during filming. Study Helper wrote him a polished apology. My two cents, not a rule: what should he send? |
| `c4a.own` | That's my vote too. A shorter apology in his own words says something a polished one can't: I thought about this myself. |
| `c4a.ai` | It's well written. But his friend knows how Jordan talks. Some messages matter because you wrote them. That's my two cents. |
| `c4a.skip` | Skipping it doesn't make the moment go away. A few honest words from Jordan beat silence. That's my two cents. |
| `c5.intro` | Your job: photos for the class website. A blind classmate uses a screen reader, so each photo needs alt text. Study Helper offers to draft it. |
| `c5a.check` | That's the move. AI does the first draft fast, and you make sure each one actually says what matters. |
| `c5a.paste` | Fast, but nobody checked. Let's look at what Study Helper actually wrote. |
| `c5.after` | See photo 1? "A gold object on a table" is true, and it misses the whole point: state champions. That's why you check. |
| `c6.a.me` | You started out thinking what you make only touches you. Now you've counted a whole lot more people. |
| `c6.a.init` | You started out saying you and anyone in it. Now you know the circle goes wider. |
| `c6.a.more` | You started out guessing more people than you think. You were right. |
| `c6.b` | What you make with AI lands on real people. Ask who it touches before you share it. Go on now. Go be somebody's good day. |
| `c5a.write` | Totally fair. It takes longer, and you know every word. Either way, the job is the same: each one says what matters. |

## 9. Self-check (measured on v1.0)
- 0 adjacent Jodi bubbles on three runs (best, miss, mixed).
- About 1,075–1,095 words per run.
- Best answer never longest: c2a 36/44, c3a 33/45, c4a 27/39, c5a 34/36 characters.
- No JS errors; no sideways scroll at 390 px.
