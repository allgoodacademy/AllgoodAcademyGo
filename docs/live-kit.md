# The live kit: Teach it live (TL1, AA-188, 2026-12-23)

One shared kit lets a teacher run a lesson with the whole class: the story is on the board, every student answers on their own device, the board shows counts, the class talks, votes again, then checks the answer. **The Dig is the first lesson.** A lesson joins by handing the kit one object; it never gets its own copy.

The approved mockup and the words are on the Notion row for AA-188.

## The switch

`PRODUCTION_TEACH_LIVE` in `public/js/site-config.js`. **On since 2026-12-24.** Off: on the live site only a UAT-TEST teacher or an admin who opened a page with `?live=preview` sees the button. On: every signed-in teacher with a class. It hides the button only; what anyone may read or write is `firestore.rules` 6g.

## The files

| File | Job |
|---|---|
| `public/js/live-core.js` | The rules, with no page: the record's shape, every move of the board, counting, the report. `LIVE_LESSONS` is the list of lessons the kit knows. |
| `public/js/live-board.js` | The teacher's board, from the lobby to the report. |
| `public/js/live-seat.js` | One student's screen. |
| `public/js/live-watch.js` | "Is this class live now?" for the student's Home and `/join/`. |
| `public/assets/css/live-kit.css` | The look of both screens (`lk-*`). |
| `functions/live-sweep.js` | Deletes ballots a class left behind, once a day, inside `channelPull`. |

## What is stored

All of it is under `artifacts/{appId}/classrooms/{code}/`:

- **`live/now`**: the one live record. Lesson, stop, phase, round, answer order, and counts once shown. Only the class's teacher writes it; only its members and teacher read it. The board is drawn from this record alone, so a reload, a dropped connection and a late joiner all land in the right place by reading one document.
- **`live_ballots/{uid}`**: one small document per student, written over at each vote: a letter, the stop and the round. Never a name. That student and the teacher can read it. All of them are deleted when class ends.
- **`live_results/{run}`**: what is kept. How many picked each answer, per stop and round. No student id. Deleted with the class.

A class is over when the teacher presses **End class**, or after 3 hours with no change (`OVER_MS`; the rules and the sweep use the same number).

**Counts are exact** because voting closes first (phase `count`, and the rules refuse a ballot in it), then the board reads every ballot from the server, then it writes the counts.

**Live votes are never a student's own work.** They don't reach skills, first tries, scores or finishes. The lesson saves only the student's place: The Dig keeps the class's cases in `state.live`, apart from `state.picks`.

## Reads and writes

For a class of 30 through six cases with a second vote on each, about 52 moves of the board:

| | Reads | Writes |
|---|---|---|
| The live record: 30 students and the board, once per move | about 1,600 | 52 |
| Ballots: the board watching them, plus one full read per count | about 750 | about 390 |
| Rules lookups (each ballot checks membership and the record) | about 800 | |
| Kept counts, and places saved | | about 200 |
| Deleting the ballots | 30 | 30 deletes |
| **One class** | **about 3,200** | **about 700** |

Nothing here grows with the size of the database: every read is one document in one class, or that class's own ballots. A student's Home adds one listener on one document per class. A class report adds at most 20 documents.

## Adding a lesson

1. In the registry row: `"classFormat": "live"` and `liveStops` (each stop's id, title, choices, answer and skill). `check-modules` fails a row without them.
2. Add the lesson to `LIVE_LESSONS` in `live-core.js`.
3. On the page, build one lesson object and call the kit. The Dig's is `LESSON` in `public/simulations/the-dig/index.html`. What it holds:

| Field | What it is |
|---|---|
| `id`, `name` | The registry id and name. |
| `groups`, `groupAsk` | The levels, and the question that asks for one. |
| `stops(group)` | The stops, in order: `{ id, title, setup, q, opts: [[id, words, right?]], head, body, deep, hit, miss, challenge }`. |
| `order(group)` | The answer order for this class, `{ stop: [choice ids] }`. |
| words | `stopWord`, `checkWord`, `answerWord`, `agreeWord`, `hitWord`, `deepWord`, `talkAsk`, `talkSeat`, `paceWords`, `aloneButton`, `ownText`, `reportHead`, `reportHits`, `reportAlone`. |
| `host` | Where the board draws: `{ body, foot, bar }`. |
| `enter(what)`, `leave()`, `resume(record)`, `remember(code)` | The page going in and out of live. |
| `film(done)`, `scene(phase, stop, index)` | The intro, and what the lesson's own scene shows in each phase. |
| `say(text)`, `hear(stop)` | The page's screen-reader line, and a Hear button if it has a voice. |
| `take(stop, hit)` | What a student sees at the reveal, under the answer. |
| `savePlace({ group, done })`, `solo({ group, done })`, `pause()` | The student's place, their own pace from the next stop, and back to the class. |

Open the page at `#teach` (or `#teach=CODE`) for a teacher and `#live=CODE` for a student. The code stays after the `#`, which browsers never send to a server.

## Rules that don't bend

- No typed text, on either side. The one input is a hand count.
- No name and no "who" on the board. Counts only.
- No uid, name, class code or ballot in an analytics event. Students send nothing about a live class.
- Everything a student sees is the lesson's own text, looked up by id. Nothing on the record is shown as it is.

## Tests

`tests/live-core.test.mjs` (in `npm test`), the 6g block of `tests/firestore-rules.test.mjs`, `functions/test/live-sweep.test.js`, and `npm run test:teach-live`: 30 students at once, both screen sizes with axe on every screen, a class nobody ends, and who sees the button.
