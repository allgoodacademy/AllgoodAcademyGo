---
id: insider-guide
title: How Insider works (the five sections)
type: insider
summary: Today, Learning, Growth, People and Ops, and what each one is for.
verified: 2026-12-09
help:
draft: false
public: false
---

## In plain English

Insider is the owner-only view of what's happening, in five sections down the left: **Today**, **Learning**, **Growth**, **People** and **Ops**. Learning and Growth follow the range picker (7d, 30d, 90d, All); Today always shows the last 7 days beside the 7 days before. Every number uses one set of definitions, the same ones Mission Control and the Friday email use: "What Insider's numbers mean" in this Playbook says what each one counts. Teachers and test accounts never count as learners, and test data stays out unless **Show test data** is on.

## Steps

- **Today**: five figures for this week next to last week (Active learners, New learners, Finishes, Classes with activity, Teachers signed up), the **Busiest modules**, and **Needs you** (new teachers stuck 3+ days with a class and no students, unread messages, deletion requests waiting). The **This week** / **All time** switch shows the kept all-time totals instead.
- **Learning**: one table of every lab, Challenge, game, simulation and Español story: learners, Finished, Mastered, median time on screen, rating. Open a module for its funnel and its questions (hardest first), open a question to see each answer's share (**First tries** or **All tries**), then **Who picked** an answer. The range picker also has **All time**.
- **Growth**: one funnel (visits, teacher sign-ups, classes, classes with activity, Pro) and where visits come from (**Teacher invite** is a link one teacher sent another), with Sources opening from there. Sources also has the **Landing lead** table: how often The Dig and Start It, Plan It, Finish It were shown and pressed as "Start here", and how many students started and finished from there. Its other tabs are **Channels**, **TPT** and **Blog** (the How I build articles' views, reads, try clicks and sign-ups).
- **People**: everyone in one list, newest joined first, with **Joined**, **Last active**, **Visits · 30d** and an **Onboarding** chip (the steps done, then the next one; amber after 3+ days on the same step). Filters for Students, Teachers, **Classes** and Test, plus **New** (joined in the last 7 or 30 days). **Teachers** adds the teacher funnel with dates and **Where they are now**: choose a step to list the teachers on it. It also adds a **Last contact** column and a **Not contacted yet** filter; a teacher's own page has their **Contact history** (what the site sent them, and what you add with **Log a contact**) with a line at the top saying when you were last in touch and whether they answered. Students' figures are counts only. Tick rows for the batch bar (**Mark as test**, **Delete…**, **Delete class…**, and More actions such as **Log a deletion request**). Choose a name for their profile drawer.
- **Ops**: **Data health** (is the data arriving, and the monthly Retention switch), **Inbox** (messages from teachers and website visitors, and **Message teachers…**), **Feedback** (star ratings, what students thought of each piece of Español, Level 1, and comments students wrote before December 24, 2026), **Tools** (exports, upkeep, the deletion tools), **Audit log**, **Playbook** (this) and **Help** (how the Help Center is doing).

## What's actually happening

Five sections since AA-72 (2026-12-09), in `SECTIONS` in `public/insider/index.html`. Old links still open: `#/overview` lands on Today, `#/users` on People, `#/classrooms` on People → Classes, `#/teachers` on People → Teachers, and the old per-module pages (`#/courses/<id>`, `#/games/<id>`, `#/simulations/<stream>`, `#/espanol/<story>`) land on Learning's module drill-down. Every list page reads the hourly rollup (`insider_summary/*`, written by `insiderRollup` in `functions/rollups.js`), which computes with `public/js/metrics.js`; only the drill-downs (one person, one class, Who picked) query live. Definitions: `docs/data-dictionary.md` §"Metric definitions". Full technical version: `docs/insider-analytics.md` and `docs/architecture.md`.

Since AA-193 (2026-12-24), Ops → Totals is what an AI tool sees: counts of students rounded down to the nearest 5, "Too few to show" under 5, and no name, class code or typed text. An AI tool signs in with its own account, which opens Totals and Channels only; the database refuses it the rest. Switching it on or off: `docs/totals-account.md` in the repo.
