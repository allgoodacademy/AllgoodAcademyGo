# AA-129 · WA1 · Watch + Answer videos

**Work item: AA-129, https://app.notion.com/p/43bef9eef41a814e8269d1009b3fff03**
Name the branch `claude/aa-129-wa1-watch-answer`. The PR title starts `AA-129 WA1:`.

> **Do not merge this one.** William wants to review the Firebase PR preview first. Open the PR, make sure the preview deploy is green, and reply with the preview URL. The Chief of Staff merges after William says go.

## Why
On Dec 19, 2026, William asked to put the two *Why Your Brain Does That* videos on the site as interactive modules: "mostly video but there are points in it where it stops and checks a learner's comprehension or a pulse check or something designed to inspire deep thinking.. the teacher gets to see what their students answered."

His reason for building now: "teachers can't try these if they're not on the site." The product, LXD and Learning Engineer seats designed it from his prototype (Watch + Answer v1.2; the player code is in `reference/` in the media bundle). The storyboard is in the bundle too.

## The media (already in the repo, on a branch)
The Chief of Staff committed the files as tar parts on branch **`media/aa-129-wa1`**, folder `media-incoming/aa-129/`.
1. `git fetch origin media/aa-129-wa1`, then `git checkout origin/media/aa-129-wa1 -- media-incoming/aa-129`.
2. `cat media-incoming/aa-129/wa1-media.tar.part* > /tmp/wa1-media.tar`.
3. Verify: `sha256sum /tmp/wa1-media.tar` must be `259ca5f36a13007d37b22c7f4e5b7af856088cc69bcc57413f82727dc3072426`.
4. Extract to `/tmp/wa1`, then run `sha256sum -c SHA256SUMS` inside it.
5. **Remove `media-incoming/` from your branch.** It must not ship. After the merge, delete the `media/aa-129-wa1` branch.

Bundle contents:
- `wybdt-ep1/` and `wybdt-ep2/`, each with:
  - `video.mp4`: 1080p H.264 with faststart. Ep 1 is 11.5 MB and 3:58; Ep 2 is 7.9 MB and 3:07.
  - `captions.en.vtt`: captions are **not** burned in.
  - `poster.jpg`: 1280×720.
  - `watch.json`: stops, chapters and sources, schema 1, described below.
- `thumbs/wybdt-ep1-v1.svg` and `thumbs/wybdt-ep2-v1.svg`: the card tiles, built from frames of each video.
- `reference/`: the prototype player JS and storyboard v1.2. Use them for behaviour and look, not as code to copy.

## Decisions (William's, plus the expert seats)
1. **New module type `video`.** Not a lab, story, game or sim. It gets its own dashboard tab, **Videos**, after Español. Inside it, one row per **series**. The first is *Why Your Brain Does That*, so later series slot in as new rows with no new code. Registry rows: `type: "video"`, `series: { id: "why-your-brain", name: "Why Your Brain Does That", episode: n }`, `thumb`, `url`, `durationMinutes`, `events`, `skillTags` (internal study-skills / self-management codes), `present: true`. Videos also show on Home wherever "new" items already appear. Product pages work like other modules (blurb, teacher block, Assign/Present).
2. **Four ways to run it:**
   - **Not assigned (student):** the start card offers **Just watch** or **Watch + think**. In Watch + think, every stop has a Skip.
   - **Assigned, "Answer to finish" (the default):** stops are required. The student can't scrub past an unanswered stop, and the assignment counts as finished only when the video is watched and all stops are answered.
   - **Assigned, "Just watch":** no stops. Finished means watched to the end, at 95% or more.
   - **Assigned, "Students choose":** works the same as not assigned.
   - **Present to class (teacher):** the same Present/Show-on-screen path other modules use (`present: true`, `?clase=1`). Full screen with big controls. At each stop the question goes up large, with "Show the answer" on checks and "Continue". Nothing is saved for students.
   - The teacher picks the mode in the **Assign sheet** with one question, "How should students use it?". Store it with the assignment (whole class and per-student). Choose the field shape and add the rules for it.
3. **No typed answers anywhere** (William, Dec 19: COPPA risk, a lens, not legal advice). Every stop is a tap-to-choose question. Store only option ids.
4. **Two kinds of stops:**
   - **check** has an `answer` (one or more option ids) and a `why`. The student locks in, then sees whether it matched, the why, and their class's answer bars.
   - **reflection** has no right answer. The student locks in, then sees the class bars.
   - Class bars show only once there are at least 5 answers in their class. Before that, show "Your class's answers will show here." Never show another student's name.
   - Option order shuffles only where `shuffle: true`.
5. **One standard video player**, `/js/video-player.js` plus `/assets/css/video-player-v1.css`, used by every Watch + Answer page now and later:
   - Play/pause.
   - A **scrubber you can drag** (pointer and keyboard), with chapter ticks and stop pins. In Answer to finish, the scrubber stops at the next unanswered stop.
   - Time and duration.
   - **Captions on/off** (CC, on by default, remembered in `localStorage`), drawn from the WebVTT track in a styled box above the controls, not the browser's default.
   - **Volume slider plus mute.**
   - **Speed:** 0.75, 1, 1.25 and 1.5×.
   - **Fullscreen.**
   - Chapters menu.
   - Keyboard: Space/K play, ←/→ ±5 s, ↑/↓ volume, C captions, M mute, F fullscreen.
   - 44 px targets, visible focus, works at 390 px wide, `prefers-reduced-motion` respected, and a link to the transcript (the VTT text as a page section, WCAG 1.2).
   - A stop pauses the video and opens a card over it, focus-trapped and `aria-modal`. Continue returns focus to the player.
   - Brand tokens only: night, cream, the orange accent, Gelasio and Atkinson. Nothing that reads as generic AI UI (no colored left-border cards).
