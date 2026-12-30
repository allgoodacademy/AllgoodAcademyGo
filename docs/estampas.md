# Estampas (AA-115, ES1, 2026-12-18)

Estampas are short Novato picture stories for Spanish 1. Each **place** (today Heredia, Costa Rica) has **niveles** (today 1–3). Diana narrates every line. Each nivel is a few scenes, then checks, then one fork, then an end. Unlike the Historias (El Viaje, La selva…), whose pages each hold their own story, every nivel is played by **one shared player** from a **data file**.

## What lives where

| Piece | Path | What it is |
|---|---|---|
| The player | `public/js/estampas-player.js` | Captions with the yellow noun highlight and the verb underline timed to the clip; scenes, checks, the fork and the end; hints; audio; telemetry. Reads everything from the nivel's `level.json`. |
| The actors | `public/js/estampas-actors.js` | Every drawing (`ART`: scenes, `CARD`: option pictures), the named actions a line can fire (`makeActions`: `crow`, `peck`…), and the hint pictures (`GL`). Pure, so Node can load it (`check-modules` does). |
| The look | `public/assets/css/estampas-v1.css` | Cached a year under a per-deploy `?v=` (CB1, `docs/architecture.md` §2 Caching): edit it in place. |
| A nivel's data | `public/espanol/estampas/<place>/n<level>/level.json` | Schema 1, below. |
| A nivel's page | `public/espanol/estampas/<place>/n<level>/index.html` | **Generated** by `npm run build:estampas`. Never edit it by hand. |
| The level map | `public/espanol/estampas/<place>/index.html` | **Generated**. Every nivel, in the suggested order, all open; ✓ on each nivel the student has finished (read from their account, below), and the first unfinished one marked as suggested. `?next=1` sends the student straight on to that one (the /join/ list links it so). The Español hub's single Estampas postcard opens it. |
| The Estampa | `public/data/espanol.json` `series` | One row per place (AA-118): id `estampas-<place>`, name, url (the level map), place, level, minutes, perLevel, blurb, `teacher { objective, line }`, added. The dashboard, the /join/ list and Mission Control use it to show the place's niveles as **one** item. |
| Progress | `public/js/estampas-progress.js` | `doneNiveles(niveles)`: the niveles this student finished, from their account's `game_scores` (`completed: true`, written by `StoryTrack.logCompletion`). |
| The card art | `public/assets/thumbs/<id>-v1.svg`, `public/assets/espanol/cards/<id>.svg` | Written by `build:estampas` from the nivel's `cardScene` **only when missing**; after that they are ordinary cached files (new art = new file name). |
| The voices | `scripts/espanol-audio/estampas-<place>.lines.json` → `public/assets/audio/espanol/estampas-<place>/` | One lines file and one manifest per **place**, shared by its niveles (`docs/espanol-audio.md`). |
| What an item measures | the registry row's `items`, and `public/data/skills-es.json` | Never in `level.json`, never in an event. |

**Why this folder layout.** `check-modules` requires every folder under `public/espanol/` to be a story or a practice game that a student can find. A series is one folder (`estampas/`), so the hub stays one card per place and adding a place or a nivel adds a folder inside it. `check-modules` knows the series folder: every place folder needs a level map and a registry row naming it, and every nivel folder must be a series row's `url` that is also in `espanol.json`.

## `level.json` (schema 1)

