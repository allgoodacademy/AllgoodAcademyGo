---
id: teach-it-live
title: Teach it live, and Present mode
type: how
summary: How a teacher runs The Dig or Privacy & Security with every student answering on their own device, what is kept, and how Present mode is different.
verified: 2026-12-24
help: teach-live
draft: false
public: false
---

## In plain English

A teacher opens The Dig or Privacy & Security, presses **Teach it live**, and puts the screen on the board. Students join from their Home or with the class code, and each answers on their own device. The board shows only counts. The class talks, votes again, then sees the answer. The last case is always done alone: Red Mesa in The Dig, Case 6 in Privacy & Security.

Present mode is the older, simpler way: the lesson gets big for the projector and students raise hands. Nobody joins, and nothing is saved.

## Steps

- **Teach it live** is free, on the lesson's start screen and its page on the dashboard. In Privacy & Security it's also in the Home pop-up. Only a signed-in teacher with a class sees it.
- **Show answers** opens once 5 students have answered. With fewer than that, she uses **Count hands**.
- If no answer gets 70% of the votes, the board suggests talking first. She can always skip it.
- In Privacy & Security the class votes once in each of Cases 2 to 5. Case 1's password question gets no vote and no hands, because it's personal. In Cases 2 and 3 the other four calls are opened on the board one at a time.
- **Let them finish on their own** sends each student into the full lesson at the next case.
- **Play the debrief** (Privacy & Security) shows the ending on the board. It gives away Case 6, so she waits until they're done.
- **End class** deletes every vote and keeps the counts. They're in **Class** → **Reports**, under the lesson, with one case to look at again.
- If she closes the laptop instead, the class is over after 3 hours, and a daily cleanup deletes the votes.

## Reply to a customer

To teach The Dig or Privacy & Security live, sign in, open it and press "Teach it live". Put that screen on your board. Students already in your class press "Join now" on their Home; anyone else goes to allgoodacademy.com/join and types the code. Everyone answers on their own device, and the board shows how many picked each answer, never who. When you're done, press "End class". Your class's counts are in Class, then Reports, under the lesson's name.

If your computer goes to sleep or reloads, open the lesson again and press "Back to your live class". You'll be right where you were.

## What's actually happening

The shared kit is `public/js/live-core.js`, `live-board.js`, `live-seat.js` and `live-watch.js`; a Lab goes through `public/jsh/shared/lab-live.js`. `docs/live-kit.md` has the whole design, the reads and writes, and how to add a lesson. The switch is `PRODUCTION_TEACH_LIVE` in `public/js/site-config.js`, one per lesson. Live votes never count toward skills, first tries or finishes; only the student's place is saved. A student who joined before class rosters existed (no membership) has to type the class code once more to get in. Insider → Growth → Happy path has one line: live classes run, and by how many teachers. Present mode is `public/js/present-mode.js`, teacher accounts only.
