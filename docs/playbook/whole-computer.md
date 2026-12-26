---
id: whole-computer
title: "The Whole Computer: levels, the quick check and what counts"
type: how
summary: What a teacher sees for each student, why a quick check is not a finish, and how to link to one level.
verified: 2026-12-26
help: whole-computer
draft: false
public: false
---

## In plain English

The Whole Computer is a practice laptop where students learn the basics by doing them: tabs, copy and paste, files, slides, email and quick fixes. There are six levels, in any order, and a big job at the end that uses all of it. Each level has a job with yellow tags, then a new one without them. Only the second one counts.

## Steps

- Finished means the big job is done. The report also shows which levels each student has.
- The quick check is six short jobs. A job done with no wrong step gives that sticker, saved as "You knew it." The teacher sees it in its own column. It never finishes a level.
- One link per level: on the lesson's page, **Link to one level**, then **Copy link**. Assigning a single level isn't possible: a teacher assigns the whole lesson.
- A student who leaves in the middle keeps every sticker and starts that level again.

## Reply to a customer

The quick check shows what a student already knew, so they can skip ahead. It doesn't count as finishing a level, because a level has a second job where they do it on their own. In the report, "Quick check" is its own column, and the other columns are the levels they finished. The whole lesson shows as finished once they do the big job.

## What's actually happening

The page saves `module_progress/the-whole-computer` (docs/data-dictionary.md): `done` per level (`"3 of 4"`, or `"Q"` from the quick check), `q`, and `fin` for the big job. The report reads it with `levelsOf()` in `public/mission-control/derive.js`. Skills come from `sim_check` events with `firstTry: true`, from the second job in each level and the big job. The names and links are the registry row's `levels`.
