# Google Classroom cohort comparison: the recipe (MH2, AA-150)

**Status: data only. There is no Insider card or chart.** William, 2026-12-19: no view until there are users, but collect the data now so the view can be built later. This page says exactly which fields to read and how to compute the comparison, so whoever builds it doesn't have to work it out again.

**The question:** do teachers who shared a lesson to Google Classroom do better than teachers who didn't? Four measures:

1. students joined per teacher
2. % of those students who finished something
3. % of those students who came back on another day
4. % of teachers who made a second assignment within 14 days

Field meanings live in [`docs/data-dictionary.md`](../data-dictionary.md). This page cites them; it doesn't redefine them.

## When the data starts

| What | Complete from | Before that |
|---|---|---|
| `share_gc` `t_action` | AA-136 (2026-12-19) | No shares existed. |
| `share_gc` `meta.method`, `meta.classCode` | AA-150 deploy | Get `method` from `outcome` (`opened` → `window`, `fallback_copy` → `copy`). `classCode` is missing: use the teacher's class only if they had exactly one. Otherwise the share can't be tied to a class. |
| `content_assigned` `meta.classCode` | AA-150 deploy | For a teacher with one class, use that class. For a teacher with several, count the action per teacher only. |
| `classroom_members.joinSource` | AA-150 deploy | For a join after AA-136, `users.joinSource` covers only the student's **current** class. Don't use it for a student who has since joined another class. |

**Start the comparison window on or after the AA-150 deploy date.** Then nothing above needs a fallback.

## Who is in it

- **Teachers:** accounts where `isTeacherAccount` (in `functions/rollups.js`) is true. Leave out `isTest` accounts and the founder's own accounts, the same way Insider does when *Show test data* is off.
- **A teacher's classes:** `classrooms/{code}` where `teacherUid == uid`.
- **Groups:** a teacher is **Shared** if they have at least one `share_gc` `t_action` (`events`, `stream == 'teacher'`, `uid ==` the teacher, `meta.action == 'share_gc'`) in the window. Otherwise they are **Didn't share**. Split Shared by `meta.method` only as a secondary cut (window vs copy). A `copy` row means Copy link was pressed, not that the post was made. Nothing can tell us a post was made: since AA-148 we load no Google script.
- **A teacher's students:** `classroom_members` rows whose `classroomCode` is one of the teacher's classes. Leave out any `uid` whose profile has `role: 'teacher'` or `isTest: true`. A student in two of the teacher's classes counts once for the teacher, and once in each class for per-class figures.
- **Came from Classroom:** `classroom_members.joinSource == 'gc'` on that class's row. Show it as a count beside each Shared figure ("12 of 30 joined from the Classroom link"). Never apply it to the Didn't share group.

## The four measures

All days are **UTC calendar days**, as everywhere in Insider (`docs/data-dictionary.md`, "Insider's ranges").

1. **Students joined per teacher:** the number of the teacher's students (above) whose `joinedAt` falls in the window. Report the median and the count of teachers, not the mean: one large class swamps a mean.
2. **% finished:** of those students, the share who **Finished** (the metric definition: `completed === true` on a `sessions` doc or a `game_scores` row) at least one module assigned to that class. "Assigned" means the class's `assignedModules` / `assignedGames` / `assignedSims`, plus the student's own `classroom_assignments/{code}_{uid}` extras. Only count finishes after the student's `joinedAt`. Use `metrics.js` (synced to `functions/shared/metrics.mjs`) rather than a second copy of the rule.
   - *Limitation:* a module's assignment history isn't kept, only the current set. A module that was assigned and then removed doesn't count. Note this beside the figure.
   - *Two classes:* when a module is assigned in both of a student's classes, the finish counts for both. Show how many students that affects.
3. **% came back another day:** of those students, the share with a **learning action** (a session's `lastActionAt`, or `startedAt` when it has a step past the first; never a Help session, module or stream `help`) on at least one UTC day after the day of their first learning action after `joinedAt`. This is the "Active" rule's notion of a learning action (`metrics.js` `lastActionMs`), applied per day.
4. **% of teachers with a second assignment within 14 days:** per teacher, list their `content_assigned` `t_action` rows with `meta.count > 0` (a Save that added nothing is sent with `count: 0`; drop it), oldest first, by `ts`. The teacher counts if a second such row exists within 14 × 24 h of the first. **Per class:** the same, grouped by `meta.classCode` (from the AA-150 deploy). The first assignment can also be read from `classrooms.firstAssignedAt`, which is set once and never changes. Use it to check the event-based first assignment.

## Sketch (Admin SDK, read-only)

Run it as an Admin SDK script, with `secrets.FIREBASE_SERVICE_ACCOUNT` (the account with Firestore data access; the hosting key gets PERMISSION_DENIED), or as a block in `functions/rollups.js` once there is a view. It's a sketch, not a tool to run against production unasked: it reads every teacher event in the window.

```js
const ev = await db.collection(`artifacts/${APP}/events`)
  .where('stream', '==', 'teacher').where('event', '==', 't_action')
  .where('ts', '>=', from).where('ts', '<', to).get();          // needs a composite index (stream, event, ts): see below
const shared = new Map(), assigns = new Map();                   // uid -> rows
for (const d of ev.docs) {
  const e = d.data(), m = e.meta || {};
  if (e.isTest) continue;
  if (m.action === 'share_gc') push(shared, e.uid, { ms: e.ts.toMillis(), method: m.method || (m.outcome === 'opened' ? 'window' : 'copy'), classCode: m.classCode || null });
  if (m.action === 'content_assigned' && (m.count || 0) > 0) push(assigns, e.uid, { ms: e.ts.toMillis(), classCode: m.classCode || null });
}
// classes:  classrooms where teacherUid in teachers
// members:  classroom_members where classroomCode in codes (30 per 'in' query) -> { uid, joinedAt, joinSource }
// finished: sessions / game_scores by uid (30 per 'in' query) -> metrics.js
// came back: the same sessions, distinct UTC days of learning actions after the first
```

**Index.** `firestore.indexes.json` has no `(stream, event, ts)` index today. Add one with the view, or filter `event` in memory after a `stream`/`ts` query.

## How to show it (the small-sample rule)

- **Under 10 teachers in either group → "Too few to compare yet."** Show the two counts ("4 shared · 21 didn't") and no percentages, no difference and no chart. The same rule applies per class: under 10 classes in a group, no per-class figure.
- **A count beside every percentage:** "62% (18 of 29 students)". Never a bare %.
- **No claims of cause.** Teachers choose to share, so the groups differ before anything happens. Write "Teachers who shared … ; teachers who didn't …", never "sharing raises", "leads to" or "because". Put one line under the figures: *"Teachers chose whether to share, so this shows a difference, not its cause."*
- **No names.** Groups and counts only: no teacher, student or class named, no class code shown, and no per-teacher row. Admin only (Insider), like every `insider_summary` document.
- Show the window and the date the data was complete from (the AA-150 deploy).

## What this does not collect (on purpose)

No Google data of any kind: no Classroom API, no Google account, no course or post IDs, and no confirmation that a post was made. No new student-facing collection. The only student-side addition is the constant `'gc'` on a membership row. Nothing typed and nothing identifying is added to any event: `classCode` is a code, never a name.
