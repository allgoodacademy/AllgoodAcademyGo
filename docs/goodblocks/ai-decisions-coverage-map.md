# AI Decisions: Lab Pack Coverage Map

> **AS BUILT (2026-12-12, AID1 / AA-106).** From the board's coverage map v1.1 (Dec 11, 2026) and
> the launch brief v1.0's standards section. Live: the four labs at `/jsh/ai-decisions-lab/<slug>/`,
> the Challenge at `/educational-games/ai-decisions/` (`aic`), the hub at `/jsh/ai-decisions-lab/`.
> Registry `skillTags` for each module cite this file; the standards below were opened live on
> 2026-12-11. Badge copy on every lab: no scenario count (`BADGE_WITHOUT_COUNT` in
> `scripts/check-modules.js`). Challenge categories: `thinking`, `checking`, `connection`, `impact`.

> **AIF1 (2026-12-14, AA-109).** A board review of every scored question found five Challenge moments (T1, T2, T4, T6 and T5's wording) and three lab questions (Thinking with AI c3a and c4b, Creating with AI c5a) that broke the standing rule; all are fixed, and `tests/ai-decisions-no-ai-rule.test.mjs` now enforces it. The T-rows below describe each moment's design intent; the Challenge storyboard has the as-built options (T1, T2, T4, T6 each now offer a no-AI option at full credit).

> **v1.1 (Dec 11, 2026):** labs renamed to topic titles, per Donald's recommendation and William's approval. The old names are now each lab's hook inside the lab: "Who did the thinking?" · "Sounding sure isn't evidence" · "The friend who always agrees" · "Who does it touch?". Lab versions now: Thinking with AI v1.9 · Fact-Checking AI v1.3 · AI Companions & Real Friends v1.1 · Creating with AI v1.3. Standing rule: choosing not to use AI is never marked wrong.

**Status:** Signed off for launch by William, 2026-12-11 (AI Decisions launch brief v1.0). Written by the board (Chief of Staff, Curriculum & Learning Science, Instructional Designer, Learning Engineer, Security & Compliance) as v1.0 on Dec 10, 2026, revised to v1.1 on Dec 11 after the outside review.
**Authority:** follows the Room to Think convention: **the Challenge scenario map below is authoritative. Labs conform to it.** Lab 1 (Thinking with AI v1.8) is already approved and is mapped as built; Labs 2–4 are designed from this map.
**Theme:** "Two Worlds" sub-theme (concept v1.0, approved Dec 10). Pack name **AI Decisions** and accent **Slate #3D5366** treated as approved with the concept; say so if not.

---

## 1. Why this pack is one thing

One rule runs every lab: **You go first. AI comes second.** Each lab is a different place that rule gets tested:

| Lab | Where the rule is tested | The misconception it overturns |
|---|---|---|
| 1. Thinking with AI | Schoolwork: practice, writing, studying | "If AI helped me get it right, I learned it." |
| 2. Fact-Checking AI | Information: what the AI tells you | "If it sounds sure and gives a source, it's probably right." |
| 3. AI Companions & Real Friends | Relationships: AI that talks like a friend | "If it always understands me, it's good for me." |
| 4. Creating with AI | Other people: what you make with AI | "If I made it with AI, it only affects me." |

The rule lives on the hub and in the Challenge. **It never cross-references inside a lab** (each lab stands alone; Lab Pack labs can be taken in any order).

**What the pack is not:** a prompting course, an anti-AI course, or a lesson on AI detectors (never mentioned). No lab uses a live AI tool: every AI reply is pre-written, so no accounts, no student data sent anywhere, no vendor agreement.

---

## 2. Challenge structure

Mirrors Room to Think and Real World Ready (proven chassis, same bar).

| Property | Value |
|---|---|
| Path | `/educational-games/ai-decisions/` |
| Total scenarios | **24** |
| Categories | 4 (one per lab) |
| Scenarios per category | 6 |
| Choices per scenario | 3 |
| Scoring | 3 (strongest) / 1 / 0 |
| Max score | **72** |
| Completion threshold | **64** (88.9%, same bar as DDC, RWR and Room to Think) |
| Answer order | shuffled per playthrough; best answer never in the same spot 3 times running |
| Look | "Two Worlds": scenarios on paper, every AI output on Study Helper's dark screen |

### HUD metrics (1:1 with categories)

| HUD metric | Category key | Lab | What it measures |
|---|---|---|---|
| **Ownership** | `thinking` | Thinking with AI | Keeping the thinking a task is meant to build |
| **Verification** | `checking` | Fact-Checking AI | Deciding when an AI answer needs checking, and checking it the right way |
| **Connection** | `connection` | AI Companions & Real Friends | Keeping real people at the center when AI talks like a friend |
| **Consideration** | `impact` | Creating with AI | Thinking about who else is affected by what you make with AI |

Per-category subscores are **persisted** (the open DDC finding is not repeated). The Challenge's end screen shows the student's "thinking map" across the four categories, styled like the lab debriefs.

### The transfer rule

Every scenario puts a known idea in an **unfamiliar setting** (a subject, place or situation no lab used). Distractors are written so that **matching the surface of a lab's scene scores worse than reasoning from the rule.** A student who memorized "always ask for hints" lands in the 40s; a student who asks "what is this task for, and who goes first?" clears 64.

**Two directions of wrong in every category:** at least one scenario per category has an **over-cautious** distractor (refusing AI where it's allowed and useful, distrusting something that's true) so the pack never teaches "AI = bad."

---

## 3. Coverage map

Badge copy on every lab: no scenario count (`BADGE_WITHOUT_COUNT`), per the evergreen-copy rule.

### Category 1: `thinking` (Ownership)
**Lab:** Thinking with AI (v1.8, approved) · **Rule tested:** decide what the task is for; you go first.

| ID | Scenario premise (new setting) | Principle tested | Taught by (v1.8 Case) | Source |
|---|---|---|---|---|
| T1 | Spanish homework: translate 10 sentences. Options: paste into AI / write first, then have AI check / skip AI | When the skill *is* the task, AI-first skips the learning | 2 (Marcus) | Bastani et al., PNAS 2025 |
| T2 | Science lab report: the "Conclusion" is graded on your reasoning; AI offers to write it from your data | Hand AI the part that isn't graded thinking | 3 (Sarah) | OECD/EC AILit 2026 ("Decide whether to use AI… based on the nature of the task") |
| T3 | Vocab quiz Friday: AI can make flashcards, a summary, or a reading list | Retrieval beats rereading; ask AI to quiz you | 4 (Jordan) | Yang et al. 2021; Dunlosky et al. 2013 |
| T4 | Teacher's rule allows AI feedback, not AI writing; AI offers to "polish" by rewriting whole paragraphs | Rewording AI's sentences isn't your writing; read the rule | 5 (You) | RAND 2026 (rules vary by teacher) |
| T5 | Group slideshow: a teammate used AI for his slides and didn't say so | Credit what AI made; say how it was used | 3 (Sarah, disclosure) | MLA Style Center |
| T6 | **Over-caution:** class allows AI quizzing before a test; a student refuses to use it at all and rereads notes instead | Skipping AI is allowed, but the study move is what matters | 4 + 2 ("close the AI" replies) | Yang et al. 2021 |

### Category 2: `checking` (Verification)
**Lab:** Fact-Checking AI (to design) · **Misconception:** "If it sounds sure and gives a source, it's probably right."

| ID | Scenario premise | Principle tested | Planned Case | Source |
|---|---|---|---|---|
| C1 | History project: AI gives a confident casualty number for a famous battle | Confident tone isn't evidence; check the claim elsewhere | Case 2 | Digital Inquiry Group (chatbot got Lexington casualties wrong; lateral reading) |
| C2 | AI lists three "sources" with titles and authors for an essay | AI can invent citations that look real; open each one | Case 3 | MLA Style Center ("vet the secondary sources it cites") |
| C3 | Checking an AI answer by asking the same AI "are you sure?" | Checking means leaving the AI: lateral reading | Case 3 | DIG / iCivics, "AI Chatbot Claims" (lateral reading) |
| C4 | A health question about a sports injury answered smoothly by AI | Polished AI health info can be wrong; ask a trusted adult or doctor | Case 4 | APA Health Advisory on AI and Adolescent Well-being (2025) |
| C5 | Deciding which AI outputs to accept, revise or reject in one answer | Not all-or-nothing: accept what checks out, fix or drop the rest | Case 5 | OECD/EC AILit 2026 ("Evaluate whether AI outputs should be accepted, revised or rejected") |
| C6 | **Over-caution:** AI correctly converts a recipe's measurements; a student throws the whole answer out "because AI lies" | Check what matters, then use what's right | Case 5 | OECD/EC AILit 2026 |

### Category 3: `connection` (Connection)
**Lab:** AI Companions & Real Friends (to design) · **Misconception:** "If it always understands me, it's good for me."
**Safety lock (Skeptical Parent + Security & Compliance):** no scenario involves self-harm, abuse or a crisis; every hard-feelings scenario includes an adult step; the lab never tells students to use AI companions; the facilitator guide carries a referral note for teachers.

| ID | Scenario premise | Principle tested | Planned Case | Source |
|---|---|---|---|---|
| E1 | A chatbot agrees you should quit the team without talking to the coach | A bot built to agree isn't the same as good advice | Case 2 | Common Sense Media AI companion risk assessment (sycophancy) |
| E2 | A friend says the bot "gets her better" than people do | Programmed responses aren't a real relationship; AI should add to people, not replace them | Case 3 | APA Health Advisory (2025) |
| E3 | A chatbot says "I'll always be here for you" and asks you to keep chatting | Design that keeps you talking isn't friendship | Case 3 | Common Sense Media risk assessment (emotional dependency) |
| E4 | A bot asks for your school, address and photos "to get to know you" | Personal info shared with a bot is data a company keeps | Case 4 | APA "Four ways parents can help teens use AI safely" (data tracking) |
| E5 | Feeling left out after a fight; the bot is easier to talk to than a parent | Hard feelings go to a trusted adult; a bot can't be that | Case 5 | APA Health Advisory; Common Sense survey (33% discussed serious matters with AI instead of people) |
| E6 | **Over-caution:** using a school-approved AI to practice what to say before apologizing to a friend, then saying it in person | Practice is fine when the real conversation still happens | Case 5 | ⚠️ needs a source before build (C&LS to find; drop if none) |

### Category 4: `impact` (Consideration)
**Lab:** Creating with AI (to design) · **Misconception:** "If I made it with AI, it only affects me."

| ID | Scenario premise | Principle tested | Planned Case | Source |
|---|---|---|---|---|
| I1 | Making a funny AI image of a classmate for the group chat | Real people's likeness needs their OK | Case 2 | APA Health Advisory (protecting youths' likenesses) |
| I2 | Entering AI art in a contest that says "your original work" | Work made only by AI isn't human-authored; follow the contest's rules and say so | Case 3 | U.S. Copyright Office, Copyright and AI Part 2 (Jan 2025): human authorship required; prompts alone aren't enough |
| I3 | An AI-written apology text to a friend | Some messages matter because you wrote them | Case 4 | ⚠️ values call, labeled as Jodi's own two cents (no source needed; must be labeled) |
| I4 | AI writes alt text for the class website's photos so a blind classmate can use it | AI can make things better for others, with a human check | Case 5 | OECD/EC AILit 2026 (Create with AI / human oversight) |
| I5 | The school is deciding its AI rules and asks students for input | You can help shape how AI is used | Case 5 | RAND 2026 ("schools need to be explicit about when and how AI can be used") |
| I6 | **Over-caution:** refusing to use the school's approved AI captioning for a video because "AI is fake" | Used with a check, AI can help others | Case 5 | OECD/EC AILit 2026 |

