---
id: deletion-request
title: How to handle a data deletion request
type: how
summary: Find the UID in Users, delete it in Tools. It can't be undone.
verified: 2026-11-29
help:
draft: false
public: false
---

## In plain English

If a parent, teacher or student asks us to delete their data, find the person in Insider and use the deletion tool. It wipes everything tied to that ID and there's no undo, so double-check the match first. If you can't find them, say so honestly.

## Steps

1. Open **Users** and search by the name, email, uid or class code they gave you. (Save codes are never stored, so they can't be searched.)
2. Open their profile and copy the uid.
3. Go to **Tools**, find "Delete a user's data", paste the uid and press **Delete user's data**. Read the preview, type DELETE and press **Delete for good**.
4. If a teacher or a school asks for a whole class to go, use Tools → **Delete a class** instead (full steps in `docs/data-deletion.md`).
5. Reply to let them know it's done, and note the date in the Decisions & Context Log (no student details).

## Reply to a customer

Thanks for reaching out. We've deleted all data connected to that account, including progress, scores, activity records and messages. This can't be reversed. If the student uses Allgood Academy again, they'll start fresh.

## What's actually happening

The `adminDeleteUsers` function (`functions/admin-users.js`) deletes the sign-in, every subcollection under `users/{uid}` (module_progress, game_scores with scenario_attempts, launches, continuity_bank), their messages, course feedback, topic selections, telemetry sessions and events, class memberships and assignments, the teacher's rubric taps on them, recruit code, plan records and the profile. It keeps classes a teacher owns, and refuses admin accounts. Anonymous visitors with no name or class usually can't be matched to a request.
