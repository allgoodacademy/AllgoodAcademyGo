# Digital Decisions — Standards Coverage Map v2

**Status:** Signed off — William Allgood (founder; instructional designer), for Instructional Design and Curriculum & Learning Science, 2026-11-25
**Authored:** 2026-09-11 (v1) · **Updated:** 2026-09-12 (v2, Digital Decisions Challenge v2 rebuild)
**Covers:** Social Intelligence, Privacy & Security, Digital Citizenship, Professional Brand

**What changed in v2.** The Digital Decisions Challenge scenario bank was rebuilt (28 scenarios, 7 per category, replacing the old 30-scenario bank at 11/8/7/4) and the HUD gained a fourth independent bar — Empathy, Critical Thinking, Integrity, Foresight, one per category, no merging. **Finding 2 below (the blended Integrity number) closes as a result** — see the Finding for detail. The Case-level evidence for each GoodBlock (the four tables below) is about the Lab GoodBlocks, not the Challenge bank, and is unchanged by this rebuild; only the Challenge category counts and the HUD/trait-confirmation sections needed updating.

**What changed in v3 (AA-47, 2026-12-04).** The advisory board reviewed the Challenge on 2026-12-04. Eight scenarios (PS-2, SI-6, DC-3, PB-3, PS-5, PB-5, PS-7, PS-4) taught something wrong or scored a safety behavior (telling an adult, reporting) as the weaker move; they were rewritten, and ten items gained a one-line `source` shown under the best move (table below: "Challenge v3 sources"). Same 28 ids, same order, still 7 per category, so every category count in this document stands. The page itself was redesigned around one question card: the HUD sidebar is gone, and the four traits are reported on the Results screen instead, one card per category with the same four names (Empathy, Critical Thinking, Integrity, Foresight; `TOPICS.<category>.trait` and `renderResults()` in `public/educational-games/digital-decisions/index.html`), still independent and never merged. Where a "Trait confirmation" below names the HUD, read the Results trait card. Version string: `dd-v3`.

**Frameworks referenced:**
- **CASEL** — the five core competencies of the CASEL 5 (Self-Awareness, Self-Management, Social Awareness, Relationship Skills, Responsible Decision-Making).
- **ISTE Standards for Students (2016)**, Standards 2 and 3 — *Digital Citizen* (2a–2d) and *Knowledge Constructor* (3b, evaluating accuracy, perspective, credibility and relevance of information). The For Teachers page now says "maps to ISTE Standards 2 and 3": four Digital Citizenship items (DC-1, DC-4, DC-5, DC-7 in the v2 Challenge bank) are 3b work, not 2-series work, and the claim has to cover them. The edition matters: ISTE renumbered in later revisions, so this document states which edition it means.

---

## What this document is, and how it was written

`public/for-teachers/index.html` tells teachers that every GoodBlock is designed around one CASEL competency, and prints a table naming a specific competency for each of the seven. Until now nothing in this repository stood behind that table — `grep -ric casel docs/` returned zero. A department head who emailed `learning@allgoodacademy.com` for the mapping could not be sent anything.

**The method, because it changes how much this is worth.** Each mapping below was written from the lesson content *upward*. The procedure was: read what the Case actually asks a student to do, describe that, and only then name the competency it exercises. It was not written by taking the claimed competency and looking for Cases that could be made to fit it. That distinction is the whole value of the document — a map produced the other way around will always confirm whatever it set out to confirm.

Where that method produced something other than a clean confirmation, it is stated rather than smoothed. See **Findings** at the end.

**This is not a sign-off.** Claude Code authored it; Claude Code is not the signing authority. It needs Instructional Design and Curriculum & Learning Science to read it against the live modules and sign.

---

## Social Intelligence

**v2 (AA-37, 2026-11-29).** The Case rows below were rewritten for Social Intelligence v2 (Jodi-led, one required choice per Case, recurring cast: Marcus, Sarah, Jordan and "You"). The claims did not change: same CASEL competencies, same ISTE 2b. They were re-derived from the v2 Cases upward, the same way as v1. The sign-off above was given on v1's rows; these v2 rows are new text under it.

