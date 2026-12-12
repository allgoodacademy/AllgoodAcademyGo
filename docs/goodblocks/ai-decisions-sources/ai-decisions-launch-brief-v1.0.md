# AI Decisions Lab Pack: launch brief v1.0 (2026-12-11)

Approved by William on 2026-12-11 for going live. Board owners for the deployment: Learning Engineer and Technical Lead.

## What ships

| Page | Source (this folder) | Live URL | Registry id |
|---|---|---|---|
| Thinking with AI | `thinking-with-ai-mockup-v1.13.html` + `wdtt-jodi-lines-v1.10.json` | `/jsh/ai-decisions-lab/thinking-with-ai/` | `thinking-with-ai` |
| Fact-Checking AI | `fact-checking-ai-mockup-v1.6.html` + `cc-jodi-lines-v1.2.json` | `/jsh/ai-decisions-lab/fact-checking-ai/` | `fact-checking-ai` |
| AI Companions & Real Friends | `ai-companions-mockup-v1.4.html` + `fa-jodi-lines-v1.0.json` | `/jsh/ai-decisions-lab/ai-companions/` | `ai-companions` |
| Creating with AI | `creating-with-ai-mockup-v1.6.html` + `si-jodi-lines-v1.2.json` | `/jsh/ai-decisions-lab/creating-with-ai/` | `creating-with-ai` |
| AI Decisions Challenge: Your Week | `ai-decisions-challenge-mockup-v1.2.html` + `ch-jodi-lines-v1.0.json` | `/educational-games/ai-decisions/` | `aic` |
| Lab Pack hub | `hub-index.html` (design reference only) | `/jsh/ai-decisions-lab/` | n/a |

The mockups are the approved content. Text, order, scoring, shuffles, glossary, neutral "also fine" options and ungraded values items must ship exactly as they are. Only the wiring changes.

## Tile copy (locked)

**Student tiles** (registry `blurb`). These carry no grade level and no cast names.

| id | Student tile |
|---|---|
| thinking-with-ai | Homework night in Jodi's class. AI can finish it for you, but who did the thinking? |
| fact-checking-ai | AI sounds sure. In Jodi's class, sure isn't the same as right. |
| ai-companions | A chatbot that always agrees with you: friend, or not quite? Jodi has thoughts. |
| creating-with-ai | Make something with AI in Jodi's class, and see who it touches. |
| aic | One week in Jodi's class. 24 moments with AI. Can you clear 64? |

**Teacher tiles** (teacher view only; Grades 6–8 appears on teacher view only).

| id | Objective | Grades · time · size | Note | Standards (opened live 2026-12-11) |
|---|---|---|---|---|
| thinking-with-ai | Students decide when AI supports learning and when it replaces it: hints over answers, quizzing over rereading, following the class AI rule. | 6–8 · 15 min · 6 Cases | | ISTE 1.1.a |
| fact-checking-ai | Students check AI by leaving the AI: verify numbers and names, open every cited source, read laterally, and decide what to keep, fix or drop. | 6–8 · 15 min · 6 Cases | | ISTE 1.3.b; CCSS W.6.8, W.7.8, W.8.8 |
| ai-companions | Students tell agreeable from helpful, spot design built to keep them chatting, keep personal details private, and bring hard feelings to a trusted adult. | 6–8 · 15 min · 6 Cases | Includes one hard-feelings scenario (a lunch fight). Its results show to teachers as class totals only. | ISTE 1.2.c, 1.2.d |
| creating-with-ai | Students weigh consent before using someone's face or voice, honesty about AI-made work, and using AI to include classmates (alt text), with a human check. | 6–8 · 15 min · 6 Cases | One values question is ungraded. | ISTE 1.6.b, 1.2.b |
| aic | A transfer test across all four labs: 24 new scenarios, a score for each of four skills, pass at 64 of 72. Choosing not to use AI is never marked wrong. | 6–8 · 20–25 min · 24 moments | | All of the above |

### Standards text, as opened live on 2026-12-11

- **ISTE 1.1.a Learning Goals.** Students connect their learning needs, strengths and interests to their goals and use technology to help achieve them and reflect on their progress. (iste.org/standards/students)
- **ISTE 1.2.b Online Interactions.** Students demonstrate empathetic, inclusive interactions online and use technology to responsibly contribute to their communities.
- **ISTE 1.2.c Safeguard Well-being.** Students safeguard their well-being by being intentional about what they do online and how much time they spend online.
- **ISTE 1.2.d Digital Privacy.** Students take action to protect their digital privacy on devices and manage their personal data and security while online.
- **ISTE 1.3.b Evaluate Information.** Students evaluate the accuracy, validity, bias, origin, and relevance of digital content.
- **ISTE 1.6.b Original and Remixed Works.** Students create original works or responsibly repurpose or remix digital resources into new creations.
- **CCSS W.6.8.** Gather relevant information from multiple print and digital sources; assess the credibility of each source; … (thecorestandards.org/ELA-Literacy/W/6/)
- **CCSS W.7.8 / W.8.8.** Gather relevant information from multiple print and digital sources, using search terms effectively; assess the credibility and accuracy of each source; … (thecorestandards.org/ELA-Literacy/W/7/ and /W/8/)

## Safeguards that must hold in the shipped pages

- **No live AI.** Every "AI" in the labs is scripted. No network call to any AI service.
- **Never store typed text.** No free text in telemetry meta or in progress.
- **Ungraded values items** stay ungraded (score `null`): Creating with AI Case 4 (`c4a`).
- **Class totals only:** AI Companions Case 5 commits with `{ teacherView: "class-only" }`. The teacher view must not show a single student's pick for that Case. If Mission Control can't honor that flag yet, the PR has to say so, and that Case's per-student result stays hidden.
- **"Not using AI" is never wrong.** Those options score 3 and are tagged "also fine". Don't change any score.
- **Prompt cards stay off by default** (`?prompts=on` only) and carry "Only in AI tools your school allows."
- **No gate.** No sign-in, power-up screen or age question in front of content.
- **Brand.** The only lightbulb is `/assets/brand/allgood-lightbulb.svg`. Jodi and the cast come from `/assets/jodi/` and `/assets/cast/` by path, never as inline base64 copies.
- **WCAG 2.1 AA** at minimum.
- **Sources.** Every source link was opened live, and the teacher lists carry the check date. Don't change any URL.

## Content fixes already applied in these sources (outside review 🟡)

- Creating with AI C3 takeaway reads: "If AI made it, say so, and follow the contest's rules."
- The RAND line reads: "Two in three said more AI for schoolwork will hurt critical thinking."
- The Common Sense Media cite is labeled "a nonprofit advocacy group".
- Fact-Checking AI: the made-up journal is labeled as made up for the lesson, both in the reveal and in the teacher source list.
