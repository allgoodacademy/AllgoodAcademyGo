---
id: assigning
title: How assigning works (whole class, chosen students, due dates)
type: how
summary: Whole-class work plus each student's own extras; due dates; removing; what students see.
verified: 2026-12-09
help: assign-group
draft: false
public: false
---

## In plain English

A teacher assigns from any item's page: **Assign…** opens a sheet with **Whole class** or **Choose students**, and an optional due date. Whole-class work goes to everyone in the class, including students who join later. A brand-new class with nobody in it yet can still get whole-class work (the sheet says "Everyone who joins" the class). Work for chosen students goes only to them, on top of the whole class's work: it never replaces it, and nobody else's list changes. Each student sees the two together in the first row of their Home, **From your teacher** (titled with the teacher's name when there is one), with the due date or "Just for you" on the card.

## Steps

- Whole class: open anything, press **Assign…**, leave **Whole class** picked, pick a due date or leave **No due date**, then press "Assign to the whole class". Planning a unit: **Class** → **Overview** → **Assign several**.
- Chosen students: **Assign…** → **Choose students**, then tick names or use a quick pick (**Could use a check-in**, **Haven't started**). Or start in **Class** → **Students**: tick names, press **Assign something to these** students, then open anything. Or open one student's panel and press **Assign something to** them.
- How they stack: each item is assigned either to the whole class or to chosen students, never both. A student's list is every whole-class item plus the items assigned to them. Choosing students for one item changes nobody else's list.
- Due dates: one date per item, set in the sheet. Whole-class items keep it on the class; for chosen students each of them gets the same date on their own copy.
- Changing or removing: open the item again. Its button now says who has it and ends in **Edit**; press it to change who or when. Switching an item to **Whole class** gives it to everyone (the chosen list goes, since everyone has it now). **Remove assignment** takes it off everyone.
- Google Classroom (AA-136): after you assign, the sheet stays open on "Assigned" with **Also post it in Google Classroom** (or **Share to Google Classroom** on any lesson's page). Google's share window posts a link that carries the class code and the lesson; students type a nickname and land in it. No Google sign-in. If the browser blocks Google's window, the page says so and **Copy link for Classroom** copies the same link (AA-148: we only say it opened when it did). Since GC2 (AA-149) the post is each lesson's own: Today, By the end (its skills' "I can…" lines), Look for, Be ready to share, the join line and the sign-off; Copy link copies that post above the link. Teachers can't edit it (no adult free text reaches students); the wording lives in the registry (`docs/share-copy-standard.md`).
- What students see: the **From your teacher** row (first on Home), each card marked with its due date, or "Just for you" for an extra, or "Assigned". A student who joins later sees all of the whole class's work at once.

## Reply to a customer

Good question! There are two kinds of assignments, and a student sees both together:

- "Whole class" goes to everyone in your class, including anyone who joins later.
- "Choose students" goes only to the students you pick, on top of the whole class's work.

So if Carlos sees something and Ana doesn't, it was most likely assigned to chosen students, and Carlos was picked. To check, open that item on your dashboard: the button says who it's assigned to. Press "Edit" there to add Ana (or switch it to the whole class).

If it was assigned to the whole class, check that Ana has joined your class with your class code (your Class tab, then Students, lists everyone who has). If she played before joining, or on another device, her work may be on that device until she saves it.

## What's actually happening

Whole-class work is the class doc, `classrooms/{code}`: `assignedModules`, `assignedGames`, `assignedSims`, plus the optional `assignedDue` map (item id → `YYYY-MM-DD`). Chosen students' work is one `classroom_assignments` doc per student (`uid`, `classroomCode`, modules/games/sims and its own `due` map). Writes are `setItemAssignment()` in `teacher.js`: whole class adds the item to the class field and removes it from every student's extras; chosen students take it off the class field and put it in exactly those students' docs; removing clears both. The student's list is built by `loadAssignedItems()` in `public/js/classroom-join.js` (`effectiveAssignment()` merges the two; the due date is the student's own for an extra, else the class's) and drawn by `public/dashboard/showcase.js` as the From row. The Assign sheet is `public/dashboard/showcase-teacher.js`; every write goes through `window.agTeacher.assign()` in `public/mission-control/teacher.js`. Help success signal: `content_assigned`.
