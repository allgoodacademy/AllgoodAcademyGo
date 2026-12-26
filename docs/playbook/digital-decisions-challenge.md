---
id: digital-decisions-challenge
title: How the Digital Decisions Challenge works, topic by topic
type: how
summary: Four topics a student can do one at a time; what the badge and the teacher's report count.
verified: 2026-12-24
help: challenge-topics
draft: false
public: false
---

## In plain English

The Digital Decisions Challenge asks "What would you actually do?" It has four topics (Social Intelligence, Privacy & Security, Digital Citizenship, Professional Brand) with 7 situations each, about 8 minutes a topic (our estimate). A student picks one, finishes it, and can stop there or go on. The full result and the badge need all 28 situations.

The Real World Ready Challenge works the same way since AA-204: three topics (Money as a Skill, Conflict Has a Winner, Reading the Room) with 8 situations each, 24 in all.

## Steps

- Start: open the Challenge and press a topic. On the dashboard, the Challenge's pop-up also links straight to each topic.
- Come back: **Pick up where you left off** is the main button. Each topic shows "3 of 7" or "Done".
- Link to one topic: add `?topic=privacy-security` (or `social-intelligence`, `digital-citizenship`, `professional-brand`) to the Challenge's address. It opens that topic's first situation.
- Results: **Class** → **Reports** → **Challenges**. It shows how many students finished each topic, and "Finished Privacy & Security" beside a student who did one.
- An assigned Challenge counts as finished at all 28, the same as before.

## Reply to a customer

Your students can do the Digital Decisions Challenge one topic at a time, about 8 minutes a topic (our estimate). Their place is saved, so stopping after one topic is fine. Your report shows which topics each student finished. The assignment is marked finished once they've done all four topics (28 situations).

## What's actually happening

The page is `public/educational-games/digital-decisions/`. The saved place is `module_progress/digital-decisions`, the same record as before. The report's topics come from that record and each attempt's `categoryScores` (`topicProgress` in `public/mission-control/derive.js`). The 10 minutes is an estimate: when this was written too few students had finished to measure it.

The Real World Ready Challenge got 24 new situations on 2026-12-24. A student who had passed keeps the pass and badge. A half-finished old one starts fresh. In Reports, an old answer still shows the old words, marked "(earlier version of this lesson)", and never counts with the new ones. Its topic links are `?topic=money`, `?topic=conflict` and `?topic=reading-room`.