| | |
|---|---|
| **Builds (live table)** | Empathy |
| **CASEL claimed (live table)** | Social Awareness · Relationship Skills |
| **Challenge category** | `social_intelligence` — 7 of 28 DDC scenarios (v2) |
| **Structure** | 7 Cases (1 intro with an ungraded check-in, 2–6 one committed choice each, 7 debrief) |

### Case-level evidence

| Case | What the student is asked to do | Competency exercised |
|---|---|---|
| **1 — Hey there** | Meet the cast, then answer one honest, ungraded question: has anybody ever taken credit for your work? (Yep / Kinda / Not yet). Jodi saves the answer and calls it back in Case 7. | Sets up the rest; not counted toward either claim. |
| **2 — The group chat** | Marcus posts the team deck in the class chat with the student's name cut from slide 1, and Sarah and Jordan react. Pick a first move before seeing anything: call him out in the chat, screenshot it to friends, or message him privately. Then all three outcomes are shown side by side, and only one gets the name back. | **Social Awareness.** Predicting how another person will respond to each move, then checking the prediction against all three outcomes. |
| **3 — Same words, two rooms** | The same message, word for word, sent in the group chat (28 classmates watching) and in a private message. Predict where Marcus is more likely to just fix it, then see both rooms play out: defensive in public, "my bad, fixed" in private. | **Social Awareness.** Direct perspective-taking: the student models Marcus's internal state ("protecting his rep") and how an audience changes it. The strongest single instance of the competency in this GoodBlock. |
| **4 — What do you actually say?** | Pick which of two drafts Marcus would answer (an accusation with a threat, or "what happened, why it matters, what you want"), see the good draft taken apart in three colour-coded parts, then fix Jordan's draft by choosing a better ask (clear ask, threat, or give up). Jodi adds that if he still won't fix it, going to the teacher is the next step. | **Relationship Skills.** Communicating clearly and resolving conflict constructively: a worked example, then applying it to someone else's message. |
| **5 — Sarah's big day** | Sarah's student-council post gets a cruel comment, and Jordan wants to pile on. Choose what helps Sarah most: jump in, report it and message Sarah, or stay out of it; then compare all three outcomes. Jodi adds: if it keeps happening or gets scary, tell a teacher or counselor. | **Relationship Skills** (offering support, standing up for others, seeking help) and **Social Awareness** (what the person being targeted actually experiences, as against what looks like defending her). |
| **6 — Three seconds** | Jordan blames the student for the presentation, and a hot reply is already typed. Send it or give it three seconds; either path leads to a three-second breath and a reread, then a second choice (a calmer message or the original). | **Self-Management** (impulse control), and **Relationship Skills** in the repair. Self-Management is *not a claimed competency*; see the note below. |
| **7 — Debrief** | Jodi names the student's Case 1 answer and Case 2 first move, then the four takeaways. Optional rating. | Reflection; not counted toward either claim. |

### ISTE Standard 2

**2b — engage in positive, safe, legal and ethical behavior when using technology, including social interactions online.** This is the substance of the entire GoodBlock, and literally: every Case is an online social interaction. Case 2 is a class group chat, Case 3 a group chat against a private message, Case 5 a public post and its comments, Case 6 a direct message. Case 4 is the practised form of 2b: the student fixes Jordan's message rather than only judging two finished ones.

### Trait confirmation

The DDC HUD renders **Empathy** from its own independent bar (`updateHUDDisplay()`, keyed on `CATEGORIES.social_intelligence.metricId`, `public/educational-games/digital-decisions/index.html`). Matches the Builds column. ✅

### Note — coverage beyond the claim

Case 6 exercises **Self-Management**, which the live table does not claim for this GoodBlock. This is not a defect and needs no correction; it is recorded because a coverage map that only ever reports matches is not being read carefully. The two claimed competencies are each carried by at least two Cases independently of it (Social Awareness: 2, 3, 5; Relationship Skills: 4, 5).

---

## Privacy & Security

