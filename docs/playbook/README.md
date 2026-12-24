# The Insider Playbook

How Allgood Academy works, in plain English, with replies ready to send. Each entry here becomes one page under **Playbook** in Insider (`/insider/#/playbook`). Entries are edited here, in the repo, never inside Insider.

- `docs/playbook/*.md`: *How it works* (`type: how`) and the *Insider guide* (`type: insider`).
- `docs/playbook/policies/*.md`: policies (`type: policy`). This is internal; the public version is the **Policies and privacy** group in Help (`/help/#policies`).

## How an entry reaches Insider

1. `node scripts/check-playbook.js` runs in CI (Module registry check) on every push. It fails on missing front matter or sections, an unknown Help article id, a **bold** label that isn't on screen any more, a price outside `policies/billing.md`, or any image or video.
2. On every push to main, the `publish_playbook` job in `.github/workflows/firebase-firestore-rules.yml` runs `node scripts/build-playbook.js --publish`. That compiles every entry into one Firestore document, `artifacts/allgood-academy/insider/playbook`, which only the Insider admin accounts can read (`firestore.rules`, rule 19).

It is deliberately not a file under `public/`: Firebase Hosting serves every file there to anyone, and Insider's sign-in check runs in the browser. The Firestore rule is the real owner check. (The repository itself is public, so treat entries as "not advertised", not as secret: never put student names, typed text, uids or credentials in one.)

To try a change locally against the emulators:

```
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/build-playbook.js --publish
```

then open `/insider/?emu=1` on 127.0.0.1.

## Format

```
---
id: progress-missing          (the file name; policies may use pol-<file name>)
title: Why isn't a student's progress showing?
type: how                     (how | insider | policy)
summary: One line for the list.
verified: 2026-11-29          (the day someone last checked it against the code)
help: lost-progress           (a Help Center article id from public/help/help-data.js, or empty)
draft: false                  (a draft shows "Draft, not approved" and can't have a reply)
public: false                 (true when Help has a public version)
anchor: student-data          (only with public: true: the Help policy article that is the public version)
---

## In plain English          required. 2 to 4 sentences you could say out loud.
## Steps                     optional. A numbered or bulleted list.
## Reply to a customer       optional. Plain text, copied into an email exactly as written.
## What's actually happening required. Paths, events and rules, for William or Claude Code.
```

Quote a value that contains a colon: `title: "Policy: deletion requests"`.

## Writing rules

- Name the entry for the job or question ("Why isn't a student's progress showing?"), never for the screen.
- Text only. No screenshots, no videos. Button names go in **bold**, exactly as on screen, so CI can check them. A label from another surface (Insider, the Help Center) goes in `OTHER_SURFACES` in `scripts/check-playbook.js`.
- Replies never promise what we can't back up: no efficacy numbers, no response times, nothing William hasn't approved.
- No student names or real data.
- Prices live only in `policies/billing.md`. Everywhere else, point to the Pro panel or that policy.
- An entry with `verified` more than 90 days old shows **⚠ Stale: verify** in Insider. Check it against the code, then update the date.
- Add entries only from real customer questions or the Help signals card.
