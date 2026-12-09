---
id: class-codes
title: How class codes and joining work
type: how
summary: Teacher shares a code; students type it on their dashboard or at /join.
verified: 2026-12-09
help: first-5-minutes
draft: false
public: false
---

## In plain English

A teacher presses **Teacher sign in**, signs in with Google or email, and names their first class, which gives it a code. The class and its code are in the class pill at the top right of the dashboard: they share the code with **Copy**, or with **Show the code on screen** for the projector. Students type it at allgoodacademy.com/join, or press their initial at the top right and choose **Join a class**, with the first name or nickname their teacher will see. From then on, the teacher's **Class** tab (Mission Control) shows that student's work.

## Reply to a customer

Here's the quickest way to get your class in:
1. Sign in. Your class and its code are in the pill at the top right. Open it and press "Show the code on screen" to put the code on your projector (or "Copy" to paste it anywhere).
2. Students go to allgoodacademy.com/join, or press their initial at the top right of their dashboard and choose "Join a class", and type the code.
3. They use their first name or a nickname. No last names, no emails, no accounts.

That's it. Their work shows in your Class tab from then on.

## What's actually happening

Both the dashboard (the class card on the student's profile, which **Join a class** opens) and `/join/` call the same `joinClassroom()` (`public/js/classroom-join.js`), which writes `classroom_members/{code}_{uid}` and mirrors `classroomCode` on the student's profile. The class itself is `classrooms/{code}` with `teacherUid`. The Help success signal `class_joined` fires only from the dashboard, not from `/join/`. The class pill is drawn by `public/dashboard/showcase-teacher.js`; Copy and Show the code on screen call `window.agTeacher.copyCode()` / `showWall()` in `public/mission-control/teacher.js`. Students never need to sign in; teachers do, and so do students who saved progress (save code or Google).
