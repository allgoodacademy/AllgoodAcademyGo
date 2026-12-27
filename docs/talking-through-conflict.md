# Talking Through Conflict (AA-255)

`/simulations/talking-through-conflict/`: five short conversations with a friend, a classmate or a groupmate. A student picks a line, sees what comes back, looks back at what they said, tries a different line, and meets the same skill once more in a new scene. Built from the approved v2.1. **Built and hidden (TC1, 2026-12-27). TC2 adds the teacher page and the paper partner cards, then opens it.**

## The switch, and how TC2 opens it

The switch is `"hidden": true` on the lesson's row in `public/data/modules-registry.json`, the one the registry already had for Pattern Lab. While it is there, the lesson is on no page: no tile, hub card, search result, sitemap line or Assign row. The page itself has `noindex` and opens for anyone who has the address, like every lesson.

**Who sees it anyway:** an admin or a UAT-TEST teacher who opens the dashboard with `?live=preview` (`AG_CONFIG.previewFor` in `public/js/site-config.js`). They can open it from the dashboard, assign it, copy a link to one level, press **Teach it live** and read its reports. A student in that teacher's class finds it on Home, because it was assigned.

To open it:

1. Delete `hidden`, `hiddenSince` and `hiddenReason` from the registry row.
2. Run `node scripts/check-modules.js`. It names each thing that must now agree, and fails until it does: take `noindex` off the page, set `'talking-through-conflict': true` in `PRODUCTION_TEACH_LIVE`, and run `npm run build:how-i-build` for the sitemap and `npm run build:for-teachers` for its row on `/for-teachers/standards/`. Its teacher page is a row in `public/for-teachers/hub-data.js` and a playbook in `content/playbooks/`.
3. Run `npm run build:search-index` and `node scripts/sync-functions-shared.js`.
4. Add the Help article below to `public/help/help-data.js`, name the lesson in the Help article `teach-live`, and set `help: talking-through-conflict` in `docs/playbook/talking-through-conflict.md`. They wait because everything in the Help Center is public.

### The Help article, ready to paste

```js
{
    id: 'talking-through-conflict', who: 'teacher', group: 'Your class', read: '30-second read',
    title: 'Teach Talking Through Conflict',
    steps: [
        'Open **Talking Through Conflict** and press **Assign…**. It has five levels, about 5 minutes each (our estimate). Students can play them in any order.',
        'To send the class to one level, open **Link to one level** and press **Copy link**.',
        'To run it with the class, press **Teach it live** and pick a level. Everyone votes on what they\'d say first, then the board plays the conversation on. No line is marked right or wrong.',
        'To see results, open **Class**, then **Reports**, then **Simulations**. You see which levels each student played and what they got right on the first try.',
    ],
    tip: 'no devices? Press **Count hands** in the live lesson, or use **Present**.',
    words: 'conflict resolution friends group project feedback argue sel speak up middle school high school talk',
},
```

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
