# What needs attention: the written rules

The card row at the top of Insider's **Today** (BI1, AA-121, 2026-12-19). Each card comes from one of
the rules below and nothing else: no model, no score, no hidden weighting. A card names the seat it
matters to, says what was seen in plain words, gives one **Do this** line, and links to the
drill-down page that lists the students behind it (the proof).

The code is `public/insider/insights.js`. `tests/insider-drill.test.mjs` holds it to this page: every
rule in the table below must be in the code's `RULES` with the same id, seat and wording, and nothing
else may be. Change a rule here and in the code in the same PR.

## What every rule reads

- **The rollup, not live data.** `insider_summary/modules` (each module's tiles and step funnel) and,
  for rule 7, `insider_summary/learners` (the students behind each tile). Both come from the same run
  of `functions/rollups.js`, so a card and the list it links to always agree.
- **Rule 8 is the exception: teachers' own words.** It reads `teacher_checkins` live (TF1, AA-123,
  2026-12-19): the one-tap check-in a teacher answers in Mission Control once half their class has
  finished a module (`docs/data-dictionary.md` §7). It is admin-read only and small (one document per
  class per module), so no rollup is needed. Test teachers are left out, as everywhere else.
- **The last 30 days.** Learners are students whose last activity on the module is in the range
  (`docs/data-dictionary.md` §10, "Learners"). Test accounts and teachers are left out, as on every tile.
- **A floor of 5 learners.** Rules 1, 2, 3, 4, 5 and 7 need at least 5 learners on the module (rule 7:
  5 in the class too), the same floor Learning uses before it shows a percentage. Rule 6 needs 5 solo
  finishers. Below the floor, a percentage is one or two students, not a pattern.
- **Worst first.** Cards sort by how bad the finding is (the share of learners it covers, or a fixed
  weight for rules 3 to 6), then by module name. Today shows the top 6; **Show all** shows the rest.

## The rules

| # | id | Seat | Rule | Do this |
|---|----|------|------|---------|
| 1 | `stop-step` | Instructional Designer | a step where at least 25% of learners stop | Play that step yourself and find what makes students leave there. |
| 2 | `step1-drop` | Product Designer | a step-1 drop of at least 25% | Check that step 1 tells a student what to do in its first 10 seconds. |
| 3 | `click-through` | Learning Engineer | a median time under 1 minute with a finish rate under 25% | Watch one student start it: they are clicking through, so check what the opening screen asks of them. |
| 4 | `zero-finish` | Technical Lead & Reliability | a 0% finish with at least 5 learners | Check that the last screen can be reached and records a finish (completed: true). |
| 5 | `long` | Veteran Teacher | a median over 25 minutes | Say on the teacher card that it takes a full period, or split it into two sittings. |
| 6 | `unrated` | Product Designer | 5+ solo finishers with 0 ratings | Finish it yourself and check that the rating card shows after the last screen. |
| 7 | `class-behind` | Customer Success & Implementation | a class finish rate 20+ points below the module's | Ask the class's teacher how it was run: time given, device, whole class or alone. |
| 8 | `teacher-pulse` | Veteran Teacher | two or more "Too long" or "Too hard" check-ins on one module in 30 days | Read the teachers' comments, then shorten, split or scaffold the step they name. |

### How each is counted

1. **Stop step.** "Stopped at step k" means a learner who reached step k, did not reach step k + 1 and
   did not finish (from the module's step funnel). The card fires for each step k ≥ 2 where that is
   25% of learners or more. Proof: the module's **Finished** page, non-finishers grouped by step.
2. **Step-1 drop.** The same count for step 1: learners who opened the module and never got past its
   first step. Its own rule because the fix is different: step 1 is the door, not the content.
   Proof: the **Finished** page.
3. **Clicking through.** The median time on screen is under 60 seconds *and* under 25% finish. A short
   median with a high finish rate is a short module; with a low one it is students leaving fast.
   Proof: the **Time** page.
4. **Nobody finishes.** At least 5 learners and not one finish. Usually a bug (the last screen never
   records `completed: true`) or a level nobody can pass. Proof: the **Finished** page.
5. **Too long for a period.** The median time on screen is over 25 minutes. The Time page says how it
   fits a class period: 20 minutes or less fits, 21 to 35 takes the whole period, longer needs two
   sittings. Proof: the **Time** page.
6. **Unrated.** At least 5 students finished it on their own (solo finishers, §10) and the module has
   no rating in the range. Class plays are left out, as in the rating rate (§10). Proof: the **Rating** page.
7. **A class far behind.** A class with at least 5 learners on the module whose finish rate is 20 or
   more percentage points below the module's overall rate. Students with no class are not a class.
   Proof: the **Learners** page filtered to that class.
8. **Teachers say too long or too hard.** Two or more teacher check-ins on the module in the last 30
   days answered **Too long** (Time) or **Too hard** (Level); one check-in that says both counts once.
   No learner floor: each check-in is a whole class's teacher. Proof: the module page's **Teacher
   pulse** (the counts per answer and the latest comments).

## What this is not

- **Not shown to teachers.** Insider is owner-only (firestore.rules: `insider_summary/*` is admin
  read). No card, rule or list here reaches Mission Control or a teacher page.
- **Not about one student.** Every rule is about a module or a class (rule 8: what teachers said about a module). A card never names a student;
  its proof page shows initials until **Show names** is pressed.
- **Not tracking anything new.** The rules read figures the rollup already makes from data students
  already send (`docs/data-dictionary.md`).
