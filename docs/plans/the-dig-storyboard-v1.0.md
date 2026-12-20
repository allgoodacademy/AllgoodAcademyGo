# The Dig: fossils and rock layers · storyboard v1.0 (2026-12-08)

*Allgood Academy · design and mockup only · nothing queued for Claude Code · goes with `the-dig-sim-v1.0.html`*

**Proposed URL:** allgoodacademy.com/simulations/the-dig/ · **Grades:** 3 to 8 (Explorer 3–5, Builder 6–8, Expert sheet 9–12) · **Time:** about 20 minutes
**Standards (verified in Phase 0):** NGSS MS-LS4-1 and MS-ESS1-4 (main), 4-ESS1-1 and 3-LS4-1 (Explorer level)
**Objective:** given a new cliff, the learner orders the layers oldest to youngest, says what the place was like when each formed, and explains why two fossils from different layers could not have met.

---

## 1. What changed from Phase 0 (approved) and why

| Change | Why |
|---|---|
| **"Wood or stone?" is now Case 3**, built on William's Petrified Forest photo | Phase 0 parked "fossils are the actual bones" as a debrief card. The photo is real evidence a kid can look at, so the board promoted it to a Case. |
| **"Shells, high and dry" and "The flip" merged into Case 4** | Once you know layer 5 was a sea, the second question answered itself. One stronger question (a sea layer sandwiched between two land layers) covers both standards and keeps the sim at six Cases. |
| **The Builder add-on to the final check moved to the Builder sheet** | The on-screen check stays three short steps for every age. |
| **Name: The Dig** | Short, a kid can say it, and it isn't a pun a faith-based family could read two ways ("Written in Stone" was rejected for that reason). |

## 2. The board

**Concept options (step 2).**
- **A. Excavate down.** Dig through layers one at a time. *Fun, but you read the wall newest-first, which works against "bottom came first," and the whole cliff is never on screen at once.*
- **B. Build a timeline from clue cards.** *Clear for 8th grade, but it's a card sort. Students read cards instead of rock.*
- **C. Read one wall (picked).** One cliff stays on screen the whole time. Every Case is a new way of reading the same stripes: by position, by fossil, by what's missing, by what cuts across.

**Why C.** Instructional Designer: one picture, six readings, so each Case builds on the last instead of starting over. Student Voice: the opener is "could a T. rex fight a Stegosaurus?", which no kid thinks is babyish. Veteran Teacher: one wall on a projector means the class never loses its place.

**The clash.**
- **Product Designer vs. Instructional Designer.** The designer wanted a real dig mechanic (brush, chisel). The ID said tools are decoration unless the reasoning needs them. *Resolution:* no tool mini-games. The interactions are the ones that carry meaning: rebuild the wall, step through time, watch the cut.
- **Student Voice vs. Curriculum & Learning Science.** Student Voice wanted dinosaur names everywhere. The standards say names aren't the point. *Resolution:* names are flavor (Stegosaurus, T. rex, trilobite); nothing is ever scored on a name.
- **Skeptical Parent vs. Chief Revenue Officer.** Stating ages in millions of years will lose some homeschool families. *Resolution:* say it plainly on the first screen, once, without commentary. No watered-down version.
- **Art Director vs. COO** on the second photo: see section 8.

**COO, on time.** This session cost design time only. The build is one Claude Code sprint. Still recommended: hold the build until Misty has run the Snowball Family Unit and one real teacher is using a live sim.

## 3. Art Director's theme

**One line:** a badlands cliff at golden hour, seen straight on · Painted Desert rock (tan, pale shale, dusk purple, rust, slate, limestone) on schoolhouse cream · signature prop: the red-and-white surveyor's staff that counts the layers.

| Sim | World | Why The Dig doesn't match it |
|---|---|---|
| Water Cycle | Mountain valley, cross-section, day | Ours is a flat wall, no weather, no flow |
| The Snowball | A ski hill | No slope, no motion along a path |
| Reasons for the Seasons | Night desk, copper orrery | Day, warm rock, nothing mechanical |
| Wolves & Deer | Topo map from above, field notebook | Seen from the side; the card is a plain dig card, not a notebook |

