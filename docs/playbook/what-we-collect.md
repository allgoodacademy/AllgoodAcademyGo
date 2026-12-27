---
id: what-we-collect
title: What we collect about students, and why
type: how
summary: Anonymous by default. A first name or nickname at most under 13.
verified: 2026-12-24
help: privacy
draft: false
public: false
---

## In plain English

Each browser gets a random ID with no name attached. A lesson records nothing about the student until they tap, type or make a choice. Then we keep how long they spent, how far they got, the choices they made, a skill they pick as a goal (their teacher can see it), a math question they flag as wrong, and their device type, so we can see what's working and teachers can see their class. Google Analytics never loads on a lesson, game, simulation or story, or on a student's dashboard. It does load on our public pages, and anyone can turn it off at allgoodacademy.com/privacy.html#cookies. A parent can also turn off activity tracking at allgoodacademy.com/privacy.html#activity (see "A parent says no to activity tracking"). Under 13, the most we ever keep is a first name or nickname they choose.

## Reply to a customer

Happy to explain! Students don't create accounts. Each browser gets a random ID with no name attached. We record learning activity (time on a lesson, how far they got, the choices they made, a skill they pick as a goal) so we can improve the lessons and so you can see your class's progress. If a student joins your class or saves their progress, we keep only the first name or nickname they choose (Google sign-in is only offered to students 13 and up). We don't show ads, and student data is never sold or shared. Google Analytics doesn't run on lessons or on a student's dashboard. It counts visits on our public pages, and anyone can turn it off: allgoodacademy.com/privacy.html#cookies

## What's actually happening

`public/js/telemetry.js` writes `sessions/{id}` (module, time, furthest step, completion, device) and `events/{id}` (opens, steps, choices) once the student first interacts. A student's answer to a second question (Try it again) is one record, `users/{uid}/second_tries/{question id}`: the skill, the lesson, which choice, right or not, and when. A cookie-free page-view counter (`pageviews_daily`, no uid) still counts each page load. The How I build articles add anonymous per-article counters (`article_daily`: reads, 👍/👎 and the optional reasons, Try it in class clicks; no uid, no text), and a teacher account created after reading one is marked `signupSource: "article:<slug>"` once (or `"invite:<lesson id>"` if they came by another teacher's invite link: the lesson, never who sent it). The flag in Math with Jodi (AA-227) sends one event: which question, its number, one of four reasons, and the number or choice on the screen. There is nothing to type, so it holds no name and no words. A student's goal (AA-206) is `users/{uid}.skillGoal { skill, at }`: a skill id from our list and a date, never typed words, deleted with their record; nothing is written with activity tracking off. Assigning stores no student data beyond who it's for: whole-class work is the class doc's `assignedModules` / `assignedGames` / `assignedSims` with an optional `assignedDue` map (item id → date), and work for chosen students is one `classroom_assignments` doc per student with its own `due` map. The gradebook CSV a teacher downloads from a report has only what the report shows: Student (the chosen name), Activity, Finished, How far, Before (Embarque), After (Aduana), Minutes, Fast finish. Never anything a student typed. The dashboard loads GA (`G-EN4M7T3BLQ`) only for signed-in teachers; the marketing pages and Mission Control use a separate property. All of it goes through `public/js/visit-counts.js` (AA-190), which loads nothing after "Turn off visit counts" or with Global Privacy Control. Students 13+ who save with Google give Google their name and email. Retention: see the retention policy. Insider's user counts are browsers, not people.
