---
id: free-vs-pro
title: What's free and what's Pro
type: how
summary: Learning is free forever. Pro adds classes, students shown, guides and a CSV.
verified: 2026-12-09
help: pro
draft: false
public: false
---

## In plain English

Everything students learn with is free, forever. That's a promise, not a promo. Free teachers get one class at a time (they can delete it and make a new one whenever they like), and Mission Control (the teacher dashboard: the **Class** tab and the class pill) shows its first 30 students (more can still join and play, and everyone's progress is saved). Pro is a plan for teachers that adds unlimited classes and students, every facilitator guide, and a CSV export of every choice. Teachers on the free plan can also buy guides one at a time on Teachers Pay Teachers.

## Reply to a customer

Great question! Every lesson, game, simulation and story is free for students, and always will be. Pro is an optional plan for teachers: unlimited classes and students in Mission Control, every facilitator guide, and a CSV of every choice your students made. You'll find the current price and a "Get Pro" button on the Pro panel: press your initial at the top right of your dashboard, then "Plan & billing".

## What's actually happening

Plan limits live in `public/mission-control/plan-config.js`; the Pro panel is in `teacher.js`, opened from **Plan & billing** in the teacher's avatar menu (`showcase-teacher.js`; for a Pro teacher it links to Stripe's billing portal instead). The plan keeps its name, Mission Control Pro. **Get Pro** opens a Stripe payment link prefilled with the teacher's email and uid, and `functions/stripe-webhook.js` turns Pro on by writing `teacher_plans/{uid}` (unmatched payments land in Insider's payments to match). Don't quote a price from here: prices and refund terms are in the billing policy entry, and the live price is on the Pro panel. Help success signal: `get_pro_click`.