- Palette taken from William's Petrified Forest photos. Proposed tokens `sim-dig-*`: tan `#C79A62`, shale `#B9C2C4`, dusk `#857189`, rust `#A84E33`, slate `#56606A`, limestone `#DAD3C2`, sand `#D9C4A0`, dike `#23272E`.
- Flat shapes, one shade tone, no outlines. Sky is the one allowed two-token gradient. The Sun is brand orange.
- Orange is used only for actions and the "lesson layer" (dashed rings, the time pointer), per the reel house style.
- Jodi comes from the repo files (`jodi-happy`, `jodi-encouraging`, `jodi-proud`), never redrawn. She appears only as "Jodi's take" at reveals.

## 4. Quality bar for this build (what was checked before William saw it)

Lessons pulled from the Snowball and Seasons first drafts, turned into checks. An automated click-through ran every screen at **Chromebook 1366×650, MacBook 1440×790, projector 1920×1080 and phone 390×780**, plus Present mode, the Grades 3–5 path, and an all-"miss" run.

| Check | Result |
|---|---|
| The picture and the task are on screen together; no scrolling back and forth | Pass at all four sizes |
| Every guess screen fits with no scrolling on a Chromebook | Pass (0 px), including Present mode |
| The main button is always in the same place and always visible | Pass (fixed footer on the card) |
| One action at a time; controls appear only when they're yours | Pass |
| No label covers a fossil or another label; no text clipped or off screen | Pass (0 problems found by the script; two overlaps found and fixed on the way) |
| Matching answers never form a pattern | Positions are dealt, not just shuffled: never the same letter twice in a row, no letter more than twice, no A-B-C runs |
| Jodi never grades | No red X anywhere. "Your guess" and "The rock says" sit side by side |
| Keyboard only | Whole sim completed by keyboard; A–D keys pick an answer; cliff layers are focusable |
| Reduced motion | Animations jump to their end state; nothing is left hidden |
| Contrast | Text and controls checked against AA; fossils are 3:1 or better against their layer |
| Long reveals | A "More below" cue shows whenever the card has more to read |
| No console errors | Pass |

**Not checked yet (honest list):** a real screen reader pass, 200% zoom, an axe/Lighthouse scan, and a real Chromebook. Those happen in the Claude Code build.

## 5. Screen by screen

**Layout.** Wall on the left, one card on the right. Card footer holds the one main button. Header: title, progress dots, Replay intro, Present mode. Present mode hides the site nav and scales type to the board.

### Start
- Card: "Read the wall. Every stripe in this cliff is a page. Read them like a scientist: guess first, then check the rock."
- **Who is digging today?** Grades 3 to 5 (5 Cases) · Grades 6 to 8 (6 Cases) · Mixed ages (6 Cases, younger kids can skip the Challenge).
- Fine print: Painted Ridge is made up; its layers, fossils and ages are modeled on real rock in the American West; ages are the ones scientists measure, in millions of years.
- Buttons: **Watch the intro** · Skip to Case 1.

### Intro film (HTML motion, about 30 seconds, captions on, Pause and Skip)
Follows the reel house style: cream hook card with the lightbulb, circle reveal into the world, captions the whole time.

| # | Picture | Caption |
|---|---|---|
| 1 | Cream card, lightbulb | Could a T. rex have fought a Stegosaurus? |
| 2 | Circle opens onto the whole ridge, no fossils showing | This is Painted Ridge. Today it is dry desert, a mile above the sea. |
| 3 | Push in on the stripes | See the stripes? Each one was loose mud or sand that settled here long ago, then hardened into rock. |
| 4 | Drift across; fossils fade in | Plants and animals got buried in those layers. Their fossils are still in there. |
| 5 | Pull back to the full wall | Your job: read the wall like a scientist. Guess first. Then check the rock. |

*Voice:* none in v1.0. Jodi's voice ("Jodi v1.0") is the natural narrator; per the standing rule the script gets approved from this preview before any audio is made. *Built (AA-83, 2026-12-09):* William approved the script; Jodi now narrates the intro (the captions are her five lines), reads the Case setups for Grades 3 to 5 and Mixed ages, and voices her takes, the dig report take and a new send-off on the wrap screen, with Listen / Read like the Labs. See `docs/the-dig-audio.md`.

### The six Cases
Every Case: setup, one question, lock in a guess, reveal, Jodi's take, "How do scientists know?" (closed by default; this is the older kid's layer).

