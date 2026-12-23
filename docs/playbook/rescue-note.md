---
id: rescue-note
title: Why did a teacher get a note about an empty class?
type: how
summary: One short note, by email and in Comms, when a new class has had no students for three school days.
verified: 2026-12-23
help: first-5-minutes
draft: false
public: false
---

## In plain English

When a teacher makes a class and nobody joins for three school days, we send one short note with the class code and one next step: put the code on the screen. For Google Classroom teachers it also points to **Share to Google Classroom** on a lesson's page. It goes by email and as "A note from Allgood Academy" in Comms. Each class gets it once, ever, and a teacher gets one at most every 14 days. The first ones go out on January 5, 2027.

## Steps

- Who gets it: a real teacher whose class has no students and was made between three weekdays and 45 days ago. With several empty classes, the note is about the newest. Test accounts never get one, and neither does a class whose teacher removed the only student.
- When: Tuesday, Wednesday or Thursday at 7:30 AM New York time. A class made on Friday can get it from Wednesday. Weekends don't count; holidays do.
- Who is skipped: anyone we sent a Comms message in the last 7 days, and anyone who turned the notes off.
- To turn it off: the link at the bottom of the email, or **Class**, then **Send me a note when a new class has no students yet** under **Emails from us**. It turns off only these notes.
- What it did: Insider, **Growth**, then **Happy path**. The line under "Get them in" says how many went out and how many of those classes got a student within 14 days.

## Reply to a customer

That note goes out once when a new class has no students yet, in case the code got lost in the shuffle. Your class is fine, and nothing is due. When you're ready, open your class, press "Show the code on screen", and students go to allgoodacademy.com/join and type it in. If you'd rather not get these, open Class and untick "Send me a note when a new class has no students yet" under Emails from us.

## What's actually happening

`rescueNotes` in `functions/index.js` runs `functions/rescue-notes.js` (AA-182). `STARTS_ON` there is the first day it sends; before it, and in a dry run (Actions, "Rescue note dry run"), it only counts. It claims `rescue_notes/{code}` and `users/{uid}.rescueNoteAt` in one transaction before sending, so a second run can't send twice. The email is `rescueNoteEmail` in `functions/email-templates.js`; the Comms copy is `teacher_notices/rescue_{code}`. The off choice is `users/{uid}.helpNotes`, also set by the signed link (`weeklyReportOff` with `k=help`). The button's link is read by `public/js/code-link.js` and opens only a class the signed-in teacher owns; "Open a lesson" adds `lesson=the-dig` and opens that lesson's page in the dashboard with that class open; it logs `t_action` `rescue_open`. The counts are `path.rescue` in the rollup, so they change on Mondays and Thursdays or after Refresh now. Deleting a class removes its note from the counts.
