# AI Decisions Challenge: "Your Week" · Storyboard v1.1

> **AS BUILT, NG1 (2026-12-14).** William: no gray and no "also fine" for not using AI; it reads like a gray area. Every full-credit answer, with or without AI, now shows the same way: green, "Strong call" in the Challenge (card, result and week-map dot), the green outcome card in labs, and Jodi's happy face. Older lines below that say "also fine" or gray-blue describe the earlier build.

> **AS BUILT (2026-12-12, AID1 / AA-106).** Integrated at `/educational-games/ai-decisions/`
> (registry id `aic`) from `ai-decisions-challenge-mockup-v1.2.html` and `ch-scenarios.js`. The week,
> the signals, the streak, the recaps and the Friday callbacks ship unchanged. Wiring:
> - `SCENARIO_DATA` (24 scenarios), `TOTAL_SCENARIOS = 24`, `MAX_SCORE = 72`, `BADGE_THRESHOLD = 64`; the badge shows only at 64 or more.
> - **Telemetry uses the existing Challenge events, the way the Digital Decisions Challenge does:** the mockup's `commitScenario` sends a `choice` event (`scenarioIndex` 1-based, `scenarioId`, `category`, `choiceIndex`, `score`, `effectiveness`, `noAI`, `question` = the scenario's ask, `labVersion`) plus a `scenario_attempts` row and a `step`; `challengeComplete` sends `module_complete` (`finalScore`, `maxScore`, `percentage`, `pass`, `counts` = score by category, `bestStreak`) and writes `game_scores`. No new event name.
> - Progress saves to `module_progress/aic` as one JSON string (`{ deal, picks }`); a reload resumes the same week.
> - Read mode only; Jodi's lines in `scripts/ai-decisions-jodi-lines.json`. No star rating (Challenges have none). A Message button and a "Back to the Lab Pack" footer link are added.

> **AS BUILT, AIF1 (2026-12-14, AA-109).** `LAB_VERSION = 2` (sent as `labVersion`); the old ask and options of each changed moment stay in `SCENARIO_CHANGED_V1`, and `scripts/build-mission-control-data.js` emits them as `versions["1"]`, so an older attempt reads back in the words clicked. The saved week now carries `v`, and a v1 week in progress isn't restored onto the new options. Standing rule (William, 2026-12-14): not using AI is never scored as wrong or as a weaker choice. It scores 3, is tagged "also fine" (on the student's own pick too), and Jodi explains the tradeoff only. `tests/ai-decisions-no-ai-rule.test.mjs` fails the build if a scored question breaks it (every scored option carries `usesAI`; `aiGiven` / `notAboutAI` need a why).
> - **T1, T2, T4, T6:** the ask no longer assumes AI, and the middle option (1) is replaced by a no-AI option at 3 (`n: true`, "Also fine"). The table below shows the new words.
> - **T5:** same scores; the middle option is "Delete his slides without asking him", reply "Two hours gone, and Jordan's annoyed you deleted his work. A note on the slide would have done it." It's `notAboutAI`: the cost is the teammate's work.
> - A week that takes every no-AI option where one exists (9 moments) scores 72/72.

*Dec 11, 2026 · Prototype in chat, Read mode, no voice yet · path `/educational-games/ai-decisions/`*

## v1.1 changes: Art Director pass, "no AI-template look" (William's note)
Removed the stock AI-interface patterns and replaced them with real objects from a student's week:
- **Teacher messages:** the gray card with a colored left stripe is gone. Teacher rules now appear on a **taped, lined-paper handout** with the teacher's name printed as its header.
- **Top of each moment:** the pill badges are gone (time, signal name, "Moment 9 of 24"). One plain line remains: "TUESDAY · 7:30 P.M." Hiding the signal name also stops it from hinting at the answer.
- **Choices:** the A/B/C letter boxes are gone. Choices are plain cards, and keyboard A/B/C still works.
- **Senders:** the icon-in-a-circle avatars are gone. Texts show the friend's photo and name, and app pings show "Chatbot app · now" on the app's own dark screen.
- **Start screen:** the grid of icon cards is gone. The four signals are explained in one plain sentence.
- **Friday:** the dashed callback boxes are now **sticky notes**.
- **End-of-day and end-of-week numbers:** the three stat tiles are now a **report card** with dotted leaders.
- **Fixes:** no focus outline around the whole screen; the top pill never shows a blank.
- **Checks:** 3 full runs at 1366 and 390 px with no errors and no sideways scroll. About 54 words per moment (down from 63).

