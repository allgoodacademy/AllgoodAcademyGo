---
id: new-semester
title: Start a new semester (save results, fresh class, first lesson)
type: how
summary: The January and August card, and the class menu item, that saves a teacher's results, gives her a fresh class and code, and picks a first lesson.
verified: 2026-12-23
help: new-semester
draft: false
public: false
---

## In plain English

From January 4 to February 12, and from August 1 to September 30, a teacher whose class is from before then, with at least one student in it, sees "Starting a new semester?" on Home, with **Start fresh** and **Keep my class**. The same three steps are in her class menu all year as **Start a new semester**: save your results, get a fresh class, pick a first lesson. It ends on her new class code.

On Pro the old class stays. On the free plan (one class at a time) the old class is replaced: its reports are deleted and its code stops working. Students keep their own work and accounts either way, and nobody is ever moved to the new class; they join with the new code.

## Steps

- **Save your results** downloads one file: each student (the name on her roster), each assigned lesson, Finished, Started or Not started, and how many she can already see they got right on the first try ("3 of 4"). On the free plan it has the 30 students she can see. She goes on once it has downloaded, or with **I don't need these**.
- **Get a fresh class**: she names it. Her class type and focus skills come along unless she unticks the box. On the free plan she types the old class code, then presses **Replace my class**. On Pro she presses **Make the new class**.
- **Pick a first lesson**: The Dig, Start It, Plan It, Finish It, or the one that fits her focus skills or class type, each with **Assign**. After assigning she can press **Also post it in Google Classroom**; that link carries the new code.
- **Show the code on screen** puts the new code up for students.
- The card waits its turn: it never shows with a Next step or What's next card. If one of those is up, it comes after she presses **Not now** or finishes it.
- **Keep my class** hides it until the next window, on every device.
- Posts she made in Google Classroom before a free class was replaced have the old code. She shares those lessons again.

## Reply to a customer

To start a new semester, open your class name at the top right and choose "Start a new semester". It saves last semester's results to a file, gives you a fresh class with a new code, and helps you pick a first lesson. On the free plan the new class replaces the old one, so download your results first. Your students keep their own work and join again with the new code. If you shared lessons in Google Classroom, share them again so they carry the new code.

If she replaced a free class without saving: the old class's reports are gone and we can't bring them back. Her students' own work is still in their accounts.

## What's actually happening

The dates and who sees the card are `public/dashboard/restart-core.js` (`WINDOWS`, `restartCard`); the card is drawn by `public/dashboard/nextstep.js`, last in line for the Next step card's place; the sheet is `public/dashboard/restart.js`. The reads and writes are in `public/mission-control/teacher.js`: `saveResults()` (the file, built by `results-file.js`), and `freshClass()`, which on the free plan runs the same delete as **Delete this class** (`teacherDeleteClass`, code typed) and then creates the class. If the create fails after the delete, she lands on Home with "Make your free class". **Keep my class**, or finishing, writes `users/{uid}.restartKit` `{window, choice, at}` on her own profile. Each step is a `t_action` `restart_kit { event, itemId }` on the teacher stream. To change the dates, edit `WINDOWS`.
