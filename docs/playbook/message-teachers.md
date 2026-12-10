---
id: message-teachers
title: How to message teachers (in the app, and by email)
type: insider
summary: Ops → Inbox → Message teachers…; email goes only to opted-in teachers, on Postmark's broadcast stream.
verified: 2026-12-09
help:
draft: false
public: false
---

## In plain English

You can send a note to every teacher, to one class's teacher, or to one teacher. It always shows in their Comms (the speech-bubble button) in the app. It goes by email only to teachers who opted in to product updates, and every email has an unsubscribe link. It can never reach a student. Nothing is sent until you've seen a preview with the counts.

## Steps

1. Open **Ops** → **Inbox** and press **Message teachers…**.
2. Choose who it goes to: all teachers (test accounts only if you tick them), one class's teacher, or one teacher. Write a subject and the message in plain text; the greeting, your name and the unsubscribe line are added for you.
3. Press **Preview (sends nothing)**. Read the counts (in-app notices, emails) and the sample.
4. Press **Edit** to change it, or the Send button (it names how many teachers) to send. Every send is in **Ops** → **Audit log** (the counts and subject, never the message).

## What's actually happening

The composer calls `adminMessageTeachers` (`functions/teacher-messages.js`, AA-75): it writes one `teacher_notices` doc per teacher (only that teacher can read it; any non-teacher is refused and audited) and emails teachers with `productUpdates.optedIn` through Postmark on the `broadcast` message stream (`functions/postmark.js` `BROADCAST`), with a signed one-click unsubscribe (`weeklyReportOff?k=updates`). Email needs that stream to exist on the Postmark server, `POSTMARK_SERVER_TOKEN`, and `EMAIL_LINK_KEY` (to sign the unsubscribe link). If any is missing, the in-app notices still go and the result says how many emails failed or were skipped, and why. There is no way to message students: Comms has no adult-to-student free text, on purpose.
