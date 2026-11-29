---
id: pol-retention
title: "Policy: how long we keep student data"
type: policy
summary: Records unused for 2 years are deleted, once a year, by hand.
verified: 2026-11-29
help:
draft: false
public: true
---

## In plain English

Once a year, we delete student records that haven't been used in the past 2 years. William runs the cleanup by hand; nothing is deleted automatically on a timer. Anyone can ask us to delete a student's data sooner.

## Reply to a customer

Once a year, we delete student records that haven't been used in the past two years. You can ask us to delete a student's data sooner at any time, and we'll confirm when it's done.

## What's actually happening

Owner: William. The yearly run is the "Yearly student-data cleanup" GitHub Action (`retention-cleanup.yml`, manual, 730 days of inactivity), after reading the weekly dry-run report. Source of truth: `public/privacy.html`. Log each cleanup in the Decisions & Context Log. Note: Mission Control's consent text says data is kept "while the account is active", which doesn't match yet.
