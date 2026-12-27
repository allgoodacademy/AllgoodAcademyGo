# Talking Through Conflict (AA-255)

`/simulations/talking-through-conflict/`: five short conversations with a friend, a classmate or a groupmate. A student picks a line, sees what comes back, looks back at what they said, tries a different line, and meets the same skill once more in a new scene. Built from the approved v2.1. **Built and tested 2026-12-27 (TC1). Out for everyone the same day (TC2, AA-266), with its free lesson plan.**

## Where it is

- **Students and visitors:** the Simulations page, search, the sitemap, and Home once a teacher assigns it.
- **Teachers:** **Teach it live** for every teacher with a class (`PRODUCTION_TEACH_LIVE`), Assign, a link to one level, and the Help article `talking-through-conflict`.
- **The lesson plan:** `public/for-teachers/guides/talking-through-conflict-lesson-plan-v1.0.pdf` (11 pages, free). `pdfUrl` in `plan-config.js` puts it on the lesson's page in the dashboard; its row in `hub-data.js` puts it in For teachers. The signed-out For teachers page links it, and so does its playbook, `/for-teachers/talking-through-conflict/` (`content/playbooks/`). Page 3 names **Teach it live**, **Let them finish on their own**, **End class**, **Present mode** and **Assign…**: renaming one of those buttons means a new PDF. The QR code on page 1 opens the lesson with `utm_source=site&utm_medium=pdf&utm_campaign=talk-conflict`, so a scan counts as a visit from our own site. The TPT listing has its own copy, tagged `utm_source=tpt`, which is not in this repo.

**To hide it again:** put `hidden`, `hiddenSince` and `hiddenReason` on its registry row and run `node scripts/check-modules.js`, which names each thing that must agree (`noindex`, the live switch, the sitemap, For teachers). Hidden, only an admin or a UAT-TEST teacher who opens the dashboard with `?live=preview` sees it (`AG_CONFIG.previewFor` in `public/js/site-config.js`).

## Sources, opened 2026-12-27

- **Level 1's light bulb:** Eyal, Steffel & Epley (2018), JPSP 114(4), 547–571. The abstract reports 25 experiments, no consistent evidence that taking someone's perspective made people more accurate, and a final experiment where conversation did.
- **Level 4's light bulb:** Dungan & Epley (2024), JEP: General 153(3), 779–797. Recalled, imagined, simulated and real confrontations: people overestimate how negatively others respond.
- **Standards:** the CASEL framework page. Asking an open question is Relationship Skills (communicating clearly, negotiating conflict), looking past a label is Social Awareness (taking others' perspectives), sorting feedback is Self-Awareness (recognizing one's strengths and limitations).

## The files

| File | Job |
|---|---|
| `model.js` | Every word, line, reply and ending, exactly as approved. `tests/talking-through-conflict.test.mjs` holds its hash: a wording change is William's. |
| `shell.js` | The faces, the events, what counts, and the student's saved levels. |
| `play.js` | The screens, Present mode and the live lesson. |
| `lesson.css` | The look. Page-local. |

## What counts

First try only: `l1-know`, `l1-new`, `l2-new`, `l4-new`, `l5-sort`, `l5-new`. The conversations never count. Level 3 has no right answer: `l3-cost` and `l3-new` are sent as `sim_predict` with no `match`, and have no skill in the registry, because a registry item with a skill is read as right or wrong. The page still says what the student practiced ("I can pick the choice that fits what matters, and name what it costs"). See `docs/skills.md`.

Pressing **Try a different line here** sends `sim_retry` with the item, the line it goes back from and which take it is. Events carry ids, never the words (`docs/data-dictionary.md`).

A level is done at its wrap, and one level finishes the lesson. Finished levels are saved to `module_progress/talking-through-conflict`. Leaving in the middle keeps the answers already given and starts that level again.

## Live

The kit's `groups` are the five levels. Each has one vote, its opening line, and the vote has no right answer (`docs/live-kit.md`). After the vote the board plays the conversation on from the class's top line, with raised hands and nothing saved.

## Tests

`tests/talking-through-conflict.test.mjs` (in `npm test`); `npm run test:talking-play` (every conversation at every size, keyboard, 200% zoom); `npm run test:talking-walk` and `npm run test:talking-live` (against the emulators).
