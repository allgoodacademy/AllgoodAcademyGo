# Open view: teachers can open everything

Approved by William on 2026-12-29. A signed-in teacher can open every week, case and level, in any order. Students keep their locks.

## The one rule

`public/js/open-view.js` (`window.AgOpen`) answers it for every lesson. A lesson never decides for itself.

| Who | `open()` | `quiet()` |
|---|---|---|
| Student, or signed out | no: the lesson's own locks | no: saved as always |
| Signed-in teacher | yes | yes: nothing saved, sent or marked done |
| The same teacher after "See it as a student" | no | yes |
| Look inside (`?look=1`) | yes | yes, and no sign-in or session starts |

- Until the account is known, and when it can't be read, the answer is the student's view. It opens by itself when the account arrives, and a failed read is tried again.
- Nothing is kept in the browser. The dashboard's own "See it as a student" (`aa_asstu`, that tab only) carries in, and can only put locks back.
- A student who types `?look=1` sees everything and saves nothing, so it can't become progress. Leaving the page ends it.
- Answers and teacher-only pages stay closed in Look inside: the page never learns of an account.
- Paid items, Pro and teacher guides are not lessons, and this rule never opens them.

## A new lesson

1. Load `/js/open-view.js` before `/js/story-tracking.js` and the lesson's script, and `/assets/css/open-view.css`.
2. Call `AgOpen.start()` once. A story page passes `StoryTrack.teacher`.
3. Where it draws or checks a lock, ask `AgOpen.open()`. Ask every time.
4. Where it saves, sends or marks something done, ask `AgOpen.quiet()` first. Wait for `AgOpen.settled` before a first save.
5. Put `AgOpen.line()` on the page, and draw the page again in `AgOpen.on(fn)`.

`tests/open-view.test.mjs` fails a lesson that has a lock and doesn't ask.

### A lab or a game

Load `/js/present-mode.js`, then `<script src="/js/open-view.js" data-lab="#lab"></script>`, before `/js/auth-core.js`. `data-lab` is what the line goes above. It then does steps 2, 4 and 5 by itself: a Case, a finish, a step or a place is not written while `quiet()` is true. The lab still asks `AgOpen.open()` where it locks, and draws again in `AgOpen.on(fn)`. Words that are only true with locks carry `data-ag-locks`. A lab ignores `?look=1`: Look inside is for Español only.

## Labs and Take the Bait

15 labs open every Case (AI Decisions 4, Digital Decisions 4, Real World Ready 3, Room to Think 4). A teacher's Next moves nothing on, so the student view shows the place they really reached. Take the Bait opens its five levels and its field guide; its stars go back to what was earned when they return to the map.

Not locks, and left alone: a step that waits for an answer (Room to Think Challenge, Water Cycle, The Dig, Present mode's reveal). They are the order of one sitting.

## Español, Level 1

Every week opens. A practice asks which of its four days to open. Coming back to the path puts the teacher's own saved place back as it was (`put()` in each unit's `js/site.js`), so a look never changes it. Teach Week 1 live saves where the class is, as before.
