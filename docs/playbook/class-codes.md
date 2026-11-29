---
id: class-codes
title: How class codes and joining work
type: how
summary: Teacher shares a code; students type it on their dashboard or at /join.
verified: 2026-11-29
help: first-5-minutes
draft: false
public: false
---

## In plain English

A teacher presses **Teacher sign in**, signs in with Google or email, and names their first class, which gives it a code. They share the code with **Copy**, or with **Show on screen** for the projector. Students type it into the **Join your class** card on their dashboard, or at allgoodacademy.com/join, with the first name or nickname their teacher will see. From then on, the teacher's **Class overview** shows that student's work.

## Reply to a customer

Here's the quickest way to get your class in:
1. Sign in and open your class. Press "Show on screen" to put the class code on your projector (or "Copy" to paste it anywhere).
2. Students go to allgoodacademy.com/join, or use "Join your class" on their dashboard, and type the code.
3. They use their first name or a nickname. No last names, no emails, no accounts.

That's it. Their work shows on your Class overview from then on.

## What's actually happening

Both the dashboard card and `/join/` call the same `joinClassroom()` (`public/js/classroom-join.js`), which writes `classroom_members/{code}_{uid}` and mirrors `classroomCode` on the student's profile. The class itself is `classrooms/{code}` with `teacherUid`. The Help success signal `class_joined` fires only from the dashboard card, not from `/join/`. Students never need to sign in; teachers do, and so do students who saved progress (save code or Google).
