# AA-218: What Did You Just Tell It?, taught live

Pictures for the lesson plan, taken 2026-12-26 from the real lesson on a test copy of the site (`tests/tell-it-live-walk.test.mjs` with `LIVE_SHOTS`, and one scripted run for the extras). The window is 1366 × 650, saved at double size (2732 × 1300) so it prints sharp. Every name, class and code is made up. This branch is for pictures only: no pull request, don't merge.

## Teacher screens (the board)

| File | Screen |
|---|---|
| `teacher-01-first-screen.png` | First screen, with **Teach it live** |
| `teacher-02-lobby.png` | Lobby, with the class code |
| `teacher-03-vote-1-open.png` | Vote 1 open |
| `teacher-04-vote-1-bars-split.png` | Vote 1 bars, the room is split |
| `teacher-05-talk.png` | Talk it over |
| `teacher-06-vote-1-reveal.png` | Vote 1 reveal |
| `teacher-07-own-pace.png` | Monday alone, the class's pace |
| `teacher-08-debrief.png` | Debrief |
| `teacher-09-class-report.png` | Class report, the top of the page |

## Student screens

| File | Screen |
|---|---|
| `student-01-lobby-message.png` | The message to fix while the class joins |
| `student-02-vote.png` | Voting |

## Extras

| File | Screen |
|---|---|
| `extra-lobby-normal-code.png` | The lobby with a six-character code. The test's codes are longer than a real one, so use this for the lesson plan |
| `extra-pick-a-class-two-classes.png` | Picking a class (only with more than one) |
| `extra-this-is-jordan.png` | The screen after **Launch** |
| `extra-count-hands.png` | **Count hands** open |
| `extra-mission-complete.png` | The last screen, after **End class** |
| `extra-class-report-vote-counts.png` | The class report scrolled to the vote counts. From a separate run, so its numbers don't match the other pictures |

## Every button, in order

Main path in **bold**. Others on the same screen are listed after it. Words are exactly as shown.

### 1. Sign in

1. On the site's top bar: **Teacher sign in**
2. **Continue with Google**, or type an email and password and press **Sign in with email**. Also there: New here? Create a teacher account · Forgot your password?
3. A teacher with no class yet makes one first. That button says **I agree — continue** (read from the page's code, not walked in this run).

She lands on **Class**.

### 2. Open the lesson: two ways

- **From the dashboard:** **Simulations**, then **What Did You Just Tell It?**, then **Teach it live**.
- **From the lesson's own page** (its link or QR code): **Teach it live**. Also there: Start · Listen · Read · Present mode

### 3. One class, or more than one

| | One class | More than one class |
|---|---|---|
| After **Teach it live** | Straight to the lobby. There is **no** "Open the lobby" button | A screen headed "Which class?" |
| What she presses | Nothing | Picks a class, then **Open the lobby** (also: Back) |

Everything after this is the same for both.

If a class is already live with this lesson, the button on the lesson's page says **Back to your live class** instead of **Teach it live** (from the code).

### 4. The live lesson

Always at the top right: **Jodi reads out loud: on** (or **off**), and **End class**. Until Monday, also **Let them finish on their own**.

| Screen | Buttons |
|---|---|
| Lobby | **Launch** · Back |
| This is Jordan | **Open the first vote** |
| A vote | **Show answers** (off until 5 students have answered) · Count hands |
| A vote, counting hands | **Show answers** · Use devices |
| Bars, room is split | **Talk it over, 1 minute** · Show the answer |
| Bars, most agree | **Show the answer** · Talk it over |
| Talk | **Vote again** · Add 30 seconds |
| Second vote | **Show answers** · Count hands |
| Bars after the second vote | **Show the answer** |
| Reveal, votes 1 to 3 | **Next vote** · Hear |
| Reveal, vote 4 | **Send them in alone** · Hear |
| Monday, alone | **Play the debrief** · Bring everyone back · End class |
| Debrief | **End class** · Hear · Back to who's finished |
| Mission complete | Back to the start · Teach it live again |

**Next vote** opens the next vote by itself. No button in this lesson says "Open the vote".

### 5. Read the report

1. **Class**
2. **Reports**
3. **Simulations**
4. **What Did You Just Tell It?**

The vote counts are under "Taught live", with the date. Also there: ‹ All Simulations · Assign to someone else too · Download gradebook CSV

If she had Mission Control open on her phone at **Live now**, she can press **Open the full report** there after class.
