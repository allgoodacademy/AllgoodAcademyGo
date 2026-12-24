# The totals account (AA-193, TO1)

For the Chief of Staff. This is the login an AI tool uses for Insider. It opens two pages, **Totals** and **Channels** (the social and TPT forms). The database refuses it everything else.

## Switch it on

1. **William** opens the Firebase console → Authentication → Users → **Add user**. He picks an email no one else on the site uses, and a long password, and keeps the password in his password manager. Never type the password into a chat.
2. On GitHub: Actions → **Totals account** → Run workflow. Type that email, leave the switch on **on**, and run it. It should say "On."
3. **William** signs the AI tool's browser in at `allgoodacademy.com/insider/` → **Totals account**. That browser should be signed in to nothing else of ours: no admin account, Firebase or Gmail.
4. Check: Insider shows only **Totals** and **Channels**, and `/insider/#/people` opens Totals.

If Totals says "No totals yet", run Insider → Ops → Data health → **Run it now** from William's own account.

## Switch it off

Run the same workflow with the switch on **off**. A browser already signed in stops within an hour. To stop it at once, disable the user in the Firebase console too.

## What it can and can't see

- **Can read:** `insider_totals`. Counts of students are rounded down to the nearest 5, and under 5 shows "Too few to show". It also reads our own social and TPT numbers, including the notes on our TPT listings.
- **Can write:** the Channels forms. It can't delete.
- **Can't read:** any student, teacher, class, session, answer, score, message or rating, or the rest of Insider.

The rules are in `functions/totals.js` (the figures) and `firestore.rules`, `isTotalsAccount()` (the account). `check-invariants` 23 `[totals]` and the rules tests hold them.

Part 3, the public line "AI tools never see a student's name or individual work", waits until this login is the only one an AI tool uses.
