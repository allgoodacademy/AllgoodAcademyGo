# Data deletion runbook

How to delete a student's, a teacher's or a whole district's data, and what deletion cannot
reach. Everything here runs from **Insider → Tools**, through admin-only Cloud Functions in
`functions/admin-users.js`. Every run, preview or real, writes a row to `admin_audit`
(Insider → Tools → Audit log). Nothing in this runbook is scheduled; a person always types the
confirmation.

| Tool (Insider → Tools) | Function | What it deletes |
|---|---|---|
| **Delete a user's data** (also People → profile drawer → **Delete**, and People → tick rows → **Delete…** for many) | `adminDeleteUsers` | One person: their sign-in account, their profile and everything under it, sessions, events, messages, ratings and thumbs (`course_feedback`), topic picks, class memberships and extras, the teacher's rubric taps on them, their ballot in a class that is live right now (`live_ballots`, AA-188), plan documents and recruit code, a teacher's notices from Allgood Academy (`teacher_notices`, AA-75) and the log of rescue notes about their classes (`rescue_notes`, AA-182), a teacher's module check-ins (`teacher_checkins`, TF1, AA-123), and what the team logged about contacting them (`teacher_contacts`, with their `weekly_report_log`; CH1, AA-184). Classes a teacher owns are kept. Preview, then type `DELETE <n>`. |
| **Delete a class** | `adminDeleteClass` | One class code: the class, its presented sessions, rubric taps, video tallies and live classes (`live`, `live_ballots`, `live_results`, AA-188), every membership and extra, `class_summary/{code}`, the rescue note about it (`rescue_notes/{code}` and `teacher_notices/rescue_{code}`, AA-182), the teacher's free-class marker if it names this class, the class code on every profile that points at it, and the code wherever the stored Insider summaries (`insider_summary/*`) and daily history (`insider_daily/*`) name it (those documents are edited, not deleted; AA-75). With **Also delete these students' data**, it also deletes each student who is in no other class (as above). Preview, then type `DELETE <code>`. |

Always run the preview first and read the counts. The real run deletes what the preview
counted, as long as nobody changed anything in between.

## 0. The automatic monthly deletion (AA-86, 2026-12-09)

Separate from the requests below, **`retentionMonthly`** (`functions/retention.js`) runs at
07:40 UTC on the 1st of each month:

- **Who goes:** a student whose last **learning action** (`metrics.js` `lastActionMs()` over
  their sessions and saved scores) is more than 730 days old, or who never did a learning action
  and whose account is more than 730 days old. `lastLogin` never keeps or expires anyone.
  Teachers, admins and test accounts are never touched.
- **What goes:** the same as **Delete a user's data** (`purgeUser` in `admin-users.js`).
- **Contact records too (CH1, AA-184):** a `teacher_contacts` record goes 730 days after the
  contact itself, though the teacher's account stays. Counted in `preview`, removed in `delete`.
- **What stays:** before each student goes, their contribution is added to the anonymous
  all-time totals (`insider_alltime/folded`): +1 counters only, no uid, name, class code or text.
- **The mode** (`config/retention.mode`, Insider → Ops → Data health → Retention):
  `preview` (the default) deletes nothing and emails "these N records would be removed";
  `delete` removes them. Switching to Delete asks you to type `DELETE`.
- **Each run** writes one `admin_audit` row (`retentionMonthly`, counts only), stores its last
  run on `config/retention.lastRun`, and emails a counts-only summary to learning@ through
  Postmark.
- **Insider → Tools → Upkeep → Inactive student accounts** runs the same sweep by hand (and
  folds the same way). The yearly GitHub workflow (`retention-cleanup.yml`) was retired.
- **Backfill** (Data health → Retention → Preview the backfill / Write the backfill) computes
  `insider_alltime/live` from everything stored. Run it once before switching to Delete; running
  it again gives the same totals.

**What the automatic deletion does not fold:** a deletion from the sections below (a request
from a parent, teacher or district) removes the student from the stored totals without folding
them, so Insider's All-time figures go down by that student. That is on purpose for now; see the
PR's Steward notes (AA-86).