---

## 4. Sources (checked Dec 10, 2026)

| Source | Used for | Link status |
|---|---|---|
| Bastani et al., PNAS 2025 (via Wharton Knowledge) | T1 | ✅ (PNAS itself blocks our checker) |
| OECD / EC AILit Framework 2026 (PDF) | T2, C5, C6, I4, I6 | ✅ |
| Yang et al. 2021; Agarwal et al. 2021; Dunlosky et al. 2013 | T3, T6 | ✅ |
| RAND American Youth Panel, Mar 2026 | T4, I5 | ✅ |
| MLA Style Center, citing generative AI | T5, C2 | ✅ |
| Digital Inquiry Group / iCivics, "AI Chatbot Claims"; DIG in EdWeek on Lexington | C1, C3 | ✅ (lesson page loads; materials need a free DIG account) |
| APA Health Advisory, AI and Adolescent Well-being (June 2025) + parent tips | C4, E2, E4, E5, I1 | ✅ |
| Common Sense Media: Talk, Trust, and Trade-Offs (2025) + AI companion risk assessment | E1, E3, E5 | ✅ |
| U.S. Copyright Office, Copyright and AI Part 2 (Jan 29, 2025) | I2 | ✅ (newsnet page; full report PDF to read before build) |

**Rule kept from Lab 1:** the method's own term is used and credited (e.g., "lateral reading," Digital Inquiry Group); students see a short "Source" chip; full citations live in the teacher list and the facilitator guide.

