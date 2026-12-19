# Ratings: the one standard

AA-119, 2026-12-18. How every module asks a student for a star rating, what a rating is, and where the numbers go. Approved by William, 2026-12-18.

## The standard

1. **Every module asks once, on its finish.** A lab on its last Case, a Challenge on its results screen, a story or Estampas nivel on its end screen (its in-page box and, since AA-120, the corner card), a game or simulation with the corner card after it finishes. Never before content, never mid-module. Where a module asks in two places, it is still one rating: see "One rating, two places" below.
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
| Story, Estampas nivel | the corner card (`/js/rating-prompt.js` `askOnStory`, opened by `/js/story-tracking.js` 2.5 s after the box, AA-120) **and** the in-page box for the optional comment (`/js/story-rating.js`, mounted on `[data-story-rating]`, loaded by `story-tracking.js`) | card: `AuthCore.saveCourseRating` (`source: 'end-prompt'`); box: `rating-core.js` (with StoryTrack's save, which waits for the session). One document either way |
| Game, simulation | the corner card, `/js/rating-prompt.js`, loaded by `/js/telemetry.js` after `Telemetry.complete()` | `AuthCore.saveCourseRating` (`source: 'end-prompt'`) |
| Watch + Answer video (AA-129) | the same corner card: `/js/watch-answer.js` calls `Telemetry.complete()` on the finish (never in Present to class, where `askable()` is false anyway) | `AuthCore.saveCourseRating` (`source: 'end-prompt'`) |

**Why one shared module, not one box.** `public/js/rating-core.js` (`window.AgRating`) holds what a box *does*: the 1 to 5 rule, a tap's save, Send's save, the first-save line, `rated: true` on the student's own progress, and who is asked (`askable()`, `hideUnlessAskable()`). Each page keeps its own markup, look and copy, so moving onto it changed no pixel and no word students see. Moving the Room to Think and Real World Ready labs onto lab-end's box instead would have changed their last Case's look and copy, which is William's call; and the Challenges and stories already have boxes built for their screens. One behaviour, many looks.

The corner card stays separate: it is stars only by design (nothing typed in it) and asks after the page's own finish screen. Since AA-120 it decides who is asked with `AgRating.askable()`, the same rule as every box, not its own copy (it loads `rating-core.js` itself on a game or simulation).

## One rating, two places (AA-120)

A historia or an Estampas nivel asks with the corner card as well as its in-page box: the box sat unseen (by 2026-12-18 no student had ever rated a story), while The Dig's corner card got 18 ratings from 19 solo finishers in one afternoon. Approved by William, 2026-12-18.

- **Who decides:** `story-tracking.js`, once, for both: not in Presentar, not in the class vote, not for a signed-in teacher (`AgRating.askable()`). The card opens 2.5 s after the box, and only if the box is still unanswered: a student who already rated the story (their own `module_progress` says `rated`) or who tapped a star in the box meanwhile never sees the card. A story is asked per student account, not per browser, so the card's `ag_rated_modules` list is not used for stories.
- **One document:** both save to the student's one `course_feedback/{uid}_{slug}` (last save wins). After every save the UI that saved announces it on the page (`AgRating.announce`, a document event `ag-rating-saved`, nothing sent anywhere), and the other one shows "Saved. Change it anytime." with that star picked (`AgRating.onSaved`). A star from the card also marks the box answered (`rated: true` on the student's progress, as a tap there does), and "Send comment" in the box adds the comment to the same document.
- **The save card** waits for both: for the box while it is unanswered and on screen, for the card while it is open (`#ag-rating`), and for `hold.story` while the card is on its way.
- **The rollup** counts one rating per student per module (`functions/ratings.js` `latestPerStudent`), wherever it was tapped.

## The checks

- `tests/rating-coverage.test.mjs` (in `npm test`): every live module in `modules-registry.json` loads its type's path and has its mount. **A new module with no rating fails `npm test`.** A new module type fails until it has a row in the table above and in the test.
- `tests/rating-placement.test.mjs`: the boxes stay above the fold-pushing content and the save card waits for them.
- `tests/rating-coverage.test.mjs` also holds the story wiring (AA-120): stories open the card through `story-tracking.js` after `askable()`, never once the box is answered; both UIs listen for the other's saves; `rating-prompt.js` has no copy of the who-is-asked checks.
- `tests/rating-walk.test.mjs` (`npm run test:rating-walk`, emulators): a test student finishes a module of each type, taps a star, and the rating lands on its one document and in that module's row after a rollup run. For stories (AA-120): El Mundial and an Estampas nivel show the corner card, a tap on it saves one rating, the box then shows it as saved, and the rollup counts it once; no card in Presentar, in the class vote or for a teacher; axe-clean with the card open at 390 and 1366.
- `scripts/check-invariants.js` check 14 and `functions/test/rollups.test.js`: raters ≤ solo-finishing students ≤ finished students ≤ learners, averages between 1 and 5. Definitions: `docs/data-dictionary.md` §10.
- Live: Insider → Ops → Data health → Ratings integrity lists any module whose numbers can't all be true, and any with 5 or more solo finishers and no rating in 7 days.

## Adding a module

Pick the row of the table for its type and use that path; for a new kind of box, create it with `AgRating.create({ gameName })`, mark it `data-ag-rating`, call `AgRating.hideUnlessAskable(box)`, and make sure the `gameName` is in the module's registry `gameNames`. Then run `npm test`.