```json
{
  "schema": 1, "module": "estampas-heredia-n1", "series": "estampas", "place": "heredia", "level": 1,
  "label": "Nivel 1", "name": "Las afueras", "sub": "el gallo, las gallinas…",
  "map": "gallo",                 // CARD key: the picture on the start screen and the level map
  "cardScene": "amanecer",        // ART key: the card art build:estampas draws when missing
  "audio": "/assets/audio/espanol/estampas-heredia/manifest.json",
  "scenes": [ { "id": "s1", "art": "amanecer", "lines": [ LINE, … ] } ],
  "items":  [ { "id": "heredia-n1-q1", "q": "¿Quién come pasto?", "answer": "vaca",
                "options": [ { "id": "vaca" }, { "id": "gallo", "category": "other-animal" }, … ],
                "yes": "¡Sí! La vaca come pasto.",
                "replay": { "art": "patioVaca", "line": LINE } } ],
  "fork": { "id": "heredia-n1-fork", "art": "calle", "lines": [ LINE ], "ask": "¿Adónde va la vaca?",
            "options": [ { "id": "montana", "card": "montana", "label": "A la montaña", "art": "montanaFin", "lines": [ LINE ] } ] },
  "end":  { "line": "¡Pura vida!" }
}
```

A **LINE** is `{ "t": "[El gallo] {canta}.", "noun": "gallo", "verbs": ["canta"], "acts": [[0.4, "crow"]] }`:

- `[…]` is the noun (the yellow highlight). `noun` is the id of the actor in the scene that glows while the line plays.
- `{…}` is a verb (the underline), optionally with a colour: `{roja:#D7262B}`. `verbs` lists them in order, lower case. Each needs a hint picture in `GL`.
- `acts` are `[fraction, action, verbIndex?]`. When the clip's **real** length is known (`audio.duration` on `playing`), at `fraction × length` the verbs (all, or only `verbIndex`) are underlined and `action` fires. A line with verbs and no `acts` underlines them at 45%. A line that is not heard (no clip, or play refused) uses an estimate and shows its text.
- An option id or a picture key may carry an argument after a colon: `pollitos:3`, `garzaEn:arbol`, `yigu:#9C7A55`, and the scene `ruedaPaint:#D7262B`.

Behaviour that is fixed in the player, not in data: **fixed item order, shuffled options**, one tap locks an answer, a **wrong pick replays the scene** the answer is in (`replay`), then asks again (no red X); a right pick plays `yes`. Hints are picture first, English on a second tap (`¿En inglés?`), **never during checks**, English on by default and **pictures only in class (Presentar) mode**.

## The registry row

A story row with `series: { "id": "estampas", "place": "heredia", "level": 1 }`, `url` `/espanol/estampas/heredia/n1/`, `stepsTotal` = scenes + 3 (checks, fork, end), `mastery: null`, `events` (what the player sends), `evidence` (one `{ claim, event: "choice", item }` per item) and `items`:

```json
"items": { "heredia-n1-q1": { "skills": ["es.vocab.animals.farm", "es.verb.present.3s"], "answer": "vaca",
           "distractors": { "gallo": "other-animal", "gallinas": "same-verb-other-object" }, "review": null } }
```

`review` is null or an earlier nivel of the same place whose item this one reviews. `check-modules` holds `items` to `level.json` both ways (same ids, same answer, the same distractors and categories) and every skill to `public/data/skills-es.json`.

## Add a nivel

1. Write `public/espanol/estampas/<place>/n<N>/level.json`. Any new drawing, card, action or hint picture goes in `estampas-actors.js`.
2. Add its lines to `scripts/espanol-audio/estampas-<place>.lines.json` (the text exactly as the player says it: no `[]`, `{}` or `:#colour`), then `npm run audio:estampas-<place>` on the **AllgoodAcademyGo** environment (it renders only new lines; it costs ElevenLabs characters, so it is an ask-first change).
3. Add the registry row (above) and an `espanol.json` row (`place`, `level`, `focus`, `blurb`, `art`: `/assets/espanol/cards/<id>.svg`, `added`), a `report.json` beside the page (`puertas: []`), and a Steps row in `docs/insider-analytics.md`.
4. `npm run build:estampas` (writes the page, the level map and any missing card art), then `node scripts/sync-functions-shared.js` (the registry is copied into `functions/shared/`: a functions deploy).
5. `npm test`, `npm run test:espanol-audio`, `npm run test:estampas-walk`.

## Add a place

