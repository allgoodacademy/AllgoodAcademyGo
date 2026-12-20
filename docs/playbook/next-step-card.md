---
id: next-step-card
title: The Next step card (a new teacher's first four steps)
type: how
summary: The card at the top of a teacher's Home: try a lesson, make a class, share the code, assign one, see results.
verified: 2026-12-19
help: teacher-tour
draft: false
public: false
---

## In plain English

A new teacher sees one card at the top of Home, one step at a time ("Next step · 2 of 4"), with **Show me** and **Not now**. **Show me** rings the real button and puts its words right beside it. The four steps, and what marks each one done:

1. **See what your students get** (teacher preview): done when they press **Try it** or **See it as a student**.
2. **Make your free class** (teacher preview): **Show me** points at **Make my free class**. Once signed in, step 2 is **Get your students in**: done when a student joins, or when they open **Show the code on screen**.
3. **Give them one lesson**: done once anything is assigned. Whole class works even before anyone has joined.
4. **Waiting on your students** until a student starts something assigned, then **See your first results**: done when they open **Reports**.

Then the card says "You're all set." with **Hide this**, unless it has a lesson to suggest: then the What's next card takes its place (see "The What's next card").

## Steps

- **Not now** hides the card until the next visit (a page reload). **Hide this** (on the last card) hides it for good on that device.
- Teachers who were here before the card (Reports already opened, or a student result from a week or more ago) never see it.
- It never shows to students, or in a teacher's **See it as a student** view.
- The Welcome tour no longer starts by itself after "I'm a teacher". It is still in Help.

## Reply to a customer

That card at the top of your Home is a short checklist for getting started: try a lesson, make your class, get your students in with the code, give them one lesson, and see their first results. Press "Show me" on any step and it points at the exact button. If you don't need it, press "Not now", and once you're done it says "You're all set" with a button to hide it.

## What's actually happening

The card is `public/dashboard/nextstep.js`; which step shows is `public/dashboard/nextstep-core.js` (no DOM, unit-tested in `tests/next-step.test.mjs`). The pointer is `public/help/pointer.js`, reached through `window.AgHelp.point`. The card remembers its progress in one localStorage key, `aa_ns_v1` (device-only, never sent), and reads everything else from `window.agTeacher` (students, what's assigned, `progress(id).started`, `firstResultAt()`). Each step's show / Show me / done / Not now is an `ns_step` event on Help's stream, teachers only; Insider → Help shows the "Next step card" funnel.
