---
id: your-move
title: "Your Move: levels, assigning one, and what is never judged"
type: how
summary: How the five levels work for a teacher, what the report shows, and how the game opens when its guide is ready.
verified: 2026-12-27
help: your-move
draft: false
public: false
---

## In plain English

Your Move is a decision-making game in five short levels. Life deals the cards and the student decides what to play. It is built and hidden. It opens with its free teacher guide (YM2). Until then only an admin or a UAT-TEST teacher sees it, by opening the site with `?live=preview`. The page itself opens for anyone who has its address.

## Steps

- A teacher assigns the whole game or one level. Assigning a different level takes the first one's place.
- A level is finished when its ending plays. A student who leaves in the middle starts that level again. Finished levels stay.
- The report shows which levels each student finished, and what they got right on the first try in the rounds with no help.
- To open it for everyone, a Claude Code session runs `node scripts/lesson-switch.mjs your-move on` and ships the change.

## Reply to a customer

The game never says a move was right or wrong, and there is no score. Your report shows the levels each student finished and a few skills, like naming what a choice costs. It leaves out which moves they played. If you want the whole class to play it together, press Present: the films fill the screen, every choice waits for you, and nothing is saved.

## What's actually happening

The page saves `module_progress/your-move` (docs/data-dictionary.md). The report reads it with `levelsOf()` in `public/mission-control/derive.js`. Skills come from `sim_check` events with `firstTry: true`. More: docs/your-move.md.