| # | Case | Question | Matching answer | Reveal on the wall | Source | Standards |
|---|---|---|---|---|---|---|
| 1 | **Could they have met?** | When they were alive, could these two have met? | No. Different layers, different times. | A bracket between the two fossils: about 80 million years. Two bars: Stegosaurus to T. rex (about 80 million) vs. T. rex to you (about 66 million). | USGS; Smithsonian magazine | MS-ESS1-4, MS-LS4-1 |
| 2 | **Which layer formed first?** | Which layer formed first? | The bottom layer. | The wall rebuilds itself from the bottom up. The staff numbers the layers; layer 1 is the oldest from here on. Term taught: law of superposition. | USGS | 4-ESS1-1, MS-ESS1-4 |
| 3 | **Wood or stone?** | What is this log made of now? | Stone. Minerals took the place of the wood. | William's photo of a real petrified log. Almost solid quartz, more than 200 million years old. | NPS, Petrified Forest | 3-LS4-1 |
| 4 | **Seashells in the desert** | Shells in layer 5, land dinosaurs above and below. Best explanation? | A sea covered this land for a while, then drained away. | **Step through time:** Older / Younger buttons and a slider. A postcard shows the place at each layer: sea, sea, forest, river plain, sea again, land again. | NPS; NGSS's own example | 4-ESS1-1, 3-LS4-1 |
| 5 | **Who is missing?** | Trilobites in layers 1 and 2, none in the layer-5 sea. Best reading? | They died out. | A chart: which fossils are in which layer. Jodi's "one honest thing": one wall can't prove extinction; the same gap worldwide does. | AMNH | MS-LS4-1, 3-LS4-1 |
| 6 | **The cut** (Challenge; Builder and up) | Is the dark stripe older or younger than the layers it cuts? | Younger. The layers had to be there first. | The stripe pushes up through layers 1–4. Extra clue: layer 5 isn't cut, so the stripe is younger than 4 and older than 5. Term taught: cross-cutting. | USGS | MS-ESS1-4 |

**Distractors, by design.** Each wrong option is a real way kids think: "both dinosaurs, so same time," "same cliff, so same time," "deeper means older" (Case 6), "they moved away" (Case 5, which Jodi calls a fair guess). None is a joke answer.

**Jodi's takes (both branches, final wording is in the HTML).** Case 2 example: *match:* "Bottom first. Same as a laundry pile: the shirt at the bottom got there before all the rest." *reframe:* "Picture a laundry pile. Whatever's at the bottom got tossed there first. Rock stacks up the very same way."

### Your turn: Red Mesa (the checkable objective)
A new four-layer cliff: fish, leaves, seashells, dinosaur tracks. No hints.
1. **Tap the layers in order, oldest first** (on the cliff or on the card).
2. **Under water or dry land?** for three layers.
3. **Could the fish and the dinosaur have met? Pick the best reason.** The tempting option is "no, because fish live in water and dinosaurs on land": right answer, wrong evidence. The match cites the layers.

**Dig report.** Three lines, "you and the rock agree" or "take another look," each with the reason. Try again or finish. **Pass** = order right, at least 2 of 3 places, and the layer-based reason.

### Wrap
- **Three things the rock taught:** layers are time; a fossil is a clue to a place; "long ago" is many different times.
- **Talk about it (debrief):**
  1. At the start, did you think a T. rex and a Stegosaurus could meet? What would you tell a friend who thinks so?
  2. Painted Ridge was a sea, twice. What could you look for near home to find out what your town used to be?
  3. Deeper usually means older. When is that not true?
- **Go see it:** Petrified Forest National Park (the Case 3 log is real), a natural history museum, or a striped road cut. Family question: what was your state like when dinosaurs were alive?

## 6. Family Unit: leveled sheets (same wall, harder thinking)

All three print clean in black and white (line art, no tints) and also work on screen.

| Level | Task | Thinking |
|---|---|---|
| **Explorer** (about grades 3–5) | Color a four-layer wall. Draw one fossil in each layer. Number the layers, oldest first. Finish: "I know layer 1 is the oldest because…" Circle: was the shell layer water or land? | Compare and name |
| **Builder** (6–8) | A new five-layer cliff with one dark stripe. Put six events in order (five layers plus the cut). Mark the layer where one fossil group disappears. Two sentences: how did you place the stripe? | Explain with a rule |
| **Expert** (9–12, optional) | Two cliffs fifty miles apart share one fossil layer. Match them up. Paragraph: which cliff holds the longer record, and what evidence would change your mind? | Argue from evidence |

