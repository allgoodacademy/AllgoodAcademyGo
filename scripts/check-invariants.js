#!/usr/bin/env node
// Asserts the invariants that have silently regressed or gone stale before, so the repo
// reports its own state instead of relying on a human re-reading it against Notion.
// Companion to check-modules.js (which checks list drift); this checks BEHAVIOUR drift.
//
// Each check maps to a real defect that reached production or sat mis-filed on the board:
//   1. completion-write coupling  — a student who skips the optional rating is never
//      recorded complete on the teacher's roster (5 of 7 GoodBlocks, 2026-09-11)
//   2. GA4 surface scope         — COPPA: Google Analytics loads through one file, on the public
//      pages and for signed-in teachers only, and a visitor can turn it off (AA-190)
//   3. bundled CDN assets        — school firewalls block unpkg/cdn.tailwindcss
//   4. standards claim backing   — marketing must not assert a CASEL mapping that no
//      artifact in the repo supports
//   5. no gate before content    — nothing is asked before a lesson, and students never
//      sign in: the identity gate and power-up screens stay deleted (a child who closed
//      the Recruit Code screen lost their work, three passes running; reset 2026-11-23)
//   6. retention promise backing — a published deletion deadline must have a scheduled
//      job behind it. privacy.html promised a 90-day purge from the day it shipped and
//      nothing ever ran it (2026-09-11)
//   7. trademark disclaimer parity   — the CogAT disclaimer must be word for word identical
//      on both Pattern Lab pages and above the fold on the landing page, and neither page
//      may claim or imply a score improvement
//   8. the permanent join address    — /join/ is printed on classroom walls and in the TPT
//      guide; it must exist, and the wall poster must send students there. The poster once
//      said a lesson would ask for the code, and none did (UAT 2026-09-27)
//   9. save code stays out of Firestore — a student's optional save code works like a
//      password, and a teacher can read everything under users/{uid} (2026-11-24)
//  10. founder employer not named      — the founder's employer stays off the site until
//      its outside-activity policy is checked (2026-11-24)
//  11. every event is in the dictionary — a telemetry event name emitted under public/ has a
//      row in docs/data-dictionary.md, so no event ships without a stated meaning, decision,
//      audience and retention (AA-70, 2026-12-09)
//  12. retired writers stay retired  — continuity_bank, topic_selections and
//      comms_receipts.readAt were records about a child that nothing read, and were
//      stopped (AA-79, 2026-12-09). No page may call the kept-but-retired writers again
//      unless a reader ships in the same PR (then update this check).
//  13. Help names only what is live — the Help Center, the Playbook and Insider's Help and
//      Playbook pages never name a retired Insider route or page, a retired Mission Control
//      status word, the yearly cleanup or a cancelled panel (AA-74, 2026-12-09; the list is
//      scripts/lib/stale-help.js)
//  14. ratings add up               — on the rollup's own code, over a fixture with every awkward
//      case: raters <= solo finishers <= finished <= learners, every average null or 1 to 5,
//      and only a whole 1 to 5 counts as a rating (AA-119, 2026-12-18: a comment sent with no
//      star was counted as a 0, and the rating rate divided students by plays). The fixture
//      and the run are scripts/lib/rating-integrity.mjs; the same rules raise Data health's
//      alarms on live data (functions/rollups.js ratingIntegrity).
//  15. every list adds up to its tile — Insider's drill-downs (BI1, AA-121, 2026-12-19): on the
//      rollup's own code, over the canvas's made-up month, each module tile's list in
//      insider_summary/learners recomputes to the tile in insider_summary/modules, in every range,
//      and the Finished, Rating and Who-it-works-for splits sum to it. The run is
//      scripts/lib/drill-check.mjs; the definitions are docs/data-dictionary.md §10.
//  16. Today adds up               — on the rollup's own code, over a fixture shaped like the week
//      that broke it (AA-125, 2026-12-19: Finishes read 0 beside The Dig's 19 finished, and the
//      Help Center was listed as a module): This week's Finishes >= the finished count of any one
//      module in Busiest modules, and every module listed is in the registry. The run is
//      scripts/lib/today-check.mjs; the same rules raise Data health's alarm on live data
//      (functions/rollups.js todayIntegrity).
//  17. any range adds up           — Insider's range control (DR1, AA-124, 2026-12-19): on the
//      rollup's own code, over the canvas's made-up month, the per-day document folded by the
//      page's own public/insider/range.js gives exactly the stored 7 / 30 / 90-day figures of
//      Today, Growth and every module. The run is scripts/lib/days-check.mjs.
//  19. the happy path is a funnel  — Insider → Growth → Happy path (MH1, AA-138, 2026-12-19): on
//      the rollup's own code, over the canvas's made-up month, each stage's count is at most the
//      stage before it, for every day, 7 / 30 / 90 days and all time, with and without test
//      data. The run is scripts/lib/path-check.mjs.
//  20. the user paths are real     — docs/user-paths.md (UP1, AA-152, 2026-12-20): every tests/ file
//      the index names exists, and every path ID (T-, S-, P-) is unique.
//  21. a badge is earned twice     — skill badges (SB1, AA-141, 2026-12-20): every Earned skill has
//      first-try right answers in two different modules, each a counted item tagged with it, and
//      no badge exists for a skill that has none. The run is scripts/lib/badge-check.mjs.
//
// No dependencies; run with `node scripts/check-invariants.js`. Exits 1 on any violation.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));

const problems = [];
const fail = (check, msg) => problems.push({ check, msg });

// Every shipped GoodBlock. Add a row when a lab ships.
// The dashboard's page: / and, since AA-264, the three addresses scripts/build-hubs.js writes from it.
const DASHBOARDS = ['public/dashboard/index.html', 'public/jsh/index.html', 'public/educational-games/index.html', 'public/simulations/index.html'];

const GOODBLOCKS = [
  'public/jsh/digital-decisions-lab/social-intelligence/index.html',
  'public/jsh/digital-decisions-lab/privacy-security/index.html',
  'public/jsh/digital-decisions-lab/digital-citizenship/index.html',
  'public/jsh/digital-decisions-lab/professional-brand/index.html',
  'public/jsh/real-world-ready-lab/money-as-a-skill/index.html',
  'public/jsh/real-world-ready-lab/conflict-has-a-winner/index.html',
  'public/jsh/real-world-ready-lab/reading-the-room/index.html',
  'public/jsh/room-to-think-lab/ten-voices-one-source/index.html',
  'public/jsh/room-to-think-lab/the-question-decides-the-answer/index.html',
  'public/jsh/room-to-think-lab/where-you-say-it/index.html',
  'public/jsh/room-to-think-lab/the-cost-of-later/index.html',
  'public/jsh/ai-decisions-lab/thinking-with-ai/index.html',
  'public/jsh/ai-decisions-lab/fact-checking-ai/index.html',
  'public/jsh/ai-decisions-lab/ai-companions/index.html',
  'public/jsh/ai-decisions-lab/creating-with-ai/index.html',
];

