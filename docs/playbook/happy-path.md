---
id: happy-path
title: The happy path and the teacher check-in survey
type: insider
summary: How the check-in picks its one question, and what each Happy path stage counts.
verified: 2026-12-19
help: teacher-checkin
draft: false
public: false
---

## In plain English

The happy path is the road a teacher or student takes from first visit to making Allgood Academy part of their week. Insider's **Happy path** page shows it as two funnels, five stages each, so you can see the one stage where people stop. Teachers also tell us how a module went, but we ask them one quick question at a time, never more than once a week, so the card stays welcome. Don't decide anything on a stage that has fewer than 10 people.

## Steps

1. Open **Growth** → **Happy path**. The range picker at the top chooses whose first stage falls in the range.
2. Each stage shows how many reached it and every stage before, the % of the stage before, and the median time from the stage it follows.
3. For check-ins, open **Ops** → **Data health**: "Teacher check-ins: shown N, answered M" turns amber when fewer than 30% are answered once 10 have been shown.

The survey standard (which one question a check-in asks):

| Row | Asks | Answers | When |
|---|---|---|---|
| Level | How was the level for your class? | Too hard · About right · Too easy | A teacher's first check-in ever |
| Again? | Would you assign another one? | I'd assign it again · Maybe · No | Every check-in after the first |
| Time | How was the length? | Too long · About right · Too short | Only once the module has 5 or more Again? answers from teachers, then every 3rd check-in |

Never more than one check-in per teacher a week, across all her classes. Two "Not now" in a row and she isn't asked again until she assigns something new. The note is optional and asks for no student names.

What each stage counts:

| Funnel | Stage | Counts |
|---|---|---|
| Teachers | Try it | Played a lesson as a teacher |
| Teachers | Get them in | Has a class with at least one student |
| Teachers | First results | A student in her class finished something (median days from sign-up) |
| Teachers | Second assignment | Assigned another module within 14 days of first results |
| Teachers | Part of how I teach | Past stage 4 and active in the last 30 days |
| Students | Get in | Started a lesson |
| Students | First finish | Finished one (median minutes from starting) |
| Students | Keep my progress | Saved with a code or Google |
| Students | Come back | A second finish in another visit within 14 days |
| Students | Own my growth | Started a lesson nobody assigned them |

## What's actually happening

The check-in's row is chosen by `rowFor()` and paced by `pace()` and `cardFor()` in `public/mission-control/checkin.js`, from `checkinLog` and `assignedNewAt` on each of the teacher's `classrooms/{code}` documents; the module's Again? count comes from `class_summary/{code}.checkinAgain` (written by the rollup, counts only). A `teacher_checkins` document carries exactly one of `time`, `level` and `again` (`firestore.rules` #7c). Mission Control records `checkin_shown`, `checkin_answered` and `checkin_dismissed` as `t_action` events with `row` and `moduleId`. The funnels are defined in `public/js/metrics.js` (`TEACHER_PATH`, `STUDENT_PATH`, `teacherPath`, `studentPath`, `pathDays`, `pathFold`; copied to `functions/shared/`), computed by `happyPath()` in `functions/rollups.js` into `insider_summary/path` (and `test_path`) as JSON strings per day, and checked by `check-invariants` [path]: no stage counts more than the one before. Second assignment reads `content_assigned`, recorded since 2026-12-18, so earlier teachers can't reach it. Definitions: `docs/data-dictionary.md` §10.