**Come back in 3 weeks (spiral, nothing saved):**
1. Two fossils sit in different layers of one cliff. Which lived first, and how do you know?
2. You find seashells in rock on a mountain. What was that place once?
3. (Builder and up) A crack filled with dark rock cuts across four layers. Is it older or younger than they are?

## 7. Telemetry (anonymous, no typed text, stream `dig`, prefix `dig_`, `v:"1.0"`)

| Event | What it tells us |
|---|---|
| `dig_start` (level, watched intro or skipped) | Who uses it and whether the intro earns its 30 seconds |
| `dig_intro_end` (shot reached) | Where people bail on the intro |
| `dig_prediction` (step, choiceId, mode, plus case, pick, match, letter position) | Which misconceptions are live; whether position bias shows up |
| `dig_reveal` (step, prediction, matched, plus case) | Guess matched, the same way as the other sims |
| `dig_time_step` (layer) | Whether kids actually use the time stepper |
| `dig_deep_open` (case) | Whether "How do scientists know?" gets opened |
| `dig_skip_challenge` | How often mixed groups skip Case 6 |
| `dig_check_done` (order, places, reason, pass, plus the first answer to Case 1) | **The evidence:** Case 1 guess before vs. the same idea on a new cliff after |
| `dig_mode` (mode class/solo, step), `dig_finish` | Classroom use and completion |

*Audio (AA-83):* Jodi's voice sends the shared `audio_mode` event (`mode: listen | read`) when the student picks on the start card or flips the speaker toggle, unprefixed, as the Labs do. No new event and no new field.

*Built (AA-63):* the guess, reveal and Present events use the names and meta shapes every sim shares (`<prefix>_prediction`, `_reveal`; Present mode is the shared `present_mode` `{on}` since AA-60 VS3, which replaced `dig_mode`), so Insider and the nightly rollup read The Dig like the other four. The table above shows the final names.

No efficacy claims until this data exists.

## 8. The two photos

- **The log (used).** Case 3's reveal and the "Go see it" card. Credited "Photo: William Allgood." *Please confirm the credit line.*
- **The family photo (not used in the sim).** The board's call: real, identifiable people don't go on a public student page, and nobody in it has been asked. Better home for it: the **How I build** article about this sim, or a private copy of the Family Unit for Misty, if the family is happy with that. *Your call.*

## 9. Sources (credited lightly in the sim, one per Case)

- USGS, "Did All the Dinosaurs Live Together, and At the Same Time?" (Stegosaurus gone about 80 million years before T. rex): https://pubs.usgs.gov/gip/dinosaurs/together.html
- Smithsonian magazine, "On Dinosaur Time" (about 66 million years from T. rex to us)
- USGS, *Fossils, Rocks, and Time*: "Rocks and Layers" (superposition) and the laws page (cross-cutting)
- National Park Service, "Geologic Principles: Superposition and Original Horizontality" (Steno, 1669)
- National Park Service, Petrified Forest: "Petrified Wood" and the Geology booklet (quartz; iron, carbon, manganese colors; Late Triassic, 205–227 million years)
- National Park Service, "Cretaceous Period" (the interior seaway); The Canadian Encyclopedia, "Western Interior Seaway" (Arctic to Gulf of Mexico)
- Smithsonian Institution, "Trilobite" (appeared 521 million years ago, lasted about 270 million years, gone 252 million years ago): https://www.si.edu/object/trilobite:nmnheducation_10020194. *Replaced the American Museum of Natural History page, which went dead (AA-85).*
- NGSS performance expectations and the California item specifications (misconception list)

## 10. Notes for the eventual Claude Code prompt (not queued)

- The mockup inlines fonts, tokens, Jodi art, the photo and a copy of the nav so it runs by itself. The build strips those and uses `/assets/css/design-tokens.css`, `/assets/css/fonts.css`, `/assets/jodi/*.svg` and the generated nav.
- Add to the shared chassis plumbing: A–D class vote tally in Present mode, first-party telemetry, `/js/reduced-motion.js`.
- New art for the repo: the ridge and mesa SVGs, the `sim-dig-*` tokens, an `aa-icon-dig` content icon, the log photo (self-hosted, with alt text).
- List on /simulations/, shared top nav, anonymous by default, TPT facilitator guide planned.

## 11. Open questions for William

1. Is the photo credit right ("Photo: William Allgood")?
2. Jodi narrating the intro: yes or no? If yes, approve the five captions as her script first.
3. Family photo: How I build article, a private Misty copy, or nowhere?
4. Keep "The Dig" as the name?