**v2 (AA-38, 2026-11-30).** The Case rows below were rewritten for Privacy & Security v2 (storyboard v1.2: Jodi-led, recurring cast, every evidence item committed before its reveal, answer order shuffled so it can't be gamed). The claims did not change: same CASEL competency, same ISTE 2b and 2d. They were re-derived from the v2 Cases upward, the same way as v1. The sign-off below was given on v1's rows; these v2 rows are new text under it.

| | |
|---|---|
| **Builds (live table)** | Critical Thinking |
| **CASEL claimed (live table)** | Responsible Decision-Making |
| **Challenge category** | `privacy_security` — 7 of 28 DDC scenarios (v2) |
| **Structure** | 7 Cases (1 warm-up, 2–6 teaching, 7 debrief) |

### Case-level evidence

| Case | What the student is asked to do | Competency exercised |
|---|---|---|
| **1 — Check before you trust** | Meet the crew, then answer one honest, ungraded question: how many different passwords do you actually use? (One for everything / A few, mixed around / A different one for each). Jodi calls it back in Case 7. | Sets up the rest; not counted toward the claim. |
| **2 — Jordan's phone** | Five overnight notifications on Jordan's phone, one at a time and in a shuffled order: a $500 prize, Sarah's playlist link, a 23-minute deletion countdown, a school schedule notice, a bit.ly link from a stranger. Call each legit or scam *before* being told anything (*"you don't get to un-see a link after you've tapped it"*); each call is explained, then Jodi names the shared tell. | **Responsible Decision-Making.** Evaluating before acting; the three scams share one tell (they need you to move before you look), not one look. |
| **3 — Marcus's new app** | Marcus "hit allow all" on a free flashlight app. Allow or deny each of its five asks (camera, flashlight, contacts, location always, microphone); Check stays off until all five are called, so it can't be solved by flipping until green. Only the flashlight is an Allow. | **Responsible Decision-Making.** A per-item analysis against a stated criterion (does it match the one job?), not a global impression, and not "deny everything." The clearest **ISTE 2d** instance in the pack. |
| **4 — Sarah's campaign page** | Predict which of Sarah's passwords takes longer to crack (`Tr0ub4dor&3`, `purple tractor mango stapler`, or about the same), see the measured times (instantly against about 93 days), then predict what one more word does (twice / ten times / way longer) and see about 5,000 years. No typing box. | **Responsible Decision-Making.** Two predictions committed before any number, then tested against the v1 lab's own estimator (10 billion guesses a second, offline). |
| **5 — The friendly message** | A message request from a stranger. Flag what it is fishing for from six items (three real: which school, whether an adult is home, where Jordan is right now), check once, then tell Jordan what to do (ask who he is / block, report and tell your mom / ignore it) and compare all three outcomes. | **Responsible Decision-Making.** Naming what is being asked for is separated from deciding what to do, so the analysis happens first; then the safe, help-seeking response. **ISTE 2b.** |
| **6 — Signed in at Jordan's** | The student is signed in to their game account on Jordan's tablet when Mom texts "outside." Sign out first, just close the app, or leave it; compare all three outcomes. | **Responsible Decision-Making** under time pressure: closing an app is not signing out. **ISTE 2b, 2d.** |
| **7 — Debrief** | Jodi calls back the Case 1 habit and the Case 4 prediction, then five takeaways. Optional rating. | Reflection; not counted toward the claim. |

### ISTE Standard 2

- **2d — manage personal data to maintain digital privacy and security, and be aware of data-collection technology.** Cases 3, 4, 5 and 6: what an app collects, what protects an account, what a person extracts conversationally, and what a signed-in device gives away.
- **2b — positive, safe, legal and ethical behavior online.** Case 5's block, report and tell an adult; Case 6's signing out of someone else's device.

### Sources & standards (checked Nov 30, 2026)

The small italic line under four of the takeaway cards (Cases 2–5) is quoted in the "In-lesson line" column. Jodi names a source once, in Case 4 (NIST). The crack times are the lab's own estimator and are never attributed to NIST; NIST is phrased as guidance *for websites*. Case 6 names no source.

| Case | In-lesson line (under the takeaway) | Source | What it says |
|---|---|---|---|
| 2 · Scams | *The FTC, the government's consumer protection agency, lists pressure to act right away as one of its four signs of a scam.* | FTC, "How To Avoid a Scam" (consumer.ftc.gov/articles/how-avoid-scam); FTC gift card scams (ftc.gov/giftcards) | Four signs: scammers pretend to be someone you know, say there's a problem or a prize, pressure you to act immediately, and tell you to pay in a specific way. Only scammers ask for gift card numbers. |
| 3 · Permissions | *CISA, the government's cybersecurity agency, says to install only the apps you need and deny access they don't.* | CISA, "Manage Application Permissions for Privacy and Security" | Only install apps you need, remove apps you no longer use, deny access to data or functions you don't want an app to have. |
| 4 · Passwords | *CISA suggests five to seven unrelated words. NIST tells websites to stop requiring symbols.* + Jodi's NIST line | NIST SP 800-63B-4 (final July 31, 2025), password appendix (pages.nist.gov/800-63-4/sp800-63b/passwords); CISA Secure Our World, "Use Strong Passwords" + tip sheet | NIST: length is a primary factor in password strength; websites shall not impose composition rules; required symbols produce predictable patterns ("password" → "Password1!"). CISA: at least 16 characters, a passphrase of five to seven unrelated words, a password manager, multifactor login. |
| 5 · The DM | *Homeland Security's Know2Protect lists asking for your phone number or where you live as a warning sign.* | DHS Know2Protect, "How2Spot Online Predators" and "Have the Talk" (know2protect.gov); CISA Student Tip Card | Warning sign: asking for personal information such as your phone number or where you live. Identify a trusted adult. CISA: keep your family's names, your school, your phone number and your address private. |
| 6 · Signing out | (none) | National Cybersecurity Alliance, "Public Computers and Wi-Fi" (staysafeonline.org); a nonprofit, not an agency | Clicking the "x" in a browser doesn't log you out; log out of every account you used. |

| Standard | Text | Cases |
|---|---|---|
| ISTE Students 2b | Positive, safe, legal and ethical behavior online | 5, 6 |
| ISTE Students 2d | Manage personal data to maintain digital privacy and security; be aware of data-collection technology | 3, 4, 5, 6 |
| CSTA 2-NI-05 (grades 6–8) | Explain how physical and digital security measures protect electronic information | 3, 4, 6 |
| CSTA 2-IC-23 (grades 6–8) | Describe tradeoffs between allowing information to be public and keeping information private and secure | 3, 5 |
| CASEL | Responsible Decision-Making | all |

CSTA is revising its K–12 standards and plans to add a cybersecurity strand, so the 2-NI / 2-IC codes may be renumbered. Recheck the agency pages yearly; they move.

### Trait confirmation

The DDC HUD renders **Critical Thinking** from its own independent bar (`CATEGORIES.privacy_security.metricId`). Matches the Builds column. ✅

The v2 completion badge states no scenario count (AA-38); `scripts/check-modules.js` lists it in `BADGE_WITHOUT_COUNT`.

---

## Digital Citizenship

| | |
|---|---|
| **Builds (live table)** | Integrity |
| **CASEL claimed (live table)** | Responsible Decision-Making · Social Awareness |
| **Challenge category** | `digital_citizenship` — 7 of 28 DDC scenarios (v2) |
| **Structure** | 7 Cases (1 overview, 2–6 interactive, 7 handoff) |

### Case-level evidence

| Case | What the student is asked to do | Competency exercised |
|---|---|---|
| **2 — The Source Check** | Judge seven sources for a claim about 1930s soil conservation and build a works-cited stack that holds up. The confidence bar explicitly does not reward volume; middling sources land in "consulted, not cited" rather than vanishing. | **Responsible Decision-Making.** Analysing information and making a reasoned judgment, with the common error (more sources = stronger) designed against. |
| **3 — The Credit Trail** | Click back through four reposts, watching the image degrade hop by hop and the signature erode, until the actual creator is reached. Then choose how to credit: use it freely, a vague "credit to the creator," or name the artist, link the original and ask. | **Social Awareness** — there is a specific person at the end of the chain whom nobody has named, and the degradation makes their erasure visible rather than asserted. Also the clearest **ISTE 2c** instance in the pack. |
| **4 — The One You've Never Heard Of** | An earnest friend shares an animal-rescue fundraiser. Three checks available before class — pick the ones that would actually settle it, then decide whether to share. | **Responsible Decision-Making.** A bounded investigation budget forces the student to rank checks by what they would actually prove. |
| **5 — The One You Know Is Fake** | Della is sharing a fundraising scam the student already knows is fake, and it is climbing — 41 shares. Build the response in order; each action shows what it costs. | **Social Awareness** and **Responsible Decision-Making** together. The overview frames it as *"saying nothing is a choice too, and somebody else pays for it"* — the cost is carried by Della and by the people who donate, not by the student. |
| **6 — The Toxic Lobby** | A player in a match will not let up. The reply box works. So do Report, Mute and Block, which most people never touch. | **Responsible Decision-Making** (choosing among available tools rather than the nearest one) with **Social Awareness** of what each does to the other player and to the lobby. Also **ISTE 2b**. |

### ISTE Standards 2 and 3

- **2c — understanding of and respect for the rights and obligations of using and sharing intellectual property.** Case 3, squarely and as the Case's entire subject.
- **2b — positive, safe, legal and ethical behavior online.** Case 5 (declining to amplify a known scam and acting on it) and Case 6 (using moderation tools instead of the reply box).
- **3b — evaluate the accuracy, perspective, credibility and relevance of information and media (Knowledge Constructor).** This is new to the v2 mapping: four of the seven v2 Challenge scenarios in this category (DC-1, DC-4, DC-5, DC-7) are 3b work — judging a source, an AI-cited fact, a fundraiser and a screenshot — not 2-series work. This is the reason the For Teachers claim widened from "ISTE Standard 2" to "ISTE Standards 2 and 3."

### Trait confirmation

The DDC HUD renders **Integrity** from its own independent bar (`CATEGORIES.digital_citizenship.metricId`) — no longer merged with Professional Brand. The trait *name* matches the Builds column. ✅ The *number* is now per-GoodBlock too. **Finding 2 (below) closes as of v2.**

### Note on relative strength

Responsible Decision-Making is carried by four of the five interactive Cases. Social Awareness is carried by three (3, 5, 6) and is, in each, the secondary competency rather than the primary one. Both claims hold on the content; they do not hold equally, and a reviewer should know which is which.

---

## Professional Brand

| | |
|---|---|
| **Builds (live table)** | Foresight (v2 — was Integrity) |
| **CASEL claimed (live table)** | Self-Awareness · Responsible Decision-Making (v2 — was Self-Awareness alone) |
| **Challenge category** | `professional_brand` — 7 of 28 DDC scenarios (v2) |
| **Structure** | 7 Cases (1 overview, 2–6 interactive, 7 handoff) |

### Case-level evidence

| Case | What the student is asked to do | Competency exercised |
|---|---|---|
| **2 — What They Find (Monday)** | A form asked for Adan's handles and he said yes. Go through a year of his own posts one at a time — Leave it, Put it away, or Push to top — then look at the finished profile the way a stranger would. | **Self-Awareness.** Two named sub-skills at once: identifying personal assets (the side project is the thing worth pinning to the top) and linking one's record to how it represents one's values. |
| **3 — The Draft (Tuesday)** | Adan found a real bug and has written exactly how he feels about it, aimed at a public app-store review. He is not wrong; he is aimed at the wrong room. Rewrite it, six fixes, and read back the exact final text before it sends. | **Self-Awareness** — understanding how one's own emotion is driving behaviour, with the Case separating *being right* from *where the feeling pointed him*. Also **Relationship Skills** (communicating effectively). |
| **4 — The Group Project (Wednesday)** | Luis's section is a paragraph off Wikipedia, brackets still in it, and the meeting starts in a minute. Pick what Adan does, watch the whole week play out as a consequence, then take one do-over down a second path. | **Responsible Decision-Making** — evaluating consequences, made literal by running the week twice. *Not the claimed competency.* Also **ISTE 2c**. |
| **5 — The Class Thread (Thursday)** | Theo is posting jokes about the teacher during a live class and thinks six people can see it. Nothing about it is Adan's problem. Join the call and press *Message him* whenever — or never — while a 45-second thread runs and a screenshot is taken partway through. | **Responsible Decision-Making** (a timing decision with a live cost) and **Social Awareness** (what it costs Theo, who does not know what he is doing). *Neither is the claimed competency.* |
| **6 — Friday** | A recruiter reads the unmanaged version of the week in forty seconds and passes. Pick three things that cost him the interview; each says immediately whether she actually noticed it. | **Self-Awareness** — recognising one's own limitations, through the specific device of seeing one's own record from outside. Also **ISTE 2a**. |

### ISTE Standard 2

- **2a — cultivate and manage digital identity and reputation, and be aware of the permanence of actions in the digital world.** The organising idea of the whole GoodBlock: Case 2 is the cultivation, Case 6 is the permanence, and the intervening Cases are the actions that accumulate. The strongest 2a mapping in the pack.
- **2c — intellectual property.** Case 4, as plagiarism in a shared document.
- **2b — ethical behavior in online social interactions.** Case 5.

### Trait confirmation

The DDC HUD renders **Foresight** from its own independent bar (`CATEGORIES.professional_brand.metricId`) — no longer merged with Digital Citizenship. The trait *name* matches the Builds column, and the CASEL cell now names two competencies against two independently-attested Case clusters. ✅ **Finding 2 (below) closes as of v2** — see that finding for the merge history.

### Note — the widened CASEL claim (resolved in v2)

v1 of this document flagged that Self-Awareness is genuinely exercised (Cases 2, 3, 6) but Cases 4 and 5 are **Responsible Decision-Making** (with **Social Awareness** in Case 5), and the live table named only Self-Awareness. That was recorded as a founder/board decision, not a defect to fix in code. **The sprint that shipped Challenge v2 widened the Professional Brand CASEL cell to `Self-Awareness · Responsible Decision-Making`**, which now covers Cases 2, 3, 4, 5 and 6 — closing the gap this note originally raised. Case 5's secondary Social Awareness thread is still narrower than the two-competency claim, which is expected: a two-competency claim does not have to name every competency a Case touches, only the ones that are genuinely, repeatedly there — and both now are.

---

## Challenge v3 sources

The ten `source` lines in the v3 bank, as the student reads them under the best move, and what each one stands on. The wording is the student-facing paraphrase; the link is the primary source.

| Scenario | Source line (as shown) | URL |
|---|---|---|
| SI-3 | StopBullying.gov says to report it to the app, and to the school when it's a classmate. | [StopBullying.gov: how to report cyberbullying](https://www.stopbullying.gov/cyberbullying/how-to-report) |
| SI-6 | StopBullying.gov says to report it to the app and to the school. | [StopBullying.gov: how to report cyberbullying](https://www.stopbullying.gov/cyberbullying/how-to-report) |
| PS-1 | Federal law says apps can't make kids under 13 hand over more information than they need. | [16 CFR 312.7 (COPPA)](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312/section-312.7) |
| PS-2 | The FTC, the government's consumer protection agency, says to stop and talk to someone you trust before you click a scary pop-up. | [FTC: tech support scams](https://consumer.ftc.gov/consumer-alerts/2025/04/seemingly-urgent-security-messages-could-lead-tech-support-scams) |
| PS-3 | The FTC says even a quick "wrong number" reply confirms your number works. | [FTC: wrong-number texts](https://consumer.ftc.gov/consumer-alerts/2024/05/why-its-not-rude-ignore-hi-how-are-you-text-messages-strangers) |
| PS-4 | CISA, the government's cybersecurity agency, suggests five to seven unrelated words. NIST tells websites to stop requiring symbols. | [CISA: use strong passwords](https://www.cisa.gov/secure-our-world/use-strong-passwords) · [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b/authenticators) |
| PS-5 | Homeland Security's Know2Protect says not to respond to requests from people you don't know. | [DHS Know2Protect: tips for teens](https://www.dhs.gov/sites/default/files/2024-09/24_09_20_K2P_Top-10-Tips2Protect-for-Teens.pdf) |
| DC-3 | The U.S. Copyright Office's advice for using someone else's work: ask the owner. | [U.S. Copyright Office: fair use FAQ](https://www.copyright.gov/help/faq/faq-fairuse.html) |
| DC-5 | The FTC says to look a charity up before you give, even when a friend shared it. | [FTC: giving to charity](https://consumer.ftc.gov/articles/giving-charity) |
| PB-5 | Google says the most effective way to get something removed is to contact whoever posted it. | [Google: removal at the source](https://support.google.com/websearch/answer/13652412) |

---

## Findings

### Finding 1 — every row in the live table traces to Case-level evidence

All four Digital Decisions rows of the For Teachers table are backed by named Cases above. No `⚠️ CLAIM NOT SUPPORTED` block is raised in this document. That is a result, not an absence of scrutiny: the one row that came closest, Professional Brand, is written up in full above with the narrowness stated rather than smoothed.

### Finding 2 — CLOSED in v2. "Reports these traits back by name" is now exact for all four traits

**v1 finding (for the record):** the For Teachers page says *"Each Challenge scores and reports these traits back to the student by name, so what a GoodBlock is built to develop is the same thing it reports on."* For three of the four v1 DDC traits this was exact and 1:1. For **Integrity** it was not — the v1 HUD had three bars and the pack has four categories, so `professional_brand` and `digital_citizenship` were summed into one Integrity bar. A student strong on Digital Citizenship and weak on Professional Brand saw one blended figure, at an uneven weighting (7 scenarios against 4).

**v2 resolution:** the Challenge v2 rebuild added a fourth, independent HUD bar — **Foresight**, mapped 1:1 to `professional_brand` — so `updateHUDDisplay()` now computes four separate percentages with no merge:

```js
CATEGORY_KEYS.forEach(key => {
    const pct = getPct(catPoints[key].earned, catPoints[key].max);
    // one bar per category — social_intelligence, privacy_security,
    // digital_citizenship, professional_brand — no summing
});
```
`public/educational-games/digital-decisions/index.html`, `updateHUDDisplay()`

Digital Citizenship's bar is now **Integrity** alone (7 scenarios, 21 points) and Professional Brand's is **Foresight** alone (7 scenarios, 21 points). The blend this finding originally raised no longer exists. **This finding is closed, not superseded** — the fourth bar was the fix the v1 text already anticipated when it called the merge "a compromise forced by the count, not a design principle."

### Finding 3 — scenario counts verified (v2)

Counted from the live `SCENARIO_DATA`, not inferred: `social_intelligence` 7, `privacy_security` 7, `digital_citizenship` 7, `professional_brand` 7 — totalling the declared 28, evenly. (v1 counted 11/8/7/4 of 30 — the uneven split that made Finding 2's blend uneven too.) Each GoodBlock's completion badge copy was checked against its own category count and updated to match. (Privacy & Security v2, AA-38, no longer states a count on its badge.)

---

## Sign-off

- [x] All four Digital Decisions GoodBlocks mapped from Case content upward
- [x] CASEL competency named exactly as the live For Teachers table claims it (v2: Professional Brand now two competencies)
- [x] ISTE Standards 2 and 3 sub-standards identified per GoodBlock with Case-level evidence (v2 adds 3b for the four Digital Citizenship Challenge items that are Knowledge Constructor work)
- [x] Trait names verified against Challenge source, not against the coverage map
- [x] **Founder/board decision resolved:** the Professional Brand row is widened to `Self-Awareness · Responsible Decision-Making` (v2) — see the note under Professional Brand
- [x] **Finding 2 (blended Integrity number) closed** — the fourth HUD bar (Foresight) removes the merge; see Finding 2
- [x] **Instructional Designer** — signed off by William Allgood, 2026-11-25
- [x] **Curriculum & Learning Science** — signed off by William Allgood, 2026-11-25

**Until both signatures are present this document is not a standards alignment.** It is an evidenced draft of one. This is why the For Teachers page's draft-mapping disclaimer ("Do you have standards documentation for my department?") stays in place for now — both sign-offs are still open, unrelated to the content changes above.
