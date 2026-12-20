---
id: skill-badges
title: Skill badges (a student's skills, shown, on its way, not yet)
type: how
summary: A student shows a skill by getting it right the first time in two different lessons; five rules, never lost, never ranked.
verified: 2026-12-20
help: skills-and-badges
draft: false
public: false
---

## In plain English

Every student has **My skills** on their Home: one badge per skill, each with its name beside it. A skill is **Shown** once they got it right on the first try in two different lessons (two Labs, or a Lab and its Challenge), **On its way** after one, **Not yet** before that. Every badge that isn't shown yet has a button to the lesson where they can show it next. When a finish earns a badge, the finish screen says so in one card: "New skill shown" (or "You showed 2 new skills"), with **See my skills** and **Keep going**.

## Steps

- The five rules follow, one per line.
- 1, earned means twice: right on the first try in two different moments: two modules, or a lesson and its Challenge. Only graded items count: Lab Cases, Challenge scenarios, Estampas items (the skill tags). A Lab that only practices a skill never counts.
- 2, on its way means once: one moment shows "On its way · 1 of 2". None shows "Not yet".
- 3, never lost, never ranked: a later wrong answer takes nothing away. No leaderboard, no streak, no "you'll lose it".
- 4, no badge for the two hard-feelings skills: bringing it to a trusted adult (`sel.self.trusted-adult`) and reaching out (`sel.self.reach-out`, not in the catalog yet) never get one.
- 5, the words: "Shown", "You showed it", "On its way", "Not yet". Never "mastered", a grade or a score.
- My skills lists what's shown (newest first), then On its way, then at most 4 Not yet from lessons their class has or they opened.
- The next-lesson button picks the first graded item for that skill they haven't answered: a lesson their teacher assigned first, then the lesson that teaches the skill best, then the Challenge of a pack they started, then anything else. Assignments stay at the top of Home.
- Saved and unsaved students both have badges: they live with the account's answers, like progress. A student who never saved and changes device starts again, as with progress.
- Teachers don't see badges (the class's skills are on Mission Control's Skills card).

## Reply to a customer

My skills shows the skills your student has shown so far. A skill counts as shown when they got it right the first time in two different lessons, so one lucky answer doesn't count. Shown skills never go away and nobody is ranked. Each skill that isn't shown yet has a button straight to the lesson where they can show it next.

## What's actually happening

The rules are `public/js/skill-badges-core.js`; `public/js/skill-badges.js` reads the student's own answers (their `game_scores` → `scenario_attempts`, and their Estampas `choice` events under firestore.rules #11c) and the skill tags in `public/data/modules-registry.json`. Nothing new is stored. My skills is `public/dashboard/myskills.js` (the dashboard's `#skills` view); the finish card is `public/js/skill-finish.js`, loaded by `telemetry.js` at a module's finish into the page's `[data-skill-finish]` slot. The next lesson is `derive.js` `nextForSkill()`, the same function the What's next card uses for its rule 2. Three events count use, never which student: `badge_earned { skill }`, `badge_next_click { skill, moduleId }`, `myskills_open`; Insider → Growth → Happy path shows their 30-day counts under stage 5, "Own my growth". The area colours and icons are in `docs/skills.md`.
