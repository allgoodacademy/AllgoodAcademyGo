---
id: help-signals
title: Reading Help data (and turning it into fixes)
type: insider
summary: Helped %, searches with no results, and the fix-or-write call.
verified: 2026-12-19
help:
draft: false
public: false
---

## In plain English

Help data is a design feedback loop. An article's Helped % is how often someone did the thing it explains within 10 minutes of reading it. A search that finds nothing, or an article with a low Helped %, usually means the screen is confusing. Before writing a new article, ask: could one label or button change make this article unnecessary? Help follows a ladder: fix the screen if you can; otherwise a short text article; if text isn't enough, a guided Show me tour. Never a video for a how-to.

## Steps

1. Open **Ops** → **Playbook**. The **Help signals** card lists the top teacher searches that found nothing, the count of student searches that found nothing, and the five lowest Helped % articles with at least 5 opens.
2. Mark each one **UI fix**, **Write help** or **Playbook**. The call is saved, so it shows on every computer you sign in to Insider from.
3. UI fixes go to the Chief of Staff's Next prompt. Articles get written text-first.

## What's actually happening

`help_success` fires when a dashboard `ag:track` event matches the job of an article or tour read within 10 minutes, in the same browser (`public/help/help.js`). The ? panel opens from the **?** button in the dashboard's top bar (`#sc-help`, for teachers and students; students also have **Help** in their avatar menu). Tour ids (`first5`, `group`, `save`) and article ids didn't change when the tours were re-plotted on the Showcase in SC4, so older numbers still line up. Search words are kept only for teachers searching in the dashboard's ? panel (80 characters, emails and long numbers stripped); every other search, including students and the public /help/ page, is a count only. Verdicts are one admin-only document, `artifacts/allgood-academy/insider/playbook_signals`. The numbers follow Insider's range picker. A tour's funnel (Ops → Help) counts each run's furthest step; a pause and a resume (the teacher stepped away from the tour and came back, AA-127) are not steps, and a finish counts only after the tour's last step was recorded. If a tour ever shows more finishes than people reaching its last step, Ops → Data health says so.
