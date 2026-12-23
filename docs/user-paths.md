# User path index

The list of every path a teacher, student or parent takes through the product, with how each one is checked. Added 2026-12-20 (AA-152, UP1). The Chief of Staff's draft was `claude/user-path-index-v1.0.md`; this file is its one home now.

**Keep it current:** a PR that changes a teacher-, student- or parent-facing flow names the path IDs it touched, walks each, and updates this file in the same PR (`CLAUDE.md`, Definition of done). `scripts/check-invariants.js` check 20 holds the file to two rules: every `tests/…` file named here exists, and every path ID is unique.

## How it's used

- Before a prompt is written: the Chief of Staff lists the path IDs it touches under a "Paths:" line, right below "Stage:".
- Before a PR merges: Claude Code walks every listed path (walk test or live check) and says which ones it checked. A path with no walk test gets one, or the PR says why not.
- After a merge: Customer Success & Implementation updates this table in the same close-out.
- Not every path needs a /demo/ persona (`docs/demo.md`).
- Paths map to the Happy Path Map stages (T1–T5 teacher, S1–S5 student; `docs/playbook/happy-path.md`).

Status key: ✅ works and has a walk test · 🟡 works, no walk test or help yet · 🔴 known gap (link the work item)

Columns: **Walk test** is a file under `tests/` (its `npm run test:…` script is in `package.json`). **Help / support** is a Help article id from `public/help/help-data.js` (shown as `help:<id>`, opens at `/help/#a/<id>`), a Playbook entry under `docs/playbook/`, or a policy page. **Demo persona** is an id in `scripts/demo-seed/personas.json`.

## Teacher paths

