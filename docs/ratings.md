# Ratings: the one standard

AA-119, 2026-12-18. How every module asks a student for a star rating, what a rating is, and where the numbers go. Approved by William, 2026-12-18.

## The standard

1. **Every module asks once, on its finish.** A lab on its last Case, a Challenge on its results screen, a story or Estampas nivel on its end screen, a game or simulation with the corner card after it finishes. Never before content, never mid-module.
2. **Through the shared save path.** Every tap ends in `AuthCore.saveCourseRating` (`public/js/auth-core.js`): one `course_feedback/{uid}_{slug}` document per student per module (RT3), changed in place when the student taps another star.
3. **Never in class or Present mode.** A projected screen is the class's, not a student's: no box in Present mode, Presentar or a story's class vote.
4. **Never for a teacher.** A signed-in teacher trying a module out is not asked (an anonymous visitor is).
5. **Optional, always.** Skipping the rating never holds back completion, a badge or the next screen (`scripts/check-invariants.js` check 1).

## What a rating is

A whole number from 1 to 5. Nothing else is stored as a rating, and nothing else is counted:

- `AuthCore.isRating` is the rule; `saveCourseRating` drops any other value. A comment sent with no star is saved with `rating: null`, keeps its comment, and is never an average's 0 (until 2026-12-18 the Challenges sent `0`, so the Digital Decisions Challenge read 2.0★ from two 5s and three comments).
- A comment sent later never replaces a real star with nothing.
- The rollup (`functions/rollups.js`), Insider's Feedback page and `scripts/rating-audit.js` ignore a stored value outside 1 to 5; Data health says how many there are.
- Test accounts, test visits and teachers are left out of every count, the Feedback page's included.

## Where the code is

| Module type | Box | Path |
|---|---|---|
| Lab (the 8 v2 labs) | `/jsh/shared/lab-end.js`, mounted on `<div data-lab-end>` | `rating-core.js` → `AuthCore.saveCourseRating` |
| Lab (the 7 Room to Think and Real World Ready labs) | the page's own Case 6/7 box (`#case6-rating` / `#case7-rating`) | `rating-core.js` |
| Challenge (all four) | the page's own results-screen box, `[data-ag-rating]` | `rating-core.js` |
| Story, Estampas nivel | `/js/story-rating.js`, mounted on `[data-story-rating]`, loaded by `/js/story-tracking.js` | `rating-core.js` (with StoryTrack's save, which waits for the session) |
| Game, simulation | the corner card, `/js/rating-prompt.js`, loaded by `/js/telemetry.js` after `Telemetry.complete()` | `AuthCore.saveCourseRating` (`source: 'end-prompt'`) |

**Why one shared module, not one box.** `public/js/rating-core.js` (`window.AgRating`) holds what a box *does*: the 1 to 5 rule, a tap's save, Send's save, the first-save line, `rated: true` on the student's own progress, and who is asked (`askable()`, `hideUnlessAskable()`). Each page keeps its own markup, look and copy, so moving onto it changed no pixel and no word students see. Moving the Room to Think and Real World Ready labs onto lab-end's box instead would have changed their last Case's look and copy, which is William's call; and the Challenges and stories already have boxes built for their screens. One behaviour, many looks.

The corner card stays separate: it is stars only by design (nothing typed from games and simulations) and asks after the page's own finish screen. It applies the same who-is-asked rules itself.

## The checks

- `tests/rating-coverage.test.mjs` (in `npm test`): every live module in `modules-registry.json` loads its type's path and has its mount. **A new module with no rating fails `npm test`.** A new module type fails until it has a row in the table above and in the test.
- `tests/rating-placement.test.mjs`: the boxes stay above the fold-pushing content and the save card waits for them.
- `tests/rating-walk.test.mjs` (`npm run test:rating-walk`, emulators): a test student finishes a module of each type, taps a star, and the rating lands on its one document and in that module's row after a rollup run.
- `scripts/check-invariants.js` check 14 and `functions/test/rollups.test.js`: raters ≤ solo-finishing students ≤ finished students ≤ learners, averages between 1 and 5. Definitions: `docs/data-dictionary.md` §10.
- Live: Insider → Ops → Data health → Ratings integrity lists any module whose numbers can't all be true, and any with 5 or more solo finishers and no rating in 7 days.

## Adding a module

Pick the row of the table for its type and use that path; for a new kind of box, create it with `AgRating.create({ gameName })`, mark it `data-ag-rating`, call `AgRating.hideUnlessAskable(box)`, and make sure the `gameName` is in the module's registry `gameNames`. Then run `npm test`.
