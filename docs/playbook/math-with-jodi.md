---
id: math-with-jodi
title: "Math with Jodi: reported questions and lesson switches"
type: how
summary: Where a flagged math question shows up, how to open the same question, and how to switch a lesson off.
verified: 2026-12-27
help: math-with-jodi
draft: false
public: false
---

## In plain English

Math with Jodi is math practice by skill: 73 short lessons in 10 levels, free, no sign-in. Every question has a flag. When someone presses it, we get that exact question, a reason and the answer on their screen. If a lesson has a real problem, one switch takes it off the site for the next person who opens the page, with no deploy. In Level 1, Jodi also says her line out loud on the first and last question of each lesson.

The math topic is the name: "Level 2: Fractions", "Equivalent fractions and simplest form". Say that to teachers. A level's farm name is only decoration, small under the topic.

It is the first subject in **Jodi's Schoolhouse**, the row for core subjects: right after Up next (and People you'll meet) on a student's Home, right after what's assigned on a teacher's, and first on the Labs page. It is no longer in Skills Labs. The lab packs are just called Labs.

## Steps

- Find it: **Home**, then **Jodi's Schoolhouse**. Press the card for the whole thing or a level (Fractions, Decimals…) to start there. A student's card shows how many lessons they practiced in each level.
- Assign it: **Assign…** on the card gives the whole thing. Results are in **Class** → **Reports** → **Jodi's Schoolhouse**.
- Send one level or one lesson: **Details** on the card, then **Link to a level or one lesson**. Each level says its topic and usual grades. The line under a level ("See the 8 lessons") opens its lessons, what each one teaches first and the student's title under it. **Copy link** works with no sign-in. A lesson that is switched off isn't listed.
- Teach one lesson to the whole class: open it and press **Teach it live**, or press it under For teachers at the bottom of the math page and pick a level, then a lesson. The class votes on the first question, talks if the room is split, watches the steps, tries one on their own screens (nothing is kept), votes on the second question, then each student does that lesson's Practice. Votes never count toward skills. Practice does.
- No class yet, signed out, or no devices: the same button opens the same board, with raised hands. There's no report then.
- Her notes ("Ask", "Watch for") are in Mission Control under **Live now** and on the paper sheet's key, never on the board. The class report names the lesson, like "Factors and multiples".
- See reports: Insider, then **Ops**, then **Feedback**. On the Math questions card, press **Load math questions**.
- Reported puts the questions flagged by the most different people first. Press **Open this question** to see the same question with the same numbers. That page saves and sends nothing.
- Most missed lists skills that 10 or more students tried and fewer than 40% got right the first time. Those are starting cut-offs. It means "look here", not "this is wrong".
- Switch a lesson off: under Lessons on or off, open its level and press its switch. It leaves the path, search and mixed practice, and its link says "We're fixing this lesson", and it can't be taught live. Press it again to bring it back.
- Jodi's voice: the speaker at the top of those Level 1 screens turns it off or on, and that device remembers it, in the labs too. Practice, paper sheets, the board and Levels 2 to 10 have no voice yet.
- Test accounts are left out unless **Show test data** is on.

## Reply to a customer

Thank you for telling us! The flag sends us the exact question you were looking at, so we can open it with the same numbers. If something is wrong with it, we take that lesson down while we fix it. Your students' other lessons keep working, and their progress is safe.

## What's actually happening

A flag is a `sim_report` event (`item`, `level`, `seed`, `reason`, `answer`), at most 20 a day from one device; first tries are `sim_check`. The page checks a report's shape before sending it, and Insider (`public/insider/math.js`) checks it again before making a link. The switches are one document, `config/math_lessons` `{ off, updatedAt }`: anyone can read it, only the admin can write it, and it holds lesson ids and a time. If it can't be read, every lesson stays on. A student who turned activity tracking off can still press the flag, but nothing is sent. More: `docs/math-with-jodi.md`, and `docs/math-with-jodi-audio.md` for the voice.
