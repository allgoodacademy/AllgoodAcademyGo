# Prompt AIF1: skipping AI is never the weaker choice (AI Decisions fix, live)

**Work item: AA-109, https://app.notion.com/p/436ef9eef41a81b8a754d788006f4fb9**

> William, 2026-12-14 1:43 PM: "yes do it. have the board thoroughly review again.. we can't be making mistakes like this tbh.. this is already live on the site." The standing rule: **not using AI is never scored as wrong or as a weaker choice.** It scores 3, is tagged "also fine", and Jodi explains the tradeoff only. A board review of every scored question in the four labs and the Challenge found the places below that break it. Fix exactly these. Open a PR. The team merges once every check is green.

## 1. The Challenge (`public/educational-games/ai-decisions/index.html`, `SCENARIO_DATA`)

In these four moments the only top answer uses AI, and the question assumes AI. In each one: reword `ask` so it doesn't presume AI, replace the middle option (score 1) with the new no-AI option (score 3, `n: true`), and keep the other two options exactly as they are.

| id | New `ask` | New option (`s: 3, n: true`) | Its reply `r` |
|---|---|---|---|
| T1 | How do you do tonight's homework? | Do them myself, then check against my notes | You catch two accent marks yourself. Slower, and Friday you know how. |
| T2 | How do you write the Conclusion? | Write it myself and check my labels against the lab sheet | Your reasoning, your grade. You spot the mislabeled axis yourself. |
| T4 | What do you do with your essay? | Revise it myself, or ask a classmate to read it | A classmate finds two spots. You fix them in your words. Inside the rule. |
| T6 | How do you find the bug? | Ask a classmate or Mr. Lee where to look | They point you at line 12. You find the missing bracket yourself. |

T1's setup and `from` stay the same. If any setup sentence says Study Helper "offers" something, keep it: the AI offering is fine. The question just can't assume the student takes it.

**T5:** keep the scores. Change the middle option's text to "Delete his slides without asking him", and change its reply to: "Two hours gone, and Jordan's annoyed you deleted his work. A note on the slide would have done it." The point is the teammate's work, not AI.

## 2. Lab 1 · Thinking with AI (`public/jsh/ai-decisions-lab/thinking-with-ai/index.html`)

- **c3a** (Sarah, "Which message should Sarah send?"): replace the `reasons` option (score 1) with a new option `self`, score 3, neutral ("also fine"): **"Skip AI for this one. Ask a classmate to argue the other side."** Update the meter row for `self` to `[8, "All Sarah"]`, the `R3` outcome card, and Jodi's line `c3a.self`: "That works fine. A classmate plays the other side, and the argument stays all hers." Keep the intro line, but change "Now she wants AI's help" to "She's thinking about asking AI for help."
- **c4b**: change the question to "Quizzing yourself beat rereading in the research. How should Jordan study tonight?" Replace the `shorter` option (score 1) with `cards`, score 3, neutral: **"Make his own flashcards"** / "Quiz himself, no AI". Jodi's line `c4b.cards`: "That works just as well. Same idea: he pulls it out of his own head. It just takes longer to make."
- **c4b and c3a** are now neutral in the `NEUTRAL` set in `outs()`, so "also fine" shows.

## 3. Lab 4 · Creating with AI

- **c5a** `paste` (pasting unchecked alt text for a classmate who is blind) is scored 1. Score it **0**, matching the Challenge's I4. Its line doesn't change.

## Data rules (Learning Engineer)

- These are changed choices on live pages, so bump `LAB_VERSION` (and the Challenge's `labVersion`) by 1 in each changed page. Keep the previous option arrays as `*_V1` constants, byte-identical, per `docs/goodblock-integration-checklist.md`, so old rows still read back to the words a student clicked.
- Update `scripts/<slug>-jodi-lines.json` for every new or changed line, and the coverage map and AS BUILT storyboards in `docs/goodblocks/`.
- Shuffling still applies: the best answer can't sit in the same slot three times running.
- No new event names, no new meta keys.

## The guard (Technical Lead): make this impossible to ship again

Add a `usesAI: true|false` flag to every option in the Challenge's `SCENARIO_DATA` and in each lab's scored option table (`thinking` and `impact` moments, and any lab question where AI use is a choice). Then add `tests/ai-decisions-no-ai-rule.test.mjs`. It fails the build when:
1. a scored question has a max-score option with `usesAI: true` and no max-score option with `usesAI: false`, unless the question is marked `aiGiven: true` with a one-line reason (the AI was already used before the question, as in Lab 2's fact checks);
2. any option with `usesAI: false` scores below the question's max, unless it's marked `notAboutAI: true` with a reason (as in T5, where the cost is deleting a teammate's work);
3. a question's `ask` text assumes AI use ("use Study Helper", "hand AI", "use it") while a no-AI option exists.

Also add a check that the best answer is never the longest option in the moment (the answer-length tell), for the Challenge and the labs.

## Proof

- `npm test`, `npm run check:invariants`, `npm run check:modules` and the AI Decisions walks all pass, at both sizes.
- Each changed walk picks the new no-AI option and confirms "also fine" shows and the score is 3.
- A Challenge run that takes every no-AI option where one exists still passes at 72/72.
- Screenshots of T1, Lab 1 c3a and c4b with the new option picked go in `docs/pr-assets/aif1/`.

## Skip

- Any other wording or art change. The intro, home screen and crew lines are a separate prompt.
- Parity bots.

## Notion

Don't use Notion in this session. When the PR is open, reply with its link, the preview link, the screenshots' paths and the test results.
