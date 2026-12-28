# Español historias: skills coverage map (ACTFL modes)

**Status:** Signed off by the Spanish Teacher and Curriculum & Learning Science seats, 2026-12-20 (AA-145). William, 2026-12-19: there is no outside curriculum reviewer; these seats make the curriculum calls and record the reason.
**Scope:** the 9 `es.*` skills AA-145 added for the five historias (El Viaje, El Mundial, La selva, La Habana, El amanecer). Which item proves which skill: [`docs/skill-coverage-audit.md`](../skill-coverage-audit.md), "Historias matches". The keys: [`docs/skills.md`](../skills.md), "Historias".
**Not in scope:** the Estampas skills and `es.grammar.ser-estar` (AA-115/118, AA-144), which keep `standards: []` until a map names theirs, and Georgia's world-language standards (no source opened in this session).

## The source, opened live

| Source | URL | Opened | What it says (quoted) |
| --- | --- | --- | --- |
| ACTFL, *NCSSFL-ACTFL Can-Do Statements* (the page names the 2026 Can-Do Statements, aligned with the ACTFL Proficiency Guidelines 2024) | https://www.actfl.org/educator-resources/ncssfl-actfl-can-do-statements | 2026-12-20, 16:25 UTC, HTTP 200 | "The Communication Can-Do Statements are organized according to the Interpretive, Interpersonal, and Presentational Modes of Communication as described in the World-Readiness Standards for Learning Languages: Interpretive Communication: Learners understand, interpret, and analyze what is heard, read, or viewed on a variety of topics." · "Learners may be at different levels for different modes (Interpretive, Interpersonal, Presentational) or skills (reading, listening, writing, speaking, signing)." |

**The codes.** `ACTFL Interpretive Listening` is the Interpretive mode with the listening skill (the student understands what is *heard*); `ACTFL Interpretive Reading` is the same mode with the reading skill (what is *read*). Both halves are the page's own words, quoted above. No proficiency level or sub-level is claimed: an item shows a first try at one ability, not a level.

## Each new skill

| Skill | Can-Do (short) | Fed by | How the student meets it | Code in `skills.json` |
| --- | --- | --- | --- | --- |
| `es.culture.ar.vos` | understand vos, the tú of Argentina | El Mundial Puerta 1 (first version; retired AA-287, nothing proves it now) | Facu's line is voiced; the student picks what he asked | ACTFL Interpretive Listening |
| `es.register.tu-usted` | hear usted or tú and answer the same way | El Viaje Puertas 2, 4 (first version; retired AA-288, nothing proves it now) | Valeria speaks; the student answers in her register | ACTFL Interpretive Listening |
| `es.verb.conditional` | understand a "what would you do" question | El Viaje Puerta 3 (first version; retired AA-288, nothing proves it now) | Valeria's question is voiced | ACTFL Interpretive Listening |
| `es.grammar.tener-que` | understand tenemos que + a verb | El amanecer c3, c6, c7 | the film's narration and stop questions are spoken | ACTFL Interpretive Listening |
| `es.grammar.hay` | understand hay, no hay | El amanecer c7 | spoken Repaso questions | ACTFL Interpretive Listening |
| `es.time.day-parts` | understand por la mañana, tarde, noche | El amanecer c7 | spoken Repaso question | ACTFL Interpretive Listening |
| `es.grammar.past.background-event` | tell what was going on from what happened once | El Viaje `puerta:6` to `9` (and the first versions of El Viaje and El Mundial, retired AA-288, AA-287) | the student reads each sentence and its blank | ACTFL Interpretive Reading |
| `es.verb.past.meaning-change` | what tener, conocer, saber mean in each past tense | El Mundial `puerta:6` to `9` (and its first version, retired AA-287) | the student reads each sentence and its blank | ACTFL Interpretive Reading |
| `es.verb.subjunctive.unknown` | something that exists vs. something still looked for | El Viaje Puerta 5 (first version; retired AA-288, nothing proves it now) | the student reads "Busco un departamento que ___" | ACTFL Interpretive Reading |

**Why one code each.** The Puertas are voiced and also printed, so most items are both heard and read. The seats coded each skill by what the item can't be answered without: a heard line (vos, register, the conditional, everything in El amanecer, where the question is spoken) or a written sentence with a blank (the past-tense and subjunctive items). Several of the read items ask the student to pick the Spanish to say next; the skill is understanding which form means what, which is why they are coded Interpretive and not Presentational.

## Changelog

- 2026-12-20 · AA-145 · written and signed off by the Spanish Teacher and C&LS seats; the ACTFL page opened live (www.actfl.org was allowed in this session's network for it).