// Pages an anonymous / under-13 session can reach. GA4 must never load unconditionally here.
const LEARNER_SURFACES = [
  ...GOODBLOCKS,
  'public/jsh/digital-decisions-lab/index.html',
  'public/jsh/real-world-ready-lab/index.html',
  'public/educational-games/digital-decisions/index.html',
  'public/educational-games/real-world-ready/index.html',
  'public/educational-games/room-to-think/index.html',
  'public/jsh/room-to-think-lab/index.html',
  'public/jsh/ai-decisions-lab/index.html',
  'public/educational-games/ai-decisions/index.html',
  // The Labs page (AA-42, 2026-12-01): the nav's "Labs" link, the way in to the three hubs above.
  'public/jsh/index.html',
  'public/mission-control/index.html',
  // Both Pattern Lab surfaces. Its audience is a parent, but the person answering the
  // questions is a 10-to-14-year-old, and the landing page is the first thing they see.
  // The other marketing pages load GA4; these two deliberately do not.
  'public/pattern-lab/index.html',
  'public/educational-games/pattern-lab/index.html',
  // The join page. Most students reach it as brand-new guests, many of them under 13.
  'public/join/index.html',
  // Take the Bait. No analytics of any kind on this route.
  'public/educational-games/takethebait/index.html',
  // The simulations (2026-11-27): student pages, played on Chromebooks and projected in class.
  'public/simulations/index.html',
  'public/simulations/watercycle/index.html',
  'public/simulations/seasons/index.html',
  'public/simulations/wolves-and-deer/index.html',
  'public/simulations/the-figure-it-out-fair/index.html',
  'public/simulations/snowball/index.html',
  'public/simulations/the-dig/index.html',
  'public/simulations/what-did-you-just-tell-it/index.html',
  'public/simulations/the-whole-computer/index.html',
  'public/simulations/talking-through-conflict/index.html',
  'public/your-move/index.html',
  'public/educational-games/jolenes-lemonade-challenge/index.html',
  'public/jsh/skills-labs/start-it-plan-it-finish-it/index.html',
  'public/jsh/skills-labs/make-the-call/index.html',
  'public/jsh/math-with-jodi/index.html',
  // The Español hub and stories (2026-11-27). Tracked on their own first-party stream
  // ('espanol'); no Google Analytics, no cookies, no third-party script.
  'public/espanol/index.html',
  'public/espanol/el-viaje/index.html',
  'public/espanol/el-mundial/index.html',
  'public/espanol/la-selva/index.html',
  'public/espanol/la-habana/index.html',
  'public/espanol/el-amanecer/index.html',
];

// Extracts the body of `window.NAME = ... };` so we can ask what a function actually calls.
function fnBody(src, name) {
  const start = src.indexOf(`window.${name} =`);
  if (start === -1) return null;
  const open = src.indexOf('{', start);
  if (open === -1) return null;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(open, i + 1);
    }
  }
  return null;
}

// --- 1. The completion write must not depend on the optional star rating -----------
// Correct shape: logModuleCompletion() fires on REACHING the final Case. Any path that
// shows the badge must therefore already have logged completion.
for (const file of GOODBLOCKS) {
  if (!exists(file)) { fail('completion', `${file} is listed as a GoodBlock but does not exist`); continue; }
  const src = read(file);
  if (!src.includes('logModuleCompletion')) { fail('completion', `${file}: no logModuleCompletion() at all`); continue; }

  const rating = fnBody(src, 'finalizeCaseRating');
  const reveal = fnBody(src, 'revealCompletion');

  if (rating && rating.includes('logModuleCompletion')) {
    fail('completion',
      `${file}: logModuleCompletion() is called from inside finalizeCaseRating(), which ` +
      `early-returns without a star rating. A student who skips the rating is never recorded ` +
      `complete. Move the call to the final-Case branch of advanceFromPage() ` +
      `(see social-intelligence/index.html for the correct shape).`);
  }
  // The skip path shows the badge. If completion is not logged on page advance, the skip
  // path must log it itself — otherwise "Skip" silently discards the roster write.
  const logsOnAdvance = /pageNum === TOTAL_PAGES - 1 && window\.logModuleCompletion/.test(src);
  if (reveal && !logsOnAdvance && !reveal.includes('logModuleCompletion')) {
    fail('completion',
      `${file}: revealCompletion() (the "Skip — show me the badge" path) shows the badge and ` +
      `offers save, but completion is logged neither on page advance nor here. This path ` +
      `awards a badge for a run the teacher will never see as finished.`);
  }
}

// --- 2. GA4 loads through one file, on named pages only (CK1, AA-190) ----------------
// The Privacy Policy promises that a visitor can turn Google Analytics off, that Global Privacy
// Control turns it off, and that Google's advertising features are off. public/js/visit-counts.js
// keeps all three, so nothing else under public/ may load or configure Google Analytics.
const { GA_LOADER, GA_LOADER_REF, GA_OTHER_WAY, GA_LOAD_CALL, gaProblems } = require('./lib/analytics-surfaces.js');
{
  // Not checked: the generated persona demo (its Google addresses are blocked, docs/demo.md).
  const walkGA = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const f = `${dir}/${e.name}`;
      if (e.isDirectory()) { if (f !== 'public/demo' && f !== 'public/assets/audio') walkGA(f); continue; }
      if (/\.(html?|m?js)$/.test(e.name)) for (const p of gaProblems(f, read(f))) fail('ga4', `${f}: ${p}`);
    }
  };
  walkGA('public');
  if (!exists(GA_LOADER)) fail('ga4', `${GA_LOADER} is missing.`);
}
// Each load on the dashboard sits right behind the ag_account gate (a signed-in teacher), at each of
// its addresses (AA-264: scripts/build-hubs.js writes the other three from the first).
for (const page of DASHBOARDS.filter(exists)) {
  const dash = read(page);
  for (const m of dash.matchAll(new RegExp(GA_LOAD_CALL.source, 'g'))) {
    if (!dash.slice(Math.max(0, m.index - 900), m.index).includes("localStorage.getItem('ag_account') !== '1') return")) {
      fail('ga4',
        `${page}: Google Analytics is loaded without an ag_account gate ` +
        `immediately preceding it. Only a signed-in (teacher) account may trigger analytics.`);
    }
  }
}

