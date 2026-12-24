---
id: deletion-request
title: How to handle a data deletion request (a student, a class, messages)
type: how
summary: A student from People, a class from People → Classes, messages from Ops → Inbox. No undo.
verified: 2026-12-24
help:
draft: false
public: false
---

## In plain English

If a parent, teacher or student asks us to delete data, find it in Insider and delete it there. Every delete shows a preview first, asks you to type a confirmation, and can't be undone, so check the match before you confirm. If you can't find the person, say so honestly and ask for one more detail. A hand deletion also takes that student out of Insider's All-time totals (see "How the monthly cleanup works").

## Steps

1. A student: open **People**, search by the name, email, uid or class code they gave you (save codes are never stored, so they can't be searched). Choose the name to open their drawer and check the match. Then tick them and press **Delete…** (or **Delete** in the drawer). Read the preview, type the confirmation and press **Delete for good**.
2. If the request has to wait (you need one more detail), tick them and use More actions → **Log a deletion request**. Today's **Needs you** counts it down until it's answered.
3. A whole class: in **People**, filter to **Classes**, tick the one class and press **Delete class…**. Tick **Also delete these students' data** only if the teacher or school asked for the students' data to go too. The same tool is in **Ops** → **Tools** → **Delete a class**.
4. A teacher can delete their own class themselves in Mission Control (the class pill, **Delete this class**). That removes the class, its roster, rubric marks and class reports; their students keep their own accounts and work. They can delete any class, even their only one, and make a new one right away. If it was their free class and they have others, one of those becomes the free class.
5. Removing isn't deleting. A teacher can take one student off their class themselves (**Class** → **Students**, the ⋯ on the row, **Remove from class**). That deletes no work and no account: the student only leaves that class's list and reports. If a teacher or parent asks for the student's *data* to be deleted, removing them doesn't do it: use step 1.
6. A parent who only wants us to stop recording, and keep the child's work: that isn't a deletion. Use "A parent says no to activity tracking".
7. Messages: **Ops** → **Inbox**, tick the messages and press **Delete…** (at most 100 at a time).
8. Reply to let them know it's done, and note the date in the Decisions & Context Log (no student details).

## Reply to a customer

Thanks for reaching out. We've deleted all data connected to that account, including progress, scores, activity records and messages. This can't be reversed. If the student uses Allgood Academy again, they'll start fresh.

## What's actually happening

A student or teacher: `adminDeleteUsers` (`functions/admin-users.js`) deletes the sign-in, every subcollection under `users/{uid}`, their messages, course feedback, telemetry sessions and events, class memberships and assignments, the teacher's rubric taps on them, plan records, a teacher's `teacher_notices`, the contacts logged about them (`teacher_contacts`) and their `weekly_report_log`, and the profile. It keeps classes a teacher owns and refuses admin accounts. A class from Insider: `adminDeleteClass`. A teacher's own Delete class: `teacherDeleteClass` (AA-75; never deletes students). A teacher's Remove from class: `teacherRemoveStudent` (AA-187; that class's membership, extras and rubric marks only). Messages: `adminUpdateMessages`. Every call, preview or real, is in **Ops** → **Audit log**. Full runbook: `docs/data-deletion.md`. Anonymous visitors with no name or class usually can't be matched to a request.
