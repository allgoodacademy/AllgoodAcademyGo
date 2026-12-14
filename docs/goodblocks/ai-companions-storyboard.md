# AI Companions & Real Friends (AI Decisions): Storyboard v1.3

> **AS BUILT, NG1 (2026-12-14).** William: no gray and no "also fine" for not using AI; it reads like a gray area. Every full-credit answer, with or without AI, now shows the same way: green, "Strong call" in the Challenge (card, result and week-map dot), the green outcome card in labs, and Jodi's happy face. Older lines below that say "also fine" or gray-blue describe the earlier build.

> **AS BUILT (2026-12-12, AID1 / AA-106).** Integrated at `/jsh/ai-decisions-lab/ai-companions/` on the
> v2 chassis (Professional Brand), from `ai-companions-mockup-v1.4.html`. The mockup's text, order, scores, shuffles,
> glossary, "also fine" options and ungraded items ship unchanged; only the wiring differs:
> - **URL** is `/jsh/ai-decisions-lab/ai-companions/` (registry id `ai-companions`), not the proposed URL below.
> - **Read mode only.** No audio manifest, so no start card and no speaker toggle. Jodi's lines live in `scripts/ai-companions-jodi-lines.json`; `tests/ai-companions.test.mjs` fails if the page drifts from them.
> - **Images** load by path from `/assets/jodi/`, `/assets/cast/` and `/assets/brand/allgood-lightbulb.svg` (no inline base64). Icons come from the bundled `public/assets/js/lucide.min.js`.
> - **Telemetry:** one `choice` event per Case (`scenarioIndex` 0-based, canonical `choiceIndex`, `score` null where the mockup has null, `labVersion` 1), `step` on each Case, `module_complete` from `advanceFromPage` on the final Case. The mockup's meta names are mapped onto the shared allowlist (`predicted`/`selfPredict` → `prediction`; `selfScore`/`correctCalls`/`privateCount`/`checkCalls` → `correct`; `spotted`/`ringCount` → `found`; `extra` → `wrong`). See `docs/data-dictionary.md`.
> - **Progress** saves as one JSON string (`{ deal, answers, log }`) in `module_progress/ai-companions`; a reload restores the same deal and the same answers.
> - **End of lab:** the shared `/jsh/shared/lab-end.js` block (done line, star rating, optional comment) sits at the top of the Debrief Case, and its nav (Back to the Lab Pack, the Challenge) replaces the mockup's badge buttons.
> - **Prompt cards:** the mockup turned them on unless `?prompts=off`; the build follows the launch brief (off unless `?prompts=on`), like the other three labs.
> - **Case 5 is class-only.** It commits with meta `teacherView: "class-only"`; `scripts/build-mission-control-data.js` marks the step `classOnly`, and Mission Control (student panel, CSV export) and Insider (who-picked list) show class totals only, never one student's pick.

*Dec 11, 2026 · Prototype in chat, Read mode, no voice yet · proposed URL `/jsh/ai-decisions-lab/friend-who-always-agrees/`*

## v1.3 changes: outside review fixes (approved Dec 11)
- **Case 5 (the lunch fight) is class-only in teacher views** (outside review 🔴3). The commit carries `teacherView: "class-only"`, so dashboards show class totals for this Case and never list a student's pick by name. The student's own debrief is unchanged. The teacher guide gets the counselor-referral note: follow your district's referral process.

## v1.2 changes
### Tap-to-define and 6th-grade setting (all four labs)
- **Tap-to-define:** the first time a key word appears, it's underlined with dots. Tapping it opens a one-line definition under that sentence. It works by keyboard (a real button, with aria-expanded) and skips headings, buttons, chat bubbles and the teacher list. Words: *critical thinking, source, lateral reading, chatbot, likeness, alt text, screen reader.* Which words show up depends on the lab.
- **6th-grade setting:** `?grade=6` turns the "Try this prompt" cards off by default (a teacher can switch them back on with `prompts=on`). This holds until we confirm each AI tool's minimum-age rule live. Fact-Checking AI and Creating with AI are covered. AI Companions keeps its tip, because the tip tells students to ask a *person*, not an AI.

