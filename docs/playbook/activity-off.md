---
id: activity-off
title: A parent says no to activity tracking
type: how
summary: Find the child in People, switch activity details off, confirm in writing. Progress stays.
verified: 2026-12-24
help: activity-off
draft: false
public: false
---

## In plain English

A parent can stop us recording what their child does, and the child keeps learning. If the child isn't in a class, the parent presses a button at allgoodacademy.com/privacy.html#activity on each browser they use. If the child is in a class, or the parent wants old records deleted, they email us and we do it in Insider. We delete the record of visits and answers. We keep the account, the nickname, the class, the saved place, scores and finished work.

## Steps

1. Find the child: open **People** and search for the nickname and the class code the parent gave you. Open the name and check the class and teacher match.
2. Never guess between two matches. If more than one row could be the child, ask the parent for one more detail, such as the teacher's name or a day the child used it.
3. In the child's account card, press **Switch activity details off**. Read what will be deleted, type the confirmation and press **Switch off and delete**. It can't be undone.
4. Reply to the parent in writing (below), and note the date in the Decisions & Context Log with no student details.
5. If the parent changes their mind, press **Switch activity details on**. New records start. Deleted ones don't come back.

## Reply to a customer

We've turned off activity tracking for your child on every device, and deleted the record we had of their visits and answers. Their lessons, saved place and finished work are still there. Skill badges, star ratings and thumbs stop while it's off. Your child's teacher assigned this through their school, so we may let the teacher know that activity details are off. We won't say who asked.

(Leave out the last two sentences if the child isn't in a class.)

## What's actually happening

`adminSetActivityOff` (`functions/admin-users.js`) sets `users/{uid}.activityOff`, then deletes the child's `sessions`, `events`, `launches`, ratings and thumbs (with any old comment) and each answer (`scenario_attempts`). `firestore.rules` refuse new ones from any device, and no browser can set or clear the flag. The teacher sees "Activity details are off" and never who asked or why; the child is never shown as Quiet or Needs support because of it. The audit log keeps counts and the uid only. The button on the privacy page sets a switch in that one browser and adds 1 to a daily count with no uid. If that child joins a class later, the choice stands and the teacher sees the same note. The class wording in the reply is our Security & Compliance lens, not legal advice: if a school or parent disputes it, bring it to William. To delete everything instead, use "How to handle a data deletion request".
