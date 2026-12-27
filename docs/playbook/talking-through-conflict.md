---
id: talking-through-conflict
title: "Talking Through Conflict: levels, votes and what counts"
type: how
summary: What a teacher sees for each student, why no line is marked right or wrong, and who can open it before it's out.
verified: 2026-12-27
help:
draft: false
public: false
---

## In plain English

Talking Through Conflict is five short conversations. A student picks what to say, sees what comes back, then looks back at each line and tries a different one. It's built but not out yet: only an admin or a UAT-TEST teacher can find it.

## Steps

- To open it early, sign in as an admin or a UAT-TEST teacher and add `?live=preview` to the dashboard's address.
- One level played to its end finishes the lesson. The report shows which levels each student played.
- The conversations never count toward a skill. The questions around them do, on the first try. Speak Up or Let It Go has no right answer, so it counts toward no skill.
- **Teach it live** asks which level first. The class votes on an opening line. No line is marked, and the report shows how many picked each one.
- After the vote, the board plays the conversation on with raised hands. Nothing from that part is saved.
- **Let them finish on their own** starts every student at the beginning of that level.

## Reply to a customer

There isn't a right line in these conversations, so the board doesn't mark one. Your class sees what the other person says back to each line, then plays it out. Votes don't count toward skills. What each student does alone does, and you'll find it in Class, then Reports.

## What's actually happening

`docs/talking-through-conflict.md` has the switch, what TC2 does to open the lesson, and what counts. The page saves `module_progress/talking-through-conflict` (docs/data-dictionary.md). The report reads it with `levelsOf()` in `public/mission-control/derive.js`.