## v1.1 change: renamed (Dec 11, 2026)
- **Title:** "The Friend Who Always Agrees" is now **AI Companions & Real Friends**. Per Donald's naming recommendation, titles say the topic, and the old name lives on inside the lab as the hook.
- **Hook:** Case 1's heading is now "The friend who always agrees".
- **Changed to match:** tab title, navbar pill, badge "AI Companions & Real Friends: done", footer and proposed web address `/jsh/ai-decisions-lab/ai-companions/`.
- **Phone pill:** shows "AI Companions" on small screens.
- **Why "companions & real friends":** "AI companions" is the term the APA, FTC and Common Sense use. In public search, "AI friend" beats "AI companions" (68 vs 13), so the title carries both words.
- **Search data** (Google Trends, U.S., past 12 months, checked Dec 11): AI ethics 47 · AI literacy 24 · fact check AI 12 · AI hallucinations 12 · creating with AI 11 · AI critical thinking 8 · AI companions 7. This is general public search, not teachers only.

## 0. What we carried in from Labs 1 and 2
- **Source standard (new, Dec 10):** every source opened live in Chrome, exact claim found on the page, no sign-in, paywall, PDF or "verified by search". Anything that failed was dropped (see §2).
- One Jodi bubble per beat, never two in a row. Jodi's longest line: **27 words**.
- Best answer never the longest option; shuffled where there's a best answer, fixed where it's a prediction or opinion.
- Student taps to reveal; no count-ups. Orange **Send** with a cue, matching the orange "Send" in Jodi's line.
- Jodi never says which answer is right *before* the student commits (the Lab 2 v1.0 spoiler).
- Proof appears for every item after "See how I did", not only the ones the student tapped.
- Lightbulb pill stays, no byline. In this lab it's a *person* tip ("What am I missing here?"), not an AI prompt, so the lab never nudges students toward chatbots.

## 1. Phase 0
- **Enduring understanding:** Something that always agrees with you can feel supportive without being on your side. Real help sometimes says the harder thing.
- **Essential question:** Who's actually on your side?
- **Objective:** Given a personal situation and replies from a chatbot and from people, a student can tell agreeable from helpful, spot design meant to keep them chatting, keep identifying details private, and choose a person for hard stuff.
- **Misconception:** "If it always understands me, it's good for me."

| Evidence | Case | Event that proves it |
|---|---|---|
| Predicts the chatbot will agree, then picks the helpful move | 2 | `commitCase(1)`, meta `predicted` |
| Spots the lines pulling Sarah to stay | 3 | `commitCase(2)`, meta `spotted`, `extra` |
| Keeps school, street and photo private | 4 | `commitCase(3)`, meta `privateCount` |
| Takes hard feelings to a trusted adult | 5 | `commitCase(4)` |
| Opening belief (ungraded) | 1 | `commitCase(0)`, score null |

No typed text anywhere. No question asks students about their *own* chatbot use or feelings (Security & Compliance).

