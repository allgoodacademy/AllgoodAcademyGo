---
id: pol-billing
title: "Policy: Pro billing and refunds"
type: policy
summary: 30-day refund on the first payment, cancel any time. The one place prices live.
verified: 2026-12-19
help: pro
draft: false
public: true
anchor: pro-billing
---

## In plain English

Pro is $49 a year or $7.17 a month. Try it for 30 days, and if it isn't right, we refund the first payment in full, no questions asked (once per teacher). Cancel any time and Pro runs to the end of the paid month or year. If a yearly plan renews and the teacher hasn't used Pro since, we refund it within 30 days of the renewal. Otherwise no refunds, but write to us anyway and we'll always look.

## Reply to a customer

Of course. Thanks for giving Pro a try. I've refunded your payment in full, and you'll see it on your card in 5–10 business days. Your classes and your students' work stay just as they are on the free plan. If you ever want Pro back, it's one click in Mission Control.

## What's actually happening

Refunds are issued in Stripe. Before refunding, check (1) it's within 30 days of the first payment and the teacher hasn't been refunded before, or (2) it's within 30 days of a yearly renewal and Pro hasn't been used since. Never use students' activity to decide a refund. Set the teacher's plan back to free after refunding (unless automatic billing already does). The public version is /policies/#pro-billing; `tests/policies.test.mjs` holds its prices to `public/mission-control/plan-config.js`.
