---
id: class-codes
title: How class codes and joining work
type: how
summary: Teacher shares a code; students type it on their dashboard or at /join.
verified: 2026-12-23
help: first-5-minutes
draft: false
public: false
---

## In plain English

A teacher presses **Teacher sign in**, signs in with Google or email, and names their first class, which gives it a code. The class and its code are in the class pill at the top right of the dashboard: they share the code with **Copy**, or with **Show the code on screen** for the projector. Students type it at allgoodacademy.com/join, or press their initial at the top right and choose **Join a class**, with the first name or nickname their teacher will see. From then on, the teacher's **Class** tab (Mission Control) shows that student's work. A new email account needs a password of at least 12 characters (older, shorter ones still work) and gets a link to confirm the email. Until it's opened, **Class** shows a reminder with **Email me the link**. Nothing is locked, but a new account's Friday report waits for it.

## Reply to a customer

Here's the quickest way to get your class in:
1. Sign in. Your class and its code are in the pill at the top right. Open it and press "Show the code on screen" to put the code on your projector (or "Copy" to paste it anywhere).
2. Students go to allgoodacademy.com/join, or press their initial at the top right of their dashboard and choose "Join a class", and type the code.
3. They use their first name or a nickname. No last names, no emails, no accounts.

That's it. Their work shows in your Class tab from then on.

If a student is in another teacher's class too (say math and advisory), that's fine: they join yours with your code and stay in both. You see them under the name they typed for your class, and your Class tab only reports the lessons you assigned. (If you both assign the same lesson, one finish shows for both of you: the lesson doesn't record which class opened it.)

If the wrong student joined, or someone moved to another class: open "Class", then "Students", press the three dots (⋯) at the end of their row and choose "Remove from class". They leave your list and reports, and they keep their account and everything they've done. If it was a mistake, they can type your class code again.

## What's actually happening

Both the dashboard (the class card on the student's profile, which **Join a class** opens) and `/join/` call the same `joinClassroom()` (`public/js/classroom-join.js`), which writes `classroom_members/{code}_{uid}` (with the student's `nickname` for that class, AA-151) and mirrors `classroomCode` on the student's profile (the class joined most recently). A student can be in several classes: each membership carries its own nickname, Mission Control's roster reads it (falling back to the profile's `displayName` for rows from before AA-151), and the student's Home lists every class's assignments under its teacher (`watchMyClasses`). Joining a second class shows "You're now in 2 classes. Your work shows up for both teachers." Leaving a class on the Profile leaves only that one. A teacher takes a student off their class with **Remove from class** (Class → Students, the ⋯ on the student's row): the `teacherRemoveStudent` callable (`functions/admin-users.js`, AA-187) deletes that class's membership, the student's extras and the rubric marks on them, and nothing else, so the same code brings the same student back with their work. Nothing blocks a rejoin. The class itself is `classrooms/{code}` with `teacherUid`. The Help success signal `class_joined` fires only from the dashboard, not from `/join/`. The class pill is drawn by `public/dashboard/showcase-teacher.js`; Copy and Show the code on screen call `window.agTeacher.copyCode()` / `showWall()` in `public/mission-control/teacher.js`. Students never need to sign in; teachers do, and so do students who saved progress (save code or Google).