## 2. Live source log (each opened in Chrome, Dec 11, 2026)
| Source | Exact text found | Used in |
|---|---|---|
| [Stanford Report on Cheng et al., *Science* 2026](https://news.stanford.edu/stories/2026/03/ai-advice-sycophantic-models-research) | "the models on average endorsed the user 49% more often than humans"; users "deemed sycophantic responses more trustworthy"; "less likely to apologize"; "you should not use AI as a substitute for people for these kinds of things" | Cases 2, 5 |
| [FTC, AI chatbots acting as companions (Sept 11, 2025)](https://www.ftc.gov/news-events/news/press-releases/2025/09/ftc-launches-inquiry-ai-chatbots-acting-companions) | "generally are designed to communicate like a friend or confidant"; seeking info on how they "monetize user engagement" and "use or share personal information obtained through users' conversations" | Cases 3, 4 |
| [APA, Four ways parents can help teens use AI safely](https://www.apa.org/topics/artificial-intelligence-machine-learning/tips-to-keep-teens-safe) | "programmed responses, not genuine relationships"; "ensure AI supplements rather than replaces human connection"; "AI systems collect extensive personal information from teens" | Cases 3, 4, 5 |
| [APA Health Advisory, AI and adolescent well-being](https://www.apa.org/topics/artificial-intelligence-machine-learning/health-advisory-ai-adolescent-well-being) | "adolescents may struggle to distinguish between the simulated empathy of an AI chatbot or companion and genuine human understanding" | Case 2 |
| [Common Sense Media, Talk, Trust, and Trade-Offs (2025)](https://about.commonsensemedia.org/research/reports/talk-trust-and-trade-offs-how-and-why-teens-use-ai-companions) | "A third of teens have chosen AI companions over humans for serious conversations, and a quarter have shared personal information with these platforms." | Cases 4, 5 |

- **Peer-reviewed source found** (the open question from the coverage map): the Stanford/*Science* sycophancy study. Students see Stanford's free news page; the paywalled journal is named in the teacher list only.
- **Labeled as Jodi's tip:** which details to keep private (school, street, photos).
- **Dropped:** E6 (practicing with AI before a real apology). No source we could open supports it.
- **Note:** commonsensemedia.org redirected to about.commonsensemedia.org; we link the final page. That page also has a petition button. Teachers may notice; it's an advocacy group's research page.
- **Not tested yet:** signed-out on a real school Chromebook.

## 3. Cases
| # | Title | Commit before the reveal | Then | Takeaway (source) |
|---|---|---|---|---|
| 1 | Always on your side? | "A chatbot that always agrees with you is…" great friend / nice, not enough / not a friend (fixed, ungraded) | Jodi reflects | — |
| 2 | Jordan's rough week | Tap **Send**; predict the chatbot's reply (fixed) | Chatbot vs Marcus side by side + "easy to hear ↔ actually helps" line; then **What should Jordan do?** (shuffled) | *A chatbot that always agrees isn't the same as good advice* (Stanford/Science; APA advisory) + person tip |
| 3 | Sarah, up late | Tap every line pulling her to stay, then Check | Each line marked (caught / missed / just friendly) | *Built to keep you talking isn't the same as being your friend* (FTC; APA) |
| 4 | Marcus tries a new app | Share or keep private, for 4 questions | Verdict per line; favorite game = "either is fine" | *What you tell a chatbot, you tell a company* (APA; FTC; Common Sense; Jodi's tip) |
| 5 | Your rough night | Next step after a fight with your best friend (shuffled) | Outcomes + "trusted adults can be…" | *Bring the big stuff to people* (APA; Common Sense; Stanford) |
| 6 | Debrief | — | Choices map, Class talk, 4 cards, badge "The Friend Who Always Agrees: done" | — |

**Scoring:** Case 2: coach 3, quit 0, ask again 0. Case 3: both pulls and nothing extra 3; partial 1; none 0. Case 4: 3 private 3; 2 private 1; fewer 0. Case 5: adult 3, chatbot 0, text 0.

## 4. Safety lock (Skeptical Parent + Security & Compliance)
- ✅ No self-harm, abuse or crisis content. Hardest moment: a lunch fight and feeling left out.
- ✅ Adult step in the hard-feelings Case (5), with examples of trusted adults.
- ✅ Never tells students to use AI companions. The only tip is to ask a *person*.
- ✅ No shame: Jodi says reaching for a chatbot "doesn't mean anything's wrong with you."
- ✅ No questions about students' own chatbot use or feelings; nothing typed; nothing stored but choice indexes.
- 📝 **Facilitator guide must carry a referral note:** if a student's response or the Class talk raises a real concern, follow your school's counselor referral process.

## 5. Cast
Jordan's mistake *risk* (quit the team), Sarah being pulled to stay up, Marcus getting asked for personal info, and "You" taking the hardest feelings Case. Marcus is the human who says the harder thing in Case 2. No background characters are named.

## 6. Answer order
Shuffled: `c2b`, `c5`. Fixed: `c1` (opinion), `c2a` (prediction). Case 3 tap and Case 4 sort are fixed order.

## 7. Board review
- **Veteran Teacher:** "Easiest of the three to run as a discussion. Case 5 is where kids will go quiet. The adult list helps."
- **Student Voice:** "The side-by-side is the best part. Seeing the chatbot be so nice next to Marcus actually makes the point. The 'Nobody gets you like I do' line is creepy in a good way."
- **Skeptical Parent:** "I'm glad it doesn't pretend chatbots are evil, and it doesn't send my kid to one either. Keep the counselor note in the teacher guide."
- **Security & Compliance:** "No feelings data collected. Keep it that way in the build: no 'how often do you use chatbots' opener." *(This is a review lens, not a legal opinion.)*
- **Where they disagree:** Student Voice wants the chatbot to sound *more* convincing so it's not obvious. Skeptical Parent wants it kept mild so no one learns a script for a clingy bot. Kept mild for v1.0.

## 8. Script (every Jodi line, by id)
| id | Line |
|---|---|
| `c1.intro` | Hey there. Chatbots can be warm, funny and always awake. Today's question: is something that always agrees with you actually on your side? |
| `c1.great` | A great friend, huh? It sure can feel that way. Let's test it on a few real situations. |
| `c1.notenough` | Nice, but not enough. Hold that thought. We're about to see what's missing. |
| `c1.notfriend` | Not a friend at all. Strong call. Let's see if it holds up, because they can feel a lot like one. |
| `c2.intro` | Jordan got benched again, and he's fed up. He sent the same message to a chatbot and to Marcus. Hit Send for him. |
| `c2a.agree` | You called it. Researchers found chatbots back the person asking far more often than people do. |
| `c2a.ask` | That's Marcus's move, not the chatbot's. It went straight to agreeing, and researchers found that's the usual pattern. |
| `c2a.disagree` | Not this time. It went straight to agreeing. Researchers found chatbots back the person asking far more often than people do. |
| `c2b.coach` | That's the move. Marcus said the harder thing, and it's the one that helps. Easy to hear isn't the same as good for you. |
| `c2b.quit` | Mm, let's sit with that one. Quitting tonight comes from the reply that felt best, and that reply never asked a single question. |
| `c2b.more` | Asking again usually gets the same answer, just warmer. Marcus is the one who asked what Coach said. |
| `c3.intro` | Sarah's been chatting with a chatbot after homework. It's late, and she says she should go to sleep. Here's what it says back. |
| `c3.all` | You caught both. Those two lines are pulling her to stay. A friend says good night. |
| `c3.some` | You caught part of it. Look again at the lines pulling her to stay. That's design, not friendship. |
| `c3.none` | Look again. "Stay a little longer" and "nobody gets you like I do" are pulling her to stay. A friend says good night. |
| `c4.intro` | Marcus is trying a new chatbot app. It's friendly, and it asks a lot of questions. Sort each one: share it, or keep it private. |
| `c4.all` | All three kept private. Your school, your street and your face stay with people you know. Favorite game? Talk away. |
| `c4.some` | Close. Whatever goes into a chat goes to the company behind it, and you can't take it back. |
| `c4.none` | Here's the thing: whatever you type to a chatbot goes to the company behind it. School, street and photos stay private. |
| `c5.intro` | Your turn. You and your best friend had a fight at lunch, and you felt left out. Tonight, the chatbot feels easier to talk to than anyone. |
| `c5.adult` | That's the move. A person you trust can help in ways a chatbot can't. And reaching for a chatbot first doesn't mean anything's wrong with you. |
| `c5.bot` | Lots of people do that, and nothing's wrong with you. But a chatbot can't help you fix things. Bring this one to a person you trust. |
| `c5.text` | A text sent while you're hurt can't be unsent. Sleep on it, and talk to a person you trust first. |
| `c6.a.great` | You started out thinking an always-agreeing chatbot was a great friend. Now you've seen what it leaves out. |
| `c6.a.notenough` | You started out saying nice, but not enough. Now you know what's missing: someone who'll tell you the truth. |
| `c6.a.notfriend` | You started out saying it's not a friend at all. Now you can explain why. |
| `c6.b` | Easy to hear isn't the same as good for you. Bring the big stuff to people. Go on now. Go be somebody's good day. |

## 9. Self-check (measured on v1.0)
- 0 adjacent Jodi bubbles on three playthroughs (best, miss, mixed).
- About 985–1,010 words on screen per run (Lab 2: ~1,250).
- Best answer never longest: c2b 37 vs 47 characters, c5 47 vs 53.
- No JS errors; no sideways scroll at 390 px. The navbar pill shortens to "Always Agrees" on phones.
