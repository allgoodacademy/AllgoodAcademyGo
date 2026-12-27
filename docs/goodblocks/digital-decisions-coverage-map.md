# Digital Decisions — Standards Coverage Map v2

**Status:** Signed off — William Allgood (founder; instructional designer), for Instructional Design and Curriculum & Learning Science, 2026-11-25
**Authored:** 2026-09-11 (v1) · **Updated:** 2026-09-12 (v2, Digital Decisions Challenge v2 rebuild)
**Covers:** Social Intelligence, Privacy & Security, Digital Citizenship, Professional Brand

**What changed in v2.** The Digital Decisions Challenge scenario bank was rebuilt (28 scenarios, 7 per category, replacing the old 30-scenario bank at 11/8/7/4) and the HUD gained a fourth independent bar — Empathy, Critical Thinking, Integrity, Foresight, one per category, no merging. **Finding 2 below (the blended Integrity number) closes as a result** — see the Finding for detail. The Case-level evidence for each GoodBlock (the four tables below) is about the Lab GoodBlocks, not the Challenge bank, and is unchanged by this rebuild; only the Challenge category counts and the HUD/trait-confirmation sections needed updating.

**What changed in v3 (AA-47, 2026-12-04).** The advisory board reviewed the Challenge on 2026-12-04. Eight scenarios (PS-2, SI-6, DC-3, PB-3, PS-5, PB-5, PS-7, PS-4) taught something wrong or scored a safety behavior (telling an adult, reporting) as the weaker move; they were rewritten, and ten items gained a one-line `source` shown under the best move (table below: "Challenge v3 sources"). Same 28 ids, same order, still 7 per category, so every category count in this document stands. The page itself was redesigned around one question card: the HUD sidebar is gone, and the four traits are reported on the Results screen instead, one card per category with the same four names (Empathy, Critical Thinking, Integrity, Foresight; `TOPICS.<category>.trait` and `renderResults()` in `public/educational-games/digital-decisions/index.html`), still independent and never merged. Where a "Trait confirmation" below names the HUD, read the Results trait card. Version string: `dd-v3`.

**Digital Citizenship v2 (AA-50, 2026-12-06).** The Digital Citizenship section was rewritten from the v2 Cases upward, with a Sources & standards table (FTC, U.S. Copyright Office, NIST, StopBullying.gov, Stanford research) and the 2026 CSTA codes. Claims unchanged.

