# Math with Jodi (AA-227, MJ1)

`/jsh/math-with-jodi/`: math practice by skill. 10 levels, 73 lessons, 219 skills, grades 3 to 8. Free, no sign-in, nothing locked. Live since 2026-12-26.

## The files

| File | What it is |
|---|---|
| `index.html` | The shell: the generated site nav, the scripts in order, `auth-core.js` and `telemetry.js` last. |
| `math.css` | The page's look. Play screens are `calc(100dvh - var(--site-h))` tall; the last rules tighten the fullest questions on short laptop windows. |
| `js/map.js` … `js/all.js` | The lessons (`MODS`, `LEVELS`), the question makers (`G`) and the drawings (`V`). Plain scripts that share one scope; `scripts/lib/math-with-jodi.js` runs them in Node. |
| `js/app.js` | The screens. Its header lists what it calls on `window.MathSite` and what it gives back as `window.MathJodi`. |
| `js/site.js` | Everything about the site around the lessons: events, saved progress, the flag, the switches, and Jodi's voice in Level 1 ([math-with-jodi-audio.md](math-with-jodi-audio.md)). |

## Addresses

- `#<lesson>`, then `-learn`, `-teach` (the board), `-practice` or `-paper`.
- `?level=<slug>` opens the page at one level (the slugs are the registry row's `levels`).
- `#q=<skill>~<version 1 to 3>~<seed>` opens one exact question; `#q=<lesson>:<part>` opens one part of a lesson. A page opened this way sends nothing and saves nothing until it is closed.

## What is sent and saved

`docs/data-dictionary.md` has the full rows. In short: `sim_start`, `sim_check` (first tries), `sim_finish` and `sim_report` on stream `math`, never Google Analytics, never a typed word. Progress is `module_progress/math-with-jodi`. Finished means one practice set of ten; the page never says a skill is mastered. The registry row has `mastery: null` and no skill tags until the 219 skills are in `skills.json`.

The saved record is read once. A failed read never overwrites it. Two students on one device never see each other's: `localStorage` `aa_math_who` names whose copy is on the device, and another person's is dropped. A teacher's look around keeps nothing.

## The flag and the switches

`docs/playbook/math-with-jodi.md` says how to use them. The code is `public/insider/math.js` (pure) and `mathCard()` in `public/insider/index.html`. Lesson names there come from `public/data/math-with-jodi.json`, which `npm run build:math-lessons` writes from the page.

## On the dashboard (AA-237, MJ3)

It is the first card in the **Jodi's Schoolhouse** row, the home for core subjects. The registry row says `shelf: "schoolhouse"` and `subject: "Math"`. The card's level topics ("Fractions") are the page's own `LEVELS[].sub`, written to `public/data/math-with-jodi.json` as `topic` by `npm run build:math-lessons`; nothing else holds a copy. A student's count per level comes from the saved record's `done`.

**A second subject:** a registry row and a `simulations.json` row with `shelf: "schoolhouse"`, a `subject`, `levels` and `levelsCount: "lessons"`; its own `public/data/<id>.json` with `levels: [{ n, name, topic }]` and `lessons: [{ level }]`; its id in `CORE_SUBJECTS` (`public/dashboard/index.html`). `npm run check:modules` says what is missing.

## After changing a lesson

1. `npm run test:math-with-jodi-math`: three separate solvers re-work the questions and every calculation written in words (about 80 seconds).
2. `npm run check:kid-safe`.
3. `npm run build:math-lessons` if a name, a level's topic, a skill or the number of parts changed.
4. `npm run test:math-with-jodi-sweep`: every lesson and practice set, right and wrong, at three sizes. `MJ_SIZE` and `MJ_PART` split it.
5. `npm run test:math-with-jodi-walk`: against the emulators.
6. In Level 1, if you changed what Jodi says before a question: its clip has to be made again ([math-with-jodi-audio.md](math-with-jodi-audio.md)). `npm run test:math-with-jodi-voice` checks the buttons.

A question is rebuilt from its seed by the code of the day. If a question maker changes, an old report's link may open a different question.

## Not built yet

Assigning one lesson from Mission Control, class results by skill, the 219 skills in `skills.json`, live voting on devices, Jodi's voice in Levels 2 to 10, and a level picker by grade.
