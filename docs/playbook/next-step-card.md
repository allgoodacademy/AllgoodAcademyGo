---
id: next-step-card
title: The Next step card (a new teacher's first four steps)
type: how
summary: The card at the top of a teacher's Home: try a lesson, make a class, share the code, assign one, see results.
verified: 2026-12-23
help: teacher-tour
draft: false
public: false
---

## In plain English

A new teacher sees one card at the top of Home, one step at a time ("Next step · 2 of 4"), with **Show me** and **Not now**. **Show me** rings the real button and puts its words right beside it. The four steps, and what marks each one done:

1. **See what your students get** (teacher preview): "Try the first few minutes of a lesson the way a student would." Done when they press **Try it** or **See it as a student**. Until then **Try it** is the main (white) button on the lesson at the top of Home; after that, **Assign to a class** is. That lesson is The Dig or Start It, Plan It, Finish It: each device gets one and keeps it (AA-174).
2. **Make your free class** (teacher preview): **Show me** points at **Make my free class**. Once signed in, step 2 is **Get your students in**: done when a student joins, or when they open **Show the code on screen**.
3. **What should they work on?** with **Pick skills** (AA-134): it opens a sheet where they pick up to 3 skills (or a topic, or "Not sure yet"), and it suggests the Lab that teaches them. Once saved, the step reads **Give them one lesson** ("You picked what they'll work on. <Lab> teaches it best.") with **See the lesson**, which opens those suggestions with the real **Assign** button. Done once anything is assigned. Whole class works even before anyone has joined.
4. **Waiting on your students** until a student starts something assigned, then **See your first results**: done when they open **Reports**.

Then the card says "You're all set." with **Hide this**, unless it has a lesson to suggest: then the What's next card takes its place (see "The What's next card").

## Steps

- **Not now** hides the card until the next visit (a page reload). **Hide this** (on the last card) hides it for good on that device.
- Teachers who were here before the card (Reports already opened, or a student result from a week or more ago) never see it.
- It never shows to students, or in a teacher's **See it as a student** view.
- The Welcome tour no longer starts by itself after "I'm a teacher". It is still in Help.
- What they pick shows on their Home as "<class> is working on", and their students see "<Teacher> wants you to work on" at the top of **Up next**, the first row on their Home. A teacher who skipped it gets one Comms message, "What is <class> working on this term?" (at most one ask a week, shared with the check-in; two "Not now"s stop it until they assign something new). See the Help article "Tell us what your class is working on".

## Reply to a customer

That card at the top of your Home is a short checklist for getting started: try a lesson, make your class, get your students in with the code, pick what they should work on (we suggest the lesson that teaches it), and see their first results. Press "Show me" on any step and it points at the exact button. If you don't need it, press "Not now", and once you're done it says "You're all set" with a button to hide it.

## What's actually happening

The card is `public/dashboard/nextstep.js`; which step shows is `public/dashboard/nextstep-core.js` (no DOM, unit-tested in `tests/next-step.test.mjs`). The pointer is `public/help/pointer.js`, reached through `window.AgHelp.point`. The card remembers its progress in one localStorage key, `aa_ns_v1` (device-only, never sent), and reads everything else from `window.agTeacher` (students, what's assigned, `progress(id).started`, `firstResultAt()`). Each step's show / Show me / done / Not now is an `ns_step` event on Help's stream, teachers only; Insider → Help shows the "Next step card" funnel. Step 3's sheet is `public/dashboard/focus.js` (rules in `focus-core.js`); what's picked is saved on the class (`classrooms/{code}.focus`, ids only) and the optional class type on the teacher's profile (`users/{uid}.teaching`).
