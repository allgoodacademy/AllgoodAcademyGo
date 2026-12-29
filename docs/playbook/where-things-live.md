---
id: where-things-live
title: Where everything lives (the map)
type: how
summary: Every hub, tool and page, in one place, including the dashboard's tabs and menus.
verified: 2026-12-19
help:
draft: false
public: false
---

## In plain English

Students start on their dashboard, which is allgoodacademy.com itself. A new device first sees a welcome screen: **I'm a student** or **I'm a teacher** (a teacher who picks it gets a Teacher preview until they sign in). The dashboard has tabs across the top (on a phone, along the bottom): **Home**, **Labs**, **Games**, **Simulations** and **Español**, plus **Class** for teachers. Mission Control (the teacher dashboard: the **Class** tab and the class pill at the top right) is where teachers run their classes. The page that explains Allgood Academy is /about/.

## Steps

- Student dashboard (/, the site root; old /dashboard/ links redirect there): Home's first row, **From your teacher**, is assigned work. The big picture at the top is the Allgood Academy world (AA-300): **Step into the world** opens the map, the second button is the lesson they're in the middle of (or a first one to try), and **People you'll meet** is a row of short true stories. The row sits under the teacher's work, or first when there is none. The stories have no score, and what a student picks in one is never recorded. Teachers open the same world from the bottom of their own Home. The student's initial at the top right opens their menu: **My profile**, **My badges** (skill badges and milestone badges, one page), **Save my progress**, **Join a class**, **Help** and **Sign out on this device**.
- Teacher dashboard: the same tabs, plus **Class**, which is Mission Control: **Overview** (with **Assign several**), **Students** and **Reports**. **For teachers** has every guide, playbook and lesson plan, the standards, and what's new. The class pill at the top right switches classes and holds the code (**Copy**, **Show the code on screen**, **New class**, **Rename this class**, **Delete this class**). The teacher's avatar menu has **Teaching guides** (the same page), **Plan & billing** and **Sign out on this device**. Assigning starts from any item's page: **Assign…**.
- Top bar, everyone: the **?** button opens "Help on this page" (articles for the tab you're on, search, Show me tours). Teachers also get the speech-bubble button, Comms: messages from us, and **Write to the team**. Students don't have it.
- Tours pause when you step away and resume when you come back. A teacher who taps **See it as a student** during the welcome tour is told to tap **Back to teacher view** to finish it, and the tour carries on from the same step. In the Assign sheet, the tour's card sits inside the sheet.
- /mission-control/: teacher sign-in and first-class setup, then it sends the teacher to the dashboard's Class tab.
- /about/: what Allgood Academy is and who makes it, linked as **About Allgood Academy** at the bottom of the dashboard and **About** in the footer of the other pages. The old homepage, /home/, is retired: its address opens the dashboard.
- /jsh/, /educational-games/ and /simulations/: the dashboard, open on **Labs**, **Games** or **Simulations**. Each kind has this one page; the old separate pages are gone, and every old link still works. Someone signed out sees **For teachers** and **Teacher sign in** there; a student never does.
- Lab Packs: Digital Decisions (/jsh/digital-decisions-lab/), Real World Ready (/jsh/real-world-ready-lab/), Room to Think (/jsh/room-to-think-lab/) and AI Decisions (/jsh/ai-decisions-lab/). Each leads to a Challenge.
- /espanol/: the Spanish stories, labeled by ACTFL level (Novato, Intermedio).
- /join/: join a class with a code.
- /help/: teacher and student help articles and tours.
- /how-i-build/: articles on how we build (the **Articles** link at the top of the site).
- /privacy.html and /terms.html: the legal pages. The plain-English version is **Policies and privacy** in Help, /help/#policies.
- /for-schools/: one page for principals and IT (what it is, cost, student data, web addresses to allow).
- TPT store (teacherspayteachers.com/store/the-allgood-academy): facilitator guides one at a time.

## Reply to a customer

Here's a quick map:
- Students: allgoodacademy.com (join a class, find assignments, save progress). Their menu is under their initial at the top right.
- Joining a class: allgoodacademy.com/join
- Teachers: sign in with "Teacher sign in" at the top of the site. Mission Control, your teacher dashboard, is the Class tab (Overview, Students, Reports) and your class pill at the top right, where your class code is. Lesson plans and guides are under For teachers, in the bar at the top.
- Lessons: Labs, Games, Simulations and Español, the tabs across the top of the dashboard (Lab Packs are also at allgoodacademy.com/jsh, and our Spanish stories at allgoodacademy.com/espanol)
- Help: the ? at the top of the dashboard, or allgoodacademy.com/help

## What's actually happening

The dashboard is the Showcase: `public/dashboard/index.html` (data, save, class, sign-out) drawn by `public/dashboard/showcase.js`, with the teacher face in `showcase-teacher.js` and Mission Control's Class tab mounted by `public/mission-control/teacher.js` into `#sc-class-host`. The old tablet-and-rail dashboard and its `?showcase=0` opt-out were deleted in SC4 (AA-61, 2026-12-09). The ? button is `#sc-help`, which opens `public/help/help.js`'s panel. The public pages share one nav (`nav/nav.js`: Labs, Español, Games, Simulations, For teachers, Articles, then Teacher sign in and the button) and one footer (`nav/footer.js`, where About and Contact live), both generated into each page by `npm run build:nav`. The module list everything reads is `public/data/modules-registry.json`. A teacher with a class who opens `/mission-control/` is sent to `/#class`. `firebase.json` serves `public/dashboard/index.html` at `/` and redirects `/dashboard/` there (302 for now); the welcome screen shows only on a device with no `ag_role` and no `ag_account`. A new hub isn't done until it's added here.
