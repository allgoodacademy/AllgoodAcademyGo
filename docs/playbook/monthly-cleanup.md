---
id: monthly-cleanup
title: How the monthly cleanup works (and what "All time" means)
type: insider
summary: On the 1st of each month, records unused for 2 years are found; Preview only counts them, Delete removes them.
verified: 2026-12-09
help:
draft: false
public: false
---

## In plain English

On the 1st of every month, Allgood Academy looks for student records with no learning action for 2 years. It starts in **Preview**: nothing is deleted, and you get an email saying how many would go. When you switch it to **Delete**, those records are removed, but first each one is added to anonymous totals (counts only, never a name or anything typed). Those totals are what **All time** shows, so Insider's history doesn't shrink when old records go. A deletion you do by hand (a request from a parent or teacher) is not added to the totals, so it lowers All time by that student. That's on purpose: someone who asks to be deleted leaves no count behind.

## Steps

1. Open **Ops** → **Data health** and find the **Retention** card. It shows the mode, the last run, and how many records it removed (or would remove).
2. Once, before the first real run: press **Preview the backfill**, read the counts, then **Write the backfill**. This fills the all-time totals from everything stored today. Running it again gives the same totals.
3. To start deleting, press **Delete** and type the confirmation. To stop, press **Preview**. The switch takes effect at the next run.
4. To see the kept totals: **Today**, then **All time**; or Learning's range picker, **All time**.
5. Teachers, admins and test accounts are never touched. What you logged in a teacher's **Contact history** goes 2 years after the contact.

## What's actually happening

`retentionMonthly` (`functions/retention.js`) runs at 07:40 UTC on the 1st. It expires a student whose last learning action (`metrics.js` `lastActionMs`) is more than 730 days old, or who never had one and whose account is that old. Before deleting (through the same `purgeUser` as a hand deletion) it adds them to `insider_alltime/folded`; `insider_alltime/live` is the same totals over what is still stored, and All time shows folded + live. The mode is `config/retention.mode` (`preview` by default). Each run writes one audit row and emails a counts-only summary to learning@. **Ops** → **Tools** → **Inactive student accounts** runs the same sweep by hand. Mastery, median time and drop-off aren't kept after deletion. Runbook: `docs/data-deletion.md` §0.