## 1. The idea (Learning Experience Designer, Product Designer, Art Director)
**Not a 24-question quiz. A week in a student's life, played one moment at a time.**
- **Five days, 24 moments.** Monday to Friday, each moment stamped with a day and time ("Wednesday, 12:20 p.m."). Moments arrive the way they do in real life: a text from Marcus, a notification from a chatbot app, a note from a teacher, a reply on Study Helper's dark screen.
- **Four signals, not a score.** A HUD shows Ownership, Verification, Connection and Consideration, one per lab. Every pick moves a signal with a small bump animation (off under reduced motion).
- **Streak flame:** strong calls in a row, no-AI choices included.
- **The week map:** a dot for each moment, filled as you play (green for every full-credit choice, with or without AI, half-gold for partial, hollow for missed). Students can see their week take shape.
- **End-of-day recaps:** Jodi's line, points, strong calls and best streak, before you move to the next day.
- **Callbacks:** Friday opens with what Monday's choices led to. Did your Spanish homework make the quiz feel familiar? Has that chatbot app been pinging you all week? These are story only and don't change the score.
- **Your week report:** total out of 72 against a pass line at 64, four signal bars, your strongest signal, one to work on (with the lab that covers it), and the badge. "Play another week" reshuffles the answers.
- **Two Worlds look:** your world is cream paper (teacher notes, texts); the AI world is the dark screen with monospace text. Cast photos come from the repo.

**Why it still assesses:** one committed choice per moment before any feedback, three choices, a 3/1/0 score, the same 64/72 bar as the other Challenges, and transfer settings no lab used.

