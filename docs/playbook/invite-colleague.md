---
id: invite-colleague
title: Invite a colleague (a teacher shares a lesson with another teacher)
type: how
summary: A ready message she copies and sends herself, and how Insider counts the teachers who join from it.
verified: 2026-12-23
help: invite-colleague
draft: false
public: false
---

## In plain English

A teacher who likes a lesson can pass it to another teacher. **Invite a colleague** is always in her profile menu. It opens a ready message with one lesson and its link: the lesson her class finished most recently, or the one at the top of Home if there isn't one yet. She can change any of it, then press **Copy message** and send it herself. On a phone there's also the phone's own Share button. We also ask once, on the What's next card after her class's first results: "Know another teacher who'd like this?"

We never ask for the colleague's name or email, and we don't send anything. The message says nothing about her class or students, and the link doesn't say who shared it.

## Steps

- To see how many teachers joined this way: Insider → **Growth** → "Where they come from", the **Teacher invite** row (visits, sessions, teacher sign-ups, classes).
- To see which lessons were shared: Insider → **Sources**, the `teacher-invite` row; its campaigns are the lesson ids.
- For one teacher: their profile in Insider → **People** says "Teacher invite" and the lesson under where they came from.

## Reply to a customer

Thank you for passing it on! Open your profile menu at the top right and press "Invite a colleague". You'll get a short message with a lesson link, ready to edit. Press "Copy message" and paste it into an email or a text. You send it yourself, so we never see who it goes to, and it says nothing about your class.

## What's actually happening

The words, the link, which lesson and the once-only rule are `public/dashboard/invite-core.js`; the sheet is `public/dashboard/invite.js`; the ask is part of `public/dashboard/nextstep.js`. The box shows a short link; copying (the button, or by hand) puts the whole link in its place, with `utm_source=teacher&utm_medium=invite&utm_campaign=<lesson id>`. "Finished" means 75% of the students the lesson is assigned to. The ask is remembered on the device only (`aa_ns_v1.inviteAsked`), so a teacher on a second computer can see it once there too.

A teacher account created in that same browser visit is marked `signupSource: "invite:<lesson id>"` once (`finishTeacherSignIn` in `public/js/auth-core.js`). If she tried the lesson first and signed up on another day in the same browser, her first tracked visit still says Teacher invite. If she looked without playing and came back another day, or signed up on another device, she shows as whatever that visit was. Opening the sheet and copying the message are `t_action` `invite_open` and `invite_copied` (`source`: `menu` or `next`, and the lesson), counted only for a signed-in teacher with a class. A press of the phone's Share button isn't counted as a copy.
