---
id: whats-next-card
title: The What's next card (one suggested lesson after first results)
type: how
summary: After a teacher's first results, one suggested lesson with Assign, a why line, See other options and Not now; four rules, in order.
verified: 2026-12-23
help: assign-whole-class
draft: false
public: false
---

## In plain English

Once a teacher has seen her first results and nothing she assigned is still underway, the top of Home shows one suggested lesson: "What's next", its name, one line saying why it was picked, and **Assign to** her class, **See other options** and **Not now**. Assign opens the usual Assign sheet with that lesson and **Whole class** picked. A teacher back after 14 or more days sees the same card as "Pick up where you left off". The goal is the second assignment: teachers who assign again within 14 days of their first results.

## Steps

- The card tries four rules in order; the first that finds a lesson wins, and the why line names it.
- Rule 0: a Lab (or Challenge) that teaches one of the class's focus skills and isn't assigned to this class yet (the skills she picked on the focus sheet, AA-134), by its teacher name, as on the "<class> is working on" strip: "Teaches Know who can see it, one of your focus skills". A Lab before a Challenge (a Challenge covers its whole pack's skills), then the one teaching the most of her focus skills. No focus skills, or every lesson that teaches them already assigned: rule 1.
- Rule 1, otherwise: **Next in the same Lab Pack**, in the pack's order, the Challenge last ("Next in Digital Decisions").
- Rule 2, otherwise: **a lesson that builds the skill her class did worst on** (the skill catalog; only once enough students have answered): "Builds Spot a scam, where your class scored lowest".
- Rule 3, otherwise: **the lesson most other teachers assign** that she hasn't: "Most teachers assign this next".

- It never suggests something already assigned to her class, hidden or retired.
- "Underway" means fewer than 3 in 4 of the students it reaches have finished it. Once she assigns the suggestion, the card goes away until that lesson is mostly done.
- **Not now** hides it until the next visit. It never shows to students or in **See it as a student**.
- Once, under the buttons, it also asks "Know another teacher who'd like this?" with **Copy a message to send** and its own **Not now** (AA-186; see "Invite a colleague"). It never comes back after the visit it first shows on.

## Reply to a customer

That card at the top of your Home suggests one next lesson once your first results are in, and says why it picked it: usually the next lesson in the same pack. Press "Assign to" your class to give it to everyone, "See other options" to browse the Labs, or "Not now" to hide it for today.

## What's actually happening

Which lesson is `whatsNext()` in `public/mission-control/derive.js` (also copied to `functions/shared/mc-derive.mjs`); when the card shows is `nxCard()` in `public/dashboard/nextstep-core.js`; the card itself is `public/dashboard/nextstep.js`, in the Next step card's place. Rule 0 reads the class's `agTeacher.focus.skills` and the registry's step skill tags (`items[].skills`, the same ones the focus sheet uses). Rule 2 reads `window.agTeacher.weakSkills()` (the Skills card's numbers). Rule 3 reads `/data/assign-ranking.json`, written on each production deploy by `scripts/ci/build-assign-ranking.mjs`: lesson ids only, each assigned by at least 3 real teachers (test accounts left out); the repo's copy is empty, so on staging and previews rule 3 never picks. Each show / Assign / See other options / Not now is a `t_action` `nx_card { event, rule, itemId }` on the teacher stream; Insider → Help shows the "What's next card" funnel beside the Next step card's (press "Count What's next" there).
