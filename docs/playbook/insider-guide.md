---
id: insider-guide
title: How Insider works (what every page means)
type: insider
summary: Plain-English guide to every Insider page and number.
verified: 2026-12-08
help:
draft: false
public: false
---

## In plain English

Insider is the owner-only view of what's happening. The range picker (7d, 30d, 90d, All) filters activity like visits and time. Completion rates and funnels are always all-time, so a student who finished last month still counts. "Users" counts browsers, not people: a student who plays on two devices without saving counts twice, so it runs high. Test accounts and test visits are left out unless **Show test data** is on.

## Steps

- **Overview**: the pulse (accounts, active learners, visits, completions, recent activity).
- **Users**: find anyone by name, email, uid or class code, and open their full profile (lessons under Course progress, and an Español table for any story they played).
- **Courses**: per-lesson completion, time, ratings, and the funnel showing where people quit.
- **Games**, **Simulations** and **Español**: each product on its own numbers, story by story.
- **Help**: what people search for, read, and whether it helped.
- **Playbook**: this page. How things work, replies ready to send, and the Help signals.
- **Sources** and **Channels**: where visits come from, social and store numbers, revenue.
- **Teachers** and **Learning**: the teacher funnel, and growth across lessons (including the Español before-and-after checks).
- **Classrooms**: every class with a status grid per student. A story the class played gets a column even if it wasn't assigned (teal header = assigned, plain = played).
- **Inbox** and **Feedback**: messages and ratings, linked to the sender. On Feedback, the **Español** chip shows only the stories' ratings and comments.
- **Tools**: CSV exports, upkeep jobs and the deletion tool.

## What's actually happening

The list pages read an hourly rollup of every document (`insider_summary`, written by the `insiderRollup` function), with live queries as a fallback and for drill-downs. Live queries load the most recent 5,000 sessions and 3,000 events (5,000 / 10,000 per product page); a red "capped" badge says when a figure hit a limit. Full technical version: `docs/insider-analytics.md`.
