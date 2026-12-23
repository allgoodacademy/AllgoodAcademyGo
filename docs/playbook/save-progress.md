---
id: save-progress
title: How students save their progress
type: how
summary: A save code (under 13) or Google (13+). Optional, never required.
verified: 2026-12-23
help: save
draft: false
public: false
---

## In plain English

Nobody has to sign in to play. If a student wants to keep their work across devices, they press their initial at the top right of the dashboard, then **Save my progress** (on a laptop there's also a **Save my progress** button in the top bar), and answer one question about their age. Under 13, they type a first name or nickname and press **Get my save code**: they get a code of three words and four numbers. 13 or older, they can press **Continue with Google** instead. On another computer, they choose **I have a save code** and type it.

They're told it worked. With a code, the code screen says "Your progress is saved." above the code. With Google, a first save ends on "Your progress is saved to your Google account." and a **Done** button. If saving is still going after 8 seconds, they see "Still working. Keep this window open." If they never saw the word "saved", it didn't save: have them try again.

## Reply to a customer

Students never need an account to play. If they'd like to keep their progress across devices, they can press their initial at the top right of their dashboard, then "Save my progress":

- Under 13: they type a first name or nickname and get a save code (like MAPLE-RIVER-COMET-4821). They should write it down or take a photo of it. We can't email it to them.
- 13 or older: they can use Google instead.

On another computer, they go to allgoodacademy.com, choose "I have a save code" (it's on the welcome screen, and on their profile page), and everything comes back.

## What's actually happening

The age screen ("Are you 13 or older?") has two equal buttons and says either answer is fine. Once a student answers No, the answer is kept for the browser session and Google isn't offered again; a Yes student can still choose a save code. Under 13 keeps only the first word of the name they type. The save code is an email/password sign-in linked onto the same anonymous uid (`public/js/student-save.js`): the "email" is a hash of the code at save.allgoodacademy.com, which never receives mail, and the code itself is never stored in Firestore. The code shows as soon as that sign-in is linked, even if the name is slow or fails (they can set it in their profile). If the connection drops before the reply arrives, pressing **Get my save code** again finds the same code. So does reloading the dashboard in the same tab: the code comes back on the save code screen, or, if the tab has started a new session since (they opened a lesson first), the dashboard asks "We found your saved progress. Open it?" with **Yes, open it** and **No**. Closing the tab first still loses it. The avatar menu and the top-bar button are drawn by `public/dashboard/showcase.js` and open the dashboard's own save sheet. Help success signals (in-page `ag:track`, not recorded events): `save_code_created`, `save_google`, `save_code_used`.
