# The live kit: Teach it live (TL1, AA-188, 2026-12-23)

One shared kit lets a teacher run a lesson with the whole class: the story is on the board, every student answers on their own device, the board shows counts, the class talks, votes again, then checks the answer. **The Dig is the first lesson; Privacy & Security (TL2, AA-189) is the first lab; the three Real World Ready labs (TL3, AA-205) share one adapter; What Did You Just Tell It? (WT1, AA-216) is the second simulation.** A lesson joins by handing the kit one object; it never gets its own copy.

The approved mockup and the words are on the Notion row for AA-188.

## The switch

`PRODUCTION_TEACH_LIVE` in `public/js/site-config.js`, one switch per lesson. **All five on since 2026-12-24: The Dig, Privacy & Security, Reading the Room, Conflict Has a Winner and Money as a Skill.** **What Did You Just Tell It? on since 2026-12-25** (AA-216). **Talking Through Conflict on since 2026-12-27** (AA-266); `check-modules` keeps a lesson's switch off while its registry row is `hidden`, or while it is in that script's `LIVE_PENDING` (a lesson students already have, whose live check hasn't passed). **Math with Jodi on since 2026-12-28** (AA-282), after a live class with a UAT-TEST teacher and two students. **The Figure-It-Out Fair on since 2026-12-29**, on William's word: the teacher's side was run on the live site in a UAT-TEST class with counted hands; students on devices are tested against the emulators only (`tests/the-figure-it-out-fair-live-walk.test.mjs`). `LIVE_PENDING` is empty now. Off, or not listed: on the live site only a UAT-TEST teacher or an admin who opened a page with `?live=preview` sees the button. On: every signed-in teacher with a class. It hides the button only; what anyone may read or write is `firestore.rules` 6g.

## Mission Control: the board's frame and the private view (WT2, AA-217)

**On the board.** Every live lesson gets the same frame: the orbit photo the site already hosts, a strip that says **Mission Control** with the class's name, and a track from Join, through each vote, to Solo and Debrief. Questions stay on a plain light card, and each lesson keeps its own story and pictures. The end is for students: **Mission complete**, the lesson's one takeaway, and, if a vote went up after talking, the one that went up most. No report is on the board; one line tells the teacher where it is.

**The private view** is **Live now**, a tab in the dashboard's Class section (`/#live`) that shows while one of the teacher's classes is live. She opens it on her phone or in a second window. It lists who has answered each vote, who the class is waiting on, who has finished alone, and then the report.

- **Whether, never what.** A student's screen says "Only you can see what you picked." The view turns each ballot into yes or no as it arrives (`live-view.js`, `voted: !!b.pick`) and nothing after that line can see a letter.
- **Nothing is stored, and there is no new rule.** It reads `live/now`, `live_ballots` and `classroom_members`, which 6g and 6b already let the class's own teacher read. A ballot is written over at the next vote, so who answered an earlier vote is only what this page has seen while it was open. Opened late, it says so and marks nobody as having missed a vote.
- **A vote by raised hands has no names**, and the view says that.
- It adds one listener on `live/now` per class the teacher has, and one on the ballots and one on the members of the class that is live: about 30 reads to open, and one more for each ballot written.

**Its switch** is `PRODUCTION_MISSION_CONTROL` in `site-config.js`, one for all six lessons. **On since 2026-12-26**, after a live check with UAT-TEST accounts. Off, the board, its report and the Class tab are as they were; a UAT-TEST teacher or an admin sees it with `?live=preview`.

## The files

| File | Job |
|---|---|
| `public/js/live-core.js` | The rules, with no page: the record's shape, every move of the board, counting, the report. `LIVE_LESSONS` is the list of lessons the kit knows. |
| `public/js/live-board.js` | The teacher's board, from the lobby to the report. |
| `public/mission-control/live-view.js` | The private view (AA-217). `teacher.js` mounts it as the Class section's Live now tab. |
| `public/js/live-seat.js` | One student's screen. |
| `public/js/live-watch.js` | "Is this class live now?" for the student's Home and `/join/`. |
| `public/jsh/shared/lab-live.js`, `lab-live.css` | What a scrolling lab needs and The Dig already had: the board over the page, the buttons, a student's seat and their saved place. |
| `public/jsh/real-world-ready-lab/rwr-live.js` | The one `cfg` for Reading the Room, Conflict Has a Winner and Money as a Skill: their stops, pictures and class recap, read from each page's own words. |
| `public/assets/css/live-kit.css` | The look of both screens (`lk-*`). |
| `functions/live-sweep.js` | Deletes ballots a class left behind, once a day, inside `channelPull`. |

## What is stored

All of it is under `artifacts/{appId}/classrooms/{code}/`:

- **`live/now`**: the one live record. Lesson, stop, phase, round, answer order, and counts once shown. Only the class's teacher writes it; only its members and teacher read it. The board is drawn from this record alone, so a reload, a dropped connection and a late joiner all land in the right place by reading one document.
- **`live_ballots/{uid}`**: one small document per student, written over at each vote: a letter, the stop and the round. Never a name. That student and the teacher can read it. All of them are deleted when class ends.
- **`live_results/{run}`**: what is kept. How many picked each answer, per stop and round. No student id. Deleted with the class.

A class is over when the teacher presses **End class**, or after 3 hours with no change (`OVER_MS`; the rules and the sweep use the same number).

**Counts are exact** because voting closes first (phase `count`, and the rules refuse a ballot in it), then the board reads every ballot from the server, then it writes the counts.

**Live votes are never a student's own work.** They don't reach skills, first tries, scores or finishes. The lesson saves only the student's place: The Dig keeps the class's cases in `state.live`, apart from `state.picks`; the labs keep their stops in `state.live`, apart from `state.answers`; What Did You Just Tell It? keeps its votes in `state.live`, apart from `state.first`.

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

1. In the registry row: `"classFormat": "live"` and `liveStops` (each stop's id, title, choices, answer and skill), or `liveStopsFrom` for a series. `check-modules` fails a row without them.
2. Add the lesson to `LIVE_LESSONS` in `live-core.js`.
3. Give it a switch in `PRODUCTION_TEACH_LIVE`, `false` until its live check passes.
4. On the page, build one lesson object and call the kit. The Dig's is `LESSON` in `public/simulations/the-dig/index.html`. What it holds:

| Field | What it is |
|---|---|
| `id`, `name` | The registry id and name. |
| `groups`, `groupAsk`, `firstGroup()` | The levels, and the question that asks for one. In a lab or simulation on `lab-live.js`, the teacher picks one before the lobby; `firstGroup()` says which is ticked first (AA-255). `film(group)` and `scene(phase, stop, group)` are told which. |
| `playOn(o)`, `playWord` | Optional (AA-255). Plays the class's top choice on, after a vote with no right answer: see below. |
| `noPlace` | Optional (AA-255). The lesson keeps no place in the middle, so a student whose class has ended is never told their place is saved. |
| `stops(group)` | The stops, in order: `{ id, title, setup, q, opts: [[id, words, right?]], head, body, deep, hit, miss, challenge, tag, before }`. A stop may carry its own `answerWord` ("What's true" for a question of fact). A choice may carry a second line: `[id, words, right?, second line]`. `tag` replaces "Case 1 of 6" when the lesson numbers its own cases. |
| `order(group)` | The answer order for this class, `{ stop: [choice ids] }`. |
| words | `stopWord`, `checkWord`, `answerWord`, `agreeWord`, `hitWord`, `deepWord`, `talkAsk`, `talkSeat`, `paceWords`, `aloneButton`, `ownText`, `reportHead`, `reportHits`, `reportAlone`. |
| `debrief(counts)`, `debriefHint` | Optional. An ending for the board, as HTML with an `h2 tabindex="-1"`. It adds **Play the debrief** while students work alone, and it is the main button once everyone here is done. The hint says when to play it. |
| `takeaway` | `{ head, line }`: the one thing to leave with. The board ends on it (AA-217). |
| `sky`, `ownHead`, `ownLine` | Optional (AA-217). `sky`: more screens that sit on the photo instead of a light card (`['film', 'debrief']`), for a lesson with no picture side there. `ownHead`, `ownLine`: the title and line over the counts while students work alone. |
| `host` | Where the board draws: `{ body, foot, bar }`. |
| `enter(what)`, `leave()`, `resume(record)`, `remember(code)` | The page going in and out of live. |
| `film(done)`, `scene(phase, stop, index)` | The intro, and what the lesson's own scene shows in each phase. |
| `before(stop, ready)` | Only if a stop has `before: { setup, todo, note }`: something to do on the board first. The picture side draws it (`scene('before', stop)`), and the page calls `ready()` when it is all done, which turns on **Open the vote**. |
| `lobby()`, `lobbyText` | Optional (WT1, AA-216). Something a student does alone while the class joins: see below. `lobbyText` is the one line the board shows about it. |
| `say(text)`, `hear(stop)` | The page's screen-reader line, and a Hear button if it has a voice. |
| `take(stop, hit)` | What a student sees at the reveal, under the answer. |
| `savePlace({ group, done })`, `solo({ group, done })`, `pause()` | The student's place, their own pace from the next stop, and back to the class. |

### A story (La Habana, AA-267; La selva, AA-286; El Mundial, AA-287; El Viaje, AA-288)

`public/espanol/la-habana/live.js` is a story's whole live setup, on the same `lab-live.js`. What is its own:

- **The film is the `before` step.** `before(stop, scene, ready)` moves the story's own picture onto the board and plays it from the last stop to this one; the page calls `ready()` when the film reaches the question. **Skip to the vote** ends it early.
- **Embarque is the lobby.** Each student answers four picture questions alone while the class joins. A student who has already started the story gets no lobby.
- **What stays alone:** Embarque, Aduana, Caridad's house, and any stop the class didn't reach. A vote is kept only as "the class did this one" (`state.live`), so a student who voted at a stop has no first try there, and no `firstTryPuertas` for the mastery rule.
- **La selva's `live.js` is the same setup** with its own stops, words and pictures. What stays alone there: Embarque, Aduana and any stop the class didn't reach. **El Mundial's** is the same again; its stops show the VAR's replay. **El Viaje's** too; its stops show the listener's thought.

### A series of short lessons (Math with Jodi, AA-282)

`public/jsh/math-with-jodi/js/live.js` runs all 73 lessons, one `group` each. What it added to the kit, all optional, so no other lesson changed:

- **`sections()`**, `sectionAsk`, `groupName(group)`: too many levels for one list. The teacher picks a section, then one of its groups. She only picks from the math page's own button: on a lesson, `LabLive.start(group, ok)` starts that one, and asks which class only if she has more than one. If a class is still live in another lesson, the board says so and starts the new one.
- **Their turn** (`moves.tryIt`, `isTry`): phase `film` at that stop with **round 3**. A stop with `try: true` has it after its `before` step. Each student's screen draws `tryIt(stop, box)`, the board draws `tryBoard(stop)`, and nothing is sent. No ballot is accepted in phase `film`, so it needed no new rule.
- **`html(text)` and `plain(text)`**: the lesson's own way to write a fraction or a power, and the same line for a label or a screen reader.
- **`pic`, `picAfter`** on a stop: its picture on the student's screen. **`marks`**: other marks than A to F. **`title` equal to `q`**: the question is said once.
- **`noFilm`**: Launch goes straight to the first vote. `takeaway`, `ownLine` and `ownText` may be functions of the group. `before.title`, `before.tag` and `before.go` name that step.
- **`local: true`** (in the `cfg` for `lab-live.js`): a teacher with no class, or nobody signed in, gets the same board with raised hands. Nothing is read or written, and there is no report.
- **In the registry**, `liveStopsFrom` names a generated file, `{ lessons: [{ id, name, topic, ask, watch, stops }] }`, instead of listing `liveStops` in the row. `check-modules` holds each lesson to the same rules. The report and Live now name the lesson from it.

### Nine booths (The Figure-It-Out Fair)

`public/simulations/the-figure-it-out-fair/live.js` runs nine booths, one `group` each, picked on the board or started from a booth. What is its own:

- **The questions are fixed** (`class.js`): three for each booth, one for each bulb. A student alone still gets new ones. `npm run build:fair-live` writes them for the report; the teacher's `ask` and `watch` lines go there and on the paper key, never on the board.
- **Jodi's explainer is the first stop's `before` step.** `play(id, null, scene)` draws it on the picture side, with her voice. **Open the vote** is on from the start.
- **A choice can be a picture.** Its words are the choice's text (a screen reader and the hands use them) and `html()` gives the drawing.
- **What stays alone: the ribbon round.** A bulb the class lit is lit for each student there, with no tries counted. If the class stops early, they light the rest first.
- **`local: true`** is its Present mode: raised hands, nothing read or written. **Paper:** `#<booth>-paper` (`paper.js`), one page of questions and one of answers.

### One week of a course (Español, Level 1, AA-268)

`public/espanol/nivel-1/js/live.js` runs Week 1 on the same `lab-live.js`. What is its own:

- **By week.** `WEEKS` holds one entry a week: its votes, what they stand for, and the piece each student does alone. Only `w1` is built, so `groups` is empty and there is nothing to pick. Weeks 2 to 4 go in as `w2` to `w4`, and `groups` then lists them.
- **The film is the course's own.** Each stop's `before` step plays the week's video or story up to the question (`CURSO.video(id, { from, to })`, `CURSO.lines`), with **Skip to the vote**. The video's own questions are left out. After the answer the scene plays on. The board's traveler is always José, whose lines are recorded.
- **The lobby** is the course's own traveler page. A student who has a traveler skips it.
- **Big enough for the back row** (`fit()` in `live-board.js`, `.lk-fit` and `.lk-tight` in `live-kit.css`): on every screen with choices, the question and the choices take the biggest size that fits the panel: 30px at 1366×768, up to 44px on a bigger board, never below the lesson's own. If the question is too long even at that size, the second vote's reminder, the bar and some space go first. A lesson sets nothing. On one column (820px and under) it is off.
- **Off the screen together** (`lesson.together: { go, tag, title, say, seat: [head, line], body }`, optional): after the last vote the board shows something the class does with no screens, and students see `seat`. The record says phase `film`, last stop, **round 4** (`moves.together`), so no ballot is accepted and it needed no new rule. Nothing is sent, saved, typed or recorded. `aloneButton` names the button that goes on from there.
- **What the teacher could say** (`say` on a `liveStop`, `liveSay.together` on the row): shown only in her private Live now view, never on the board.
- **Hearing a choice.** The question can be heard at any time (**Hear it again**); a Spanish choice only once the answer is up.
- **A vote is a place** (`state.live`): on the path the video or story says "done with your class", and still opens. It is never a finished stop, a first try, a passport line or the stamp. A student whose class stopped early gets the video or story it didn't finish, then the first practice day.

`cfg.lang` and `takeaway.lang` (both optional) say which language the board, the seat and the last line are in.

The two-page teacher guide is `scripts/guides/espanol-level-1-week-1.html`, printed by `node scripts/guides/build.mjs`. A test holds it to every Spanish line the board plays.

### A Digital Decisions lab

A lab is a page that scrolls, so `/jsh/shared/lab-live.js` builds the board and calls the kit. The button goes in any `[data-teach-spot]`; a spot can bring its own words and its page's button style (`data-teach-spot="Teach Week 1 live" data-teach-class="b w"`, Español, Level 1). The page loads `live-kit.css`, `lab-live.css`, `site-config.js`, `present-mode.js` and `lab-live.js`, then calls `LabLive.init(cfg)`; the header of `lab-live.js` lists what `cfg` holds, and `startLive()` in Privacy & Security is the example. A lab with no voice recordings has no start card, so it gives the button a place at the top of the page: an empty `<div data-teach-spot>`. Four things the page itself must do:

- Save nothing while `LabLive.joined && !LabLive.placed`: a student's saved place is read first, so a slow read is never written over.
- Stay quiet while `LabLive.holds()`: no start card, no scrolling, no voice.
- Mark the class's Cases as a place (`state.live`), never as answers.
- Say where a student working alone is, with `LabLive.at(case, lastCase)`.

Open the page at `#teach` (or `#teach=CODE`) for a teacher and `#live=CODE` for a student. The code stays after the `#`, which browsers never send to a server.

### Something to tap before the vote (TL3, AA-205)

The new kid's five days, the teacher's desks, two messages: the teacher does it on the board with the class, and the vote opens after. The record says phase `film`, with that stop and **round 0** (`moves.before`), so it needed no new rule: no ballot is accepted, and students see "Eyes on the board". What was tapped is a view of the board only. A reload starts that step over, and it is never saved.

### Something to do alone in the lobby (WT1, AA-216)

`lesson.lobby()` is asked once, when a student lands in the lobby. It returns `null` (nothing to do, or already done) or `(box, done) => {}`: the lesson draws in `box` and calls `done()`. The kit then shows "You're in" as usual. What the student did is the lesson's own to keep, in that student's own saved place. The kit never puts it on the live record or a ballot, so it needed no new rule. When the class moves on, it's put away, finished or not. A student who joins after the lobby never sees it.

The Dig uses it for its warm-up wall (DL1, AA-221): three layers to tap, oldest first. The order is `state.warm` in the student's own place, and only their own dig report reads it back. The wall never calls `done()`: it says "You're in" itself and stays up, so a student can undo until the class starts. The Dig also has a `debrief`: Case 1's first vote and the vote after talking, from the counts the board already showed.

What Did You Just Tell It? uses it for the "before" message, so its ending can compare before and after. No lobby message means the ending shows Monday only.

### A vote with no right answer (TC1, AA-255)

Some questions have better and worse lines, and no right one. A stop with `noAnswer: true` is a vote the kit never marks:

- **The stop** carries `back(id, record)`, what comes back to each choice; `backWord`, who says it; and its own `checkWord` and `head`. No choice has the third `true`.
- **The registry's `liveStops` row** says `"answer": null` and gives each choice's `words`, because the report has no answer to count and must name the lines.
- **The board** shows the split, never a color or a mark. Where the answer would go, it lists each line with what they say back.
- **A student's screen** shows their own line and what comes back to it.
- **The report and Live now** show how many picked each line, before and after talking (`splitTable` in `live-core.js`). It never gives a share, never says a vote "went up", and is never the one to look at again.

`playOn({ stop, choice, record, body, foot, scene, letters, done, doneWord, say })` then plays the class's top line on. A tie gives one button for each. It is a view of the board only: the record stays where it is, nothing is written, and a reload lands back on what they say. `done(true)` goes to the next step, `done(false)` back to the votes.

A stop without `noAnswer` works as it always has. Talking Through Conflict is the only lesson that uses it.

## Rules that don't bend

- No typed text, on either side. The one input is a hand count.
- No name and no "who" on the board. Counts only. Names are in the teacher's private view, and there only whether a student answered, never the choice.
- No uid, name, class code or ballot in an analytics event. Students send nothing about a live class.
- Everything a student sees is the lesson's own text, looked up by id. Nothing on the record is shown as it is.

## Tests

`tests/live-core.test.mjs` (in `npm test`), the 6g block of `tests/firestore-rules.test.mjs`, `functions/test/live-sweep.test.js`, and `npm run test:teach-live`: 30 students at once, both screen sizes with axe on every screen, a class nobody ends, who sees the button, and the warm-up wall and the debrief. `npm run test:privacy-live` does the same for Privacy & Security at three sizes, plus a student's saved place. `npm run test:rwr-live` does it for each Real World Ready lab, plus the things to tap and one class with raised hands only (`RWR_LAB=<id>` runs one lab, which is how CI splits it). `npm run test:talking-live` does it for Talking Through Conflict: 30 students at once with a vote that has no right answer, three sizes with axe, a tie, the play-on, and all five levels by raised hands. `npm run test:math-with-jodi-live` does it for three Math with Jodi lessons, and `npm run test:math-with-jodi-live-every` runs all 73. `npm run test:tell-it-live` does it for What Did You Just Tell It?: 30 students at once, the lobby message, three sizes with axe, a whole class by raised hands. All share `tests/helpers/live-walk.mjs`, which also opens the private view beside the board: every name is there, none is on the board, no choice's words or letter is in the view, and axe passes. `teach-live` walks the board with Mission Control switched off too.
