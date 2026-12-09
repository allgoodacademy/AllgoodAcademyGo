---
id: progress-missing
title: Why isn't a student's progress showing?
type: how
summary: Usually a different browser or device, or they never joined the class.
verified: 2026-12-09
help: lost-progress
draft: false
public: false
---

## In plain English

Nobody signs in to play, so each browser quietly gets its own anonymous ID. If a student switches Chromebooks, clears their browser, or their school device resets overnight, Allgood Academy sees a brand-new visitor, and their earlier work stays with the old one. If they never joined the class with the code, the teacher's roster can't see them at all.

## Reply to a customer

Thanks for flagging this! The most common cause is that the student played on a different device or browser, or before joining your class. Allgood Academy doesn't make students log in, so progress lives on the device they used until they save it.

Two quick fixes:
1. On the device they used before, have the student open their dashboard, press their initial at the top right and choose "Save my progress". They'll get a save code. On any other computer they choose "I have a save code" and type it, and everything comes back.
2. Make sure they've joined your class with your class code (allgoodacademy.com/join, or "Join a class" under their initial at the top right of their dashboard).

After that, their work will show up on your roster.

## What's actually happening

Each browser gets a Firebase anonymous user from `startSession()` in `public/js/auth-core.js`. Progress lives under `artifacts/allgood-academy/users/{uid}/module_progress/{module}` and `.../game_scores/{id}` (plus `launches` and `continuity_bank`). Class membership is the join table `classroom_members/{code}_{uid}`, mirrored in `users/{uid}.classroomCode`, and the teacher's roster (Class → Students) reads both (`public/mission-control/teacher.js`). A save code links a sign-in to the same uid, so progress follows it; nothing is copied. Work done before saving on a second device stays on that device's uid and can't be merged.
