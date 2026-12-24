---
id: pol-retention
title: "Policy: how long we keep student data"
type: policy
summary: Records unused for 2 years are deleted automatically each month; anonymous totals are kept.
verified: 2026-12-19
help:
draft: false
public: true
anchor: student-data
---

## In plain English

Each month, we automatically delete student records that haven't been used in the past 2 years. Before a record goes, it is added to anonymous totals (counts only) that can't be traced back to any student. Anyone can ask us to delete a student's data sooner.

## Reply to a customer

Each month, we automatically delete student records that haven't been used in the past two years. We keep only anonymous totals afterwards. You can ask us to delete a student's data sooner at any time, and we'll confirm when it's done.

## What's actually happening

Owner: William. The monthly run is the `retentionMonthly` Cloud Function (`functions/retention.js`, the 1st of each month, 730 days with no learning action). William switched it from Preview (deletes nothing, emails the count) to Delete on 2026-12-19; the switch is in Insider → Ops → Data health. Each run is in the audit log. Source of truth: `public/privacy.html`. The same sentence is in Help (/help/#a/student-data) and in Mission Control's consent text (`public/mission-control/index.html`); `tests/policies.test.mjs` fails if the three stop agreeing.
