---
id: teach-it-live
title: Teach it live, and Present mode
type: how
summary: How a teacher runs The Dig with every student answering on their own device, what is kept, and how Present mode is different.
verified: 2026-12-24
help: teach-live
draft: false
public: false
---

## In plain English

A teacher opens The Dig, presses **Teach it live**, and puts the screen on the board. Students join from their Home or with the class code, and each answers on their own device. The board shows only counts. The class talks, votes again, then checks the rock. Red Mesa, the last cliff, is always done alone.

Present mode is the older, simpler way: the lesson gets big for the projector and students raise hands. Nobody joins, and nothing is saved.

## Steps

- **Teach it live** is free, on The Dig's start screen and its page on the dashboard. Only a signed-in teacher with a class sees it.
- **Show answers** opens once 5 students have answered. With fewer than that, she uses **Count hands**.
- If no answer gets 70% of the votes, the board suggests talking first. She can always skip it.
- **Let them finish on their own** sends each student into the full lesson at the next case.
- **End class** deletes every vote and keeps the counts. They're in **Class** → **Reports** → The Dig, with one case to look at again.
- If she closes the laptop instead, the class is over after 3 hours, and a daily cleanup deletes the votes.

## Reply to a customer

To teach The Dig live, sign in, open it and press "Teach it live". Put that screen on your board. Students already in your class press "Join now" on their Home; anyone else goes to allgoodacademy.com/join and types the code. Everyone answers on their own device, and the board shows how many picked each answer, never who. When you're done, press "End class". Your class's counts are in Class, then Reports, then The Dig.

If your computer goes to sleep or reloads, open The Dig again and press "Back to your live class". You'll be right where you were.

## What's actually happening

The shared kit is `public/js/live-core.js`, `live-board.js`, `live-seat.js` and `live-watch.js`; `docs/live-kit.md` has the whole design, the reads and writes, and how to add a lesson. The switch is `PRODUCTION_TEACH_LIVE` in `public/js/site-config.js`. Live votes never count toward skills, first tries or finishes; only the student's place is saved. A student who joined before class rosters existed (no membership) has to type the class code once more to get in. Insider → Growth → Happy path has one line: live classes run, and by how many teachers. Present mode is `public/js/present-mode.js`, teacher accounts only.