6. **Content is data.**
   - Each video lives at `public/videos/<series>/<episode-slug>/`, with `index.html` (thin, like Estampas' generated pages), `watch.json`, `video.mp4`, `captions.en.vtt` and `poster.jpg`.
   - Use slugs `why-your-brain/why-you-cant-make-yourself-start/` and `why-your-brain/why-you-forget-what-you-studied/`. Registry ids are `wybdt-ep1` and `wybdt-ep2`.
   - The player reads `watch.json` (`schema: 1`). The schema is documented in `docs/videos.md`, and `check-modules` validates it:
     - stop times fall inside the duration;
     - option ids are unique within a stop;
     - every `answer` id exists, and only `check` stops have `answer`/`why`;
     - `choose` is no more than the number of options;
     - the media files exist.
   - A future engine reads the same file, so the format is the contract.
7. **What we collect (Learning Engineer).** Add every event to `docs/data-dictionary.md` and `event-meta.js`, with the matching rules patterns:
   - `video_start {mode}`.
   - `video_progress {pct: 25|50|75|95}`, at most once each per session.
   - `video_stop_answer {stop, choices: [optionId], correct?}` (`correct` only on checks).
   - `video_stop_skip {stop}`.
   - `video_complete {mode, stopsAnswered}`.
   - Settings use: `video_captions {on}` and `video_speed {rate}`, once per session per setting.
   - Present mode sends `video_present` once (teacher stream). No student data.
   - Use the existing `Telemetry.init/track/complete` so sessions, `activeMs` and finishes work like every module.
8. **Teacher view (Mission Control).**
   - Reports and the student panel show, for a video, who started, % watched, finished, and per-stop answer bars: counts per option, % correct on checks, and who skipped.
   - Each stop shows its `talk` prompt ("Talk about it tomorrow").
   - Status labels match other modules: started / finished, with mastery `null` for now.
9. **Insider.** Videos appear in Learning and Today like other modules (starts, finishes). Add a small per-video panel: % reaching each quartile, answer distribution per stop, % correct per check, and mode split.

## Build order (one PR)
1. Unpack the media and verify the checksums.
2. Add the `video-player.js` and CSS with a test page.
3. Create the two video pages and their registry rows, and make the `check-modules` and schema checks pass.
4. Add the Videos tab, series row and product page.
5. Add the Assign sheet mode question and storage, plus the rules.
6. Add the telemetry events, the dictionary entries and the Mission Control report.
7. Add the Insider panel.
8. Update Help/Playbook: one Help article, "Watch + Answer videos", covering the modes and Present.

## Done means
- **Walk test `tests/video-walk.test.mjs`** (add it to CI like the other walks):
  1. A student with no class: Videos tab → Ep 2 → Watch + think → answer stop 1, skip stop 2 → finish. Events fire, and no typed input exists anywhere on the page.
  2. A teacher assigns Ep 2 with "Answer to finish". A class student can't drag past stop 1 unanswered, answers all 5 and finishes. Mission Control shows them finished with their answers in the bars (bars appear once 5 answers exist, using seeded class answers).
  3. Assign Ep 1 with "Just watch": no stops appear, and watching to 95% counts as finished.
  4. Present: the teacher's Present opens full screen, a stop shows the question large, Show the answer reveals it, and nothing is written for students.
  5. Player: captions toggle (and the setting persists across reload), volume and mute work, speed changes, fullscreen works, all keyboard shortcuts work, at 1366×768 and 390×844.
- `check-modules` fails a broken `watch.json` (add fixture tests).
- An axe scan shows 0 violations on a video page (player, stop card, transcript) and on the Videos tab.
- `npm test`, `npm run test:rules`, `npm run test:functions` and `npm run check:invariants` pass.
- Screenshots go in `docs/pr-assets/wa1/`: the Videos tab, the start card, a stop card before and after lock-in, Present mode, and Mission Control's video report.

## Test accounts
Any test account, message or submission on the live or preview site uses an email like `UAT-TEST-2026-12-19@example.com` and an obviously test name.

## Skip
- Any typed or free-text input.
- New mastery rules.
- Editing the videos themselves.
- A YouTube embed (we play our own files).
- No parity bots. Ship any polish that takes more than ~20 minutes as a follow-up note in the PR.

## When the PR is open
Reply with the PR link, **the Firebase preview URL** (from the PR's preview deploy comment), the test results and the screenshot paths. **Don't merge.**

## Notion close-out
Open the Work Items row by its link above (never search by name).
- **On PR open:** set 👀 PR open and fill PR.
- **After the Chief of Staff merges and the live check passes:**
  - Set ✅ Done with a one-line note.
  - Add a Decisions & Context Log entry: "Watch + Answer launched: a `video` module type with a Videos tab (one row per series), one standard player (captions, scrub, volume, speed, fullscreen) and four modes (students choose, answer to finish, just watch, present). Tap-only answers, no typed text. Ep 1 and Ep 2 of Why Your Brain Does That (William, 2026-12-19)."