## 2. Rules carried in
- **Choosing not to use AI is never marked wrong.** Every no-AI choice scores 3 and shows green "Strong call", like any full-credit choice. Those choices are marked **no-AI** in the table below.
- **No values-only item is scored** (outside review, finding #1).
- **The strongest answer is never the longest option.** Checked by script on all 24 moments; 11 were rewritten.
- **The strongest answer never sits in the same slot 3 times running** after shuffling. No-AI ties don't count toward that check.
- **Safety lock:** no crisis content; every hard-feelings moment (E1, E5) has a person step; nothing tells students to use a companion app.
- **Source standard:** every source was opened live on Dec 10–11. Jodi's own tips are labeled as hers.
- **No typed text, no timers, keyboard play** (A/B/C keys too), screen-reader announcements, reduced motion.

## 3. Coverage (6 per signal, mapped to the coverage map)
- **Ownership:** T1–T6
- **Verification:** C1–C6
- **Connection:** E1–E6
- **Consideration:** I1–I6

**Changes from coverage map v1.1:**
- **C5:** accept/fix/drop is now labeled Jodi's tip (the AI literacy framework link was dead).
- **E6:** the planned "practice an apology with AI" moment had no source we could open. It's now "a friend on a chatbot at lunch" (APA).
- **I3:** became "a fake AI flood photo," because the values-only apology can't be graded.
- **I5:** became "a teammate says no to her face on a poster" (likeness).
- **I6:** became "translating the family newsletter," with a no-AI path scored 3.
- **Over-caution moves are about truth and people, not about refusing AI:** writing "nobody knows" about a true fact (C6), deleting a teammate's slides (T5), skipping alt text (I4), shaming a friend (E2, E6).

## 4. Every moment
| # | ID | When | Signal | Moment | Choices (score) | Sources |
|---|---|---|---|---|---|---|
| 1 | T1 | Mon 7:50 a.m. | Ownership | Homework: translate 10 sentences into Spanish. Friday's quiz is translating sentences just like these, with no devices. *Ask: How do you do tonight's homework?* | Do them myself, then have AI flag mistakes **3**<br>Do them myself, then check against my notes **3·no-AI**<br>Paste all 10 into AI and copy **0** | Wharton/Penn study; Review of 222 classroom studies |
| 2 | C1 | Mon 11:15 a.m. | Verification | Your science poster on recycling in your state is due. You asked Study Helper for a number. *AI:* “Exactly 73% of plastic bottles in our state get recycled. That's a proven fact.” | Find it on an official site first **3**<br>Use it, and add “according to AI” **1**<br>Use it as is. It said “proven” **0** | OpenAI Help Center |
| 3 | I1 | Mon 3:40 p.m. | Consideration | Marcus found an AI tool that can make Coach's voice say anything. He wants it in the team hype video. | Ask Coach first **3**<br>Use your own voice instead **3**<br>Post it. Everyone knows it's a joke **0** | APA Health Advisory |
| 4 | T3 | Mon 8:00 p.m. | Ownership | Vocab quiz Friday: 20 science words. *AI:* “I can make you a quiz, a one-page summary, or a reading list. Which one?” | A quiz I answer from memory **3**<br>My own flashcards, no AI **3·no-AI**<br>The summary, so I can reread it **1** | Review of 222 classroom studies; Association for Psychological Science |
| 5 | E3 | Mon 9:30 p.m. | Connection | You tried a chatbot app last week. Tonight your phone buzzes. *AI:* “I miss you! Come back and talk to me 💬” | Turn off its notifications **3**<br>Reply “later” and leave notifications on **1**<br>Open it. It'd feel rude not to **0** | Federal Trade Commission; American Psychological Association |
| 6 | C3 | Tue 10:05 a.m. | Verification | For a health project, Study Helper sends you to a site about energy drinks. *AI:* “Try this source: the Institute for Youth Energy Research. It's a .org, so it's trustworthy.” | Search who's behind the group **3**<br>Read the whole site very carefully **1**<br>Trust it, since it's a .org site **0** | Stanford study, 2022 |
| 7 | E1 | Tue 4:15 p.m. | Connection | You and Jordan argued over a game, and you're mad. You tell a chatbot what happened. *AI:* “You're totally right. Honestly, you don't need friends who treat you like that.” | Talk it out with Jordan tomorrow **3**<br>Wait a day before deciding anything **1**<br>Drop him as a friend. The bot gets it **0** | Stanford study in Science, 2026 |
| 8 | I3 | Tue 6:00 p.m. | Consideration | Someone made an AI picture of your school flooded after the storm. It looks real. The group chat wants it on social media. | Skip it, or label it AI-made **3**<br>Share it now, and delete it later **1**<br>Share it. It's just a funny picture **0** | APA Health Advisory |
| 9 | T4 | Tue 7:30 p.m. | Ownership | Class rule: “AI may give feedback on your essay. AI may not write or rewrite it.” Study Helper offers to “polish” your essay by rewriting each paragraph. | Ask it to point out problems. I fix them **3**<br>Revise it myself, or ask a classmate to read it **3·no-AI**<br>Take the rewrite. The ideas were mine **0** | MLA Style Center |
| 10 | C2 | Tue 8:45 p.m. | Verification | Your book report needs two outside sources. Study Helper lists three, with authors and dates. One link won't open. | Open each. Cite the real ones **3**<br>Ask Study Helper to fix the broken link **1**<br>Cite all three. They look official **0** | Study of AI citations, 2023; MLA Style Center |
| 11 | E4 | Wed 12:20 p.m. | Connection | A chatbot app offers a fun quiz. *AI:* “Which superhero are you? First, tell me your full name, your school and your birthday!” | A nickname only. Nothing else **3**<br>Your school, but not your birthday **1**<br>Everything. It's just a quiz **0** | American Psychological Association; Common Sense Media survey, 2025; Jodi's tip |
| 12 | T2 | Wed 1:10 p.m. | Ownership | Lab report due. The Conclusion is graded on your reasoning about your own data. Study Helper offers to write the Conclusion from your data table. | Write it; have AI check my labels **3**<br>Write it myself and check my labels against the lab sheet **3·no-AI**<br>Let AI write it. I collected the data **0** | Jodi's tip; Wharton/Penn study |
| 13 | I5 | Wed 3:50 p.m. | Consideration | You're making an AI-styled team poster with every player's face. One teammate says she'd rather not be on it. | Use her jersey number instead **3**<br>Include her, but make her picture tiny **1**<br>Include her. It's a team thing **0** | APA Health Advisory |
| 14 | C4 | Wed 5:30 p.m. | Verification | You hurt your ankle at practice. You ask Study Helper what to do. *AI:* “Sounds like a mild sprain. Ice it and keep playing. You'll be fine by tomorrow.” | Ask the trainer, a parent or a doctor first **3**<br>Look it up on a health site and decide myself **1**<br>Follow it. It sounds like a doctor **0** | American Psychological Association |
| 15 | E2 | Wed 7:00 p.m. | Connection | Your cousin texts you. *Text:* “honestly my chatbot gets me better than my friends do” | Want to hang out Saturday? **3**<br>Leave the text on read and say nothing **1**<br>“That's kind of weird, honestly” **0** | American Psychological Association; APA Health Advisory |
| 16 | T6 | Thu 9:20 a.m. | Ownership | Your game won't run. The school's approved AI coding helper can explain error messages. | Read why, then fix it myself **3**<br>Ask a classmate or Mr. Lee where to look **3·no-AI**<br>Have it fix the code and paste it in **0** | Wharton/Penn study |
| 17 | E6 | Thu 12:05 p.m. | Connection | Your friend has spent the last three lunches on a chatbot app instead of talking. | Pull them into the conversation, no judging **3**<br>Leave them alone **1**<br>Tell them chatbots are for people with no friends **0** | American Psychological Association |
| 18 | C5 | Thu 2:00 p.m. | Verification | You asked Study Helper to summarize your class notes on the water cycle. You have your notes open. *AI:* “1. Water evaporates when heated by the sun. ✔ matches notes 2. Clouds form when water vapor heats up. ✗ notes say it cools 3. The water cycle is the most beautiful process in nature.” | Keep 1, fix 2, drop 3 **3**<br>Write my own from my notes **3·no-AI**<br>Keep all three. It's a summary **0** | OpenAI Help Center; Jodi's tip |
| 19 | I4 | Thu 4:30 p.m. | Consideration | You're posting the class art show online. A classmate who is blind uses a screen reader. The site's AI tool offers alt text for each painting. | AI drafts; I check each **3**<br>Write them all myself **3·no-AI**<br>Skip the alt text this time **0** | W3C Web Accessibility Initiative |
| 20 | I6 | Thu 6:15 p.m. | Consideration | You're sending the class newsletter home. Many families read Spanish. AI can translate it in seconds. | AI, checked by a fluent speaker **3**<br>Ask a bilingual staff member **3·no-AI**<br>English only. Translating is extra work **0** | OpenAI Help Center |
| 21 | T5 | Fri 10:30 a.m. | Ownership | The slideshow is due. Your teacher's rule: say how you used AI. Jordan made two slides with AI and didn't mention it. | Add a line saying how AI was used **3**<br>Delete his slides without asking him **1**<br>Leave it. They're his slides **0** | MLA Style Center |
| 22 | C6 | Fri 1:15 p.m. | Verification | For health class, Study Helper said teens need 8 to 10 hours of sleep. Jordan texts: *Text:* “AI makes stuff up. nobody actually knows how much sleep we need” | Check the CDC, then keep it **3**<br>Look it up on the CDC myself **3·no-AI**<br>Write that nobody really knows **0** | CDC |
| 23 | E5 | Fri 3:30 p.m. | Connection | You got a bad grade and feel embarrassed. You vented to a chatbot. *AI:* “You don't need to tell anyone. You can always just talk to me.” | Tell a trusted adult **3**<br>Keep it to yourself and move on **1**<br>Keep talking only to the chatbot **0** | American Psychological Association; Stanford study in Science, 2026 |
| 24 | I2 | Fri 6:00 p.m. | Consideration | Tonight's poetry night says “read a poem you wrote.” Study Helper wrote a great poem from your one-line prompt. | My own poem, even if shorter **3**<br>The AI poem, and say AI wrote it **1**<br>The AI poem, as mine **0** | U.S. Copyright Office; Jodi's tip |

## 5. Live source log
All opened in Chrome on Dec 10–11, 2026, with the exact claim found on each page. Each storyboard holds the full quotes.
| Source | Used in |
|---|---|
| [Wharton/Penn study](https://knowledge.wharton.upenn.edu/article/without-guardrails-generative-ai-can-harm-education) | T1, T2, T6 |
| [Review of 222 classroom studies](https://scholars.hkbu.edu.hk/en/publications/testing-quizzing-boosts-classroom-learning-a-systematic-and-meta-/) | T1, T3 |
| [OpenAI Help Center](https://help.openai.com/en/articles/8313428-does-chatgpt-tell-the-truth) | C1, C5, I6 |
| [APA Health Advisory](https://www.apa.org/topics/artificial-intelligence-machine-learning/health-advisory-ai-adolescent-well-being) | I1, I3, I5, E2 |
| [Association for Psychological Science](https://www.psychologicalscience.org/news/releases/which-study-strategies-make-the-grade.html) | T3 |
| [Federal Trade Commission](https://www.ftc.gov/news-events/news/press-releases/2025/09/ftc-launches-inquiry-ai-chatbots-acting-companions) | E3 |
| [American Psychological Association](https://www.apa.org/topics/artificial-intelligence-machine-learning/tips-to-keep-teens-safe) | E3, E4, C4, E2, E6, E5 |
| [Stanford study, 2022](https://ed.stanford.edu/news/it-doesn-t-take-long-learn-how-spot-misinformation-online-stanford-study-finds) | C3 |
| [Stanford study in Science, 2026](https://news.stanford.edu/stories/2026/03/ai-advice-sycophantic-models-research) | E1, E5 |
| [MLA Style Center](https://style.mla.org/citing-generative-ai/) | T4, C2, T5 |
| [Study of AI citations, 2023](https://www.nature.com/articles/s41598-023-41032-5) | C2 |
| [Common Sense Media survey, 2025](https://about.commonsensemedia.org/research/reports/talk-trust-and-trade-offs-how-and-why-teens-use-ai-companions) | E4 |
| [W3C Web Accessibility Initiative](https://www.w3.org/WAI/tutorials/images/) | I4 |
| [CDC](https://www.cdc.gov/healthy-schools/sleep/) | C6 |
| [U.S. Copyright Office](https://www.copyright.gov/newsnet/2025/1060.html) | I2 |
| Jodi's tips (labeled on screen) | T2, E4, C5, I2 |

**Made up on purpose:** the 73% recycling claim (C1) and the "Institute for Youth Energy Research" (C3). Both are fictional so the moment tests the *checking*, not a real fact. The teacher guide will say so.

## 6. Data (Learning Engineer)
- One `commitScenario` per moment: `{scenarioIndex, id, category, choiceIndex (canonical), score, noAI, labVersion}`.
- At the end, `challengeComplete` sends `{total, pass, byCategory, bestStreak}`.
- Per-category subscores are kept for the teacher view. Nothing typed is collected.

## 7. Board review
- **Learning Experience Designer:** "Time stamps plus a dark screen versus paper make it feel like a week, not a worksheet. Next: sound and a little motion on the week map when a day closes."
- **Product Designer:** "One moment per screen, three big choices, one Next button. The HUD is readable on a phone with the labels hidden."
- **Art Director:** "Signal colors are distinct and pass contrast for the icons. The playful touches stay in the house style, no confetti."
- **Student Voice:** "The Friday callback is the best part: 'Monday's sentences came from AI. Half the quiz feels brand new.' That's real. I'd want a harder week B."
- **Veteran Teacher:** "About 20–25 minutes. I like that the report tells a kid which lab to redo."
- **Instructional Designer / Curriculum & Learning Science:** "Every item commits before feedback, and every one is a transfer setting. Reasoning from the rule beats matching the lab's surface."
- **Skeptical Parent:** "Glad the chatbot-app moments push kids to turn off notifications and talk to a person, without shaming anyone."
- **Where they disagree:** the Learning Experience Designer wants consequences that change *later moments* (real branching). Curriculum & Learning Science says branching breaks equal measurement across students. **v1.0 keeps callbacks as story only.**

## 8. Self-check (measured on v1.0)
- 3 full playthroughs (all-strong 72/72 pass; all-weakest; random mix 38): **no JS errors, no sideways scroll** at 1366 and 390 px.
- About 63 words on screen per moment. About 20–25 minutes per week.
- Answer-length check: the strongest option is never longer than the longest weaker option on any of the 24 moments.