## 0b. Live ballots go on their own (AA-188, 2026-12-23)

When a teacher presses **End class** in a live lesson, the board deletes every ballot. If they don't, `functions/live-sweep.js` does it: once a day (06:20 UTC, inside `channelPull`) it deletes the ballots of every class whose live record has ended, is gone, or hasn't changed for 3 hours. A class that is live is left alone. What stays is `live_results`: counts per stop, with no student in them, deleted with the class.

## 1. A parent asks us to delete their child's data

1. **Find the student.** Open **People** and search for what the parent gave you: the nickname,
   the class code, or both. If they gave a date ("she played on 3 March"), sort by Last active
   or Last login and look around that day. Save codes are never stored, so they can't be
   searched. If more than one row could be the child, don't guess: ask the parent or the
   teacher for one more detail (the class code, the teacher's name).
2. **Check the match.** Open the profile drawer: name, class, last active. A student under 13
   usually has no email, so the class code plus nickname is the usual match.
3. **Preview.** In the drawer, press **Delete**. Read the preview: one sign-in account (or none,
   for an old guest) and the number of documents.
4. **Delete.** Type `DELETE 1` and press **Delete for good**.
5. **Confirm in writing.** Reply to the parent (template in the Playbook, "How to handle a data
   deletion request"). Note the date in the Decisions & Context Log, with no student details.

If you can't find the child, say so honestly and ask for another detail. Don't delete a near
match.

## 1a. A parent asks us to stop recording (AA-192)

Not a full deletion: the child keeps their account, class, saved place, scores and finished work.

1. Find the child and check the match exactly as in section 1. Never guess between two matches.
2. Open their profile → **Account** → **Switch activity details off** (`adminSetActivityOff`). The
   preview counts their sessions, events, launches, ratings and thumbs (with any old comment), answers
   (`scenario_attempts`) and two retired collections (`topic_selections`, `continuity_bank`).
3. Type `DELETE ACTIVITY` and press **Switch off and delete**. The flag is set first, so nothing new
   lands while it runs. A finish that was only in those sessions is saved to `module_progress` first.
   If it stops half way, tracking is already off: run it again to delete the rest.
4. Confirm in writing (Playbook, "A parent says no to activity tracking").

Switching it back on starts new records and restores nothing. Each run writes an `admin_audit` row
with counts and the uid: never a reason or a parent's details.

## 2. A teacher asks us to delete their data

A teacher's request usually covers their classes as well as their own account.

1. In **People**, find the teacher by email. Find their class codes in People → **Classes**
   (each class shows its teacher).
2. **For each class**, in Tools → **Delete a class**: enter the code. Tick **Also delete these
   students' data** only if the teacher (or the school) asked for the students' data to go too.
   Without it, students keep their accounts and work; only the class is removed from them.
   Preview, read the counts, then type `DELETE <code>`.
3. **Then the teacher**: People → their profile → **Delete**, preview, type `DELETE 1`.
4. Confirm in writing, and log the date in the Decisions & Context Log.

Do the classes before the teacher: deleting the teacher alone leaves their classes in place.

## 3. A district's contract ends

1. Get the list of class codes from the district contact, or from Insider → People →
   Classes, filtered to the district's teachers.
2. **For each class**: Tools → **Delete a class**, tick **Also delete these students' data**,
   preview, type `DELETE <code>`. The preview's "Kept" line counts students who are also in a
   class outside the district (their account stays; only this class is removed from them) and
   any teachers or admins in the class (never deleted by a class delete).
3. **Then each teacher**: People → profile → **Delete** (or tick them all in People and press
   **Delete…** to delete them together).
4. Run the class preview again for one code at random: it should say "Nothing names class …".
5. Confirm in writing to the district contact, listing the number of classes, students and
   teachers deleted (the audit log has every count). Log it in the Decisions & Context Log.

## What deletion cannot reach

Say these plainly when you confirm a deletion:

- **An admin's browser copy of Insider.** Insider keeps a copy of what it last read in the
  browser so the next visit paints at once. It stays until that admin presses Refresh or signs
  out (signing out removes it). After a large deletion, sign out of Insider on every browser
  you used.
- **GA4.** Only teachers are sent to Google Analytics (a signed-in teacher's Mission Control
  events; students never are). GA4 keeps its own copy under its retention setting, keyed by
  GA's own ids. To remove one teacher there, use GA4's user deletion in the GA admin.
- **Firestore backups.** This repository sets up no Firestore backups or exports. If any have
  been turned on in the Google Cloud console since, deleted data stays in them until they
  expire. Check before you promise "every copy".
- **Email.** Messages already sent (a teacher's welcome or weekly report, a contact-form email
  to learning@) stay in the mailboxes they went to.

## Under the hood

- Both functions check the admin allowlist and a verified email before reading anything, and
  write `admin_audit/{id}` with the action, the uids deleted, the counts and, for a class, the
  code. The audit row is the record that a deletion happened; it holds no student data beyond
  the uid.
- `adminDeleteClass` defaults to a preview. A real run needs `dryRun: false` and
  `confirm: 'DELETE <code>'`; the function checks the phrase itself.
- It finds a class's leftovers even after the class document is gone, so it also cleans up
  after a teacher's "Delete class" from before AA-75, which ran in the browser and could not
  remove a student's membership (`firestore.rules` #6b).
- **A teacher's own "Delete this class" (AA-75)** runs the same class-level deletes on the
  server, in `teacherDeleteClass`: only the class's own teacher (`classrooms/{code}.teacherUid`)
  may call it, for any class they own (AA-181), `includeStudents` is always false, and the real run needs the class code typed in. Each call writes an
  `admin_audit` row (action `teacherDeleteClass`, `by` the teacher's email), a refused other
  teacher's included. The audit row is the only thing that still names the code afterwards:
  both delete paths take the code out of the stored Insider summaries and daily history
  (`insider_summary/*`, `insider_daily/*`, old days included), and the next hourly rollup
  rebuilds from memberships and profiles that no longer name it (tested).
- **A teacher's own "Remove from class" (AA-187) is not a data deletion.** `teacherRemoveStudent`
  (same caller check as `teacherDeleteClass`) deletes three things for that one class: the
  membership, the student's `classroom_assignments` doc and the teacher's `rubric_scores` on them.
  If the class is being taught live, their `live_ballots` doc goes too (AA-188).
  A profile whose `classroomCode` named the class moves to the class they joined most recently of
  those they're still in, or has the field (and `joinSource`) removed. Their sessions, events,
  scores, progress, feedback, messages and account stay, and the class code brings them back as
  the same uid. Everything, its `admin_audit` row included, is one transaction. Someone not in the
  class is refused with nothing changed, so running it twice is safe; a teacher's account is refused.
  To delete a student's data, use People → **Delete…**.
- **The free-class marker (AA-181), both deletes.** When `teacher_free_class/{uid}` names the
  deleted class, it moves to another class that teacher owns: the one they have open, or their
  oldest if that is the one being deleted. With no class left it is deleted, so a free teacher can
  make a new class, and still only one. The class document, the marker and the teacher's own
  profile change last, in one transaction: a run that stops half way leaves the class in place,
  and deleting it again finishes the job. The preview returns the class that becomes free
  (`nextFreeClass`).
- A teacher with no class left keeps their account and consent. `classCodeEmailSentAt` is cleared,
  so their next class sends its own code email once; the Friday report skips them until then.
- A profile whose `classroomCode` named the deleted class is pointed at another class the
  person is in or teaches, or has the field removed.
- **Insider People rows (ON1, AA-100).** Every user delete (`purgeUser`, so also the monthly
  job; the batch delete; a class deleted with its students) removes the person's row from
  `insider_people/*` at once, without waiting for the next hourly rollup. A rollup already
  running when the delete happens can write the row back once; the run after that drops it,
  because the profile is gone.
- Tests: `functions/test/admin-users.test.js` and `functions/test/people.test.js`
  (`npm run test:functions`).