As a nivel, plus: a new `estampas-<place>.lines.json` with its own `prefix`, the place's name in `placeName()` in the player and in `scripts/build-estampas.js`, its extractor entry in `SERIES` in `tests/espanol-audio.test.mjs`, and one Estampas postcard for it on the Español hub that links `/espanol/estampas/<place>/` and uses one of its niveles' card art (`check-modules` fails without it).

## On the dashboard, in assignments, and progress (AA-118, ES1b)

- **One tile per place.** The Español tab has four rows, in order: **Curso** (AA-268, one tile per course level), **Juegos** (the `practiceFor` games), **Estampas** (one tile per `series` row) and **Historias** (stories not in a series). No nivel is a card anywhere. The tile shows the current nivel's art, "Nivel n de 3" or "✓ Done", a three-part bar and the niveles with ✓ / ▶ / ○. Its page (the product page) has Continuar · Nivel n (the first unfinished nivel), Replay Level k for finished ones, and the three niveles side by side, each with "You'll practice": the skills' `studentName` from `skills-es.json` (`check-modules` fails a skill without one). A nivel row's `nivelName` in `espanol.json` must equal its `level.json` `name`.
- **Times come from the content estimate.** The Estampa's `minutes`, `perLevel` and the teacher line's "<n> levels, <min>–<max> min each" are worked out from its niveles' registry `durationMinutes` (Heredia: 8, 10, 10 → "about 30 min total", "About 8–10 min a level"). `check-modules` fails any other wording, so changing a nivel's estimate means changing the Estampa's copy with it.
- **Progress lives on the account.** Every visitor has a Firebase session (anonymous until saved), and finishing a nivel writes its `game_scores` record there, so the dashboard and the level map read the same source and a saved student sees it on any device. `localStorage` `ag_estampas_done` is written **only** for a visitor with no session at all (auth unavailable) and is ignored once there is an account. A guest who saves keeps the same uid (`student-save.js` links the credential), so their finished niveles carry over.
- **Assigning.** "Assign all 3 levels" writes each nivel's id through the usual `setItemAssignment` (a story goes in `classrooms.assignedSims`), in order. Why: no new storage shape, no rules or functions change, every per-nivel report keeps working, and existing single-story assignments are untouched. Everything a student sees groups them back: `classroom-join.js` `buildAssigned` (dashboard, live path, /join/ list) returns ONE item, id `estampas-<place>`, opening the level map with `?next=1`. Mission Control's Assign several shows one card that toggles all three.
- **Insider** still reports each nivel as its own module.

## What it sends

`docs/data-dictionary.md` §4 "Estampas". In short: `choice` per tap with `itemId`, `choiceId`, `correct`, `firstTry`, `attempt`, `category`, `pos`, `msToAnswer`; `estampas_replay`, `estampas_scene_replay`, `estampas_fork`, `estampas_hint_open`, `estampas_hint_english`; `step`; `module_complete` with `summary.firstTryCorrect` and `summary.itemsTotal`. No skills, no typed text, nothing shown to students. Add `#debug` to a nivel's URL to log each event to the console instead of reading Firestore.

## Tests

- `check-modules`: the series rules above.
- `npm run check:estampas` (`build-estampas --check`, in `npm test`): the generated pages are current.
- `tests/estampas.test.mjs` (in `npm test`): every drawing, card and hint draws, the player never uses the browser voice and sends no skills.
- `npm run test:espanol-audio`: every line the player can say has a clip, and every clip is said.
- `npm run test:estampas-walk` (emulators, Playwright): one Estampas tile ("Nivel 1 de 3"), each nivel opened from its Continuar and played to ✓ on the level map, with the events, the real clips and the underline timing; after Nivel 1, a second browser opened with the student's save code shows "Nivel 2 de 3"; a teacher assigns once and the student sees exactly one item, live and on /join/; axe on the Español tab and the Estampa page (student and teacher) at 390 and 1366.
- `tests/showcase-practice.test.mjs` (in `npm test`): the three rows, the tile and its page for each progress state, guest storage only without an account. CI: `.github/workflows/estampas-walk.yml`.
