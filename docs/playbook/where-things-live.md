---
id: where-things-live
title: Where everything lives (the map)
type: how
summary: Every hub, tool and page, in one place.
verified: 2026-11-29
help:
draft: false
public: false
---

## In plain English

Students start on their dashboard. Teachers sign in and run classes from Mission Control, which is the teacher part of the same dashboard's left menu. Content lives in hubs: the Lab Packs, games, simulations and the Spanish stories.

## Steps

- Student dashboard (/dashboard/): where students land, join a class, find assigned work and save progress.
- Mission Control (/mission-control/ to sign in, then the dashboard's left menu): **Class overview**, **Students**, **Reports**, **Teacher guides**, Pro.
- Lab Packs: Digital Decisions (/jsh/digital-decisions-lab/), Real World Ready (/jsh/real-world-ready-lab/) and Room to Think (/jsh/room-to-think-lab/). Each leads to a Challenge.
- /simulations/: the simulations hub.
- /espanol/: the Spanish stories, labeled by ACTFL level (Novato, Intermedio).
- /join/: join a class with a code.
- /help/: teacher and student help articles and tours.
- /how-i-build/: how we build with AI and human review.
- /privacy.html and /terms.html: the legal pages. A plain-English /policies/ page is coming.
- TPT store (teacherspayteachers.com/store/the-allgood-academy): facilitator guides one at a time.

## Reply to a customer

Here's a quick map:
- Students: allgoodacademy.com/dashboard (join a class, find assignments, save progress)
- Joining a class: allgoodacademy.com/join
- Teachers: sign in with "Teacher sign in" at the top of the site, then use Class overview, Students and Reports in the left menu
- Lessons: Lab Packs, Games, Simulations, and our Spanish stories at allgoodacademy.com/espanol
- Help: allgoodacademy.com/help

## What's actually happening

The public pages share one nav (`nav/nav.js`, generated into each page by `npm run build:nav`). The module list everything reads is `public/data/modules-registry.json`. A teacher with a class who opens `/mission-control/` is sent to `/dashboard/#class`. A new hub isn't done until it's added here.
