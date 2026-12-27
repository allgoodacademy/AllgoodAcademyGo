---
id: insider-numbers
title: "What Insider's numbers mean (active, new, finished, mastered, time, Quiet, Needs support)"
type: insider
summary: One set of definitions for Insider, Mission Control and the Friday email, and the Dec 9 cutover.
verified: 2026-12-09
help:
draft: false
public: false
---

## In plain English

Every number in Insider, Mission Control and the Friday email comes from one definitions file, so they can't disagree. A "learning action" means doing something in a lesson: a step past the first screen, an answer, a prediction, or finishing. Opening a page, signing in, or leaving a tab open is not a learning action. Numbers from before December 9, 2026 were counted the old way and run high, so don't compare across that date.

## Steps

- **Active**: did at least one learning action in the window (7 days unless the page says otherwise). Mission Control's **Active this week** is the same thing, for one class.
- **New learners**: their first learning action ever was in the window. A student coming back is not new.
- **Finished**: reached the module's last screen at least once, whatever the score.
- **Mastered**: finished, and met the module's written mastery rule on their first full attempt. Only modules with a rule have one: the three Challenges (the badge score) and four Spanish stories, La Habana, La selva, El Mundial and El Viaje (right on the first try on at least 3 of the 4 stops, on their own; the first versions of La selva, El Mundial and El Viaje were never measured). Everything else says "not measured yet". Finished and Mastered are separate facts.
- **Time on screen**: time a lesson was on screen while someone was using it. It stops counting 2 minutes after the last tap, key or scroll, unless audio is playing. Never "time spent".
- **Quiet** (Mission Control): no learning action for 4 days or more. Silence, not difficulty. A student who has finished everything assigned is **All done**, not Quiet.
- **Needs support** (Mission Control): right on fewer than half of their first tries on assigned work, after at least 3. Difficulty, not silence. **Could use a check-in** lists everyone who is Quiet or Needs support.
- **Learners** (Learning table): students with any session, score or saved progress on the module in the range.
- **All time**: the anonymous totals kept for good (see "How the monthly cleanup works").
- Cutover, December 9, 2026: before this date "active" and "new" counted sign-ins and open tabs, time on screen included idle time on a projector, teachers' previews counted as learners, and some visits were counted twice. Those older numbers are overstated. Nothing was rewritten.

## What's actually happening

The wording is `docs/data-dictionary.md` §"Metric definitions"; the code is `public/js/metrics.js` (`isActive`, `isNew`, `isFinished`, `isMastered`, `timeOnScreen`, `isQuiet`, `isStruggling`). The rollup (`functions/rollups.js`), Insider's drill-downs, Mission Control (`public/mission-control/derive.js`) and the Friday email (its synced copy) all call it, and `tests/metrics.test.mjs` runs one fixture class through all three. Needs support is `struggling` in the code (AA-81). Mastery rules are the registry's `mastery` field (`public/data/modules-registry.json`). The Dec 9 changes: AA-77 (one definitions file), AA-68 (teachers aren't learners), AA-78 (2-minute idle cut-off), AA-80 (`lastActionAt`, one session per visit), AA-74 (La Habana's rule; AA-286, AA-287 and AA-288 gave La selva, El Mundial and El Viaje the same one). Dated notes: `docs/insider-analytics.md` §0.