| ID | Path | Stage | Status | Walk test | Help / support | Demo persona | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T-01 | New teacher signs up, sees honest first look | T1 | ✅ | `tests/next-step-walk.test.mjs` | `help:first-5-minutes`, `help:teacher-tour`; `docs/playbook/next-step-card.md` | t-new | AA-132; AA-174: the lesson at the top is the device's landing lead, and Try it is the main button until she has tried one (`tests/lead-walk.test.mjs`) |
| T-02 | Previews a lesson as a student before assigning | T1 | ✅ | `tests/teacher-preview-walk.test.mjs` | `help:teacher-tour` (no article of its own) | t-preview | AA-122; AA-174: "See it as a student" keeps the same landing lead (`tests/lead-walk.test.mjs`) |
| T-03 | Creates first class, shows code on screen / prints poster | T2 | ✅ | `tests/next-step-walk.test.mjs` | `help:first-5-minutes`; `docs/playbook/class-codes.md` | t-just | The walk covers making the class and Show the code on screen; the printed poster is not walked |
| T-04 | Shares a lesson to Google Classroom (window) | T2 | ✅ | `tests/gc-share-walk.test.mjs` | `help:google-classroom`; `docs/playbook/assigning.md` | t-free | AA-136, AA-148; AA-150 (share_gc method + classCode); AA-149 (GC2: each lesson's own post in the share window, walked for a Lab, a Sim and a historia) |
| T-05 | Share to Classroom, browser blocks window → Copy link | T2 | ✅ | `tests/gc-share-walk.test.mjs` | `help:google-classroom` | t-free | AA-148; AA-150 (share_gc method copy); AA-149 (GC2: Copy link copies the lesson's post above the link) |
| T-06 | Picks class focus skills (Next step 3) | T3 | ✅ | `tests/focus-skills-walk.test.mjs` | `help:class-focus` | t-just / t-pro | AA-134 |
| T-07 | Sees first results after a class finishes; one-tap check-in | T3 | ✅ | `tests/teacher-checkin-walk.test.mjs`, `tests/dashboard-buttons-walk.test.mjs` | `help:see-where-stuck`, `help:teacher-checkin`; `docs/playbook/happy-path.md` | t-wait | AA-123, AA-138; AA-145: a Spanish class's Skills card (Reports) now includes the five historias (Puertas, El amanecer stops, El Mundial's Embarque → Aduana) |
| T-08 | Makes a second assignment within 14 days | T4 | ✅ | `tests/whats-next-walk.test.mjs` | `docs/playbook/whats-next-card.md` (no Help article) | t-pro | AA-139. The walk covers the What's next card and its Assign; the 14-day clock is the card's own rule; AA-145: rule 2 can now suggest a historia for a weak `es.*` skill |
| T-09 | Present mode in a story / ¿Ser o estar? / a sim (teacher only) | T3 | 🟡 | `tests/presentar-walk.test.mjs` | — (`help:watch-answer-videos` covers only Present to class on a video) | t-pro | AA-60. Walked; no Help article or Playbook entry for stories, ¿Ser o estar? or sims |
| T-10 | Free teacher hits the 1-class / 30-student limit, sees Pro | T5 | 🟡 | — | `help:pro`; `docs/playbook/free-vs-pro.md` | t-free | No walk test |
| T-11 | Buys Pro, cancels, asks for refund | T5 | 🟡 | `tests/policies.test.mjs` | `help:pro`; `docs/playbook/policies/billing.md`; /policies/, /terms.html | — | AA-36, AA-35. Billing logic is covered by `functions/test/` only; the page test covers the policy text; no walk of the purchase |
| T-12 | Teacher of two classes switches between them | T5 | 🟡 | — | `help:more-classes` | t-pro | No walk test. AA-160: search also lists the teacher's classes (Your classes: switch, Copy code); the search walk covers one class, not a switch. AA-171: the class button is 44px tall and its menu grows from it in 120ms (no motion with less motion); `tests/dashboard-buttons-walk.test.mjs` covers the menu, not the switch itself; AA-172: the Free teacher's Pro badge in that menu is white on orange (4.62:1), checked by the same walk |
| T-13 | Reads a lesson's skills and how the class is doing on each (Skills it teaches, Reteach first) from its tile | T3 | ✅ | `tests/skill-tiles-walk.test.mjs` | `docs/playbook/skill-badges.md` | t-just, t-wait, t-pro | AA-159 (ST1): each skill row shows its Case, "Your focus", the I can line and its standard codes as chips (a code every skill shares is said once as "Every skill here"); Standards fact ("6 · CASEL, ISTE, CSTA"); Copy for lesson plan (plain text, codes only); "Your focus" flag and chip; assigned tiles say "x of y finished"; the pop-up's numbers are Reports → Skills' own count (`agTeacher.classSkills`); under 5 finished it says "Not enough yet" |
| T-14 | Searches the dashboard (top bar or `/`): Help and tours (Show me / Read), Lessons (Assign), Your classes; "Suggested for you" for their stage | T1–T4 | ✅ | `tests/search-walk.test.mjs`, `tests/dashboard-buttons-walk.test.mjs` | `help:teacher-tour`, `help:more-classes`, `help:first-5-minutes`; No match → "Tell us what you were looking for" (Comms) | t-new / t-free | AA-160 (SR1). Suggestions: preview → try a lesson, make the free class; no students → Get your students in; first results → See how your class did, Assign your second lesson; AA-171: the box is 44px tall; AA-172: Clear and Close have 44px tap areas; AA-174: the try-a-lesson line no longer promises 2 minutes |

## Student paths

| ID | Path | Stage | Status | Walk test | Help / support | Demo persona | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S-01 | Types class code + nickname on /join/ | S1 | ✅ | `tests/live-assignments-walk.test.mjs` | `help:join`; `docs/playbook/class-codes.md` | s-code | Covered inside LA1 (a student joins on /join/); there is no walk of /join/ on its own. Since AA-140 a fresh device answers "No, I'm new" first |
| S-02 | Opens a teacher's Google Classroom link (code prefilled) | S1 | ✅ | `tests/gc-share-walk.test.mjs` | `help:join` | — | AA-136; AA-150 (joinSource on the membership, a second student) |
| S-03 | Opens a 2nd Classroom link from the same teacher (goes straight in) | S1 | ✅ | `tests/gc-share-walk.test.mjs` | `help:join` | — | AA-136 |
| S-04 | Joins a 2nd teacher's class (math + advisory) | S1 | ✅ | `tests/multi-class-walk.test.mjs` | `help:join`, `help:find-assigned`; `docs/playbook/class-codes.md` | s-two-classes | AA-151 (MC1): a nickname per class, Home grouped by teacher, each roster and report its own. A lesson both teachers assign counts for both (telemetry carries no class) |
| S-05 | Finishes a module and rates it | S2 | ✅ | `tests/rating-walk.test.mjs` | `docs/ratings.md` (no Help article) | s-return | |
| S-06 | Saves progress with a save code | S3 | ✅ | `tests/save-walk.test.mjs`, `tests/save-offer.test.mjs` | `help:save`; `docs/playbook/save-progress.md` | s-saved | AA-162 (IW1): saves at 390, 1024 and 1366, reads "Your progress is saved.", and the code opens the same student on a new device; a failed save never says saved; a slow one says Still working. AA-167 (SV1): a refused or stalled name step still shows the code, a dropped reply is found on the next press, and each code opens the same progress on a second browser. AA-170 (SV2): after a lost reply, a reload of the dashboard in the same tab brings back the same student and code (asking first if a lesson started another session); a new tab or signing out never does; a closed tab still loses it. When the offer shows is `save-offer`; the Save progress tour is walked in `tests/tours-walk.test.mjs` |
| S-07 | Signs in with Google (13+ only, after the neutral age screen) | S3 | ✅ | `tests/save-walk.test.mjs` | `help:save`; `docs/playbook/save-progress.md` | s-device | Never under 13. AA-162 (IW1): walked with a stand-in for the Google window (Google's own screens can't be walked): waiting, closed, blocked, slow, the first save's confirmation, an account that already has a save. Opening a Google save from "I have a save code" is not walked |
| S-08 | Returns on a new device / Chromebook | S4 | ✅ | `tests/demo-personas.test.mjs` | `help:other-device` | s-device | AA-140: a fresh device asks "Have you used Allgood Academy before?"; Yes restores the save code, then the class code joins as the same student (one roster row). A save code typed in a class box is caught. Insider flags possible duplicates |
| S-09 | Sees "your teacher wants you to work on" shelf | S4 | ✅ | `tests/focus-skills-walk.test.mjs` | — | s-return | AA-134 |
| S-10 | Spanish story with audio on iPhone/Safari (no robot voice) | S2 | 🟡 | `tests/espanol-audio.test.mjs` | `docs/espanol-audio.md` | — | Real-iPhone check owed; no browser walk on Safari |
| S-11 | Student on a shared device after another student | S1 | 🟡 | — | `help:sign-out` | — | Check sign-out / session reuse. No walk test |
| S-12 | Earns a skill badge (a lab, then its Challenge) and follows On its way to the next lesson | S5 | ✅ | `tests/skill-badges-walk.test.mjs`, `tests/skill-tiles-walk.test.mjs` | `help:skills-and-badges`; `docs/playbook/skill-badges.md` | s-badges | AA-141 (SB1): the finish card, the skill badges on the dashboard, the On its way button. AA-154: the finish card's See my badges opens My badges. Also `tests/skill-badges.test.mjs` (the rules) and check-invariants `[badges]` |
| S-13 | Opens My badges: skill badges and milestone badges on one page, each saying how it's earned | S5 | ✅ | `tests/skill-badges-walk.test.mjs`, `tests/demo-personas.test.mjs` | `help:badges`, `help:skills-and-badges`; `docs/playbook/skill-badges.md` | s-badges | AA-154 (BD1): from Home, the avatar menu, Profile or Comms' See my badges; the old My skills link (`#skills`) lands here. Walked at 1366 and 320 px. Milestones never change a skill badge (check-invariants `[badges]`) |
| S-14 | Plays Jolene's Lemonade: level + Listen/Read, practice week, Monday to Saturday (Level 1 stops after Friday), fair week, Tamika's stand, wrap, rating card | S2 | 🟡 | — (headless walk of all levels in Listen and Read in the AA-155 PR; `tests/jolenes-lemonade-model.test.mjs` and `-audio.test.mjs` check its numbers and voice) | `docs/jolenes-lemonade-audio.md` (no Help article) | — | AA-155 (JL2). Present mode is T-09; the rating card is S-05. No committed browser walk yet |
| S-15 | Sees which skills a Lab or game builds, and where each badge stands, on its tile and pop-up ("You'll practice") | S5 | ✅ | `tests/skill-tiles-walk.test.mjs` | `help:skills-and-badges`; `docs/playbook/skill-badges.md` | s-new, s-two-classes, s-return | AA-159 (ST1): medal pictures replace thumbnails on Labs, Challenges and games with skills; the tile and My badges never disagree. Historias, Estampas, Práctica games, sims and videos keep their art |
| S-16 | Searches the dashboard (top bar or `/`): Lessons, My badges, Help; "Suggested for you" (next assignment, a badge On its way, pick up where you left off) | S1–S5 | ✅ | `tests/search-walk.test.mjs`, `tests/dashboard-buttons-walk.test.mjs` | `help:save`, `help:badges`, `help:skills-and-badges`, `help:join` | s-badges | AA-160 (SR1). What a student types never leaves the device: the events carry no query; AA-171: the box is 44px tall; AA-172: Clear and Close have 44px tap areas; AA-174: "Start here" names the device's landing lead |
| S-17 | Plays a Skills Lab (Start It, Plan It, Finish It): opens it from the Skills Labs row, finishes Level 1, sees 6 of 12 on the dashboard, comes back later or on another device to its badges, finishes Level 2, Done | S2–S4 | ✅ | `tests/start-it-walk.test.mjs` | `help:skills-labs`; `docs/playbook/skills-labs.md`; `docs/start-it-audio.md` | — | AA-166 (SL2). Walked at 1366×650 and 390×780, once by keyboard only; the same walk covers the teacher's assign (T-02, T-07) and Present mode (T-09); AA-174: also opened from "Start here" on half of new devices (`tests/lead-walk.test.mjs`) |
| S-18 | Plays Make the Call (a Skills Lab): opens it from the Skills Labs row, plays the balloon story and Jordan's, sees their badges and Done on the dashboard, comes back later and tries a miss again | S2–S4 | ✅ | `tests/make-the-call-walk.test.mjs`, `tests/make-the-call-audio.test.mjs` | `help:skills-labs`; `docs/playbook/skills-labs.md`; `docs/make-the-call-audio.md` | — | AA-168 (SL3). Walked at 1366×650 and 390×780, once by keyboard only; the same walk covers the teacher's assign and report (T-02, T-07) and Present mode (T-09) |

## Parent / visitor paths

| ID | Path | Status | Walk test | Help / support | Notes |
| --- | --- | --- | --- | --- | --- |
| P-01 | Parent reads a Google Classroom guardian summary that includes our post | 🟡 | — | `docs/share-copy-standard.md` | GC2 (AA-149) wrote the post text; what Google's guardian summary shows of it is Google's and is not walked |
| P-02 | Parent asks to delete their child's data (email) | 🟡 | — | `docs/playbook/deletion-request.md`; `docs/data-deletion.md`; /policies/ | CS&I owns the reply template |
| P-03 | Visitor reads /policies/ and /terms.html | ✅ | `tests/policies.test.mjs` | /policies/, /terms.html | AA-35 |

## Open items

For Customer Success & Implementation unless a row names someone else.

1. **Paths with no walk test** (left 🟡, not written in UP1): T-10, T-12, S-11, S-14 (Jolene's Lemonade, AA-155: walked headless in its PR, no committed walk), P-01, P-02. T-11 has partial coverage only (see its Notes).
2. **Walks that exist but are shared or partial:** S-01 (no walk of /join/ on its own), T-03 (printed poster), S-10 (real iPhone / Safari).
3. **Help or Playbook gaps:** T-09 (Present mode outside videos), S-02/S-03/S-09 (no Help text of their own), S-05 (ratings are in `docs/ratings.md` only).
4. Add any path a real teacher or student takes that isn't here.
5. Write support reply templates for P-02 and T-11.
6. **Search synonyms (AA-160):** Customer Success owns `public/data/search-synonyms.json`. Teachers' no-result searches (`search_no_results`, with the query) show the words to add; there is no remove-a-student feature or article yet, so "kick out" finds Run more than one class and Assign work.
