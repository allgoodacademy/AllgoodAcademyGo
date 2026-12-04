---
id: where-things-live
title: Where everything lives (the map)
type: how
summary: Every hub, tool and page, in one place.
verified: 2026-12-01
help:
draft: false
public: false
---

## In plain English

Students start on their dashboard, which is allgoodacademy.com itself. A new device first sees a welcome screen: **I'm a student** or **I'm a teacher** (a teacher who picks it gets a Teacher preview until they sign in). The homepage that explains Allgood Academy is at /home/. Teachers sign in and run classes from Mission Control, which is the teacher part of the same dashboard's left menu. Content lives in hubs: the Lab Packs, games, simulations and the Spanish stories.

## Steps

- Student dashboard (/, the site root; old /dashboard/ links redirect there): where students land, join a class, find assigned work and save progress.
- /home/: the homepage (what Allgood Academy is, the founder story), linked as **About Allgood Academy** in the footer.
- Mission Control (/mission-control/ to sign in, then the dashboard's left menu): **Class overview**, **Students**, **Reports**, **Teacher guides**, Pro.
- /jsh/: Jodi's Schoolhouse Labs, the landing page for all three Lab Packs (the **Labs** link at the top of the site).
- Lab Packs: Digital Decisions (/jsh/digital-decisions-lab/), Real World Ready (/jsh/real-world-ready-lab/) and Room to Think (/jsh/room-to-think-lab/). Each leads to a Challenge.
- /simulations/: the simulations hub.
- /espanol/: the Spanish stories, labeled by ACTFL level (Novato, Intermedio).
- /join/: join a class with a code.
- /help/: teacher and student help articles and tours.
- /how-i-build/: articles on how we build, including AI and human review (the **Articles** link at the top of the site).
- /privacy.html and /terms.html: the legal pages. A plain-English /policies/ page is coming.
- TPT store (teacherspayteachers.com/store/the-allgood-academy): facilitator guides one at a time.

## Reply to a customer

Here's a quick map:
- Students: allgoodacademy.com (join a class, find assignments, save progress)
- Joining a class: allgoodacademy.com/join
- Teachers: sign in with "Teacher sign in" at the top of the site, then use Class overview, Students and Reports in the left menu
- Lessons: Lab Packs at allgoodacademy.com/jsh, Games, Simulations, and our Spanish stories at allgoodacademy.com/espanol
- Help: allgoodacademy.com/help

## What's actually happening

The public pages share one nav (`nav/nav.js`: Labs, Español, Games, Simulations, For teachers, Articles, then Teacher sign in and the button) and one footer (`nav/footer.js`, where About and Contact live), both generated into each page by `npm run build:nav`. The module list everything reads is `public/data/modules-registry.json`. A teacher with a class who opens `/mission-control/` is sent to `/#class`. `firebase.json` serves `public/dashboard/index.html` at `/` and redirects `/dashboard/` there (302 for now); the welcome screen shows only on a device with no `ag_role` and no `ag_account`. A new hub isn't done until it's added here.