// The marketing property on /dashboard/ (2026-11-28): a signed-in teacher's Mission Control
// events only. It may be configured in exactly one place, behind the ag_account flag, and that
// place may be called only from startTeacher() (i.e. after role === 'teacher').
if (exists('public/dashboard/index.html')) {
  const dash = read('public/dashboard/index.html');
  // A plain `function NAME() { ... }` (fnBody above reads `window.NAME = ...`).
  const plainFn = (name) => {
    const m = new RegExp(`function ${name}\\(\\) \\{[\\s\\S]*?\\n\\}`).exec(dash);
    return m ? m[0] : '';
  };
  const fn = plainFn('enableTeacherFunnelGA');
  const outside = dash.replace(fn, '');
  if (/(?:gtag\(\s*'config'\s*,|AG_ANALYTICS\.config\()\s*(MARKETING_GA|'G-P6DZJ685W6')/.test(outside)) {
    fail('ga4', `public/dashboard/index.html: the marketing property is configured outside enableTeacherFunnelGA().`);
  }
  if (!fn && /G-P6DZJ685W6/.test(dash.replace(/<!--[\s\S]*?-->/g, ''))) fail('ga4', `public/dashboard/index.html: names the marketing property but has no enableTeacherFunnelGA().`);
  if (fn && !/ag_account/.test(fn)) fail('ga4', `public/dashboard/index.html: enableTeacherFunnelGA() has no ag_account gate.`);
  if (fn && /googletagmanager/.test(fn)) fail('ga4', `public/dashboard/index.html: enableTeacherFunnelGA() must not load a GA library; it only configures the gated gtag.`);
  if (fn && GA_LOAD_CALL.test(fn)) fail('ga4', `public/dashboard/index.html: enableTeacherFunnelGA() must not call AG_ANALYTICS.load().`);
  const calls = [...outside.matchAll(/enableTeacherFunnelGA\(\)/g)].length;
  const inStart = plainFn('startTeacher').includes('enableTeacherFunnelGA()');
  if (fn && (calls !== 1 || !inStart)) fail('ga4', `public/dashboard/index.html: enableTeacherFunnelGA() must be called once, from startTeacher() only.`);
}

// Mission Control inside the dashboard (2026-11-27). /dashboard/ is every student's page, so
// the teacher module it imports must never bring analytics of its own (its events go to the
// dashboard's gated property), and the page may import it only behind the teacher check.
{
  const TEACHER_JS = 'public/mission-control/teacher.js';
  if (exists(TEACHER_JS) && /googletagmanager|google-analytics|gtag\/js/.test(read(TEACHER_JS))) {
    fail('ga4', `${TEACHER_JS}: loads an analytics library. It runs inside /dashboard/, every ` +
      `student's page; its events go to the dashboard's own ag_account-gated GA4 through window.gtag.`);
  }
  if (exists('public/dashboard/index.html')) {
    const dash = read('public/dashboard/index.html');
    const at = dash.indexOf("import('/mission-control/teacher.js')");
    const caller = dash.indexOf("if (profile.role === 'teacher') startTeacher();");
    if (at !== -1 && caller === -1) {
      fail('ga4', `public/dashboard/index.html: imports /mission-control/teacher.js without the ` +
        `"if (profile.role === 'teacher') startTeacher();" gate. Teacher code must load for a ` +
        `teacher only.`);
    }
  }
}

if (exists('public/mission-control/index.html')) {
  const mc = read('public/mission-control/index.html');
  for (const { index: idx } of mc.matchAll(new RegExp(GA_LOAD_CALL.source, 'g'))) {
    const preceding = mc.slice(Math.max(0, idx - 1500), idx);
    if (!preceding.includes('ag_account') || !/role !== 'teacher'/.test(preceding)) {
      fail('ga4',
        `public/mission-control/index.html: the GA4 library is loaded without both the ` +
        `ag_account gate and a role === 'teacher' check immediately preceding it. Students ` +
        `can reach this page; only a confirmed signed-in teacher may trigger analytics.`);
      break;
    }
  }
}

// --- 2b. The Español stories: no third-party script or stylesheet at all (2026-11-27) ---
// Students reach these pages (COPPA). The only scripts are this site's own (/js/...), and the
// only network beyond this site is Firebase (gstatic.com modules, imported by /js/auth-core.js
// and /js/telemetry.js, and the Firebase APIs they call). No external <script src>, no
// external stylesheet, no analytics or cookie code in the tracking script they load.
{
  const STORY_PAGES = ['public/espanol/el-viaje/index.html', 'public/espanol/el-mundial/index.html', 'public/espanol/la-selva/index.html', 'public/espanol/la-habana/index.html', 'public/espanol/el-amanecer/index.html'];
  for (const file of STORY_PAGES) {
    if (!exists(file)) continue;
    const src = read(file);
    for (const m of src.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
      if (!m[1].startsWith('/')) fail('espanol', `${file}: loads a script from ${m[1]} — only the site's own /js/ scripts may load on a story page.`);
    }
    for (const m of src.matchAll(/<link\b[^>]*\bhref=["'](https?:)?\/\/[^"']+["'][^>]*>/gi)) {
      if (/rel=["']?(stylesheet|preload|preconnect|dns-prefetch)/i.test(m[0])) fail('espanol', `${file}: ${m[0]} reaches a third-party host.`);
    }
    if (/gtag\(|googletagmanager|google-analytics|document\.cookie/.test(src)) fail('espanol', `${file}: contains analytics or cookie code.`);
    if (!src.includes('<script src="/js/story-tracking.js"></script>')) fail('espanol', `${file}: does not load /js/story-tracking.js.`);
  }
  const ST = 'public/js/story-tracking.js';
  if (exists(ST)) {
    const st = read(ST).replace(/\/\/.*$/gm, '');
    if (/gtag|googletagmanager|google-analytics|document\.cookie|localStorage|sessionStorage/.test(st)) fail('espanol', `${ST}: must not touch analytics, cookies or browser storage.`);
    const hosts = [...st.matchAll(/https?:\/\/([^/'"]+)/g)].map((x) => x[1]).filter((h) => h !== 'www.gstatic.com');
    if (hosts.length) fail('espanol', `${ST}: reaches ${[...new Set(hosts)].join(', ')} — only www.gstatic.com (Firebase) is allowed.`);
    if (/displayName|\.name\b|S\.name/.test(st)) fail('espanol', `${ST}: mentions a name field; the story's start-screen name must never leave the device.`);
  }
}

// --- 3. No third-party CDN for layout or icons (school firewalls) ------------------
const CDN = [/unpkg\.com/, /cdn\.tailwindcss\.com/, /cdnjs\.cloudflare\.com/, /images\.unsplash\.com/];
// public/demo/ (AA-133) is a generated copy of public/ (scripts/build-demo.mjs): never checked twice.
const GENERATED = path.join('public', 'demo');
function walk(dir, out = []) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) { if (rel !== GENERATED) walk(rel, out); }
    else if (/\.(html|js)$/.test(e.name) && !/\.min\.js$/.test(e.name)) out.push(rel);
  }
  return out;
}
for (const file of walk('public')) {
  const src = read(file);
  for (const re of CDN) {
    // A prose mention on a teacher-facing page explaining what we no longer load is fine;
    // an actual script/link tag is not.
    const tagRe = new RegExp(`(src|href)=["'][^"']*${re.source}`, 'i');
    if (tagRe.test(src)) fail('cdn', `${file}: loads an asset from ${re.source} — must be bundled locally.`);
  }
}

// --- 4. A standards claim in marketing needs a signed-off artifact behind it -------
// Policy is NOT "remove the claim" — it is "the claim must be true and evidenced."
// Every GoodBlock named in a marketing standards table must appear in a coverage map
// that is signed off (not DRAFT) and actually names a CASEL competency for it.
const GOODBLOCK_NAMES = [
  'Social Intelligence', 'Privacy & Security', 'Digital Citizenship', 'Professional Brand',
  'Money as a Skill', 'Conflict Has a Winner', 'Reading the Room',
];
const claimPages = ['public/for-teachers/index.html', 'public/about/index.html'];
const claimingPages = claimPages.filter((p) => exists(p) && /CASEL/.test(read(p)));

// A coverage map is in exactly one of three states, read from its Status line:
//   DRAFT          — not evidence yet. Hard fail.
//   awaiting       — written and evidenced, but no human has signed it. Fail, reported as
//                    the outstanding sign-off rather than as missing documentation.
//   signed         — a named reviewer has signed it off. The only state that clears.
// The middle state was added 2026-09-11. Without it this check treated "not marked DRAFT"
// as "signed off", so authoring the maps alone would have flipped it green and reported a
// marketing claim as backed by a document nobody had reviewed — the precise failure mode
// this script exists to catch, reproduced inside the script.
function mapStatus(text) {
  const line = (text.match(/^\s*\*\*Status:\*\*(.*)$/mi) || text.match(/^\s*Status:(.*)$/mi) || [])[1];
  if (line == null) return 'unknown';
  if (/DRAFT/i.test(line)) return 'draft';
  if (/awaiting sign-?off/i.test(line)) return 'awaiting';
  if (/signed[- ]?off/i.test(line)) return 'signed';
  return 'unknown';
}

if (claimingPages.length) {
  const docsDir = 'docs/goodblocks';
  const evidenced = [];   // maps that name CASEL and are not DRAFT
  const awaiting = [];    // ...of those, the ones no human has signed yet
  if (exists(docsDir)) {
    for (const f of fs.readdirSync(path.join(root, docsDir))) {
      if (!/coverage-map/.test(f)) continue;
      const d = read(path.join(docsDir, f));
      const status = mapStatus(d);
      if (status === 'draft') {
        fail('standards', `${docsDir}/${f} is still marked DRAFT while marketing asserts a CASEL mapping. Sign it off or the claim is unbacked.`);
        continue;
      }
      if (status === 'unknown') {
        fail('standards',
          `${docsDir}/${f} has no readable Status line. A coverage map with no stated status ` +
          `cannot be told apart from a signed-off one, so it is not counted as evidence. Use ` +
          `"**Status:** DRAFT", "**Status:** Awaiting sign-off — <reviewers>", or a signed-off status.`);
        continue;
      }
      if (!/CASEL/i.test(d)) continue;
      evidenced.push({ file: f, text: d });
      if (status === 'awaiting') awaiting.push(f);
    }
  }
  if (!evidenced.length) {
    fail('standards',
      `${claimingPages.join(', ')} assert a CASEL mapping, but no coverage map in ` +
      `${docsDir} names CASEL. Write the maps — do not remove the claim without a founder decision.`);
  } else {
    const all = evidenced.map((m) => m.text).join('\n');
    for (const name of GOODBLOCK_NAMES) {
      const shipped = GOODBLOCKS.some((g) => g.includes(name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')));
      if (!shipped) continue;
      if (!all.includes(name)) {
        fail('standards',
          `"${name}" is claimed in a marketing standards table but has no entry in any ` +
          `coverage map. Every claimed row needs evidence behind it.`);
      }
    }
    // Evidence exists and covers every claimed row; the human step is what is outstanding.
    // This is deliberately still a violation: a claim backed only by an unreviewed document
    // is not yet a backed claim. It clears when a reviewer edits the Status line — not by
    // anything Claude Code or CI can do on its own.
    if (awaiting.length) {
      fail('standards',
        `awaiting sign-off — ${awaiting.map((f) => `${docsDir}/${f}`).join(', ')} ` +
        `${awaiting.length === 1 ? 'is' : 'are'} written and evidenced but not yet signed off by ` +
        `the Instructional Designer / Curriculum & Learning Science. Marketing asserts the CASEL ` +
        `mapping today, so the claim stands on a document no reviewer has accepted. This is the ` +
        `human step and is not closable in code.`);
    }
  }
}

// --- 5. Nothing stands in front of content, and students never sign in ------------
// Identity reset, 2026-11-23: every visitor gets a silent anonymous session and plays
// immediately; teachers are the only people who sign in, with Google, on
// /mission-control/. The old shared gate (age question, 13+ sign-in, Recruit Codes,
// save offer) and the tap-to-power-up screens it sat behind are deleted, and this keeps
// them deleted. The failure it guards against is the one that recurred three times: a
// child closing a pre-play identity screen and losing their work. The optional save added
// 2026-11-24 is offered after content, on the dashboard, when a student asks — check 9.
{
  if (exists('public/js/identity-gate.js')) {
    fail('no-gate', `public/js/identity-gate.js is back. Students never sign in and nothing is asked ` +
      `before content (identity reset, 2026-11-23).`);
  }
  for (const file of walk('public').filter((f) => f.endsWith('.html') && !f.startsWith('public/insider/'))) {
    const src = read(file);
    if (/identity-gate\.js|window\.AuthGate/.test(src)) {
      fail('no-gate', `${file}: loads or calls the deleted identity gate.`);
    }
    if (/id="startup-screen"/.test(src)) {
      fail('no-gate', `${file}: has a #startup-screen in front of content. Content renders on load; ` +
        `the student's session starts with AuthCore.startSession().`);
    }
    if (/\/dashboard\/\?signin=1/.test(src)) {
      fail('no-gate', `${file}: links to /dashboard/?signin=1. The only sign-in is "Teacher sign in" ` +
        `-> /mission-control/.`);
    }
  }
  if (exists('public/js/auth-core.js')) {
    const core = read('public/js/auth-core.js');
    if (/recruitSignIn|claimGuestCode|claimRecruitCode|createAccountWithEmail|finalizeThirteenPlusAccount/.test(core)) {
      fail('no-gate', `public/js/auth-core.js: a student sign-up or Recruit Code claim path is back. ` +
        `Students never make an account; the only sign-ins are the teacher ones on /mission-control/.`);
    }
  }
}

// --- 6. A published retention promise needs a job behind it ---------------------
// Same failure as check 4, one domain over. Check 4 catches a marketing claim with no
// document behind it; this catches a PROMISE TO DELETE with no mechanism behind it.
// public/privacy.html has said since it shipped that under-13 telemetry is "permanently
// purged from our systems after 90 days of inactivity". scripts/prune-telemetry.js was
// written to do that and then referenced by nothing — no workflow, no npm script, no
// scheduled job of any kind — so it had never run even once. Nobody noticed because
// nothing was watching, which is the same reason every other check here exists.
//
// Policy is NOT "remove the promise". A promise to delete children's data is a
// compliance floor, not a marketing line. The fix is always to run the job.
const RETENTION_PAGES = ['public/privacy.html', 'public/privacy/index.html', 'public/about/index.html', 'public/help/help-data.js', 'public/for-schools/index.html'];
// A deletion verb within ~120 characters of a duration. Deliberately narrow: prose about
// "deleting your account" with no timeframe is not a retention promise, and a duration with
// no deletion verb ("90 days of access") is not one either. Both halves, close together.
const RETENTION_CLAIM = /(purge[ds]?|delet(?:e|ed|ion)|erase[ds]?|retain(?:ed)?|remov(?:e|ed|al))[\s\S]{0,120}?\b\d+\s*(day|days|month|months|year|years)\b|\b\d+\s*(day|days|month|months|year|years)\b[\s\S]{0,120}?(purge[ds]?|delet(?:e|ed|ion)|erase[ds]?|retain(?:ed)?|remov(?:e|ed|al))/i;

const PRUNE_SCRIPT = 'scripts/prune-telemetry.js';

function workflowsReferencing(needle) {
  const dir = '.github/workflows';
  if (!exists(dir)) return [];
  return fs.readdirSync(path.join(root, dir))
    .filter((f) => /\.ya?ml$/.test(f))
    .filter((f) => read(path.join(dir, f)).includes(needle));
}

// A workflow only counts if it actually fires on its own. A prune wired to
// workflow_dispatch alone is still a job nobody runs.
function isScheduled(file) {
  const src = read(path.join('.github/workflows', file));
  return /^\s*schedule:/m.test(src);
}

{
  const promisePages = [];
  for (const file of RETENTION_PAGES) {
    if (!exists(file)) continue;
    const text = read(file).replace(/<[^>]*>/g, ' ');
    if (RETENTION_CLAIM.test(text)) promisePages.push(file);
  }

  const pkg = exists('package.json') ? JSON.parse(read('package.json')) : { scripts: {} };
  const npmRefs = Object.entries(pkg.scripts || {}).filter(([, cmd]) => cmd.includes(PRUNE_SCRIPT));
  const wfRefs = workflowsReferencing(PRUNE_SCRIPT)
    .concat(workflowsReferencing('prune:dry-run'))
    .filter((f, i, a) => a.indexOf(f) === i);
  const scheduledRefs = wfRefs.filter(isScheduled);

  if (promisePages.length && !scheduledRefs.length) {
    fail('retention',
      `${promisePages.join(', ')} promise${promisePages.length === 1 ? 's' : ''} a deletion ` +
      `deadline, but no SCHEDULED workflow exercises ${PRUNE_SCRIPT}. ` +
      (wfRefs.length
        ? `${wfRefs.join(', ')} reference${wfRefs.length === 1 ? 's' : ''} it but ${wfRefs.length === 1 ? 'has' : 'have'} no \`schedule:\` trigger, so it only runs when somebody remembers. `
        : `Nothing references it at all. `) +
      `A published promise to delete a child's data, with nothing running to honour it, is a ` +
      `promise the product is not keeping — and the only way anyone finds out is an audit or a ` +
      `parent asking. Add a scheduled workflow. Do not remove the promise to make this pass.`);
  }

  // AA-86: the policy promises the 2-year deletion EACH MONTH, automatically. That promise is
  // kept by the scheduled Cloud Function retentionMonthly (functions/retention.js), not a workflow.
  if (promisePages.some((f) => /each month|every month|monthly/i.test(read(f).replace(/<[^>]*>/g, ' ')))) {
    const fnIndex = exists('functions/index.js') ? read('functions/index.js') : '';
    if (!/exports\.retentionMonthly\s*=\s*onSchedule\(/.test(fnIndex) || !exists('functions/retention.js')) {
      fail('retention',
        `${promisePages.join(', ')} promise${promisePages.length === 1 ? 's' : ''} a monthly automatic deletion, but ` +
        `functions/index.js exports no scheduled retentionMonthly (functions/retention.js). Restore the job; ` +
        `do not remove the promise to make this pass.`);
    }
  }

  if (exists(PRUNE_SCRIPT) && !npmRefs.length && !wfRefs.length) {
    fail('retention',
      `${PRUNE_SCRIPT} exists but is referenced by no npm script and no workflow. It cannot be ` +
      `run without someone reconstructing the command and its credentials from the source. A ` +
      `retention job that is this hard to run is one that does not get run.`);
  }
}

// --- 7. The CogAT trademark disclaimer, and the absence of any efficacy claim -------
// Two separate obligations, both on the same two pages, both of which regress silently.
//
// PARITY. The disclaimer mirrors the one the largest operator in this category uses, and
// every clause is doing specific work: it identifies the mark's owner, disclaims
// sponsorship, disclaims endorsement, states that the questions are original, and
// disclaims predictive validity. Two copies of a legal paragraph drift — somebody tightens
// the prose on one page — and a half-disclaimed page is the one that gets screenshotted.
// So they are compared character for character, not merely both checked to exist.
//
// NO EFFICACY CLAIM. Nothing on either page may claim or imply a score improvement. That
// is the standing product principle about efficacy claims, and it is also the specific
// thing that would undermine the fair-use position the original questions rest on: a page
// that promises a better CogAT result is trading on the test's name, not just naming it.
{
  const PAGES = ['public/pattern-lab/index.html', 'public/educational-games/pattern-lab/index.html'];
  const DISCLAIMER_ID = 'cogat-disclaimer';
  const found = {};

  for (const file of PAGES) {
    if (!exists(file)) { fail('cogat', `${file} does not exist — both Pattern Lab pages must carry the disclaimer`); continue; }
    const src = read(file);
    const m = src.match(new RegExp(`id="${DISCLAIMER_ID}"[^>]*>([\\s\\S]*?)<\\/(?:p|div)>`));
    if (!m) {
      fail('cogat', `${file}: no element with id="${DISCLAIMER_ID}". Both Pattern Lab pages carry the same trademark disclaimer, and the id is how this check finds it.`);
      continue;
    }
    // Compare the words, not the whitespace an editor happened to leave.
    found[file] = m[1].replace(/\s+/g, ' ').trim();
  }

  const REQUIRED_CLAUSES = [
    'registered trademark of Riverside Assessments, LLC',
    'does not sponsor or endorse any Allgood Academy products or programs',
    'reviewed, certified, or approved by Riverside',
    'original practice materials only, not actual test questions',
    'not a predictor of official CogAT results',
  ];
  for (const [file, text] of Object.entries(found)) {
    for (const clause of REQUIRED_CLAUSES) {
      if (!text.includes(clause)) {
        fail('cogat', `${file}: the disclaimer is missing the clause "${clause}". Each clause does a specific job — do not reword it.`);
      }
    }
  }

  const texts = Object.entries(found);
  if (texts.length === 2 && texts[0][1] !== texts[1][1]) {
    fail('cogat',
      `the disclaimer is not identical on the two pages.\n` +
      `       ${texts[0][0]}\n         "${texts[0][1]}"\n` +
      `       ${texts[1][0]}\n         "${texts[1][1]}"\n` +
      `     Make them the same text. A half-disclaimed page is the one that gets screenshotted.`);
  }

  /* Above the fold on the landing page. The rule is "in the hero, where it is read
     without scrolling" — NOT "before the first <section>", which is how this was first
     written and which broke the moment the page was restyled in the games hub's language,
     where the hero IS a <section>. Anchored on the two things that actually express the
     rule and survive a restyle: the disclaimer comes before the page body (<main>), and it
     is not in the footer. A trademark disclaimer nobody scrolls to is one nobody reads. */
  const landing = exists(PAGES[0]) ? read(PAGES[0]) : '';
  if (landing) {
    const lower = landing.toLowerCase();
    const discIdx = lower.indexOf(`id="${DISCLAIMER_ID}"`);
    const mainIdx = lower.indexOf('<main');
    const footIdx = lower.indexOf('<footer');
    if (discIdx === -1) {
      // already reported above; nothing more to say here
    } else if (mainIdx !== -1 && discIdx > mainIdx) {
      fail('cogat', `${PAGES[0]}: the disclaimer has moved into the page body (below <main>). It belongs in the hero, read without scrolling.`);
    } else if (footIdx !== -1 && discIdx > footIdx) {
      fail('cogat', `${PAGES[0]}: the disclaimer is in the footer. It belongs above the fold.`);
    }
  }

  /* Teacher-facing vocabulary on the landing page.
     /pattern-lab/ is written for a parent who arrived from a search result. None of the
     words the rest of this site uses with teachers means anything to that reader, and all
     of them signal "this is a school product, not for me" — which is the one impression
     that loses the visit. Checked against the RENDERED text, with comments and tags
     stripped, so the page's own source comment explaining this rule does not trip it. */
  const TEACHER_WORDS = /\b(GoodBlocks?|Lab Packs?|Task Forces?|recruit codes?|Mission Control|Jodi's Schoolhouse)\b/i;
  if (exists(PAGES[0])) {
    const visible = read(PAGES[0])
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ');
    const hit = visible.match(TEACHER_WORDS);
    if (hit) {
      fail('cogat',
        `${PAGES[0]}: the landing copy says "${hit[0]}". This page is written for a parent who ` +
        `arrived from a search result, not for a teacher — none of this site's classroom ` +
        `vocabulary means anything to that reader, and all of it reads as "not for me".`);
    }
  }

  /* Score-improvement language. A verb of increase within a short distance of a result
     noun, unless it is negated ("does not raise", "cannot improve"), plus the outright
     promises that need no verb. Deliberately narrow: this is a guard against a marketing
     sentence arriving later, not a thesaurus. */
  const CLAIM = /(?<!\b(?:not|never|cannot|can't|doesn't|does not|won't|will not|no)\s{0,4})\b(raise|raises|boost|boosts|improve|improves|increase|increases|maximi[sz]e|maximi[sz]es|guarantee|guarantees)\b[^.<>]{0,60}?\b(score|scores|percentile|percentiles|result|results|ranking|placement)\b/i;
  const PROMISE = /\b(score guarantee|higher scores?|better scores?|guaranteed placement|raise your child'?s? score)\b/i;
  for (const file of PAGES) {
    if (!exists(file)) continue;
    // Strip tags and comments so a class name or a code comment cannot trip it, and so a
    // sentence split across two elements is still read as one sentence.
    const text = read(file).replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    for (const re of [CLAIM, PROMISE]) {
      const hit = text.match(re);
      if (hit) {
        fail('cogat',
          `${file}: reads "${hit[0].trim()}". Nothing on either Pattern Lab page may claim or imply a ` +
          `score improvement — no "raise your child's score", no "improve CogAT results", no percentile ` +
          `promises. It is the standing principle about efficacy claims, and it is the specific claim ` +
          `that would undermine the fair-use position these original questions rest on.`);
      }
    }
  }
}

// --- 8. The permanent join address ------------------------------------------------
// "allgoodacademy.com/join" is on paper now. Paper cannot be redeployed, so the page must
// never move, and the poster Mission Control prints must keep pointing at it — and must never
// again promise that a lesson will ask for the code.
{
  const JOIN = 'public/join/index.html';
  if (!exists(JOIN)) {
    fail('join', `${JOIN} is missing. /join/ is printed on classroom walls and in the TPT facilitation ` +
      `guide and must never move. Restore it (or serve /join/ from wherever the site now lives).`);
  } else {
    const src = read(JOIN);
    if (!src.includes('/js/classroom-join.js')) {
      fail('join', `${JOIN}: no longer uses /js/classroom-join.js. There is one copy of the join logic ` +
        `— do not fork it.`);
    }
    if (GA_OTHER_WAY.test(src) || GA_LOADER_REF.test(src)) fail('join', `${JOIN}: loads GA4 on a page brand-new students land on.`);
    if (!/id="nickname"[^>]*maxlength="24"/.test(src) || !src.includes('Nickname or first name. No last names.')) {
      fail('join', `${JOIN}: the join form must ask for exactly a class code and a nickname (1-24 ` +
        `characters, hint "Nickname or first name. No last names.").`);
    }
  }
  // The poster moved with Mission Control into the dashboard (2026-11-27): its markup is in
  // the teacher module now.
  const MC = 'public/mission-control/teacher.js';
  if (exists(MC)) {
    const mc = read(MC);
    const sheet = (mc.match(/<div class="print-sheet"[\s\S]*?<\/div>\s*\n\s*<!--/) || [''])[0];
    if (!/allgoodacademy\.com\/join/.test(sheet)) {
      fail('join', `${MC}: the "Print for the wall" poster no longer tells students to go to ` +
        `allgoodacademy.com/join. It is the only instruction a class following the poster gets.`);
    }
    if (/when it asks/i.test(sheet)) {
      fail('join', `${MC}: the poster says a lesson will ask for the code. No lesson asks — students ` +
        `join at /join/.`);
    }
  }
}

// --- 9. The optional student save: never before content, code never in Firestore ---
// Student save (2026-11-24) lets a student who CHOOSES to keep their progress link a save
// code or (13+) Google onto their anonymous session, from the dashboard only. Check 5 still
// holds — nothing is asked before content — and these keep the save itself honest:
//   - the save module never touches Firestore. Teachers can read a student's profile and
//     every subcollection under it, and a save code is a password. The only thing it may
//     pass on is the student's chosen name, through AuthCore.writeStudentProfile.
//   - the code's storage key appears in the save module and nowhere else, so no page can
//     start writing it somewhere a teacher (or telemetry) could read it.
//   - only the dashboard loads the save module; the end-of-lesson offer is a link to it.
//   - the word list stays large enough for the code to work as a password (1,000+ words).
//   - Google is offered only after the age question, and not after a "No".
{
  const SAVE = 'public/js/student-save.js';
  if (exists(SAVE)) {
    const src = read(SAVE);
    if (/firebase-firestore|\b(setDoc|addDoc|updateDoc|writeBatch|runTransaction)\b/.test(src)) {
      fail('save-code', `${SAVE}: imports or writes to Firestore. The save module may only link Auth ` +
        `credentials; a teacher can read everything under users/{uid}, and a save code is a password.`);
    }
    if (!/googleAllowed\(\)/.test(src) || !/sessionStorage/.test(src)) {
      fail('save-code', `${SAVE}: the Google save no longer checks the session's age answer. Once a ` +
        `student answers "No", Google must not be offered again in that session.`);
    }
    const key = (src.match(/const CODE_KEY = '([^']+)'/) || [])[1];
    if (!key) fail('save-code', `${SAVE}: CODE_KEY is gone — the save code's only storage must be named in one place.`);
    // AA-170: a code not yet confirmed is kept for the tab only.
    const pendingKey = (src.match(/const PENDING_KEY = '([^']+)'/) || [])[1];
    if (!pendingKey) fail('save-code', `${SAVE}: PENDING_KEY is gone — the unconfirmed code's only storage must be named in one place.`);
    if (/localStorage[^\n]*PENDING_KEY|\bstore\(PENDING_KEY/.test(src)) {
      fail('save-code', `${SAVE}: keeps an unconfirmed code in localStorage. sessionStorage only: on a shared ` +
        `Chromebook the next student must not inherit it.`);
    }
    for (const file of walk('public').filter((f) => /\.(html|js|mjs)$/.test(f) && f !== SAVE)) {
      const other = read(file);
      if (pendingKey && other.includes(pendingKey)) {
        fail('save-code', `${file}: mentions "${pendingKey}". Only ${SAVE} may read or write it.`);
      }
      if (key && other.includes(key)) {
        fail('save-code', `${file}: mentions the save code's storage key "${key}". Only ${SAVE} may read or ` +
          `write it (the dashboard reads it through StudentSave.shownCode()).`);
      }
      if (/(src=|import\(|from\s*)['"]\/js\/student-save\.js/.test(other) && !DASHBOARDS.includes(file)) {
        fail('save-code', `${file}: loads the student save module. Saving is offered on /dashboard/ only, ` +
          `when the student asks — never on a lesson, and never before content.`);
      }
    }
    const words = exists('public/js/save-words.js')
      ? (read('public/js/save-words.js').match(/'([a-z]+)'/g) || []).map((w) => w.slice(1, -1)) : [];
    if (words.length < 1000) fail('save-code', `public/js/save-words.js: ${words.length} words. A save code works like a password; the list needs 1,000+.`);
    if (new Set(words).size !== words.length) fail('save-code', 'public/js/save-words.js: has a duplicate word.');
  }
}

// --- 10. The founder's employer is described, never named -------------------------
// Founder decision 2026-11-24: until the employer's outside-activity and brand policy is
// checked, the founder story says "a national education nonprofit". The job line lives in
// nav/founder.js. When it is cleared, change it there and delete this check in the same commit.
{
  const FOUNDER_SURFACES = ['nav/founder.js', 'public/about/index.html', 'public/for-teachers/index.html', 'public/privacy.html', 'public/terms.html'];
  for (const file of FOUNDER_SURFACES.filter(exists)) {
    if (/college\s*board/i.test(read(file))) {
      fail('founder-employer', `${file}: names College Board. The founder's employer is not named on the ` +
        `site until its policy is checked — use the wording in nav/founder.js.`);
    }
  }
}

// --- 11. Every telemetry event has a row in the data dictionary --------------------
// Literal names passed to `.track('…')` (Telemetry.track, the stories' TM.track, Take the Bait's
// tm.track) and to the local wrappers that forward to it (the stories' T(), the simulations'
// track(), help.js, espanol-checks.js). A prefix family (`dig_*`) counts as a row for every
// name under it. The extractor lives in scripts/lib/event-names.js (tested by
// tests/data-dictionary.test.mjs).
{
  const { undocumented } = require('./lib/event-names.js');
  const DICTIONARY = 'docs/data-dictionary.md';
  if (!exists(DICTIONARY)) {
    fail('dictionary', `${DICTIONARY} is missing. Every telemetry event needs a row there.`);
  } else {
    const files = walk('public')
      .filter((f) => /\.(html|js|mjs)$/.test(f))
      .map((file) => ({ file, src: read(file) }));
    for (const { file, event } of undocumented(files, read(DICTIONARY))) {
      fail('dictionary', `${file}: emits the event "${event}", which has no row in ${DICTIONARY}. ` +
        `Add one (meaning, decision it serves, who sees it, retention) in the same PR; ` +
        `see "How to add a field or event" in that file.`);
    }
  }
}

// --- 12. Retired writers stay retired ---------------------------------------------
// recordContinuityEntry and recordTopicSelection stay exported from auth-core.js so a
// future reader can restore them in one line, but nothing under public/ may call them.
// recordCommsReceipt must not write readAt again. Comments are ignored.
{
  const { stripComments } = require('./lib/event-names.js');
  const AUTH = 'public/js/auth-core.js';
  const RETIRED = /\brecord(ContinuityEntry|TopicSelection)\b/;
  for (const file of walk('public')) {
    if (path.normalize(file) === path.normalize(AUTH)) continue;
    const m = stripComments(read(file)).match(RETIRED);
    if (m) {
      fail('retired', `${file}: calls ${m[0]}, retired 2026-12-09 (AA-79) because nothing reads what it ` +
        `writes. Ship the reader in the same PR and update check 12, or remove the call.`);
    }
  }
  const auth = stripComments(read(AUTH));
  const start = auth.indexOf('async function recordCommsReceipt');
  const body = start === -1 ? '' : auth.slice(start, auth.indexOf('\n}', start));
  if (/\breadAt\b/.test(body)) {
    fail('retired', `${AUTH}: recordCommsReceipt writes readAt again. It was always null and had no ` +
      `reader (retired 2026-12-09, AA-79).`);
  }
}

// --- 13. Help names only what is live ----------------------------------------------
{
  const vm = require('vm');
  const { scan, surfaces } = require('./lib/stale-help.js');
  // Every file under dir (walk() above keeps only .html and .js).
  const list = (dir, out = []) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) { if (rel !== GENERATED) list(rel, out); } else out.push(rel);
    }
    return out;
  };
  if (list('docs/playbook').filter((f) => f.endsWith('.md')).length < 5) fail('help-words', 'docs/playbook/ has almost no entries: the check is reading the wrong folder.');
  for (const { file, text, missing } of surfaces({ read, list, vm })) {
    if (missing) { fail('help-words', `${file}: the "// PAGE: HELP CENTER" … "// PAGE: ESPAÑOL" markers are gone, so the check can't find the pages. Update scripts/lib/stale-help.js.`); continue; }
    for (const h of scan(text)) {
      fail('help-words', `${file}${/\.md$/.test(file) ? `:${h.line}` : ''}: "${h.match}" is ${h.why}. Describe what is live now.`);
    }
  }
}

// --- 14. Ratings add up -------------------------------------------------------------
{
  const { spawnSync } = require('child_process');
  const run = spawnSync(process.execPath, [path.join(root, 'scripts', 'lib', 'rating-integrity.mjs')], { cwd: root, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) { /* below */ }
  if (!res) fail('ratings', `scripts/lib/rating-integrity.mjs did not run: ${(run.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`);
  else for (const b of res.breaks) fail('ratings', `${b}. The rollup's numbers contradict each other (functions/rollups.js; docs/data-dictionary.md §10).`);
}

// --- 15. Every list adds up to its tile ----------------------------------------------
{
  const { spawnSync } = require('child_process');
  const run = spawnSync(process.execPath, [path.join(root, 'scripts', 'lib', 'drill-check.mjs')], { cwd: root, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) { /* below */ }
  if (!res) fail('drill', `scripts/lib/drill-check.mjs did not run: ${(run.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`);
  else {
    if (!res.checked) fail('drill', 'scripts/lib/drill-check.mjs compared no tiles: the check proves nothing.');
    for (const b of res.breaks) fail('drill', `${b}. A list in Insider would not add up to its tile (functions/rollups.js LEARNERS; public/insider/drill.js).`);
  }
}

// --- 16. Today adds up ---------------------------------------------------------------
{
  const { spawnSync } = require('child_process');
  const run = spawnSync(process.execPath, [path.join(root, 'scripts', 'lib', 'today-check.mjs')], { cwd: root, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) { /* below */ }
  if (!res) fail('today', `scripts/lib/today-check.mjs did not run: ${(run.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`);
  else {
    if (!res.checked) fail('today', 'scripts/lib/today-check.mjs listed no busy modules: the check proves nothing.');
    for (const b of res.breaks) fail('today', `${b}. Insider → Today would contradict itself (functions/rollups.js TODAY).`);
  }
}

// --- 17. Any range adds up (DR1, AA-124) -------------------------------------------
// Insider shows This week, 7 / 30 / 90 days and Custom ranges by folding the rollup's per-day
// document (insider_summary/days_*) with public/insider/range.js. For 7, 30 and 90 days the days
// must give exactly the fixed-range figures the same run stores (Today, Growth, Learning).
{
  const { spawnSync } = require('child_process');
  const run = spawnSync(process.execPath, [path.join(root, 'scripts', 'lib', 'days-check.mjs')], { cwd: root, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) { /* below */ }
  if (!res) fail('days', `scripts/lib/days-check.mjs did not run: ${(run.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`);
  else {
    if (!res.checked) fail('days', 'scripts/lib/days-check.mjs compared no figures: the check proves nothing.');
    for (const b of res.breaks) fail('days', `${b}. A range picked in Insider would not match the stored figure (functions/rollups.js DAYS; public/insider/range.js).`);
  }
}

// --- 18. Share to Google Classroom: no Google script, a teacher only, opened in the tap (GC1, AA-136; GC1b, AA-148) ---
// public/js/gc-share.js opens Google's share page (classroom.google.com/share) in a window. It
// loads NO Google script: nothing in public/ may name platform.js, and no learner surface may
// name apis.google.com or classroom.google.com. openShare() must stay synchronous: a window
// opened after an await is blocked by the browser (the AA-148 bug).
{
  const GC_FILE = 'public/js/gc-share.js';
  if (!exists(GC_FILE)) fail('gc-share', `${GC_FILE} is missing (Share to Google Classroom).`);
  else {
    const gc = read(GC_FILE);
    if (!/canUseGoogle\(\)\) return \{ ok: false, reason: 'not-teacher' \}/.test(gc)) fail('gc-share', `${GC_FILE}: openShare() no longer refuses before canUseGoogle() says this is a teacher.`);
    if (!/export function openShare\(/.test(gc) || /async function openShare/.test(gc)) fail('gc-share', `${GC_FILE}: openShare() must be a plain (not async) function, so the window opens in the same task as the click.`);
    const body = (gc.match(/export function openShare\([\s\S]*?\n\}/) || [''])[0];
    if (/\bawait\b|setTimeout|\.then\(/.test(body)) fail('gc-share', `${GC_FILE}: openShare() waits for something before window.open. The browser will block the window.`);
    if (!/if \(!win\) return \{ ok: false, reason: 'popup' \}/.test(gc)) fail('gc-share', `${GC_FILE}: openShare() no longer reports a blocked window (window.open returned null).`);
  }
  const files = walk('public').filter((f) => /\.(html|m?js)$/.test(f) && !f.startsWith('public/demo/'));
  for (const f of files) {
    if (read(f).includes('apis.google.com/js/platform.js')) fail('gc-share', `${f}: names Google's platform.js. Share to Google Classroom loads no Google script.`);
  }
  for (const f of LEARNER_SURFACES) {
    if (!exists(f)) continue;
    const src = read(f);
    if (src.includes('apis.google.com') || src.includes('classroom.google.com')) fail('gc-share', `${f}: a learner surface names apis.google.com or classroom.google.com.`);
  }
}

// 19. [path] (MH1, AA-138): the happy path funnels never grow from one stage to the next, on the
//     real rollup over the canvas's made-up month (scripts/lib/path-check.mjs).
{
  const { spawnSync } = require('child_process');
  const run = spawnSync(process.execPath, [path.join(root, 'scripts', 'lib', 'path-check.mjs')], { cwd: root, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) { /* below */ }
  if (!res) fail('path', `scripts/lib/path-check.mjs did not run: ${(run.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`);
  else {
    if (!res.checked) fail('path', 'scripts/lib/path-check.mjs checked no stage: the check proves nothing.');
    for (const b of res.breaks) fail('path', `${b}. Each stage of Insider's Happy path must count no more than the one before (metrics.js pathDays / pathFold; functions/rollups.js happyPath).`);
  }
}

// 20. [user-paths] (UP1, AA-152): docs/user-paths.md names only walk tests that exist, and no path ID
//     appears twice.
{
  const f = 'docs/user-paths.md';
  if (!exists(f)) fail('user-paths', `${f} is missing.`);
  else {
    const src = read(f);
    const named = new Set(src.match(/tests\/[A-Za-z0-9_./-]+\.mjs/g) || []);
    if (!named.size) fail('user-paths', `${f} names no walk test file: the check proves nothing.`);
    for (const t of named) if (!exists(t)) fail('user-paths', `${f} names ${t}, which does not exist.`);
    const seen = new Set();
    for (const m of src.matchAll(/^\|\s*([TSP]-\d+)\s*\|/gm)) {
      if (seen.has(m[1])) fail('user-paths', `${f}: path ID ${m[1]} appears more than once.`);
      seen.add(m[1]);
    }
    if (!seen.size) fail('user-paths', `${f} has no path rows.`);
  }
}

// 21. [badges] (SB1, AA-141): a skill badge is Earned only by first-try right answers in two
//     different modules, each a counted item tagged with that skill, and never for a skill with no
//     badge; on the demo's sample students and 400 made-up ones (scripts/lib/badge-check.mjs).
{
  const { spawnSync } = require('child_process');
  const run = spawnSync(process.execPath, ['--no-warnings', path.join(root, 'scripts', 'lib', 'badge-check.mjs')], { cwd: root, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) { /* below */ }
  if (!res) fail('badges', `scripts/lib/badge-check.mjs did not run: ${(run.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`);
  else {
    if (!res.checked) fail('badges', 'scripts/lib/badge-check.mjs checked no badge: the check proves nothing.');
    for (const b of res.breaks) fail('badges', `${b}. An Earned skill needs a first-try right answer in two different modules (public/js/skill-badges-core.js badgeStates).`);
  }
}

// 22. [no-student-messages] (AA-193, 2026-12-24): students can't write to us. Comms loads on the
//     dashboard only, where its button is the teacher's side only; the public message form is on
//     adult pages only; the rating files have nothing to type in; and no other file sends a message.
//     firestore.rules #7 and #8 refuse it all again (tests/firestore-rules.test.mjs).
{
  const c = 'no-student-messages';
  const files = [];
  (function walk(d) {
    for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) { if (e.name !== 'assets' && e.name !== 'demo') walk(p); } else if (/\.(html|m?js)$/.test(e.name)) files.push(p);
    }
  })('public');
  // Comments are prose: only code counts.
  const code = (p) => read(p).replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const only = (what, re, allowed) => {
    const hits = files.filter((p) => re.test(code(p)));
    for (const p of hits) if (!allowed.includes(p)) fail(c, `${p}: ${what}. Students can't message us (AA-193).`);
    for (const p of allowed) if (!hits.includes(p)) fail(c, `${p}: no longer ${what}: update this list, so the check keeps proving something.`);
  };
  // /jsh/, /educational-games/ and /simulations/ are the dashboard's own page (AA-264, scripts/build-hubs.js).
  only('loads Comms (/js/message-hq.js)', /src="\/js\/message-hq\.js/, DASHBOARDS);
  only('has the public message form (data-contact-form)', /<[a-z]+[^>]*\sdata-contact-form/, ['public/about/index.html', 'public/for-teachers/index.html']);
  only('sends a message (sendMessage / sendVisitorMessage)', /\.send(Visitor)?Message\(/, ['public/js/contact-form.js', 'public/js/message-hq.js']);
  only('writes to the messages collection', /'artifacts', (appId|APP_ID), 'messages'\)/, ['public/allgoodos/message.js', 'public/js/auth-core.js', 'public/mission-control/teacher.js']);
  if (!/class="[^"]*\bsc-tonly\b[^"]*"[^>]*id="sc-comms"/.test(read('public/dashboard/showcase.js'))) fail(c, "public/dashboard/showcase.js: the Comms button (#sc-comms) must be the teacher's side only (class sc-tonly).");
  for (const p of ['public/js/rating-core.js', 'public/js/rating-prompt.js', 'public/js/story-rating.js', 'public/js/opina.js', 'public/jsh/shared/lab-end.js']) {
    if (/<textarea|<input|contenteditable|createElement\(['"](textarea|input)/i.test(code(p))) fail(c, `${p}: the star rating has something to type in. Stars only (AA-193).`);
  }
  const reg = JSON.parse(read('public/data/modules-registry.json')).modules;
  for (const m of reg) {
    const p = m.url && `public${m.url.replace(/[?#].*$/, '')}index.html`;
    if (p && exists(p) && /<textarea/i.test(code(p))) fail(c, `${p}: has a <textarea>. Students have nowhere to type to us (AA-193).`);
  }
}

// 23. [totals] (AA-193): the documents an AI tool may read hold no person and no figure about 1 to
//     4 students (scripts/lib/totals-check.mjs, on the real rollup), the page over them reads
//     nothing else, and firestore.rules leaves its account out of every other rule.
{
  const c = 'totals';
  const { spawnSync } = require('child_process');
  const run = spawnSync(process.execPath, ['--no-warnings', path.join(root, 'scripts', 'lib', 'totals-check.mjs')], { cwd: root, encoding: 'utf8' });
  let res = null;
  try { res = JSON.parse((run.stdout || '').trim().split('\n').pop()); } catch (e) { /* below */ }
  if (!res) fail(c, `scripts/lib/totals-check.mjs did not run: ${(run.stderr || '').trim().split('\n').slice(0, 3).join(' ')}`);
  else {
    if (!res.checked) fail(c, 'scripts/lib/totals-check.mjs checked nothing: the check proves nothing.');
    for (const b of res.breaks) fail(c, `${b}. See THE RULE in functions/totals.js.`);
  }
  const bare = !exists('firestore.rules') ? [] : read('firestore.rules').split('\n').filter((l) => !l.trim().startsWith('//') && l.includes('request.auth != null'));
  if (exists('firestore.rules') && bare.length !== 3) fail(c, `firestore.rules: ${bare.length} lines test "request.auth != null"; only isAllowlistedAdmin, isTotalsAccount and signedIn may. Use signedIn(), or the totals account (an AI tool's login) gets in.`);
  const keys = (read('public/insider/totals.js').match(/TOTALS_KEYS = \[([^\]]*)\]/) || [])[1] || '';
  if (keys.replace(/[\s']/g, '') !== 'totals@overview,totals@modules,totals@questions') fail(c, 'public/insider/totals.js: the Totals page must read only insider_totals (TOTALS_KEYS).');
}

// --- Report -----------------------------------------------------------------------
if (!problems.length) {
  console.log('check-invariants: all invariants hold.');
  process.exit(0);
}
const byCheck = problems.reduce((m, p) => ((m[p.check] = m[p.check] || []).push(p.msg), m), {});
console.error(`check-invariants: ${problems.length} violation(s)\n`);
for (const [check, msgs] of Object.entries(byCheck)) {
  console.error(`[${check}]`);
  for (const m of msgs) console.error(`  - ${m}`);
  console.error('');
}
process.exit(1);