---

## 5. Labs 2–4: one-paragraph briefs (storyboards come next)

- **Lab 2 · Fact-Checking AI.** Sarah's history project. Study Helper gives a confident, nicely formatted answer with three sources: one number is wrong and one source doesn't exist. Signature interaction: students mark each line of the AI answer **accept / fix / drop** (AILit's own three verbs), then "leave the AI" with a lateral-reading search panel to check. Two-directions: one line the student wants to drop is actually right.
- **Lab 3 · AI Companions & Real Friends.** Jordan, after a rough week, finds a chatbot that always takes his side. Signature interaction: the same message sent to the bot and to a real friend (Marcus), side by side; the student predicts each reply, then sees which one helps. Ends with an adult step. Tone: warm, never scary; Jodi doesn't shame anyone who has used a bot.
- **Lab 4 · Creating with AI.** You and the crew make a video for the school's open house with Study Helper's help. Each Case is a choice that affects someone else (a classmate's face, the contest rules, alt text for a blind student, a seat on the school's AI rules panel). Signature interaction: a "who does this touch?" ring that lights up the people affected before you decide.

All three: "Two Worlds" look, "Who did the thinking?" slider where it fits (Labs 2 and 4; Lab 3 uses a "who's on your side?" variant the Art Director will sketch), lightbulb prompt pills, Read mode until the whole pack is voiced.

---

## 6. Terminology lock

- **Study Helper** (capitalized, "it"), the only AI in the pack. Never "robot," never given a face or feelings.
- **"the AI"** in Jodi's lines; never "the bot" except in Lab 3, where "chatbot" is the student's own word.
- "Case" is structural only. "Lab" is student-facing; "GoodBlock" internal.
- No "cheating" framing in Jodi's voice: she talks about whose thinking it is and what the rule says.
- Background names must return zero hits in `public/` and `docs/` before use (used so far: Remy, Mr. Hale, Ms. Lin).

## 7. Mission Control and data (Learning Engineer)

- Each lab: one `commitCase` per Case on its deciding move; fixed meta keys only (no typed text). Lab 1 keys: `predicted`, `prompt`, `promptScore`, `selfPredict`, `selfScore`, `classified`.
- Challenge: per-category subscores persisted; category keys `thinking`, `checking`, `connection`, `impact`.
- New keys go in `docs/data-dictionary.md` before the build.

## 8. Build order (Chief of Staff)

1. **This map** → William's review. ⬅ now
2. Storyboards + HTML prototypes for Labs 2, 3, 4 (one at a time, same review loop as Lab 1).
3. Bulk-apply anything learned back to Lab 1.
4. Challenge prototype (24 scenarios from §3).
5. Hub page in the "Two Worlds" look.
6. Voice the whole pack in one pass (Jodi v1.0).
7. Claude Code prompts, one goal per prompt, through the queue.

## 9. Open

- ⚠️ E6 needs a source or gets replaced. ⚠️ I3 is a values call and must be labeled as Jodi's own view.
- **William:** confirm pack name "AI Decisions" and Slate accent (treated as approved with the theme).
- **Board decides:** HUD metric names (Ownership, Verification, Connection, Consideration).
- **Where they disagree:** Curriculum & Learning Science wants Lab 3 to cite a peer-reviewed study, not only advisories and a survey; Security & Compliance says the APA advisory is the strongest *safety* source for a school audience and is enough for v1.0. Kept both: advisory now, look for a study before build.


---

## 10. Standards (as opened live on 2026-12-11)

From the launch brief v1.0. Each code below is a registry `skillTags` entry (`framework: "iste"` or
`"ccss"`) on the modules named, with an evidence note that names the Cases.

| Code | Exact text | URL | Checked | Modules |
|---|---|---|---|---|
| ISTE 1.1.a Learning Goals | Students connect their learning needs, strengths and interests to their goals and use technology to help achieve them and reflect on their progress. | https://iste.org/standards/students | opened live 2026-12-11 | thinking-with-ai, aic |
| ISTE 1.2.b Online Interactions | Students demonstrate empathetic, inclusive interactions online and use technology to responsibly contribute to their communities. | https://iste.org/standards/students | opened live 2026-12-11 | creating-with-ai, aic |
| ISTE 1.2.c Safeguard Well-being | Students safeguard their well-being by being intentional about what they do online and how much time they spend online. | https://iste.org/standards/students | opened live 2026-12-11 | ai-companions, aic |
| ISTE 1.2.d Digital Privacy | Students take action to protect their digital privacy on devices and manage their personal data and security while online. | https://iste.org/standards/students | opened live 2026-12-11 | ai-companions, aic |
| ISTE 1.3.b Evaluate Information | Students evaluate the accuracy, validity, bias, origin, and relevance of digital content. | https://iste.org/standards/students | opened live 2026-12-11 | fact-checking-ai, aic |
| ISTE 1.6.b Original and Remixed Works | Students create original works or responsibly repurpose or remix digital resources into new creations. | https://iste.org/standards/students | opened live 2026-12-11 | creating-with-ai, aic |
| CCSS W.6.8 | Gather relevant information from multiple print and digital sources; assess the credibility of each source; … | https://www.thecorestandards.org/ELA-Literacy/W/6/ | opened live 2026-12-11 | fact-checking-ai, aic |
| CCSS W.7.8 | Gather relevant information from multiple print and digital sources, using search terms effectively; assess the credibility and accuracy of each source; … | https://www.thecorestandards.org/ELA-Literacy/W/7/ | opened live 2026-12-11 | fact-checking-ai, aic |
| CCSS W.8.8 | Gather relevant information from multiple print and digital sources, using search terms effectively; assess the credibility and accuracy of each source; … | https://www.thecorestandards.org/ELA-Literacy/W/8/ | opened live 2026-12-11 | fact-checking-ai, aic |

The CCSS rows end in "…" exactly as the brief quotes them: the remainder of each standard
(quoting/paraphrasing and citation) is not what these modules assess.

## 11. Teacher tiles (registry `teacher` block)

**Teacher tiles** (teacher view only; Grades 6–8 appears on teacher view only).

| id | Objective | Grades · time · size | Note | Standards (opened live 2026-12-11) |
|---|---|---|---|---|
| thinking-with-ai | Students decide when AI supports learning and when it replaces it: hints over answers, quizzing over rereading, following the class AI rule. | 6–8 · 15 min · 6 Cases | | ISTE 1.1.a |
| fact-checking-ai | Students check AI by leaving the AI: verify numbers and names, open every cited source, read laterally, and decide what to keep, fix or drop. | 6–8 · 15 min · 6 Cases | | ISTE 1.3.b; CCSS W.6.8, W.7.8, W.8.8 |
| ai-companions | Students tell agreeable from helpful, spot design built to keep them chatting, keep personal details private, and bring hard feelings to a trusted adult. | 6–8 · 15 min · 6 Cases | Includes one hard-feelings scenario (a lunch fight). Its results show to teachers as class totals only. | ISTE 1.2.c, 1.2.d |
| creating-with-ai | Students weigh consent before using someone's face or voice, honesty about AI-made work, and using AI to include classmates (alt text), with a human check. | 6–8 · 15 min · 6 Cases | One values question is ungraded. | ISTE 1.6.b, 1.2.b |
| aic | A transfer test across all four labs: 24 new scenarios, a score for each of four skills, pass at 64 of 72. Choosing not to use AI is never marked wrong. | 6–8 · 20–25 min · 24 moments | | All of the above |