**Professional Brand v2 (AA-54, 2026-12-07).** The Professional Brand section was rewritten from the v2 Cases upward, with a Sources & standards table (FTC *Heads Up* and *Net Cetera*, CISA, Google, Wikipedia's CC BY-SA attribution rule) and the 2026 CSTA codes (summaries). Claims unchanged.

**Privacy & Security CSTA re-map (AA-53, 2026-12-11).** The Privacy & Security standards table drops the 2017 CSTA codes 2-NI-05 and 2-IC-23 for the 2026 codes MS-SYS-SE-33, MS-DAT-IM-28 and MS-SOC-HU-43. Claims unchanged.

**ISTE codes moved to the current standards (AA-261, 2026-12-27).** This map was written against the 2016 ISTE Standards for Students, and its Case tables keep that wording. The current standards (iste.org/standards/students, read 2026-12-27) reuse two of the old letters for something else, so the registry and `/for-teachers/standards/` now carry the current codes only:

| 2016 code in this map | What it meant | Current code | In the registry now |
|---|---|---|---|
| 2a | Digital identity and reputation | 1.2.a Digital Footprint | Professional Brand |
| 2b | Positive, safe, legal and ethical behavior | 1.2.b is now Online Interactions: empathetic, inclusive interactions, and contributing responsibly to a community | Social Intelligence, Digital Citizenship and Professional Brand keep it, because their items' skills carry 1.2.b in its new sense. **Privacy & Security drops it.** |
| 2c | Intellectual property | 1.2.c is now Safeguard Well-being; crediting and reusing work is 1.6.b Original and Remixed Works | **Digital Citizenship and Professional Brand drop it.** Their credit-and-permission Cases are covered by 1.6.b on that item's skill. |
| 2d | Digital privacy and security | 1.2.d Digital Privacy | Privacy & Security |
| 3b | Evaluating information | 1.3.b Evaluate Information | Digital Citizenship |

Digital Citizenship's row still shows 1.2.c, in its new sense: it comes from Case 6 (the lobby), where the student reports and blocks a hateful player, and the takeaway is to take a break and tell an adult. Curriculum & Learning Science made the call on the tags; William asked for the fix on 2026-12-26. Quote the current codes to a teacher, not the 2016 ones below.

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
| CSTA (2026 PK–12) MS-SYS-SE-33 | Evaluate common types of cyber attacks and preventions. | 2, 4, 6 |
| CSTA (2026 PK–12) MS-DAT-IM-28 | Explain the benefits and risks of allowing personal data and metadata to be collected and used in datasets, including issues of data ownership, privacy, and sovereignty. | 3, 5 |
| CSTA (2026 PK–12) MS-SOC-HU-43 | Analyze how the decisions humans make when using computing technologies have ethical and social consequences. | 5, 6 |
| CASEL | Responsible Decision-Making | all |

Re-mapped to the 2026 CSTA PK–12 standards; the codes and their wording were checked against CSTA's published 2026 text on 2026-12-11 (AA-53). Recheck the agency pages yearly; they move.

### Trait confirmation

The DDC HUD renders **Critical Thinking** from its own independent bar (`CATEGORIES.privacy_security.metricId`). Matches the Builds column. ✅

The v2 completion badge states no scenario count (AA-38); `scripts/check-modules.js` lists it in `BADGE_WITHOUT_COUNT`.

---

## Digital Citizenship

**v2 (AA-50, 2026-12-06).** The Case rows below were rewritten for Digital Citizenship v2 (storyboard v1.2: Jodi-led, recurring cast, every Case commits a choice before its reveal, answer order shuffled so it can't be gamed). The v1 rows (the Pete lab: Source Check, Credit Trail, the two fundraisers, the Toxic Lobby) are gone from the page, so they are gone from here; v1 attempts still read in their own words in Mission Control (`CASE_CHOICES_V1`). The claims did not change: same Integrity trait, same CASEL pair, same ISTE 2b, 2c and 3b. They were re-derived from the v2 Cases upward, the same way as v1. The sign-off below was given on v1's rows; these v2 rows are new text under it.

| | |
|---|---|
| **Builds (live table)** | Integrity |
| **CASEL claimed (live table)** | Responsible Decision-Making · Social Awareness |
| **Challenge category** | `digital_citizenship` — 7 of 28 DDC scenarios (v3) |
| **Structure** | 7 Cases (1 warm-up, 2–6 teaching, 7 debrief) |

### Case-level evidence

| Case | What the student is asked to do | Competency exercised |
|---|---|---|
| **1 — Before you use it** | One honest, ungraded question: how do you decide something online is good enough to use? (Looks legit / Near the top / See what else says about it). Jodi calls it back in Case 7. | Sets up the rest; not counted toward the claim. |
| **2 — Sarah's history project** | Sarah found `millbrookhistory-archive.net`, with no author. Pick *one* check before seeing any result (its About page / how it's put together / search its name in a new tab); then all three results side by side: only the new tab finds it's run by a tour company and that the state archive disagrees. Then the same move under pressure: Jordan's "NO SCHOOL FRIDAY" screenshot (the district's own website / the replies / repost "is this real?"). | **Responsible Decision-Making.** Choosing a verification move before knowing what it will show, then transferring it to a second, faster case. **ISTE 3b**; Common Core **W.6–8.8**. |
| **3 — Marcus's three sources** | A chatbot gave Marcus three facts with sources. Predict how many are real (all / some / none / can't know without looking); the Look it up buttons stay off until the prediction is in. Then look up each one: real and says it · real but says something else · doesn't exist. | **Responsible Decision-Making.** A prediction committed before evidence, then checked item by item ("named isn't checked"). **ISTE 3b.** |
| **4 — Jordan's drawing** | Jordan wrote "credit to the artist." Can he post it? (Yes / No). Then trace the drawing back one repost per click, the image sharpening each hop, to @mira.draws ("please don't repost without asking"). Decide: share Mira's own post / post his copy with credit / crop the signature. Then the student's own slide photo: usage rights filter and license / email the photographer / credit the search engine. | **Social Awareness** — there is a named person at the end of the chain who asked not to be reposted, and nobody along the way asked her. **Responsible Decision-Making** in the slide-photo choice. The clearest **ISTE 2c** instance in the pack. |
| **5 — Sarah's fundraiser** | Sarah shared an animal-shelter fundraiser; two classmates already gave. Make a gut call from how it looks (real / fake / can't tell yet), then run three checks, each once: ask Sarah (she doesn't know), look the shelter up (IRS search: the shelter is real; the page's button goes to a personal account), reverse image search (the shelter's own photos). Then: message Sarah privately / comment "FAKE" / reshare "is this real??". | **Responsible Decision-Making** (investigate before giving or sharing) and **Social Awareness** (Sarah shared it because she cares; the private message spares her an audience). **ISTE 3b, 2b.** |
| **6 — The lobby** | In a ranked match a player is using slurs on voice chat (shown as solid black bars; Jodi defines the word once and never repeats them). Predict which tool reaches the next lobby he joins (muting / reporting / answering back / leaving), then act: report him, then block him / mute him and keep playing / answer back. Jodi's own tip, labeled as hers: mute the second it starts, take a break, tell a grown-up. | **Responsible Decision-Making** (choosing the tool that reaches past tonight) with **Social Awareness** of the next players he's matched with. **ISTE 2b.** |
| **7 — Debrief** | Jodi calls back the Case 1 habit and the Case 3 prediction (12 combinations, 7 fixed clips), then five takeaways. Optional rating. | Reflection; not counted toward the claim. |

### ISTE Standards 2 and 3

- **2b — positive, safe, legal and ethical behavior online.** Case 5 (not amplifying a fake fundraiser; helping report it) and Case 6 (report, then block).
- **2c — rights and obligations of using and sharing intellectual property.** Case 4, as the Case's whole subject: credit isn't permission.
- **3b — evaluate the accuracy, perspective, credibility and relevance of information and media.** Cases 2, 3 and 5. As in v1, the Challenge's DC-1, DC-4, DC-5 and DC-7 are 3b work too.

### Sources & standards (rechecked Dec 6, 2026)

The small italic line under the takeaway cards (Cases 2–6) is quoted in the second column, word for word from the page. Every source was reread in full on Dec 6, 2026 (storyboard v1.2).

| Case | Line under the takeaway | Source | Does the lab's best move match it? |
|---|---|---|---|
| 2 | *Researchers at Stanford found that fact checkers judge a site by leaving it, and that students who learned this got much better at spotting unreliable sites.* | Wineburg & McGrew, *Teachers College Record* (2019); Wineburg et al., *Journal of Educational Psychology* (2022) | ✅ Leave the site; check the district's own page |
| 3 | *NIST, the government's standards lab, warns that AI tools can make up citations.* | NIST AI 600-1 (July 2024), §2.2 | ✅ Look up every source |
| 4 | *The U.S. Copyright Office says that when you're not sure, get the owner's permission.* | copyright.gov FAQ "Can I Use Someone Else's Work?"; Google Search Help "Find images you can use & share"; 17 U.S.C. §1202(b) | ✅ Go to the artist; use the license filter and confirm the license |
| 5 | *The FTC says not to trust a fundraiser just because a friend shared it, and that it's safer to give on the charity's own website.* | FTC "Giving to Charity"; FTC "Donating Through Crowdfunding…"; IRS Tax Exempt Organization Search | ✅ Ask the friend separately, look it up, reverse image search, give on the charity's site, report to the FTC |
| 6 | *StopBullying.gov says to block and report a player who's bullying, take a break, and tell a trusted adult.* | StopBullying.gov "Cyberbullying and Online Gaming" (reviewed Nov 29, 2024) | ✅ Report and block; mute is labeled as Jodi's tip |

What the sources do and don't say, so nobody reads more into the lines than is there:
- **Case 2 (Stanford).** Research, not a government agency: no agency page teaching lateral reading was found. The study was of high school students (six 50-minute lessons; students were twice as likely to spot questionable sites); middle-school evidence of the problem is SHEG 2016 (82% couldn't tell sponsored content from news). The screenshot half ("check the district's own website") has no source line of its own: it's the same move, riding on the Stanford line and Common Core W.6–8.8.
- **Case 4 (Copyright Office).** The FAQ never mentions credit. "Credit isn't permission" is our reasoning from it (using a work without authorization is infringement; a credit line isn't authorization). §1202(b) turns on *knowing* removal of the author's name, so the lab says copyright law "covers" cropping a signature, never that it "is illegal."
- **Case 5 (FTC, IRS).** "Report the fake to the FTC" is from the FTC's charity page (ReportFraud.ftc.gov). The IRS news release recommending TEOS is from 2023 and marked archival; the tool itself is current at irs.gov/teos.
- **Case 6 (StopBullying.gov).** Its list also starts with "tell the player who is bullying to stop"; the lab's weak answer is arguing back, which is different. Mute isn't on the page, so it's Jodi's labeled tip. "Report reaches the next lobby" is our framing of why reporting is the move.

| Standard | Text | Cases |
|---|---|---|
| ISTE Students 2b (2016) | Positive, safe, legal and ethical behavior online | 5, 6 |
| ISTE Students 2c (2016) | Rights and obligations of using and sharing intellectual property | 4 |
| ISTE Students 3b (2016) | Evaluate the accuracy, perspective, credibility and relevance of information and media | 2, 3, 5 |
| Common Core W.6–8.8 | "Assess the credibility and accuracy of each source" | 2, 3 |
| CSTA (2026 PK–12) MS-PRO-PD-14, MS-SOC-ET-40, MS-SOC-HU-43 | As cited by storyboard v1.2. Their wording and a per-Case split are not reproduced here: confirm against CSTA's published 2026 text before quoting them to a teacher. | 2–6 |
| CASEL | Responsible Decision-Making · Social Awareness | 2–6 |

### Trait confirmation

The Challenge reports **Integrity** for `digital_citizenship` on its own Results trait card (v3; formerly the independent HUD bar `CATEGORIES.digital_citizenship.metricId`). Matches the Builds column. ✅

The v2 completion badge states no scenario count (AA-50); `scripts/check-modules.js` lists it in `BADGE_WITHOUT_COUNT`, as for Privacy & Security.

### Note on relative strength

Responsible Decision-Making is carried by all five teaching Cases (2–6). Social Awareness is carried by three (4, 5, 6) and is primary only in Case 4; in 5 and 6 it is the secondary competency. Both claims hold on the content; they do not hold equally, and a reviewer should know which is which (unchanged from v1).

---

## Professional Brand

**v2 (AA-54, 2026-12-07).** The Case rows below were rewritten for Professional Brand v2 (storyboard v1.2: Jodi-led, the same chassis as Privacy & Security v2 and Digital Citizenship v2, recurring cast, every Case commits a choice before its reveal, answer order shuffled so it can't be gamed). The v1 rows (the Adan lab: What They Find, The Draft, The Group Project, The Class Thread, Friday) are gone from the page, so they are gone from here; v1 attempts still read in their own words in Mission Control (`CASE_CHOICES_V1`). The claims did not change: same Foresight trait, same CASEL pair, same ISTE 2a, 2b and 2c. They were re-derived from the v2 Cases upward, the same way as v1. The sign-off below was given on v1's rows; these v2 rows are new text under it. The lab ships in Read mode (no audio yet).

| | |
|---|---|
| **Builds (live table)** | Foresight |
| **CASEL claimed (live table)** | Self-Awareness · Responsible Decision-Making |
| **Challenge category** | `professional_brand` — 7 of 28 DDC scenarios (v3) |
| **Structure** | 7 Cases (1 warm-up, 2–6 teaching, 7 debrief) |

### Case-level evidence

| Case | What the student is asked to do | Competency exercised |
|---|---|---|
| **1 — Look yourself up** | One honest, ungraded question: if somebody looked you up right now, what would they find? (Nothing much / Whatever I chose to post / Honestly, no idea). Jodi calls it back in Case 7. | Sets up the rest; not counted toward the claim. |
| **2 — The old account (yours)** | A summer STEM program's form asks for your social accounts; you also have a sixth-grade account you haven't opened in two years. Predict what a reviewer takes from it in forty seconds (the comics / the "prison" post / nothing); sticky notes then show the reviewer's read: the rant first, then the comics. Decide what goes on the form: read it through (archive the rant, pin the comics, list both) / delete it / leave it off the form. | **Self-Awareness.** Seeing one's own record the way a stranger reads it, and telling what one has outgrown from what is worth showing (the comics are the asset; deleting throws them out with the rant). **ISTE 2a.** |
| **3 — Marcus's review** | Marcus lost an essay to an app bug and has a true, angry one-star review ready to post. Predict who reads it (the developers / anybody who looks at the app, under his name / just the class); then decide: send the same facts as a bug report / post it / post it and tag the school. | **Self-Awareness** (being right and being angry, separated from where the message goes) and **Responsible Decision-Making** (choosing the channel that gets the bug fixed). **ISTE 2a, 2b.** |
| **4 — Jordan's section** | Jordan pasted his section of a shared project straight from Wikipedia. Wikipedia lets anybody reuse its writing: is it okay? (Yes / not without credit / no, write it yourselves). Two rule cards follow: Wikipedia requires credit; the assignment says your own words. Then: tell him and offer to rewrite it together / rewrite it yourself / hand it in and tell the teacher after. | **Responsible Decision-Making** — weighing two separate rules and acting before the work goes in under both names. **ISTE 2c.** |
| **5 — The screen share** | Theo's side chat is visible on his shared screen; he thinks six people can see it. Predict who can (the six / everybody on the call / plus anybody they screenshot it for). Then message Theo privately, or Keep watching: each click moves the class one step (a new message, then a screenshot, then the teacher sees it). No timer; scored by when you message (before the screenshot 3, after it 1, never 0). | **Responsible Decision-Making** (a timing decision with a cost that grows each step) and **Social Awareness** (Theo pays for the wait, not the student). **ISTE 2a, 2b.** |
| **6 — The tag (yours)** | Sarah's party video tags you and tops a search for your name. Which part can you fix yourself? (the tag / the video / the search results). Then: untag, then ask Sarah / ask Sarah and leave the tag / leave it and post better stuff. Then Sarah deletes it: is it gone? (Yes / not necessarily; Kayla's story still has it). Jodi adds that Google will remove an image of an under-18 from Search on request, with a grown-up's help, but not from the site. | **Self-Awareness** (what is yours to fix and what isn't) and **Responsible Decision-Making** (order of moves; deleting isn't the same as gone). **ISTE 2a.** |
| **7 — Debrief** | Jodi calls back the Case 1 answer and the Case 5 audience call (9 combinations, 6 fixed clips), then five takeaways. Optional rating. | Reflection; not counted toward the claim. |

### ISTE Standard 2

- **2a — cultivate and manage digital identity and reputation, and be aware of the permanence of actions in the digital world.** Still the organising idea: Case 2 (your old account, read as a stranger reads it), Case 3 (a review that stays up under your name), Case 5 (a screenshot outlives a closed chat) and Case 6 (a tag you can remove, a copy you can't). The strongest 2a mapping in the pack.
- **2b — positive, safe, legal and ethical behavior online.** Case 3 (the private, fixable channel over a public pile-on) and Case 5 (telling a friend privately, now).
- **2c — intellectual property.** Case 4: Wikipedia's license requires credit, and the assignment requires your own words.

### Sources & standards (Dec 7, 2026)

The small italic line under the takeaway cards (Cases 2–6) is quoted in the second column, word for word from the page. The sources are the ones storyboard v1.2 names; v1.2 records that the Case 2 and Case 3 FTC lines were checked against the current pages, and that a full-page reread of every source (as DC got) is still open.

| Case | Line under the takeaway | Source | Does the lab's best move match it? |
|---|---|---|---|
| 2 | *The FTC says employers, college admissions officers, coaches and teachers may look at what you post.* | FTC *Net Cetera: Chatting with Kids About Being Online* (2014): "Employers, college admissions officers, coaches, teachers, and the police may view these posts." Fallback: CISA's social media tip sheet ("future employers may look"). | ✅ Read the old account before somebody else does |
| 3 | *The FTC says to slow down before you send a message and ask how it will make other people feel. Where to send it is Jodi’s own advice.* | FTC *Heads Up: Stop. Think. Connect.* (revised Nov 17, 2026) | ✅ Same facts, anger out, to the people who can fix it |
| 4 | *Wikipedia’s own rules let anybody reuse its writing, but only with credit.* | Wikipedia: Reusing Wikipedia content (CC BY-SA attribution requirement) | ✅ Not without credit; and the assignment wants your own words |
| 5 | *The FTC says you can’t completely control who sees what you post, and that anyone who sees it can take a screenshot.* | FTC *Heads Up* (revised Nov 17, 2026) | ✅ Tell Theo privately, before the screenshot |
| 6 | *Google says your best option is to remove content at its source: contact whoever posted it. The FTC says deleted posts can still be saved and shared.* | Google Search Help: removing content at the source (contact the site owner); Google: removing images of minors from Search results; FTC | ✅ Untag, then ask whoever posted it; ask about copies |

What the sources do and don't say, so nobody reads more into the lines than is there:
- **Case 2 (FTC *Net Cetera*).** It's from 2014, the only FTC page found that names who looks. Keep it only if a reread finds nothing newer; otherwise swap to CISA's tip sheet (storyboard v1.2, open for the board's final pass). The page's line drops "the police" from the FTC's list; it doesn't add anyone.
- **Case 3 (FTC *Heads Up*).** The FTC line is about slowing down and thinking of how a message lands. **"Take it to whoever can fix it" is Jodi's own labeled advice, not an agency's.** Both the page's source line ("Where to send it is Jodi’s own advice") and Jodi's line (`c3.tip`: "my own two cents, not a rule out of any handbook") say so.
- **Case 4 (Wikipedia).** The license requires attribution; it says nothing about school assignments. "Your own words" comes from the assignment in the Case (Ms. Reyes), not from Wikipedia.
- **Case 6 (Google).** Jodi's line (`c6.google`) follows storyboard v1.2: Google removes images of under-18s from its Search results on request, with a grown-up's help, but that doesn't take them off the site. Removal at the source is Google's own advice. "Deleted posts can still be saved" is the FTC's.

| Standard | Text | Cases |
|---|---|---|
| ISTE Students 2a (2016) | Cultivate and manage digital identity and reputation; aware of the permanence of actions | 2, 3, 5, 6 |
| ISTE Students 2b (2016) | Positive, safe, legal and ethical behavior online | 3, 5 |
| ISTE Students 2c (2016) | Rights and obligations of using and sharing intellectual property | 4 |
| CSTA (2026 PK–12) MS-SOC-HU-43, MS-PRO-PD-14, MS-DAT-IM-28 | Summary: as cited by storyboard v1.2. Their wording and a per-Case split are not reproduced here. | 2–6 |
| CASEL | Self-Awareness · Responsible Decision-Making | 2–6 |

The CSTA row is a summary, not CSTA's wording: CSTA's published 2026 text couldn't be read from the build session (csteachers.org was unreachable). Confirm against it before quoting the codes to a teacher.

### Trait confirmation

The Challenge reports **Foresight** for `professional_brand` on its own Results trait card (v3; formerly the independent HUD bar `CATEGORIES.professional_brand.metricId`). Matches the Builds column. ✅

The v2 completion badge states no scenario count (AA-54); `scripts/check-modules.js` lists it in `BADGE_WITHOUT_COUNT`, as for Privacy & Security and Digital Citizenship.

### Note on relative strength

Self-Awareness is carried by Cases 2, 3 and 6 (two of them "yours" Cases, where the record is the student's own). Responsible Decision-Making is carried by Cases 3, 4, 5 and 6, and is the only claimed competency in Case 4. Case 5's Social Awareness thread is real but unclaimed, as in v1. Both claims hold on the content; a reviewer should know which Cases carry which.

### Note — the widened CASEL claim (resolved in v2 of this document)

v1 of this document flagged that Self-Awareness alone didn't cover the Responsible Decision-Making Cases; the Challenge v2 sprint widened the cell to `Self-Awareness · Responsible Decision-Making`. The lab's v2 Cases keep that split (see above), so the resolution stands.

---

## Challenge v3 sources

The eleven `source` lines in the v3 bank (DC-6 added by AA-52), as the student reads them under the best move, and what each one stands on. The wording is the student-facing paraphrase; the link is the primary source.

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
| DC-6 | StopBullying.gov says to block and report a player who's bullying. | [StopBullying.gov: Cyberbullying and Online Gaming](https://www.stopbullying.gov/cyberbullying/cyberbullying-online-gaming). The page says block and report; it doesn't mention muting. The feedback's "hit mute the second it starts" is Jodi's own labeled tip ("My own two cents"), not the guidance. Added in AA-52, 2026-12-11. |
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

Counted from the live `SCENARIO_DATA`, not inferred: `social_intelligence` 7, `privacy_security` 7, `digital_citizenship` 7, `professional_brand` 7 — totalling the declared 28, evenly. (v1 counted 11/8/7/4 of 30 — the uneven split that made Finding 2's blend uneven too.) Each GoodBlock's completion badge copy was checked against its own category count and updated to match. (Privacy & Security v2, AA-38, Digital Citizenship v2, AA-50, and Professional Brand v2, AA-54, no longer state a count on their badges.)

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
