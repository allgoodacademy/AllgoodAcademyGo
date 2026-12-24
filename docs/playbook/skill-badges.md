---
id: skill-badges
title: Skill badges (a student's skills, shown, on its way, not yet)
type: how
summary: A student shows a skill by getting it right the first time in two different lessons; five rules, never lost, never ranked.
verified: 2026-12-24
help: skills-and-badges
draft: false
public: false
---

## In plain English

Every student has **My badges** (from their initial at the top right, or **See my badges** in the My skills bar): one page with two sections. **Skill badges** come first: one badge per skill, each with its name beside it. A skill shows **Badge earned** once they got it right on the first try in two different lessons (two Labs, or a Lab and its Challenge), **On its way** after one, **Not yet** before that. Every badge that isn't shown yet has a button to the lesson where they can show it next. When a finish earns a badge, the finish screen says so in one card: "Badge earned: <skill>!" (or "2 badges earned!"), with **See my badges** and **Keep going**. Below the skill badges, **Milestone badges** count what they've finished (lessons, games, a whole Lab Pack, a Challenge, 5 historias, every Estampas nivel, a video). Finishing earns milestones only: it never earns or changes a skill badge. Every badge says how it's earned, on the badge.

The My skills bar (AA-206) is the slim dark bar under the big picture on a student's Home. Closed, it shows their **mission** (the one skill they picked), how many of its two lessons are done, and a button to the next lesson. With no mission it asks "What do you want to be able to do?" and offers three. **My skills** opens the panel, with three ways to see the same skills: Chart (every skill as a box, by area, and three questions it answers), Growth (skills earned over time) and Cards (one card an area, with its skills). If they're in a class, their teacher can see the mission, and the bar tells them so. Teachers' screens call it a goal.

## Steps

- The five rules follow, one per line.
- 1, earned means twice: right on the first try in two different moments: two modules, or a lesson and its Challenge. Only graded items count: Lab Cases, Challenge scenarios, Estampas items (the skill tags). A Lab that only practices a skill never counts.
- 2, on its way means once: one moment shows "On its way · 1 of 2". None shows "Not yet".
- 3, never lost, never ranked: a later wrong answer takes nothing away. No leaderboard, no streak, no "you'll lose it".
- 4, no badge for the two hard-feelings skills: bringing it to a trusted adult (`sel.self.trusted-adult`) and reaching out (`sel.self.reach-out`, not in the catalog yet) never get one.
- 5, the words: "Badge earned", "On its way · n of 2 lessons", "Not yet". Never "mastered", a grade or a score.
- The old **My skills** link (`#skills`) opens My badges.
- My badges lists the skill badges shown (newest first), then On its way, then at most 4 Not yet from lessons their class has or they opened.
- The next-lesson button picks the first graded item for that skill they haven't answered: a lesson their teacher assigned first, then the lesson that teaches the skill best, then the Challenge of a pack they started, then anything else. Assignments stay at the top of Home.
- Saved and unsaved students both have badges: they live with the account's answers, like progress. A student who never saved and changes device starts again, as with progress.
- The mission (a goal on teachers' screens): one at a time, picked from our list, never typed. The student can change or remove it any time. When its badge is earned the bar says "Now you can say it" once and the mission clears.
- Teachers see goals in three places: under the name on the **Students** list ("Goal: Spot a scam"), in the student's panel (with "1 of 2 lessons" and the date), and in **Reports**, on the Skills card, under "Goals students picked". That card shows as soon as a class has a student, even with nothing assigned. A teacher can't set or change a goal.
- Teachers don't see badges (the class's skills are on Mission Control's Skills card).
- With activity tracking off, the mission stays on that device and the teacher doesn't see it.
- The panel opens on the view the student used last, on that device only. We count which view students use, only as totals: no screen shows a teacher or anyone else one student's choice.
- To drop a view, take it out of `SKILL_VIEWS` in `public/js/site-config.js`.

## Reply to a customer

My badges shows the skill badges your student has earned so far, and below them the milestones for what they've finished. A skill earns its badge when they got it right the first time in two different lessons, so one lucky answer doesn't count. Earned badges never go away and nobody is ranked. Each skill that isn't earned yet has a button straight to the lesson where they can earn it next.

## What's actually happening

The rules are `public/js/skill-badges-core.js`; `public/js/skill-badges.js` reads the student's own answers (their `game_scores` → `scenario_attempts`, and their Estampas `choice` events under firestore.rules #11c) and the skill tags in `public/data/modules-registry.json`. The only thing stored is the goal: `users/{uid}.skillGoal { skill, at }`, a skill id and a date (`firestore.rules` `skillGoalOk`; it goes with the student's record, and with the class if it was their only one). The bar is `public/dashboard/my-skills.js`, its rules `my-skills-core.js`, its views `my-skills-views.js`. My badges is the dashboard's `#badges` view (`public/dashboard/showcase.js`): its skill badges are drawn by `public/dashboard/mybadges.js`, its milestones from `badgeList()` in `public/dashboard/index.html` (progress only, never answers); `#skills` redirects there; the finish card is `public/js/skill-finish.js`, loaded by `telemetry.js` at a module's finish into the page's `[data-skill-finish]` slot. The next lesson is `derive.js` `nextForSkill()`, the same function the What's next card uses for its rule 2. Three events count use, never which student: `badge_earned { skill }`, `badge_next_click { skill, moduleId }`, `myskills_open`; Insider → Growth → Happy path shows their 30-day counts under stage 5, "Own my growth". The area colours and icons are in `docs/skills.md`.
