# Classroom post standard (GC2, AA-149)

Every lesson a teacher shares to Google Classroom carries its own post: what students are about
to do, the skills they'll practise, what to notice and one question to talk about in class.
William approved the shape on 2026-12-20. The **Instructional Designer** owns this standard; the
**Spanish Teacher** reviews every Spanish module's post; **Student Voice** reads every post once
for "would a 13-year-old click this".

## The post, in this order

| Line | Where it comes from | Rule |
| --- | --- | --- |
| **Today:** one line on what the lesson is | the row's `shareCopy.what` | Starts lower case after "Today:" ("you'll …"). 14 words or fewer. |
| **By the end:** 1–3 "I can…" lines | each skill's `canDo` in `public/data/skills.json`, for the row's own skill tags | **Never retyped.** The row's `shareCopy.skills` may pick which of its tags lead (ids only, 1–3, each one of the row's own tags); otherwise the most-measured tags lead. A skill past the word budget is left off; the first always shows. A module with no skill tags yet has no By the end line. |
| **Look for:** what to notice or try | `shareCopy.lookFor` | 12 words or fewer. |
| **Be ready to share:** one open question | `shareCopy.shareQuestion` | Students answer **in class, out loud or on paper, in their own words. Never collected by our site** (no student free text). 14 words or fewer. Ends with "?" (or "." for a "Say it in Spanish." prompt). |
| Join line | fixed | "Open this and type a nickname if it asks." Spanish modules: "Abre el enlace y escribe un apodo. Open this and type a nickname if it asks." |
| Sign-off (William's option B) | fixed | "Curious about something else? There's a whole library waiting, so go at your own pace at allgoodacademy.com." |

Across the whole post:

- **Grade 6 reading level or lower** for the lines we write (`tests/share-copy.test.mjs` checks
  the Flesch-Kincaid grade of `what`, `lookFor` and `shareQuestion` together).
- **About 80 words.** The test stops at 90, sign-off included.
- **No student names, grades or scores.** Story characters are fine.
- **Never "free" or "no account"** in the student lines (check-modules fails the build).
- **No teacher-typed text.** A teacher can't edit the post: no path for adult free text to reach a
  student through us (CLAUDE.md §3).

### Approved example

> Today: you'll run the water cycle and make it rain.<br>
> By the end: I can explain how water moves between the ground, the air and the clouds.<br>
> Look for: what changes when you add heat.<br>
> Be ready to share: Where did the rain in your sim come from, in your own words?<br>
> Open this and type a nickname if it asks.<br>
> Curious about something else? There's a whole library waiting, so go at your own pace at allgoodacademy.com.

(The simulations have no skill tags in `skills.json` yet, so today Where rain comes from posts
without its By the end line, rather than retyping one.)

## Where it lives

Each shareable registry row (a `url`, not `retired`, not `hidden`: the dashboard catalog's own
rule) in `public/data/modules-registry.json`, mirrored into `functions/shared/` by
`scripts/sync-functions-shared.js`:

```json
"shareCopy": { "what": "…", "lookFor": "…", "shareQuestion": "…", "reviewedFor": "sha256:0123456789ab" }
```

`public/js/gc-share.js` `shareBody(row, skillsCatalog)` builds the post. The dashboard
(`showcase-teacher.js`) puts it in Google's share URL (`body`) and, for **Copy link for
Classroom**, on the clipboard above the link. A row with no `shareCopy` falls back to the old
line ("Open this and type a nickname if it asks. It's free, with no account needed.").

## When a module changes

`reviewedFor` is the content hash of the module's page folder (`public<url>`, text files only,
`?v=` cache stamps ignored; `scripts/lib/share-copy.js`) when its copy was last read against it.

- `check-modules` **fails** a shareable row with no `shareCopy`, an empty field, a banned word, a
  `skills` pick that isn't the row's own, or a malformed `reviewedFor`.
- It **warns** (never fails) when the hash moved: in CI as a `::warning` titled **Steward note
  (Classroom post)** on the PR and a line in the job summary. Re-read the post against the
  changed lesson (and fix it if it no longer fits), then:

```bash
node scripts/share-copy.js --stamp <module-id>
node scripts/sync-functions-shared.js
```

`node scripts/share-copy.js --list` prints every post exactly as Google's share window gets it
(`--md` for a PR description), with each one's word count and a flag on any that changed since
review.

## Adding a module

A new shareable module needs its `shareCopy` before it can ship (check-modules fails without
it). Write it from the module's objective and storyboard, run `--stamp`, and list the post in the
PR for the Instructional Designer (and Spanish Teacher) sign-off.
