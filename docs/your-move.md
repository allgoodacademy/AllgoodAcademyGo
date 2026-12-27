# Your Move

A decision-making game for grades 6 to 12, at `/your-move/` (YM1, AA-262). Five levels, 5 to 8 minutes each. Life deals the cards; the student decides what to play, and every move has a price. The build is the approved v1.4, split into files. Its words, pictures, sound and rules are William's: change one only when he asks.

## It is hidden until YM2

YM2 adds the free teacher guide, then opens both on the same day:

```bash
node scripts/lesson-switch.mjs your-move on
```

That opens the page, the row on Home, Assign, search, the Help article and the sitemap, and marks the game New from that day. Commit what it changes. Before running it, give `<p id="guide" hidden>` in `index.html` its link and take off `hidden`. To hide it again, `off --reason "…"`. `scripts/check-modules.js` fails if the parts ever disagree.

It is hidden the way Talking Through Conflict is (`"hidden": true` on its registry row). The page has `noindex` and opens for anyone who has the address. An admin or a UAT-TEST teacher sees it on Home and can assign it after opening the site with `?live=preview` (`AG_CONFIG.previewFor`), on any host. Their students find what they were assigned.

## The files

| File | What it is |
|---|---|
| `index.html`, `lesson.css` | The page: the table of levels, the stage, the For teachers note (with the Mary Schmich credit) |
| `clips.js` | What every clip says, and when each word is said. Generated from `scripts/your-move/clips-index.json` and `film-captions.json`. Never edit a time |
| `art.js`, `cast.js` | The cards and the opening film; the people. The bigger happy faces are for this game only |
| `site.js` | What is saved, what is sent, Present mode |
| `game.js` | The game |
| `/assets/audio/your-move/` | 140 clips, one file each |

## The voice drives the picture

There is one clock. While a clip plays, the clock is the clip's own time, so a caption, a stamp or a card lands on its word. `wt()` finds when a word is said; nothing is timed by hand.

- A level's clips are fetched when it opens, three at a time, the round being played first. The level before is let go.
- A clip that is late holds the picture ("Loading the sound."). One that can't load is skipped: the captions carry the line at the same speed.
- Never re-cut, re-encode or re-time a clip. `tests/your-move.test.mjs` measures every file and compares every time.
- The serious messages at the end of Levels 1, 3 and 5 have no Skip, in Present mode too. Their words are pinned in the same test.

## What is saved, sent and counted

A level is finished when its ending plays. Finished levels follow the student (`module_progress/your-move`). A level left in the middle starts again. Every level is always open; Level 5 only suggests saving it for last.

Skills count from the first try ever at ten items (docs/skills.md). Which move a student plays, which dream, the day guessed and taking a move back are never judged and never sent. There is no score. Fields and events: docs/data-dictionary.md.

## Assigning

A teacher assigns the whole game or one level. The class keeps one id (`assignedSims`) and, for one level, its slug in `assignedMode['your-move']` (a chosen student's list uses `mode`). One assignment at a time: assigning another level takes the first one's place, and the sheet says so.

## Tests

`npm test` runs `tests/your-move.test.mjs`. The walk is `npm run test:your-move-walk`.

**Live check:** `node scripts/uat/ym1-live.mjs <suffix> [folder]` plays one level alone, one assigned and one in Present mode on the live site with UAT-TEST accounts, then deletes the class and the sign-ins.
