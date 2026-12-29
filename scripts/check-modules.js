#!/usr/bin/env node
// Validates every module surface against ONE list: public/data/modules-registry.json.
//
// This script used to cross-check several independently hardcoded lists against each other.
// That catches drift between them but cannot catch a module missing from all of them at
// once — which is exactly how four live games went unregistered. The registry is now the
// single source and every surface is checked against it:
//   - public/dashboard/index.html renders every lesson, Challenge and game from the registry
//     (and every simulation from public/data/simulations.json) at runtime, so what is checked
//     here is that it still does, links no module by hand, and that every simulation folder
//     is listed; PACKS[...].planned below names the labs each pack will hold
//   - Insider (public/insider/) builds COURSES, SIMS, ESPANOL and GAMES from the registry at
//     load (public/insider/registry.js). What is checked is that it still does, hardcodes no
//     list of its own, and that the registry carries what those lists need
//   - each Lab Pack hub renders its cards from the registry, so what is checked is that it
//     still fetches it and still carries the anchors the cards are inserted at
//   - the "Steps per module" table in docs/insider-analytics.md
//   - each module page's Telemetry.init({ module, gameName, stepsTotal }) call — INCLUDING
//     the four games, which had no such check before
//   - each lab's completion-badge "N scenarios" figure vs the real category count in its
//     pack's Challenge SCENARIO_DATA (the Privacy & Security "9 vs 8" bug class)
//   - internal skill tags: every category a game routes by exists on some lab (so
//     /js/skill-routing.js can never resolve to nothing), AND every such tag cites the
//     evidence its placement rests on (so a placement can be reviewed rather than trusted)
//   - public/mission-control/module-data.js is in sync with the arrays it is generated from
//   - THUMBNAILS (TH1): every visible item, sims and stories included, has a registry `thumb`
//     whose SVG file exists under public/assets/thumbs/ (see the Thumbnail Rules in Notion)
//   - HIDDEN modules (registry `hidden: true`): a module that is live but deliberately off
//     every one of this site's own surfaces. Pattern Lab is the one today. Being hidden
//     exempts it from the must-appear-on-a-surface checks and from nothing else, and the
//     absence is ASSERTED rather than assumed — see the `hidden` section further down.
// No dependencies; run with `node scripts/check-modules.js`. Exits 1 on any mismatch.
const fs = require('fs');
const path = require('path');
// CHECK_MODULES_ROOT (tests only): read the site from another folder, so tests/watch-core.test.mjs
// can hand it a broken watch.json without touching the real one.
const root = process.env.CHECK_MODULES_ROOT || path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const problems = [];
const fail = (msg) => problems.push(msg);
// A warning is something a human must see on every run but which does not stop a build.
// There is exactly one source of these today: a skill on the registry's `orphanedSkills`
// list. It is deliberately loud rather than a log line — the whole point of the list is
// that a known gap stays visible instead of being papered over with a fake destination.
const warnings = [];
const warn = (msg) => warnings.push(msg);

// Lab Packs: which hub and which Challenge each pack's modules belong to, and which
// Challenge category each lab's badge counts. Add a row here when a pack or lab ships.
const PACKS = {
  'digital-decisions': {
    planned: ['Social Intelligence', 'Privacy & Security', 'Digital Citizenship', 'Professional Brand'],
    hub: 'public/jsh/digital-decisions-lab/index.html',
    hubPrefix: '/jsh/digital-decisions-lab/',
    challengeId: 'ddc',
    challengePage: 'public/educational-games/digital-decisions/index.html',
    badgeCategory: { 'social-intelligence': 'social_intelligence', 'privacy-security': 'privacy_security', 'digital-citizenship': 'digital_citizenship', 'professional-brand': 'professional_brand' },
  },
  'real-world-ready': {
    planned: ['Money as a Skill', 'Conflict Has a Winner', 'Reading the Room'],
    hub: 'public/jsh/real-world-ready-lab/index.html',
    hubPrefix: '/jsh/real-world-ready-lab/',
    challengeId: 'rwr-challenge',
    challengePage: 'public/educational-games/real-world-ready/index.html',
    badgeCategory: { 'money-as-a-skill': 'money', 'conflict-has-a-winner': 'conflict', 'reading-the-room': 'reading_room' },
  },
  'room-to-think': {
    planned: ['Ten Voices, One Source', 'The Question Decides the Answer', 'Where You Say It', 'The Cost of Later'],
    hub: 'public/jsh/room-to-think-lab/index.html',
    hubPrefix: '/jsh/room-to-think-lab/',
    challengeId: 'rtt-challenge',
    challengePage: 'public/educational-games/room-to-think/index.html',
    badgeCategory: {
      'ten-voices-one-source': 'source_counting',
      'the-question-decides-the-answer': 'question_framing',
      'where-you-say-it': 'audience_choice',
      'the-cost-of-later': 'starting_early',
    },
  },
  // AID1 (AA-106, 2026-12-12). The Challenge's category keys are the coverage map's.
  'ai-decisions': {
    planned: ['Thinking with AI', 'Fact-Checking AI', 'AI Companions & Real Friends', 'Creating with AI'],
    hub: 'public/jsh/ai-decisions-lab/index.html',
    hubPrefix: '/jsh/ai-decisions-lab/',
    challengeId: 'aic',
    challengePage: 'public/educational-games/ai-decisions/index.html',
    badgeCategory: { 'thinking-with-ai': 'thinking', 'fact-checking-ai': 'checking', 'ai-companions': 'connection', 'creating-with-ai': 'impact' },
  },
};

// --- the shared registry: everything below is checked against this
let REGISTRY = [];
let ORPHANED = [];
try {
  const raw = JSON.parse(read('public/data/modules-registry.json'));
  REGISTRY = Array.isArray(raw.modules) ? raw.modules : [];
  if (!REGISTRY.length) fail('public/data/modules-registry.json: no `modules` array, or it is empty');
  if (raw.orphanedSkills !== undefined && !Array.isArray(raw.orphanedSkills)) {
    fail('public/data/modules-registry.json: `orphanedSkills` must be an array');
  } else {
    ORPHANED = Array.isArray(raw.orphanedSkills) ? raw.orphanedSkills : [];
  }
} catch (e) {
  fail(`public/data/modules-registry.json: not valid JSON — ${e.message}`);
}
const TYPES = new Set(['game', 'lab', 'challenge', 'sim', 'story', 'video']);
const seenIds = new Set();
for (const m of REGISTRY) {
  if (!m.id) { fail('registry: an entry has no id'); continue; }
  if (seenIds.has(m.id)) fail(`registry: duplicate id "${m.id}"`);
  seenIds.add(m.id);
  if (!TYPES.has(m.type)) fail(`registry: "${m.id}" has unknown type "${m.type}"`);
  if (!m.name) fail(`registry: "${m.id}" has no name`);
  if (!['reviewed', 'draft'].includes(m.status)) fail(`registry: "${m.id}" status must be "reviewed" or "draft", got "${m.status}"`);
  if (!Array.isArray(m.skillTags)) fail(`registry: "${m.id}" skillTags must be an array`);
  // A game routes ACROSS packs depending on which skill a student is weak in, so it belongs
  // to none. This is load-bearing, not cosmetic: skill-routing.js uses the calling game's
  // default destination for its pack tie-break precisely because the game has no pack.
  // The one exception: an Español PRACTICE game (practiceFor + its own stream, AA-66) never
  // routes, so it may sit in the 'espanol' pack beside the story it practises.
  const practiceGame = m.type === 'game' && m.practiceFor && m.stream && m.pack === 'espanol';
  if (m.type === 'game' && m.pack !== null && !practiceGame) fail(`registry: game "${m.id}" must have pack: null (got ${JSON.stringify(m.pack)})${m.pack === 'espanol' ? ' — only a practiceFor game with a stream may be in the espanol pack' : ''}`);
  // A hidden module is an exemption someone decided on, so it must say when and why — the
  // same standard `orphanedSkills` and `evidence` are held to. A bare `hidden: true` would
  // be an ignore flag, and the next person would have no way to tell a deliberate omission
  // from a module that fell off the site by accident.
  if (m.hidden !== undefined) {
    if (typeof m.hidden !== 'boolean') fail(`registry: "${m.id}" \`hidden\` must be true or false, got ${JSON.stringify(m.hidden)}`);
    if (m.hidden === true) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(m.hiddenSince || ''))) fail(`registry: hidden module "${m.id}" needs a \`hiddenSince\` date (YYYY-MM-DD)`);
      if (!(m.hiddenReason && String(m.hiddenReason).trim().length > 30)) fail(`registry: hidden module "${m.id}" needs a \`hiddenReason\` saying why it is off every site surface`);
    }
  }
  // A STREAMED game is visible and assignable but reports outside the core funnel (see the
  // `stream` contract in the registry's _comment). Like `hidden`, it is a decision someone
  // made, so it must say why; unlike `hidden`, it stays on every surface a teacher uses.
  if (m.stream !== undefined && m.type !== 'sim' && m.type !== 'story' && m.type !== 'video') {
    if (m.type !== 'game') fail(`registry: "${m.id}" has a \`stream\` but only games may report on their own stream`);
    if (typeof m.stream !== 'string' || !m.stream.trim() || m.stream === 'core') fail(`registry: "${m.id}" \`stream\` must be a non-empty string other than 'core', got ${JSON.stringify(m.stream)}`);
    if (m.hidden === true) fail(`registry: "${m.id}" is both hidden and streamed — pick one (hidden = off every surface; streamed = visible but off the funnel)`);
    if (!(m.streamReason && String(m.streamReason).trim().length > 30)) fail(`registry: streamed game "${m.id}" needs a \`streamReason\` saying why it is outside the core funnel`);
  }
  if ((m.type === 'sim' || m.type === 'video') && m.pack !== null) fail(`registry: sim "${m.id}" must have pack: null (got ${JSON.stringify(m.pack)})`);
  if (m.type !== 'game' && m.type !== 'sim' && m.type !== 'video' && !m.retired && !m.pack) fail(`registry: "${m.id}" is a ${m.type} with no pack`);
  // An Español story (2026-11-27) belongs to the 'espanol' pack, which is not a Lab Pack: it
  // has no hub prefix or planned list in PACKS. Checked against espanol.json further down.
  if (m.type === 'story' && m.pack !== 'espanol') fail(`registry: story "${m.id}" must have pack: "espanol" (got ${JSON.stringify(m.pack)})`);
  if (m.pack && m.type !== 'story' && !practiceGame && !PACKS[m.pack]) fail(`registry: "${m.id}" has unknown pack "${m.pack}"`);
  if (m.retired) {
    if (m.url) fail(`registry: retired "${m.id}" should have url: null — it has no live page`);
    continue;
  }
  if (!m.url) fail(`registry: "${m.id}" has no url`);
  else {
    if (/^https?:\/\//.test(m.url)) fail(`registry: "${m.id}" url is absolute ("${m.url}") — module URLs must be site-relative so preview channels stay on the preview`);
    if (!/\/$/.test(m.url) || /index\.html/.test(m.url)) fail(`registry: "${m.id}" url "${m.url}" is not the trailing-slash directory form`);
    if (!fs.existsSync(path.join(root, 'public', m.url, 'index.html'))) fail(`registry: "${m.id}" url "${m.url}" has no index.html`);
  }
  for (const t of m.skillTags || []) {
    if (!t || !t.framework || !t.code) fail(`registry: "${m.id}" has a skillTag missing framework or code`);
    if (t.status && !['reviewed', 'draft'].includes(t.status)) fail(`registry: "${m.id}" skillTag "${t.code}" has an invalid status "${t.status}"`);
    // An internal tag is a ROUTING decision — it can send a student to a different lab in a
    // different pack. `reputation` was placed on Social Intelligence by content-similarity
    // judgment, with nothing recording why, and The Rumor Mill routed there on staging.
    // Social Intelligence does not teach reputational harm. A placement nobody can cite is a
    // placement nobody can review, so an uncited one is a build failure, not a style note.
    if (t.framework === 'internal' && !(t.evidence && String(t.evidence).trim().length > 30)) {
      fail(`registry: "${m.id}" internal skillTag "${t.code}" has no \`evidence\` — cite the shipped routing or the coverage-map Case this placement rests on`);
    }
  }
}
const byId = Object.fromEntries(REGISTRY.map(m => [m.id, m]));
const registry = REGISTRY.filter(m => !m.retired && (m.type === 'lab' || m.type === 'challenge'))
  .map(m => ({ id: m.id, name: m.name, category: m.type, pack: m.pack, url: m.url, gameNames: m.gameNames || [] }));
const dashLabs = registry.filter(r => r.category === 'lab');
const games = REGISTRY.filter(m => m.type === 'game');
// Hidden modules are live and registered but off every surface of this site — see the
// `hidden` contract in the registry's own _comment block. They are held apart HERE, once,
// so every check below states which population it means rather than quietly covering both.
const HIDDEN = REGISTRY.filter(m => m.hidden === true && !m.retired);
const hiddenIds = new Set(HIDDEN.map(m => m.id));
const visibleGames = games.filter(g => !hiddenIds.has(g.id));
// Streamed games (registry `stream`) are visible and assignable but outside the funnel; the
// four funnel games are the ones that route into GoodBlocks and count in Insider's numbers.
const streamedGames = visibleGames.filter(g => typeof g.stream === 'string' && g.stream.trim());
const funnelGames = visibleGames.filter(g => !streamedGames.includes(g));
if (funnelGames.length !== 4) fail(`registry: expected the four standalone funnel games, found ${funnelGames.length}`);

// --- internal skill tags: a game must never route to nothing.
// skill-routing.js falls back to the game's own default when a category matches no lab, so
// a missing tag is silent — the routing simply stops adapting. Caught here instead.
const norm = (c) => String(c == null ? '' : c).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const labTagIndex = {};
for (const m of REGISTRY) {
  if (m.type !== 'lab' || m.retired) continue;
  for (const t of m.skillTags || []) if (t.framework === 'internal') (labTagIndex[norm(t.code)] ||= []).push(m.id);
}
// The ONE exception is a skill on `orphanedSkills`: a gap we have decided to carry and
// said so in the registry. That is a warning on every run, never a silent pass — see the
// ORPHANED SKILLS note in the registry's own _comment block.
const orphanIndex = {};
for (const o of ORPHANED) {
  if (!o || typeof o !== 'object') { fail('registry: an `orphanedSkills` entry is not an object'); continue; }
  const code = norm(o.tag);
  if (!code) { fail('registry: an `orphanedSkills` entry has no `tag`'); continue; }
  if (orphanIndex[code]) fail(`registry: \`orphanedSkills\` lists "${o.tag}" twice`);
  // An orphan entry is a debt record, so it must say when and why — the same standard the
  // `evidence` rule holds a placement to. A bare tag would be an ignore file.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.since || ''))) fail(`registry: \`orphanedSkills\` entry "${o.tag}" needs a \`since\` date (YYYY-MM-DD)`);
  if (!(o.reason && String(o.reason).trim().length > 30)) fail(`registry: \`orphanedSkills\` entry "${o.tag}" needs a \`reason\` saying what decision is pending`);
  orphanIndex[code] = o;
  // The list must not outlive the gap. Once a lab teaches the skill the entry is stale and
  // would mask the next real break of the same tag, so removing it is a build requirement.
  if (labTagIndex[code]) fail(`registry: \`orphanedSkills\` lists "${o.tag}" but ${labTagIndex[code].join(', ')} now carries that tag — remove the orphan entry, the gap is closed`);
}
const diagnosedCodes = new Set();
for (const g of visibleGames) {
  for (const t of g.skillTags || []) {
    if (t.framework !== 'internal') continue;
    const code = norm(t.code);
    diagnosedCodes.add(code);
    if (labTagIndex[code]) continue;
    const orphan = orphanIndex[code];
    if (!orphan) {
      fail(`registry: game "${g.id}" routes by "${t.code}" but no lab carries that internal skill tag — skill-routing.js would silently fall back. If this gap is known and intentional, add "${norm(t.code)}" to \`orphanedSkills\` in the registry with a \`since\` date and a \`reason\`.`);
      continue;
    }
    warn(`ORPHANED SKILL: game "${g.id}" diagnoses "${t.code}" and NO GoodBlock teaches it. `
      + `Students weak in it fall through to ${g.id}'s own default destination. `
      + `Orphaned since ${orphan.since}: ${String(orphan.reason).trim()}`);
  }
}
// A tag listed as orphaned that no game diagnoses either is not a build break — a skill can
// sit in the Dictionary before any game diagnoses it — but it is not the gap this list is
// for, so say so rather than letting the entry sit unexamined.
for (const o of ORPHANED) {
  const code = norm(o && o.tag);
  if (code && !labTagIndex[code] && !diagnosedCodes.has(code)) {
    warn(`ORPHANED SKILL: "${o.tag}" is on \`orphanedSkills\` but no game diagnoses it and no GoodBlock teaches it — nothing routes by it at all. Check the entry is still the record you want.`);
  }
}
// Every category actually present in a game's scenario bank must be a declared skill tag —
// a category invented in the bank and never registered routes nowhere, which is the exact
// shape of the Before You Send bug (30 scenarios, one flat `social`).
const GAME_PAGES = Object.fromEntries(games.map(g => [g.id, path.join('public', g.url, 'index.html')]));
for (const g of visibleGames) {
  const src = read(GAME_PAGES[g.id]);
  const declared = new Set((g.skillTags || []).filter(t => t.framework === 'internal').map(t => norm(t.code)));
  const used = new Set([...src.matchAll(/\bcategory:\s*["']([^"']+)["']/g)].map(m => norm(m[1])));
  for (const c of used) if (!declared.has(c)) fail(`registry: "${g.id}" has scenarios tagged "${c}" but its skillTags do not declare it`);
}

// --- dashboard: the student dashboard renders the WHOLE catalog from data, never by hand.
// Rebuilt 2026-11-24 so a student can reach every lesson, Challenge, game and simulation
// from one page. It reads the registry (lessons, Challenges, games) and
// /data/simulations.json (simulations) at runtime and filters out retired and hidden
// modules; so what is checked here is that it still does, and that no module link was
// typed into the page where a new module would silently be missing.
const dash = read('public/dashboard/index.html');
if (!/fetch\('\/data\/modules-registry\.json'/.test(dash)) fail('dashboard: no longer fetches /data/modules-registry.json — the catalog must come from the shared registry');
if (!/\/data\/simulations\.json/.test(dash)) fail('dashboard: no longer reads /data/simulations.json — simulations must come from that list');
if (/const MODULE_REGISTRY = \[/.test(dash)) fail('dashboard: MODULE_REGISTRY is a hardcoded array again — it must be derived from the shared registry');
if (!/!m\.retired/.test(dash) || !/!m\.hidden/.test(dash)) fail('dashboard: the catalog no longer filters out retired AND hidden modules');
for (const m of REGISTRY.filter((x) => x.url)) {
  const linked = new RegExp(`href=["']${m.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`).test(dash.replace(/<!--[\s\S]*?-->/g, ''));
  if (linked) fail(`dashboard: "${m.id}" is linked by hand (href="${m.url}") — cards are rendered from the registry`);
}
// AA-56: every visible module names an icon, one of the 24 brand icons. Since TH1 the card art
// is `thumb` (below); the icon still draws the dev fallback scene, pack swatches and medals.
for (const m of REGISTRY.filter((x) => x.url && !x.retired && !x.hidden)) {
  if (!m.icon) fail(`registry: "${m.id}" has no icon — the Showcase dashboard needs one of the 24 aa-icon names for its thumbnail`);
  else if (!fs.existsSync(path.join(root, 'public/assets/icons', `aa-icon-${m.icon}.svg`))) fail(`registry: "${m.id}" has icon "${m.icon}", which is not one of the 24 (no public/assets/icons/aa-icon-${m.icon}.svg)`);
}
// TH1 (2026-12-09): every visible item, sims and stories included, ships its thumbnail in
// the same PR: a registry `thumb` naming a real SVG under /assets/thumbs/. Without it the
// dashboard falls back to a generated scene, which is a dev safety net, never what students
// see (The Dig shipped that way). /assets/thumbs/ is cached a year, so the name carries a
// version (-v1, -v2): new art gets a new file, never a replacement under the old name.
const THUMB_RULES = 'the Allgood Thumbnail Rules (Notion, Sprint HQ): https://app.notion.com/p/431ef9eef41a81c9a397e0b3e145c09b';
const checkThumb = (m) => {
  const where = `registry: ${m.type} "${m.id}" (${m.name || 'no name'})`;
  if (!m.thumb) { fail(`${where} has no \`thumb\`. Every visible item ships its thumbnail in the same PR: add "thumb": "/assets/thumbs/${m.id}-v1.svg" and draw it to ${THUMB_RULES}`); return; }
  if (!/^\/assets\/thumbs\/[a-z0-9-]+-v\d+\.svg$/.test(m.thumb)) { fail(`${where} thumb "${m.thumb}" must be "/assets/thumbs/<id>-v<n>.svg" (a new version gets a new name; see ${THUMB_RULES})`); return; }
  const file = path.join(root, 'public', m.thumb);
  if (!fs.existsSync(file)) { fail(`${where} thumb ${m.thumb} does not exist (public${m.thumb}). Add the file; see ${THUMB_RULES}`); return; }
  const head = fs.readFileSync(file, 'utf8').slice(0, 400);
  // An SVG loaded through <img> renders only with its namespace.
  if (!/^\s*<svg\b[^>]*\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(head)) fail(`${where} thumb ${m.thumb} must start with <svg xmlns="http://www.w3.org/2000/svg" …> or it will not draw as an <img>`);
};
for (const m of REGISTRY.filter((x) => x.url && !x.retired && (!x.hidden || x.type === 'sim' || x.type === 'story'))) checkThumb(m);
for (const m of REGISTRY) if (m.tilePicture !== undefined && (m.tilePicture !== true || !m.thumb || !['lab', 'challenge', 'game'].includes(m.type))) fail(`registry: "${m.id}" tilePicture must be true, on a lab, Challenge or game with a thumb, or absent`);
// teacher (AID1, 2026-12-12): optional teacher facts { objective, grades, cases, note (string
// or null), standards }. The dashboard product page shows them in teacher view only, in place
// of the student blurb. cases matches stepsTotal (a lab's Cases, a Challenge's scenarios) and
// every standard is one of the entry's own iste/ccss skillTags. A grade level is teacher-only,
// so the student text of such an entry (blurb, hub.cardBlurb) may not name a grade.
for (const m of REGISTRY.filter((x) => x.teacher !== undefined && !x.course)) {
  const t = m.teacher, where = `registry: "${m.id}" teacher`;
  if (!t || typeof t !== 'object' || Array.isArray(t)) { fail(`${where} must be an object`); continue; }
  const allowed = ['objective', 'grades', 'cases', 'note', 'standards'];
  for (const k of Object.keys(t)) if (!allowed.includes(k)) fail(`${where} has unknown key "${k}" (allowed: ${allowed.join(', ')})`);
  for (const k of ['objective', 'grades']) if (typeof t[k] !== 'string' || !t[k].trim()) fail(`${where}.${k} must be a non-empty string`);
  if (t.note !== null && typeof t.note !== 'string') fail(`${where}.note must be a string, or null when there is nothing to note`);
  if (!Number.isInteger(t.cases) || t.cases < 1) fail(`${where}.cases must be a positive whole number`);
  else if (m.stepsTotal !== undefined && t.cases !== m.stepsTotal) fail(`${where}.cases is ${t.cases} but stepsTotal is ${m.stepsTotal}`);
  // A video (AA-129) may have no standards yet: [] says so out loud.
  if (!Array.isArray(t.standards) || (!t.standards.length && m.type !== 'video')) fail(`${where}.standards must be a non-empty list of codes`);
  else {
    const codes = (m.skillTags || []).filter((x) => x.framework === 'iste' || x.framework === 'ccss').map((x) => x.code || x.tag);
    for (const c of t.standards) if (!codes.includes(c)) fail(`${where}.standards lists "${c}", which is not one of its iste/ccss skillTags`);
  }
  for (const [k, v] of [['blurb', m.blurb], ['hub.cardBlurb', m.hub && m.hub.cardBlurb]]) {
    if (typeof v === 'string' && /\bgrades?\b/i.test(v)) fail(`registry: "${m.id}" ${k} names a grade level; grades are teacher-view only (teacher.grades)`);
  }
}
// audio (AID1 review, 2026-12-12): a lab says "Listen or read: your choice." on the dashboard
// only when Jodi's voice is recorded. true exactly when public/assets/audio/<id>/manifest.json
// exists, so a lab can't promise audio it doesn't have, or hide audio it does.
for (const m of REGISTRY.filter((x) => x.type === 'lab' && x.url && !x.retired)) {
  const has = fs.existsSync(path.join(root, 'public/assets/audio', m.id, 'manifest.json'));
  if (m.audio !== undefined && m.audio !== true) fail(`registry: "${m.id}" audio must be true or absent`);
  else if (has && m.audio !== true) fail(`registry: lab "${m.id}" has public/assets/audio/${m.id}/manifest.json but no "audio": true, so the dashboard won't offer Listen`);
  else if (!has && m.audio === true) fail(`registry: lab "${m.id}" says "audio": true but public/assets/audio/${m.id}/manifest.json does not exist`);
}
for (const m of REGISTRY.filter((x) => x.audio !== undefined && x.type !== 'lab')) fail(`registry: "${m.id}" has audio, but only labs carry it`);
// practiceFor (TH1): a game that practises an Español story names that story's id; the
// dashboard then shows it in the Español tab's Práctica row as well as with the games.
for (const m of REGISTRY.filter((x) => x.practiceFor !== undefined)) {
  if (m.type !== 'game') fail(`registry: "${m.id}" has practiceFor, but only games practise a story`);
  else if (!REGISTRY.some((x) => x.type === 'story' && x.id === m.practiceFor && !x.retired && !x.hidden)) fail(`registry: game "${m.id}" practiceFor "${m.practiceFor}" is not a live story id`);
}
// The Showcase's inline icons (and Jodi) are generated from those files.
try { require('child_process').execFileSync(process.execPath, [path.join(root, 'scripts/build-showcase-art.js'), '--check'], { stdio: 'pipe' }); }
catch (e) { fail(`public/dashboard/showcase-art.js is stale: run node scripts/build-showcase-art.js (${String(e.stderr || e.message).trim()})`); }
// Every simulation folder is on the simulations list, so it is on the dashboard.
const SIMS_FILE = 'public/data/simulations.json';
let sims = [];
try { sims = JSON.parse(read(SIMS_FILE)).simulations || []; } catch (e) { fail(`${SIMS_FILE}: missing or not valid JSON (${e.message})`); }
for (const s of sims) {
  if (!s.id || !s.name || !s.url || !s.blurb) fail(`${SIMS_FILE}: "${s.id || '?'}" needs id, name, url and blurb`);
  else if (!fs.existsSync(path.join(root, 'public', s.url, 'index.html'))) fail(`${SIMS_FILE}: "${s.id}" url ${s.url} has no index.html`);
}
for (const e of fs.readdirSync(path.join(root, 'public/simulations'), { withFileTypes: true })) {
  if (e.isDirectory() && !sims.some((s) => s.url === `/simulations/${e.name}/`)) fail(`public/simulations/${e.name}/ is not in ${SIMS_FILE}, so no student can find it from the dashboard`);
}
// Español (2026-11-27): a dashboard tab right after Simulations, with a decorative icon and
// a visible "Español" label, whose story cards come from /data/espanol.json like Games and
// Simulations; the view links on to the /espanol/ hub. Since AA-42 (2026-12-01) Español is
// also in the site-wide nav and footer, but this tab is still how a student finds it from the
// dashboard; do not let it quietly go. Since SC4 (AA-61) the dashboard is the Showcase only:
// the tab is an entry of showcase.js's TABS (the top tabs, the bottom tab bar on a phone).
{
  const sc = read('public/dashboard/showcase.js');
  const tabsSrc = (sc.match(/const TABS = \[([^\n]*)\];/) || [])[1] || '';
  const tabs = [...tabsSrc.matchAll(/\['([a-z]+)', '([^']*)', '([^']*)'\]/g)].map((m) => ({ v: m[1], long: m[2] }));
  const si = tabs.findIndex((t) => t.v === 'sims');
  const es = tabs.findIndex((t) => t.v === 'espanol');
  if (es < 0) fail('dashboard: the Español tab (showcase.js TABS, "espanol") is gone — students reach Español only from here');
  else {
    if (es !== si + 1) fail('dashboard: the Español tab must come right after Simulations');
    if (tabs[es].long !== 'Español') fail('dashboard: the Español tab must show the visible label "Español"');
    if (!/\$\{v === 'espanol' \? ' lang="es"' : ''\}/.test(sc)) fail('dashboard: the Español tab must be marked lang="es"');
    const icon = (sc.match(/\n\s+espanol: '(<svg[^']*)'/) || [])[1] || '';
    if (!icon) fail('dashboard: the Español tab has no icon (showcase.js UI.espanol)');
    else if (!/aria-hidden="true"/.test(icon)) fail('dashboard: the Español tab icon must be aria-hidden (the text label names the link)');
  }
  if (!/data-v="espanol"/.test(sc)) fail('dashboard: the Showcase has no Español view (data-v="espanol")');
  if (!/href="\/espanol\/"/.test(sc)) fail('dashboard: the Español view no longer links to the /espanol/ hub');
  if (!/\/data\/espanol\.json/.test(dash)) fail('dashboard: no longer reads /data/espanol.json — the Español cards must come from that list');
  const ES_FILE = 'public/data/espanol.json';
  const stories = (JSON.parse(read(ES_FILE)).stories || []);
  for (const st of stories) {
    if (!st.url || !fs.existsSync(path.join(root, 'public', st.url, 'index.html'))) fail(`${ES_FILE}: "${st.id}" points at ${st.url}, which has no index.html`);
    // AA-23: the card picture, shared by the hub and the dashboard (one file, cached a year).
    if (!/^\/assets\/espanol\/cards\/[a-z0-9-]+\.svg$/.test(String(st.art || ''))) fail(`${ES_FILE}: "${st.id}" needs art: "/assets/espanol/cards/<name>.svg"`);
    else if (!fs.existsSync(path.join(root, 'public', st.art))) fail(`${ES_FILE}: "${st.id}" art ${st.art} does not exist`);
    // A piece that is not out yet (AA-268) has no date: the switch writes it the day it opens.
    const waits = (REGISTRY.find((m) => m.id === st.id) || {}).hidden === true;
    if (waits ? st.added !== '' : !/^\d{4}-\d{2}-\d{2}$/.test(String(st.added || ''))) fail(`${ES_FILE}: "${st.id}" needs added: "YYYY-MM-DD" (the dashboard's New pill)`);
  }
  {
    const hub = read('public/espanol/index.html');
    if (require('./lib/lesson-switch.js').hubWith(hub, REGISTRY, stories) !== hub) fail('public/espanol/index.html: its Cursos section or its top is out of date (scripts/lib/lesson-switch.js writes both; run the lesson switch again)');
    for (const st of stories) {
      // A series nivel (Estampas, AA-115) has no postcard of its own: the hub shows ONE postcard per
      // place, which opens the level map and uses one of that place's nivel pictures (checked below).
      const mRow = REGISTRY.find((m) => m.id === st.id) || {}, ser = mRow.series;
      if (ser) continue;
      if (mRow.hidden) { if (hub.includes(st.url) || hub.includes(st.art)) fail(`public/espanol/index.html: shows "${st.id}", which is hidden (scripts/lesson-switch.mjs puts it there when it opens)`); continue; }
      if (mRow.course && mRow.course.unit > 1) continue;   // a course has ONE card, with its first unit's picture (AA-268); hubWith above holds its units
      if (st.art && !hub.includes(`src="${st.art}"`)) fail(`public/espanol/index.html: the "${st.id}" postcard does not use ${st.art} (the hub and the dashboard share one card picture)`);
    }
    const places = new Map();
    for (const m of REGISTRY.filter((x) => x.type === 'story' && x.series && !x.retired && !x.hidden)) {
      const k = `/espanol/${m.series.id}/${m.series.place}/`;
      if (!places.has(k)) places.set(k, []);
      places.get(k).push(m);
    }
    for (const [mapUrl, rows] of places) {
      const card = (hub.match(new RegExp(`<a class="post" href="${mapUrl.replace(/\//g, '\\/')}"[\\s\\S]*?<\\/a>`)) || [''])[0];
      if (!card) { fail(`public/espanol/index.html: no postcard opens the level map ${mapUrl} (one postcard per series place, AA-115)`); continue; }
      const arts = rows.map((m) => (stories.find((st) => st.id === m.id) || {}).art).filter(Boolean);
      if (!arts.some((a) => card.includes(`src="${a}"`))) fail(`public/espanol/index.html: the ${mapUrl} postcard must use one of its niveles' card pictures (${arts.join(', ')})`);
      for (const m of rows) if (hub.includes(`href="${m.url}"`)) fail(`public/espanol/index.html: links nivel ${m.url} directly; the hub links the level map ${mapUrl}, which lists every nivel`);
    }
  }
  // ONE TILE PER ESTAMPA (AA-118, ES1b): espanol.json `series` has exactly one row per series place
  // in the registry (and none for a place that has no live nivel). The dashboard draws that row as
  // one tile and one page; a student's assigned list shows it as one item; the niveles stay their
  // own registry rows (tracked, reported and assigned under their own ids).
  {
    const seriesList = (JSON.parse(read(ES_FILE)).series || []);
    const livePlaces = new Map();
    for (const m of REGISTRY.filter((x) => x.type === 'story' && x.series && !x.retired && !x.hidden)) {
      const k = `${m.series.id}-${m.series.place}`;
      if (!livePlaces.has(k)) livePlaces.set(k, []);
      livePlaces.get(k).push(m);
    }
    const seen = new Set();
    for (const r of seriesList) {
      const where = `${ES_FILE} series "${r.id}"`;
      if (seen.has(r.id)) fail(`${where}: listed twice`);
      seen.add(r.id);
      const sid = r.series && `${r.series.id}-${r.series.place}`;
      if (!sid || sid !== r.id) { fail(`${where}: needs series: { id, place } with id "<series>-<place>" (got ${JSON.stringify(r.series)})`); continue; }
      if (!livePlaces.has(r.id)) { fail(`${where}: no live registry story row has series { id: "${r.series.id}", place: "${r.series.place}" }`); continue; }
      if (r.url !== `/espanol/${r.series.id}/${r.series.place}/`) fail(`${where}: url must be the level map /espanol/${r.series.id}/${r.series.place}/ (got ${JSON.stringify(r.url)})`);
      for (const k of ['name', 'place', 'level', 'minutes', 'perLevel', 'blurb']) if (!String(r[k] || '').trim()) fail(`${where}: needs \`${k}\` (the tile and the Estampa page show it)`);
      if (!r.teacher || !String(r.teacher.objective || '').trim() || !String(r.teacher.line || '').trim()) fail(`${where}: needs teacher { objective, line } (the teacher's page)`);
      if (r.added && !/^\d{4}-\d{2}-\d{2}$/.test(r.added)) fail(`${where}: added must be YYYY-MM-DD`);
      if (REGISTRY.some((m) => m.id === r.id) || stories.some((st) => st.id === r.id)) fail(`${where}: its id must not also be a module or story id (it stands for the place, not a nivel)`);
      // The times it shows come from its niveles' durationMinutes (the content estimate), never
      // typed separately: "<n> levels, about <total, to the nearest 5> min total", "About <min>–<max>
      // min a level", and the teacher line "<n> levels, <min>–<max> min each".
      const mins = livePlaces.get(r.id).map((m) => Number(m.durationMinutes));
      if (mins.some((x) => !(x > 0))) fail(`${where}: every nivel needs durationMinutes (the Estampa's times add them up)`);
      else {
        const lo = Math.min(...mins), hi = Math.max(...mins), n = mins.length;
        const range = lo === hi ? `${lo}` : `${lo}–${hi}`;
        const total = Math.round(mins.reduce((a, x) => a + x, 0) / 5) * 5;
        const want = { minutes: `${n} levels, about ${total} min total`, perLevel: `About ${range} min a level` };
        for (const [k, v] of Object.entries(want)) if (r[k] !== v) fail(`${where}: ${k} must be ${JSON.stringify(v)} (from its niveles' durationMinutes ${mins.join(', ')}; got ${JSON.stringify(r[k])})`);
        const each = `${n} levels, ${range} min each`;
        if (r.teacher && r.teacher.line && !r.teacher.line.includes(each)) fail(`${where}: teacher.line must say ${JSON.stringify(each)} (from its niveles' durationMinutes)`);
      }
    }
    // Each nivel's card row carries its level.json name (nivelName), for the Estampa page.
    for (const rows of livePlaces.values()) for (const m of rows) {
      const st = stories.find((x) => x.id === m.id);
      let L = null;
      try { L = JSON.parse(read(`public${m.url}level.json`)); } catch (e) { /* the level.json check below reports it */ }
      if (st && L && st.nivelName !== L.name) fail(`${ES_FILE}: "${m.id}" needs nivelName ${JSON.stringify(L.name)} (its level.json name; got ${JSON.stringify(st.nivelName)})`);
    }
    for (const k of livePlaces.keys()) if (!seen.has(k)) fail(`${ES_FILE}: no \`series\` row "${k}" for the series place its registry niveles name, so the dashboard has no tile for it`);
  }
  // A folder under /espanol/ is a story (espanol.json) or a registry practice game
  // (practiceFor, AA-66): the dashboard draws the game from the registry, in Práctica.
  const practice = REGISTRY.filter((m) => m.type === 'game' && m.practiceFor && !m.hidden && !m.retired);
  // A SERIES folder (AA-115: /espanol/estampas/) holds one folder per place, which holds the place's
  // level map (index.html) and one folder per nivel; every nivel folder is a series row's url and in
  // espanol.json, and the series and its places exist only while a registry row names them.
  const seriesRows = REGISTRY.filter((m) => m.type === 'story' && m.series && !m.retired);
  for (const e of fs.readdirSync(path.join(root, 'public/espanol'), { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    if (seriesRows.some((m) => m.series.id === e.name)) {
      for (const pl of fs.readdirSync(path.join(root, 'public/espanol', e.name), { withFileTypes: true })) {
        if (!pl.isDirectory()) continue;
        const inPlace = seriesRows.filter((m) => m.series.id === e.name && m.series.place === pl.name);
        if (!inPlace.length) { fail(`public/espanol/${e.name}/${pl.name}/ is a place no registry series row names (series: { id: "${e.name}", place: "${pl.name}" })`); continue; }
        if (!fs.existsSync(path.join(root, 'public/espanol', e.name, pl.name, 'index.html'))) fail(`public/espanol/${e.name}/${pl.name}/ has no level map (index.html): run npm run build:estampas`);
        for (const nv of fs.readdirSync(path.join(root, 'public/espanol', e.name, pl.name), { withFileTypes: true })) {
          const url = `/espanol/${e.name}/${pl.name}/${nv.name}/`;
          if (nv.isDirectory() && !(inPlace.some((m) => m.url === url) && stories.some((st) => st.url === url))) fail(`public${url} is not a series nivel in the registry and ${ES_FILE}, so no student can find it from the dashboard`);
        }
      }
      continue;
    }
    if (!stories.some((st) => st.url === `/espanol/${e.name}/`) && !practice.some((g) => g.url === `/espanol/${e.name}/`)) fail(`public/espanol/${e.name}/ is not in ${ES_FILE} or a practiceFor game in the registry, so no student can find it from the dashboard`);
  }
  // A practice game has a card in the hub's Práctica row, next to the stories.
  {
    const hub = read('public/espanol/index.html');
    for (const g of practice) if (!hub.includes(`href="${g.url}"`)) fail(`public/espanol/index.html: practice game "${g.id}" has no card in the hub's Práctica row (href="${g.url}")`);
  }
}
// Every lab the pack will hold, shipped or not — the hub shows a Coming Soon placeholder
// for any planned lab not yet live (checked under "hubs" below). These lists used to live
// as constants on the old dashboard; they are a build-time fact, so they live here now.
const plannedByPack = Object.fromEntries(Object.entries(PACKS).map(([pack, cfg]) => [pack, cfg.planned || []]));
for (const lab of dashLabs) {
  const cfg = PACKS[lab.pack]; if (!cfg) continue;
  if (!plannedByPack[lab.pack].includes(lab.name)) fail(`check-modules: live lab "${lab.name}" is not in PACKS['${lab.pack}'].planned`);
  if (!new RegExp(`^${cfg.hubPrefix.replace(/\//g, '\\/')}[a-z0-9-]+\\/$`).test(lab.url)) fail(`registry: lab "${lab.name}" url "${lab.url}" is not under ${cfg.hubPrefix}`);
}
// A Challenge only shows Done at its registry badgeThreshold, so every Challenge needs one.
for (const ch of registry.filter(r => r.category === 'challenge')) {
  if (!byId[ch.id].badgeThreshold) fail(`registry: challenge "${ch.id}" has no badgeThreshold — the dashboard cannot tell when it is done`);
}

// --- insider
// Insider's module lists are BUILT from the registry (public/insider/registry.js, 2026-11-28).
// The lists checked below come from running that same file (scripts/print-insider-catalog.mjs),
// so this is the page's own logic, not a second copy of it. What is asserted first is that
// the page still uses it and has not grown a hand-written list again.
const insider = read('public/insider/index.html');
if (!/import \{ buildCatalog \} from '\.\/registry\.js';/.test(insider) || !/buildCatalog\(/.test(insider.replace(/import \{ buildCatalog \}[^\n]*/, ''))) {
  fail('insider: public/insider/index.html no longer builds its module lists with buildCatalog() from ./registry.js');
}
if (!/fetch\('\/data\/modules-registry\.json'/.test(insider)) fail('insider: public/insider/index.html does not fetch /data/modules-registry.json');
for (const name of ['COURSES', 'SIMS', 'ESPANOL', 'GAMES']) {
  if (new RegExp(`const ${name} = \\[\\s*\\{`).test(insider)) fail(`insider: ${name} is a hardcoded array again — it must be built from the shared registry (public/insider/registry.js)`);
}
let insiderCatalog = { COURSES: [], OFF_FUNNEL_COURSES: [], SIMS: [], ESPANOL: [], GAMES: [] };
try {
  insiderCatalog = JSON.parse(require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'print-insider-catalog.mjs')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
} catch (e) {
  fail(`insider: could not build Insider's lists from the registry (scripts/print-insider-catalog.mjs): ${e.message}`);
}
// Core courses and off-funnel ones together, as the old hand-written COURSES held them.
const courses = [...insiderCatalog.COURSES, ...insiderCatalog.OFF_FUNNEL_COURSES];
if (!courses.length) fail('insider: the registry yields no Insider courses');
// What Insider's lists need from the registry.
for (const m of REGISTRY.filter(x => ['lab', 'challenge', 'game'].includes(x.type) && !x.hidden)) {
  if (!(Number(m.stepsTotal) > 0)) fail(`registry: "${m.id}" needs a numeric \`stepsTotal\` (Insider's funnel and the Steps table read it)`);
  if (typeof m.stepLabel !== 'string' || !m.stepLabel.trim()) fail(`registry: "${m.id}" needs a \`stepLabel\` (what one step is, e.g. "cases reached")`);
}
const insiderLabs = courses.filter(c => /lab/i.test(c.category));
for (const lab of dashLabs) {
  const c = insiderLabs.find(x => x.id === lab.id);
  if (!c) { fail(`insider: no COURSES entry with id "${lab.id}" (the registry has it)`); continue; }
  if (c.name !== lab.name) fail(`insider: "${lab.id}" name "${c.name}" != registry "${lab.name}"`);
  if (JSON.stringify(c.gameNames) !== JSON.stringify(lab.gameNames)) fail(`insider: "${lab.id}" gameNames ${JSON.stringify(c.gameNames)} != registry ${JSON.stringify(lab.gameNames)}`);
}
for (const c of insiderLabs) if (!dashLabs.find(l => l.id === c.id)) fail(`registry: no entry with id "${c.id}" (Insider's COURSES has it)`);
// Challenges: Insider must know every Challenge the dashboard lists, by the same gameName.
for (const ch of registry.filter(r => r.category === 'challenge')) {
  const c = courses.find(x => JSON.stringify(x.gameNames) === JSON.stringify(ch.gameNames) || x.gameNames.includes(ch.gameNames[0]));
  if (!c) fail(`insider: no COURSES entry for challenge "${ch.name}" (gameNames ${JSON.stringify(ch.gameNames)}) — the registry has it`);
}

// --- each module page's Telemetry.init
// Retired courses stay in Insider's COURSES (historical analytics on real past data), but
// have no live page left to check Telemetry.init against — skip them here instead of
// failing on a page that was deliberately deleted.
// Jolene's Lemonade came back as a sim at its old URL in AA-155, so the list is empty today.
const RETIRED_NO_LIVE_PAGE = [];
const modulePages = { ...Object.fromEntries(dashLabs.map(l => [l.id, path.join('public', l.url, 'index.html')])) };
for (const cfg of Object.values(PACKS)) {
  // The Insider id for a Challenge is what its page's Telemetry.init({ module }) says.
  const src = read(cfg.challengePage);
  const m = src.match(/Telemetry\.init\(\{\s*module:\s*'([^']+)'/);
  if (m) modulePages[m[1]] = cfg.challengePage;
}
// A streamed game has an Insider COURSES row of its own (so it gets a page and a Steps row)
// flagged offFunnel: true, which keeps it out of every core figure. The flag is checked in
// both directions: a streamed game without it would be counted, and a flagged row that is
// not a streamed game would silently drop a funnel module from the numbers.
const offFunnelIds = new Set(insiderCatalog.OFF_FUNNEL_COURSES.map(c => c.id));
for (const c of insiderCatalog.COURSES) if (c.offFunnel) fail(`insider: "${c.id}" is off-funnel but still in COURSES — it would be counted in the core figures`);
// Every visible game is reported in Insider like a course (2026-11-25): it must have a
// COURSES row under its registry id and name, so its Telemetry.init is checked below.
for (const g of visibleGames) {
  modulePages[g.id] = GAME_PAGES[g.id];
  const c = courses.find(x => x.id === g.id);
  if (!c) fail(`insider: game "${g.id}" has no COURSES entry — Insider would not report it`);
  else if (c.name !== g.name) fail(`insider: game "${g.id}" name "${c.name}" != registry "${g.name}"`);
}
for (const g of streamedGames) {
  if (!courses.find(c => c.id === g.id)) fail(`insider: streamed game "${g.id}" has no COURSES entry`);
  else if (!offFunnelIds.has(g.id)) fail(`insider: COURSES "${g.id}" must carry offFunnel: true — it is a streamed game and must stay out of the core figures`);
}
for (const id of offFunnelIds) if (!streamedGames.find(g => g.id === id)) fail(`insider: COURSES "${id}" is flagged offFunnel but is not a streamed game in the registry`);
for (const c of courses) {
  if (RETIRED_NO_LIVE_PAGE.includes(c.id)) continue;
  const page = modulePages[c.id];
  if (!page) { fail(`insider: course "${c.id}" has no known page to check Telemetry.init against`); continue; }
  const src = read(page);
  const m = src.match(/Telemetry\.init\(\{\s*module:\s*'([^']+)',\s*gameName:\s*'([^']+)',\s*stepsTotal:\s*([A-Za-z_$][\w$]*|\d+)/);
  if (!m) { fail(`${page}: no Telemetry.init({ module, gameName, stepsTotal }) call found`); continue; }
  if (m[1] !== c.id) fail(`${page}: Telemetry module "${m[1]}" != Insider id "${c.id}"`);
  if (!c.gameNames.includes(m[2])) fail(`${page}: Telemetry gameName "${m[2]}" not in Insider gameNames ${JSON.stringify(c.gameNames)}`);
  // A game may hold its round size in a named constant (const ROUND_SIZE = 10;).
  const steps = /^\d+$/.test(m[3]) ? Number(m[3]) : Number((src.match(new RegExp(`const ${m[3]} = (\\d+);`)) || [])[1]);
  if (steps !== c.stepsTotal) fail(`${page}: Telemetry stepsTotal ${m[3]} (${steps}) != Insider stepsTotal ${c.stepsTotal}`);
}

// --- the four games' Telemetry.init
// Games were in none of the lists this script used to check, so nothing verified that a
// game announced itself to the shared telemetry pipe under the id the registry knows it by.
// Mission Control reads a game's sessions by exactly that module id, so a mismatch would
// silently empty a teacher's per-game roster.
for (const g of games) {
  const page = GAME_PAGES[g.id];
  const src = read(page);
  const isHidden = hiddenIds.has(g.id);
  const isStreamed = streamedGames.includes(g);
  // Unlike a GoodBlock, a game's stepsTotal is its round size, which some games hold in a
  // named constant — accept either and resolve the constant, rather than forcing a magic
  // number into the call just to satisfy a regex.
  const m = src.match(/Telemetry\.init\(\{\s*module:\s*'([^']+)',\s*gameName:\s*'([^']+)',\s*stepsTotal:\s*([A-Za-z_$][\w$]*|\d+)/);
  if (!m) { fail(`${page}: no Telemetry.init({ module, gameName, stepsTotal }) call found`); continue; }
  if (m[1] !== g.id) fail(`${page}: Telemetry module "${m[1]}" != registry id "${g.id}"`);
  if (m[2] !== g.name) fail(`${page}: Telemetry gameName "${m[2]}" != registry name "${g.name}"`);
  const steps = /^\d+$/.test(m[3]) ? Number(m[3]) : Number((src.match(new RegExp(`const ${m[3]} = (\\d+);`)) || [])[1]);
  if (!steps) fail(`${page}: Telemetry stepsTotal "${m[3]}" is not a number and no \`const ${m[3]} = N;\` was found`);
  if (!/src="\/js\/telemetry\.js"/.test(src)) fail(`${page}: calls Telemetry.init but never loads /js/telemetry.js`);
  // Routing is the one game-page requirement that INVERTS for a hidden module. A visible
  // game without the resolver has a hardcoded end-screen destination; a hidden one that
  // loads it at all is one line away from routing a student into a GoodBlock from a
  // product that is not part of the funnel.
  if (isStreamed) {
    // Off the funnel by its own declaration: it must SAY so at init (or its sessions land in
    // 'core' and inflate the funnel), must not route into a GoodBlock, and Insider must not
    // be counting its stream.
    const init = (src.match(/Telemetry\.init\(\{[^}]*\}\)/) || [''])[0];
    const st = (init.match(/stream:\s*'([^']+)'/) || [])[1];
    if (st !== g.stream) fail(`${page}: streamed game "${g.id}" must pass stream: '${g.stream}' to Telemetry.init (found ${st ? `'${st}'` : 'none'}) — without it every session counts in the core funnel`);
    if (/<script[^>]+src="\/js\/skill-routing\.js"/.test(src) || /SkillRouting\s*\./.test(src)) fail(`${page}: streamed game "${g.id}" uses /js/skill-routing.js — a game outside the funnel must not route students into a GoodBlock`);
    if (new RegExp(`FUNNEL_STREAMS = \\[[^\\]]*'${g.stream}'`).test(read('public/insider/index.html'))) fail(`public/insider/index.html: FUNNEL_STREAMS counts '${g.stream}' — streamed game "${g.id}" would be inside the funnel metrics it is registered to stay out of`);
  }
  if (!isHidden && !isStreamed && !/src="\/js\/skill-routing\.js"/.test(src)) fail(`${page}: does not load /js/skill-routing.js — its end-screen destination would stay hardcoded`);
  if (isHidden && /<script[^>]+src="\/js\/skill-routing\.js"/.test(src)) fail(`${page}: hidden module "${g.id}" loads /js/skill-routing.js. A hidden module is outside the routing vocabulary and must never resolve to a GoodBlock — see its hiddenReason in the registry.`);
  if (isHidden && /SkillRouting\s*\./.test(src)) fail(`${page}: hidden module "${g.id}" calls SkillRouting — a hidden module must never resolve to a GoodBlock.`);
  // The retired collection must not come back, in a game or anywhere else.
  if (/'game_sessions'/.test(src)) fail(`${page}: still writes to the retired root-level game_sessions collection`);
}
if (/match \/game_sessions\//.test(read('firestore.rules'))) fail('firestore.rules: a game_sessions match block is back — that collection is retired');

// --- the games hub: every VISIBLE game has a card, every HIDDEN one has none
// The first half is a gap this script had: four games were registered and telemetered, and
// nothing checked that a visitor could actually reach them. The second half is what makes
// `hidden` a real exemption rather than an absence of validation — remove the flag from a
// hidden module and this fails, naming it, instead of silently passing.
const gamesHubPath = 'public/educational-games/index.html';
const gamesHub = read(gamesHubPath);
for (const g of games) {
  const linked = gamesHub.includes(`href="${g.url}"`);
  if (hiddenIds.has(g.id)) {
    if (linked) fail(`${gamesHubPath}: hidden module "${g.id}" has a card linking "${g.url}". Its absence from the games hub IS the design — see its hiddenReason in the registry. If it should be surfaced, remove \`hidden\` from the registry entry rather than adding a card beside it.`);
  } else if (!linked) {
    fail(`${gamesHubPath}: game "${g.id}" is live and registered but nothing on the games hub links "${g.url}" — a visitor cannot reach it. (If it is deliberately off-site-surface, register it with \`hidden: true\`, a \`hiddenSince\` and a \`hiddenReason\`.)`);
  }
}

// --- /jsh/, /educational-games/ and /simulations/ (AA-264): the dashboard's page, open on one tab,
// each with a plain list of its lessons. All of it is written by scripts/build-hubs.js.
for (const [file, html] of require('./build-hubs.js').build()) {
  if (read(file) !== html) fail(`${file}: out of step with the dashboard, the registry or simulations.json. Run npm run build:hubs.`);
}

// --- HIDDEN MODULES: the absence is asserted, on every surface, by url
// A hidden module is exempted from "must appear" and from nothing else. Everything above
// this point — id uniqueness, type, status, url resolving and existing, skillTag shape,
// Telemetry.init — has already run against it unchanged. What is left is to prove the
// exemption is doing what it claims: that the module is on NO surface a visitor, a student
// or a teacher browses. Checked by url, so a rename cannot slip a link past it.
const HIDDEN_SURFACES = [
  ['nav/app-bar.js', 'the site menu and footer (every page that carries them)'],
  ['public/for-teachers/index.html', 'the For Teachers page'],
  ['public/about/index.html', 'the About page'],
  ['public/dashboard/index.html', 'the dashboard'],
  ['public/mission-control/index.html', 'Mission Control sign-in'],
  ['public/mission-control/teacher.js', 'Mission Control in the dashboard'],
  ['public/insider/index.html', "Insider's COURSES"],
  ...Object.values(PACKS).map(cfg => [cfg.hub, 'a Lab Pack hub']),
  ['public/jsh/index.html', 'the Labs page (/jsh/)'],
  ['public/educational-games/index.html', 'the Games page'],
  ['public/simulations/index.html', 'the Simulations page'],
  ['public/espanol/index.html', 'the Español hub'],
  ['public/simulations/index.html', 'the Simulations hub'],
];
// The nav and footer definitions themselves: Pattern Lab (both its pages) stays out of
// the tabs and the footer, whatever is hidden in the registry (AA-42 kept it one-way).
{
  const { TABS, FOOT, ELSEWHERE } = require(path.join(root, 'nav/app-bar.js'));
  const hrefs = [...TABS.map(t => t[3]), ...FOOT.map(l => l[1]), ...ELSEWHERE.map(l => l[1])];
  for (const h of hrefs) if (/pattern-lab/.test(h)) fail(`nav/app-bar.js: links ${h}. Pattern Lab is hidden and one-way: the site never links to it.`);
}
// A hidden lesson's Help article waits with it (AA-262). scripts/lesson-switch.mjs opens or hides all its parts in one step.
for (const p of require('./lib/lesson-switch').disagreements(root, REGISTRY)) fail(p);
for (const m of REGISTRY.filter((x) => x.levels && x.assignByLevel)) for (const l of m.levels) {
  if (!(Number(l.minutes) > 0) || !l.blurb) fail(`registry '${m.id}': level ${l.key} needs \`minutes\` and a \`blurb\`: it has a tile of its own`);
  checkThumb({ ...m, id: `${m.id}-${l.slug}`, name: l.name, thumb: l.thumb });
}
for (const m of REGISTRY.filter((x) => x.assignByLevel !== undefined)) if (m.assignByLevel !== true || m.type !== 'sim' || !Array.isArray(m.levels)) fail(`registry: "${m.id}" assignByLevel must be true, on a sim with \`levels\`, or absent`);
for (const h of HIDDEN) {
  if (!h.url) continue;
  for (const [file, what] of HIDDEN_SURFACES) {
    if (!fs.existsSync(path.join(root, file))) continue;
    // Insider's own off-funnel note names the URL in prose; a link is what matters.
    const src = read(file).replace(/<!--[\s\S]*?-->/g, '');
    if (new RegExp(`(href|url)\\s*[=:]\\s*["']${h.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`).test(src)) {
      fail(`${file}: links hidden module "${h.id}" (${h.url}) from ${what}. ${h.hiddenReason ? String(h.hiddenReason).split('.')[0] + '.' : ''} If that decision has changed, remove \`hidden\` from the registry entry — do not leave the flag set and the link in place.`);
    }
  }
  // Mission Control renders the Assign page from buildCatalog(); a hidden module reaching
  // that list is a module a teacher can assign.
  const derive = read('public/mission-control/derive.js');
  if (!/const live = registryModules\.filter\([\s\S]{0,120}?!m\.hidden/.test(derive)) {
    fail(`public/mission-control/derive.js: buildCatalog() no longer filters out \`hidden\` modules — "${h.id}" would become assignable from the Assign page.`);
  }
  // A hidden module has no Insider course, so nothing above checks its Telemetry stream.
  // Say out loud that it writes to a separate reporting population, and that Insider knows.
  const own = ['site.js', 'shell.js', 'js/site.js'].map((f) => path.join('public', h.url, f)).find((f) => fs.existsSync(path.join(root, f))) || '';   // a sim may hold the call in its own script (AA-255, AA-262)
  const page = read(path.join('public', h.url, 'index.html')) + (own ? read(own) : '');
  const streamed = page.match(/(?:Telemetry|\bTM)\.init\(\{[^)]*stream:\s*'([^']+)'/);
  if (!streamed) {
    fail(`public${h.url}index.html: hidden module "${h.id}" calls Telemetry.init without a \`stream\`, so its sessions land in the 'core' funnel population alongside the four games — the one thing hiding it is meant to prevent. Pass a stream (see the STREAMS note in public/js/telemetry.js).`);
  } else if (!new RegExp(`FUNNEL_STREAMS = \\[[^\\]]*\\]`).test(read('public/insider/index.html'))
    || new RegExp(`FUNNEL_STREAMS = \\[[^\\]]*'${streamed[1]}'`).test(read('public/insider/index.html'))) {
    fail(`public/insider/index.html: FUNNEL_STREAMS is missing, or still counts '${streamed[1]}' — hidden module "${h.id}" would be inside the funnel metrics it is registered to stay out of.`);
  }
}

// --- hubs (one per pack)
// Each hub renders its live lab cards and its "Jump to a Lab" entries from the registry
// filtered by pack, so there are no hardcoded card names left to cross-check. What is
// checked instead is that the wiring is still in place: the fetch, the two anchors the
// cards are inserted at, and the pack the hub filters to. Plus the things that stay
// hand-written on a hub — the pack's Challenge card, and a Coming Soon placeholder for any
// planned-but-unbuilt lab.
for (const [pack, cfg] of Object.entries(PACKS)) {
  const hub = read(cfg.hub).replace(/&amp;/g, '&');
  if (!/fetch\('\/data\/modules-registry\.json'/.test(hub)) fail(`${cfg.hub}: does not fetch /data/modules-registry.json — lab cards must come from the shared registry`);
  if (!new RegExp(`const PACK = '${pack}'`).test(hub)) fail(`${cfg.hub}: does not filter the registry to PACK = '${pack}'`);
  for (const id of ['lab-cards-anchor', 'lab-menu-anchor']) {
    if (!hub.includes(`id="${id}"`)) fail(`${cfg.hub}: missing #${id} — the registry-rendered cards have nowhere to be inserted`);
  }
  const packLabs = dashLabs.filter(l => l.pack === pack);
  if (!packLabs.length) fail(`registry: pack "${pack}" has no live labs`);
  for (const name of plannedByPack[pack]) {
    const isLive = packLabs.some(l => l.name === name);
    // A live lab's card is rendered from the registry, so its name is no longer expected in
    // the hub's markup at all — only a NOT-live one still needs a hand-written placeholder.
    const placeholder = new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]{0,400}?Coming Soon`).test(hub);
    if (isLive && placeholder) fail(`${cfg.hub}: "${name}" is live but still has a Coming Soon placeholder`);
    if (!isLive && !placeholder) fail(`${cfg.hub}: "${name}" is not live and has no Coming Soon placeholder`);
  }
  // The pack's Challenge is hand-written on the hub and must still be launchable from it.
  const ch = registry.find(r => r.id === cfg.challengeId);
  if (ch && !hub.includes(`'${ch.url}'`)) fail(`${cfg.hub}: does not launch the pack's Challenge at "${ch.url}"`);
  // Every remaining hand-written launch URL is trailing-slash form.
  for (const m of hub.matchAll(/launchLab\('[^']+',\s*'([^']+)'\)/g)) if (!/\/$/.test(m[1]) || /index\.html/.test(m[1])) fail(`${cfg.hub}: launch url "${m[1]}" is not the trailing-slash form`);
}

// --- badge counts vs the pack's Challenge SCENARIO_DATA
// A lab listed here deliberately states no scenario count on its badge (a decision, so it is
// named rather than inferred from a missing line). If it ever states one, it is still checked.
const BADGE_WITHOUT_COUNT = new Set([
  'privacy-security', // AA-38 (Privacy & Security v2, 2026-11-30): "the badge does not state a scenario count"
  'digital-citizenship', // AA-50 (Digital Citizenship v2, 2026-12-06): same chassis, no scenario count on the badge
  'professional-brand', // AA-54 (Professional Brand v2, 2026-12-07): same chassis, no scenario count on the badge
  'social-intelligence', // AA-97 (Social Intelligence v3, 2026-12-10): same chassis, no scenario count on the badge
  'money-as-a-skill', 'conflict-has-a-winner', 'reading-the-room', // AA-204 (2026-12-24): rebuilt on that chassis, no badge box at all
  // AID1 (AA-106, 2026-12-12): the AI Decisions coverage map, "Badge copy on every lab: no scenario count".
  'thinking-with-ai',
  'fact-checking-ai',
  'ai-companions',
  'creating-with-ai',
]);
for (const [pack, cfg] of Object.entries(PACKS)) {
  const src = read(cfg.challengePage);
  const dataSrc = (src.match(/const SCENARIO_DATA = \[([\s\S]*?)\n\s*\];/) || [])[1] || '';
  const counts = {};
  // Either form: cat: 'x' (hand-written banks) or "cat": "x" (the DDC v3 bank, pasted as JSON).
  for (const m of dataSrc.matchAll(/["']?cat["']?:\s*["']([a-z_]+)["']/g)) counts[m[1]] = (counts[m[1]] || 0) + 1;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const declared = Number((src.match(/const TOTAL_SCENARIOS = (\d+);/) || [])[1]);
  if (declared !== total) fail(`${cfg.challengePage}: TOTAL_SCENARIOS ${declared} != ${total} scenarios in SCENARIO_DATA`);
  const maxScore = Number((src.match(/const MAX_SCORE = (\d+);/) || [])[1]);
  if (maxScore !== total * 3) fail(`${cfg.challengePage}: MAX_SCORE ${maxScore} != ${total} x 3`);
  const counted = (src.match(/id="hud-score">0<\/span>\s*<span[^>]*>\/ (\d+)<\/span>/) || [])[1];
  if (counted && Number(counted) !== maxScore) fail(`${cfg.challengePage}: HUD reads "/ ${counted}" but MAX_SCORE is ${maxScore}`);
  for (const [labId, cat] of Object.entries(cfg.badgeCategory)) {
    const lab = dashLabs.find(l => l.id === labId);
    if (!lab) continue;
    const page = read(modulePages[labId]);
    const badge = (page.match(/<strong>(\d+) scenarios<\/strong>/) || [])[1];
    if (!badge && BADGE_WITHOUT_COUNT.has(labId)) continue;
    if (!badge) { fail(`${modulePages[labId]}: no "<strong>N scenarios</strong>" badge line found`); continue; }
    if (Number(badge) !== (counts[cat] || 0)) fail(`${modulePages[labId]}: badge says ${badge} scenarios but ${cfg.challengePage} has ${counts[cat] || 0} with cat '${cat}'`);
    const completedLine = (page.match(/(\d+) scenarios completed/) || [])[1];
    if (completedLine && Number(completedLine) !== (counts[cat] || 0)) fail(`${modulePages[labId]}: "${completedLine} scenarios completed" but the real count is ${counts[cat] || 0}`);
  }
}

// --- Challenges: the registry's numbers must match the Challenge page they describe (the
// dashboard renders every Challenge from the registry, so a wrong number would be shown).
for (const [pack, cfg] of Object.entries(PACKS)) {
  const ch = registry.find(r => r.id === cfg.challengeId);
  if (!ch) { fail(`registry: no entry for challenge "${cfg.challengeId}"`); continue; }
  const threshold = byId[ch.id].badgeThreshold;
  const maxScore = byId[ch.id].maxScore;
  const page = read(cfg.challengePage);
  const pageThreshold = Number((page.match(/const BADGE_THRESHOLD = (\d+);/) || [])[1]);
  const pageMax = Number((page.match(/const MAX_SCORE = (\d+);/) || [])[1]);
  if (!threshold) fail(`registry: challenge "${ch.id}" has no badgeThreshold`);
  else if (threshold !== pageThreshold) fail(`registry: challenge "${ch.id}" badgeThreshold ${threshold} != ${cfg.challengePage} BADGE_THRESHOLD ${pageThreshold}`);
  if (!maxScore) fail(`registry: challenge "${ch.id}" has no maxScore`);
  else if (maxScore !== pageMax) fail(`registry: challenge "${ch.id}" maxScore ${maxScore} != ${cfg.challengePage} MAX_SCORE ${pageMax}`);
}

// --- docs table
const doc = read('docs/insider-analytics.md');
const table = (doc.match(/Steps per module:[\s\S]*?\n\n(\|[\s\S]*?)\n\n/) || [])[1] || '';
const rows = [...table.matchAll(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|$/gm)].map(m => ({ name: m[1], unit: m[2], total: Number(m[3]) }));
if (!rows.length) fail('docs/insider-analytics.md: "Steps per module" table not found');
for (const c of courses) {
  const r = rows.find(x => x.name === c.name);
  if (!r) { fail(`docs/insider-analytics.md: no "Steps per module" row for "${c.name}"`); continue; }
  if (r.total !== c.stepsTotal) fail(`docs/insider-analytics.md: "${c.name}" total ${r.total} != Insider stepsTotal ${c.stepsTotal}`);
  if (r.unit !== c.stepLabel) fail(`docs/insider-analytics.md: "${c.name}" unit "${r.unit}" != Insider stepLabel "${c.stepLabel}"`);
}
// The Español stories (registry type 'story') have rows too: their unit is "sections reached"
// and their total is the registry stepsTotal (which the story block below checks against the page).
const docStories = REGISTRY.filter((m) => m.type === 'story' && !m.retired);
for (const m of docStories) {
  const r = rows.find(x => x.name === m.name);
  if (!r) { fail(`docs/insider-analytics.md: no "Steps per module" row for story "${m.name}"`); continue; }
  if (r.total !== Number(m.stepsTotal)) fail(`docs/insider-analytics.md: "${m.name}" total ${r.total} != registry stepsTotal ${m.stepsTotal}`);
  if (r.unit !== 'sections reached') fail(`docs/insider-analytics.md: "${m.name}" unit "${r.unit}" != "sections reached"`);
}
for (const r of rows) if (!courses.find(c => c.name === r.name) && !docStories.find(m => m.name === r.name)) fail(`docs/insider-analytics.md: row "${r.name}" has no Insider COURSES entry`);

// --- A Challenge played by topic (AA-176): the registry's `topics` are what the dashboard's pop-up
// links (?topic=<id>) and Mission Control names, so they must be the page's own TOPICS, in order.
for (const m of REGISTRY.filter((x) => x.topics)) {
  const src = read(`public${m.url}index.html`);
  const block = (src.match(/const TOPICS = \{([\s\S]*?)\n\};/) || [])[1] || '';
  const page = [...block.matchAll(/^  (\w+):\{ title:'([^']+)'/gm)].map((x) => `${x[1].replace(/_/g, '-')}|${x[2]}`);
  const reg = m.topics.map((t) => `${t.id}|${t.name}`);
  if (!page.length || page.join() !== reg.join()) fail(`registry '${m.id}': topics [${reg}] are not the page's TOPICS [${page}]`);
}

// --- A simulation that is not out yet (AA-255): `hidden` is the one switch. While it is on, the page is noindex and nothing public
// names it; turning it off fails here until the page, the sitemap and the for-teachers page say it is out.
// LIVE_PENDING: out for students already, with its Teach it live waiting for the live check (docs/live-kit.md, The switch). Take a
// lesson out of here in the change that turns its switch on; this fails until you do.
const LIVE_PENDING = ['the-figure-it-out-fair'];
for (const m of REGISTRY.filter((x) => (x.type === 'sim' || (x.type === 'story' && x.course)) && !x.retired)) {
  const off = m.hidden === true, noindex = /<meta name="robots" content="noindex/.test(read(`public${m.url}index.html`)), listed = read('public/sitemap.xml').includes(`${m.url}<`), linked = ['index.html', 'hub-data.js', 'standards/index.html'].some((f) => new RegExp(`["'/]${m.id}["'/]`).test(read(`public/for-teachers/${f}`)));
  if (off && (!noindex || listed || linked)) fail(`registry '${m.id}': hidden, so its page must be noindex and in neither sitemap.xml nor /for-teachers/`);
  if (!off && noindex) fail(`registry '${m.id}': not hidden, so its page must lose <meta name="robots" content="noindex">`);
  if (!off && (m.simulationId === 'talking-through-conflict' || m.course) && (!listed || !linked)) fail(`registry '${m.id}': out, so run \`npm run build:how-i-build\` for the sitemap and \`npm run build:for-teachers\` for its row on /for-teachers/standards/`);
  const liveOff = off || LIVE_PENDING.includes(m.id);
  if (m.classFormat === 'live' && new RegExp(`'${m.id}': ${liveOff}[,\\s}]`).test((/PRODUCTION_TEACH_LIVE = (\{[^}]*\})/.exec(read('public/js/site-config.js')) || [])[1] || '')) fail(`public/js/site-config.js: PRODUCTION_TEACH_LIVE['${m.id}'] must be ${!liveOff} while its registry row is ${off ? 'hidden' : 'not hidden'}${liveOff && !off ? ' and it is in LIVE_PENDING (take it out when the switch goes on)' : ''}`);
}

// --- A lesson played by level (AA-220): the registry's `levels` are the links a teacher copies (?level=<slug>) and the
// report's columns, so they must be the page's own SLUG table, and their keys must hold every item.
for (const m of REGISTRY.filter((x) => x.levels)) {
  // The Whole Computer keeps its table in shell.js; Your Move (AA-262) lists its slugs in order in site.js; Math with Jodi (AA-227) keeps its table in js/site.js.
  const has = (f) => fs.existsSync(path.join(root, 'public', m.url, f));
  const src = has('shell.js') ? read(`public${m.url}shell.js`) : read(`public${m.url}${has('site.js') ? 'site.js' : 'js/site.js'}`);
  const list = (src.match(/const SLUGS = \[([^\]]*)\]/) || [])[1];
  const page = (list ? [...list.matchAll(/'([a-z-]+)'/g)].map((x, i) => `${i + 1}|${x[1]}`) : [...((src.match(/const SLUG=\{([^}]*)\}/) || [])[1] || '').matchAll(/'?([a-z-]+)'?:(\d+)/g)].map((x) => `${x[2]}|${x[1]}`)).sort();
  const reg = m.levels.map((l) => `${l.key}|${l.slug}`).sort();
  if (!page.length || page.join() !== reg.join()) fail(`registry '${m.id}': levels [${reg}] are not the page's SLUG [${page}]`);
  for (const l of m.levels) if (!l.name) fail(`registry '${m.id}': level ${l.key} needs a name`);
  for (const k of Object.keys(m.items || {})) if (!m.levels.some((l) => k.startsWith(`${l.key}:`) || k.startsWith(`l${l.key}-`))) fail(`registry '${m.id}': item "${k}" is in no level`);
}

// --- Challenge teacher sheets: an answer key is only useful while it is still true
// Each sheet reproduces every option of every scenario in its Challenge. If somebody edits
// a scenario's wording or rescores an option, the printed key a substitute is holding goes
// silently wrong — the worst failure mode this artifact has. So every option line in a
// sheet must still appear verbatim in its Challenge source, and the scoring figures in the
// header must still be that Challenge's MAX_SCORE / BADGE_THRESHOLD.
const TEACHER_SHEETS = {
  'digital-decisions': { sheet: 'public/for-teachers/digital-decisions-teacher-sheet/index.html', scenarios: 28 },
  'real-world-ready':  { sheet: 'public/for-teachers/real-world-ready-teacher-sheet/index.html',  scenarios: 24 },
  'room-to-think':     { sheet: 'public/for-teachers/room-to-think-teacher-sheet/index.html',     scenarios: 24 },
};
const unescapeHtml = (t) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&mdash;/g, '—').replace(/&rsquo;/g, '’').replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”')
  .replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ');
for (const [pack, cfg] of Object.entries(TEACHER_SHEETS)) {
  if (!fs.existsSync(path.join(root, cfg.sheet))) { fail(`${cfg.sheet}: missing — pack "${pack}" has no teacher sheet`); continue; }
  const sheet = unescapeHtml(read(cfg.sheet));
  const chPath = (PACKS[pack] && PACKS[pack].challenge) || `public${(registry.find(r => r.category === 'challenge' && r.pack === pack) || {}).url || ''}index.html`;
  if (!fs.existsSync(path.join(root, chPath))) { fail(`${cfg.sheet}: cannot locate the Challenge source for pack "${pack}"`); continue; }
  const ch = read(chPath);
  const max = Number((ch.match(/const MAX_SCORE\s*=\s*(\d+)/) || [])[1]);
  const badge = Number((ch.match(/const BADGE_THRESHOLD\s*=\s*(\d+)/) || [])[1]);
  const hdr = sheet.match(/<strong>(\d+) (?:scenarios|situations) \u00b7 (\d+) points \u00b7 (\d+) to (?:certify|pass)/);
  if (!hdr) fail(`${cfg.sheet}: header line does not state "N scenarios · N points · N to certify" (or "situations", "to pass")`);
  else {
    if (Number(hdr[1]) !== cfg.scenarios) fail(`${cfg.sheet}: header says ${hdr[1]} scenarios, expected ${cfg.scenarios}`);
    if (Number(hdr[2]) !== max) fail(`${cfg.sheet}: header says ${hdr[2]} points but ${chPath} MAX_SCORE is ${max}`);
    if (Number(hdr[3]) !== badge) fail(`${cfg.sheet}: header says ${hdr[3]} to certify but ${chPath} BADGE_THRESHOLD is ${badge}`);
  }
  const blocks = [...sheet.matchAll(/<h3>([A-Z]{1,2}-\d+)(?: \u2014|:)[\s\S]*?<table class="key">([\s\S]*?)<\/table>/g)];
  if (blocks.length !== cfg.scenarios) fail(`${cfg.sheet}: ${blocks.length} scenario blocks in the answer key, expected ${cfg.scenarios}`);
  let drifted = 0;
  for (const b of blocks) {
    for (const row of b[2].matchAll(/<td class="score-(\d)">\d<\/td><td>([\s\S]*?)<\/td>/g)) {
      const text = row[2].trim();
      // The Challenge stores option text in a JS string literal, so an apostrophe may be
      // backslash-escaped there. Compare on a form that is neutral to that.
      const needle = text.replace(/\\/g, '');
      const hay = ch.replace(/\\'/g, "'").replace(/\\"/g, '"');
      if (!hay.includes(needle)) {
        if (drifted < 3) fail(`${cfg.sheet}: ${b[1]} option "${text.slice(0, 58)}" is not in ${chPath} — the key has drifted from the Challenge`);
        drifted++;
      }
    }
  }
  if (drifted > 3) fail(`${cfg.sheet}: ${drifted - 3} further option(s) also no longer match ${chPath}`);
}

// --- public copy: no site-wide counts, and the grade band
// The For Teachers hero once read "Seven interactive GoodBlocks" three lines above a stats
// box reading "11, across 3 Lab Packs": two hand-typed totals, both wrong by the next launch.
// William's standing rule (AID1 review, 2026-12-12): public copy stays evergreen, so a total
// of lessons or packs is a build failure. Per-pack figures ("4 labs + Challenge", "Four
// twenty-minute lessons" in one pack's description) still describe one pack and are checked
// against that pack below.
const NUM_WORD = ['zero','one','two','three','four','five','six','seven','eight','nine','ten',
  'eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
const labCount = dashLabs.length;
const labsPerPack = Object.fromEntries(Object.keys(PACKS).map(k => [k, dashLabs.filter(l => l.pack === k).length]));
const NUM = `(${NUM_WORD.join('|')}|\\d+)`;
// The number must sit directly on the noun it counts ("Eleven interactive lessons"), with
// only adjectives between, so "24 scenarios across all four lessons" reads as "four lessons".
const countRe = new RegExp(`\\b${NUM}\\s+(?:(?:free|interactive|more|other|twenty-minute)\\s+){0,3}(lessons|labs|GoodBlocks)\\b(?!\\s*Pack)`, 'gi');
// "Three more Lab Packs", "four packs", "15, in 4 Lab Packs".
const packTotalRe = new RegExp(`\\b${NUM}\\s+(?:more\\s+|other\\s+)?(?:Lab\\s+)?Packs\\b`, 'gi');
const toNum = raw => /^\d+$/.test(raw) ? Number(raw) : NUM_WORD.indexOf(raw.toLowerCase());
for (const page of ['public/for-teachers/index.html', 'public/about/index.html']) {
  const src = read(page);
  for (const m of src.matchAll(countRe)) {
    const n = toNum(m[1]);
    if (n < 0) continue;
    if (Object.values(labsPerPack).includes(n) && n !== labCount) continue;
    fail(`${page}: copy says "${m[0].trim()}", a site-wide total. Public copy stays evergreen: say it without a number`);
  }
  for (const m of src.matchAll(packTotalRe)) {
    fail(`${page}: copy says "${m[0].trim()}", a count of packs. Public copy stays evergreen: say it without a number`);
  }
}
// One grade band, everywhere. The site said 6–9 while the running ad and the TPT facilitator
// guide both said 6–12, so a high school teacher who clicked the ad was told on the first
// screen that this was not for them. Any other band in public copy is a build failure.
const GRADE_BAND = '6–12';
for (const page of ['public/404.html', 'public/about/index.html', 'public/for-teachers/index.html']) {
  const src = read(page);
  for (const m of src.matchAll(/grades?\s*(\d{1,2})\s*(?:[–—-]|through|to)\s*(\d{1,2})/gi)) {
    if (`${m[1]}–${m[2]}` !== GRADE_BAND) fail(`${page}: states grade band "${m[0]}" — the ad and the facilitator guide say ${GRADE_BAND}`);
  }
}

// --- Students can't write to us (AA-193): no module loads Comms or offers a box to type to us.
// check-invariants.js [no-student-messages] holds the same for every page and shared file.
for (const [id, page] of Object.entries(modulePages)) {
  const src = read(page);
  if (/message-hq\.js|openMessageModal|openComms/.test(src)) fail(`${page}: loads or opens Comms (message-hq.js). Students can't message us (AA-193)`);
  // The `const unsub = onAuthStateChanged(...)` TDZ bug — see the integration checklist.
  if (/const unsub = window\.AuthCore\.onAuthStateChanged/.test(src) && !/let unsub;/.test(src)) fail(`${page}: uses "const unsub = onAuthStateChanged(...)" — must be "let unsub; unsub = ..." (see docs/goodblock-integration-checklist.md)`);
  // Absolute production URLs on exits throw a student off a preview channel.
  if (/location\.href\s*=\s*["']https:\/\/www\.allgoodacademy\.com["']/.test(src)) fail(`${page}: exits to the absolute production URL — use '/' so preview channels stay on the preview`);
  // A "scenario" page label collides with the Challenge unit (every page is a Case).
  if (/<span[^>]*tracking-widest[^>]*>\s*Scenario \d/.test(src)) fail(`${page}: a page label reads "Scenario N" — page labels are "Case N"; "scenario" is reserved for Challenge items`);
  if (/tracking-widest[^>]*>Before We Start</.test(src)) fail(`${page}: intro label still reads "Before We Start" — every page is a Case, numbered from 1`);
}

// Mission Control renders the words a student saw from public/mission-control/module-data.js,
// which is generated from SCENARIO_DATA / CASE_TITLES / CASE_CHOICES. If those arrays are
// edited and the file isn't rebuilt, the dashboard keeps attributing the OLD sentence to a
// student's stored choiceIndex — wrong, and silently so. Rebuild rather than hand-edit.
try {
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'build-mission-control-data.js'), '--check'], { stdio: 'pipe' });
} catch (e) {
  fail('public/mission-control/module-data.js is stale or invalid — run: node scripts/build-mission-control-data.js'
    + ((e.stderr && e.stderr.toString().trim()) ? `\n     (${e.stderr.toString().trim().split('\n')[0]})` : ''));
}

// --- simulations in the registry (type 'sim', 2026-11-25)
// Registered so Mission Control can assign and track them. Each must agree with the three
// other places a simulation is described: its own page's Telemetry.init, the simulations
// list the dashboard and hub render from, and Insider's SIMS (stream, prefix, stepsTotal).
{
  const simEntries = REGISTRY.filter((m) => m.type === 'sim' && !m.retired);
  const simsList = (() => { try { return JSON.parse(read('public/data/simulations.json')).simulations || []; } catch (e) { return []; } })();
  const insiderSims = insiderCatalog.SIMS;
  if (!insiderSims.length) fail('insider: the registry yields no SIMS — Mission Control\'s simulation entries cannot be cross-checked');
  for (const m of simEntries) {
    for (const k of ['stream', 'eventPrefix', 'simulationId']) {
      if (typeof m[k] !== 'string' || !m[k].trim()) fail(`registry: sim "${m.id}" needs a \`${k}\``);
    }
    if (!(Number(m.stepsTotal) > 0)) fail(`registry: sim "${m.id}" needs a numeric \`stepsTotal\``);
    if ((m.skillTags || []).some((t) => t && t.framework === 'internal')) fail(`registry: sim "${m.id}" carries an internal skillTag — simulations do no skill routing`);
    const row = simsList.find((x) => x.id === m.simulationId);
    if (!row) fail(`registry: sim "${m.id}" names simulationId "${m.simulationId}", which is not in public/data/simulations.json`);
    else {
      if (row.url !== m.url) fail(`registry: sim "${m.id}" url "${m.url}" != simulations.json url "${row.url}"`);
      if ((row.shelf || '') !== (m.shelf || '')) fail(`registry: sim "${m.id}" shelf "${m.shelf || ''}" != simulations.json shelf "${row.shelf || ''}"`);
      if (row.name !== m.name) fail(`registry: sim "${m.id}" name "${m.name}" != simulations.json name "${row.name}"`);
    }
    const ins = insiderSims.find((x) => x.stream === m.stream);
    if (!ins) fail(`insider: SIMS has no entry for stream "${m.stream}" (registry sim "${m.id}")`);
    else {
      if (ins.prefix !== m.eventPrefix) fail(`registry: sim "${m.id}" eventPrefix "${m.eventPrefix}" != Insider SIMS prefix "${ins.prefix}"`);
      if (ins.stepsTotal !== Number(m.stepsTotal)) fail(`registry: sim "${m.id}" stepsTotal ${m.stepsTotal} != Insider SIMS stepsTotal ${ins.stepsTotal}`);
    }
    if (m.url && fs.existsSync(path.join(root, 'public', m.url, 'index.html'))) {
      // The page's own site.js (or js/site.js) or shell.js may hold the call (The Whole Computer, AA-220; Talking Through Conflict, AA-255).
      const own = ['site.js', 'js/site.js', 'shell.js'].map((f) => path.join('public', m.url, f)).filter((f) => fs.existsSync(path.join(root, f)));
      const init = ((read(path.join('public', m.url, 'index.html')) + own.map((f) => read(f)).join('')).match(/Telemetry\.init\(\{[^}]*\}\)/) || [''])[0];
      const mod = (init.match(/module:\s*'([^']+)'/) || [])[1];
      const st = (init.match(/stream:\s*'([^']+)'/) || [])[1];
      const steps = Number((init.match(/stepsTotal:\s*(\d+)/) || [])[1]);
      if (mod !== m.id) fail(`public${m.url}index.html: Telemetry module "${mod}" != registry sim id "${m.id}"`);
      if (st !== m.stream) fail(`public${m.url}index.html: Telemetry stream "${st}" != registry sim stream "${m.stream}"`);
      if (steps !== Number(m.stepsTotal)) fail(`public${m.url}index.html: Telemetry stepsTotal ${steps} != registry sim stepsTotal ${m.stepsTotal}`);
    }
  }
  // `shelf` (AA-166): a sim that shows on a shelf of its own instead of the Simulations surfaces.
  for (const m of REGISTRY.filter((x) => x.shelf !== undefined)) {
    if (!['skills-labs', 'your-move', 'schoolhouse'].includes(m.shelf)) fail(`registry: "${m.id}" shelf ${JSON.stringify(m.shelf)} is not a shelf ("skills-labs", "your-move" or "schoolhouse")`);
    if (m.type !== 'sim') fail(`registry: "${m.id}" has a \`shelf\` but is type "${m.type}"; only a sim may carry one`);
    if (m.shelf === 'skills-labs' && m.url && !m.retired && !read('public/jsh/index.html').includes(`href="${m.url}"`)) fail(`public/jsh/index.html: the Skills Labs section has no card for "${m.id}" (${m.url})`);
    // Jodi's Schoolhouse (AA-237): a core subject says its subject, and its levels' topics come from its own file.
    if (m.shelf === 'schoolhouse') {
      if (!m.subject) fail(`registry: "${m.id}" is in Jodi's Schoolhouse, so it needs a \`subject\` (its label: "Math")`);
      const core = (/const CORE_SUBJECTS = \[([^\]]*)\]/.exec(read('public/dashboard/index.html')) || [])[1] || '';
      if (!core.includes(`'${m.id}'`)) fail(`public/dashboard/index.html: CORE_SUBJECTS does not list "${m.id}", so its card has no topics`);
      let topics = [];
      try { topics = JSON.parse(read(`public/data/${m.id}.json`)).levels; } catch (e) { fail(`public/data/${m.id}.json: missing or unreadable; "${m.id}" gets its levels' topics from it`); }
      for (const l of m.levels || []) {
        const topic = (topics.find((t) => String(t.n) === l.key) || {}).topic;
        if (!topic) fail(`public/data/${m.id}.json: level ${l.key} has no \`topic\``);
        else if (l.name !== `Level ${l.key}: ${topic}`) fail(`registry '${m.id}': level ${l.key} is named "${l.name}"; a teacher needs what it teaches: "Level ${l.key}: ${topic}" (AA-281)`);
      }
      if (m.url && !m.retired && !m.hidden && !read('public/jsh/index.html').includes(`href="${m.url}"`)) fail(`public/jsh/index.html: Jodi's Schoolhouse has no link to "${m.id}" (${m.url})`);
    } else if (m.subject !== undefined) fail(`registry: "${m.id}" has a \`subject\`, which only a "schoolhouse" row carries`);
  }
  // Every simulation the site lists must be assignable.
  for (const row of simsList) {
    if (!simEntries.some((m) => m.simulationId === row.id)) fail(`registry: simulation "${row.id}" is in public/data/simulations.json but has no type 'sim' registry entry, so Mission Control cannot assign it`);
  }
}

// --- Español stories in the registry (type 'story', 2026-11-27)
// Registered so they are tracked and Mission Control can assign them. ONE list of stories:
// the registry is the tracking source of truth and public/data/espanol.json carries only the
// card text, so the two must name exactly the same stories (ids, urls, names, in either
// direction), and each story's page and Insider's ESPANOL list must agree with the registry.
{
  const storyEntries = REGISTRY.filter((m) => m.type === 'story' && !m.retired);
  const esList = (() => { try { return JSON.parse(read('public/data/espanol.json')).stories || []; } catch (e) { return []; } })();
  const insiderStories = insiderCatalog.ESPANOL;
  if (!insiderStories.length) fail('insider: the registry yields no ESPANOL stories — they cannot be cross-checked');
  for (const m of storyEntries) {
    if (m.stream !== 'espanol') fail(`registry: story "${m.id}" must have stream: "espanol" (got ${JSON.stringify(m.stream)})`);
    if (!(Number(m.stepsTotal) > 0)) fail(`registry: story "${m.id}" needs a numeric \`stepsTotal\``);
    if (!Array.isArray(m.gameNames) || !m.gameNames.includes(m.name)) fail(`registry: story "${m.id}" gameNames must include its name "${m.name}" (the gameName its game_scores record carries)`);
    if ((m.skillTags || []).some((t) => t && t.framework === 'internal')) fail(`registry: story "${m.id}" carries an internal skillTag — stories do no skill routing`);
    const row = esList.find((x) => x.id === m.id);
    if (!row) fail(`registry: story "${m.id}" is not in public/data/espanol.json`);
    else {
      if (row.url !== m.url) fail(`registry: story "${m.id}" url "${m.url}" != espanol.json url "${row.url}"`);
      if (row.name !== m.name) fail(`registry: story "${m.id}" name "${m.name}" != espanol.json name "${row.name}"`);
    }
    const ins = insiderStories.find((x) => x.module === m.id);
    if (!ins) fail(`insider: ESPANOL has no entry for story "${m.id}"`);
    else if (ins.stepsTotal !== Number(m.stepsTotal)) fail(`registry: story "${m.id}" stepsTotal ${m.stepsTotal} != Insider ESPANOL stepsTotal ${ins.stepsTotal}`);
    // `gates` (how many scored Puertas) is what Insider's per-Puerta chart is drawn from.
    try {
      const rep = JSON.parse(read(path.join('public', m.url, 'report.json')));
      if (Number(m.gates) !== (rep.puertas || []).length) fail(`registry: story "${m.id}" gates ${m.gates} != ${(rep.puertas || []).length} puertas in public${m.url}report.json`);
    } catch (e) { fail(`registry: story "${m.id}" has no readable report.json to check \`gates\` against`); }
    if (m.url && fs.existsSync(path.join(root, 'public', m.url, 'index.html'))) {
      // La Habana V2 (AA-267) is a film: its player is player.js, its steps are story.js's chapters and its scored stops
      // are the player's GATE table. Every other story has all three in the page.
      // A course (AA-268) is many short pieces: its own check, below.
      if (m.course) continue;
      const film = fs.existsSync(path.join(root, 'public', m.url, 'player.js')) ? read(path.join('public', m.url, 'player.js')) : '';
      const page = read(path.join('public', m.url, 'index.html')) + film;
      const init = (page.match(/TM\.init\(\{[^}]*\}\)/) || [''])[0];
      const mod = (init.match(/module:\s*'([^']+)'/) || [])[1];
      const st = (init.match(/stream:\s*'([^']+)'/) || [])[1];
      const steps = Number((init.match(/stepsTotal:\s*(\d+)/) || [])[1]);
      if (mod !== m.id) fail(`public${m.url}index.html: Telemetry module "${mod}" != registry story id "${m.id}"`);
      if (st !== 'espanol') fail(`public${m.url}index.html: Telemetry stream "${st}" != "espanol"`);
      if (steps !== Number(m.stepsTotal)) fail(`public${m.url}index.html: Telemetry stepsTotal ${steps} != registry story stepsTotal ${m.stepsTotal}`);
      const dataSteps = film ? [...read(path.join('public', m.url, 'story.js')).matchAll(/^\s*\{ id: 'c\d+', k: /gm)].length : new Set([...page.matchAll(/data-step="(\d+)"/g)].map((x) => x[1])).size;
      if (dataSteps !== Number(m.stepsTotal)) fail(`public${m.url}index.html: has ${dataSteps} ${film ? 'chapters in story.js' : 'distinct data-step sections'}, registry stepsTotal is ${m.stepsTotal}`);
      if (!/<script src="\/js\/story-tracking\.js"><\/script>/.test(page)) fail(`public${m.url}index.html: does not load /js/story-tracking.js, so nothing it does is recorded`);
      // The Español report (Reports > Español) reads each Puerta's prompt, options and right
      // answers from the story's report.json. Every scored Puerta in the page (a section with
      // id="g<n>") needs an entry, with options and at least one right answer per blank.
      const reportPath = path.join('public', m.url, 'report.json');
      const gateNums = film ? [...((/\bGATE=\{([^}]*)\}/.exec(film) || [])[1] || '').matchAll(/:(\d+)/g)].map((x) => Number(x[1])) : [...new Set([...page.matchAll(/<section class="gate[^"]*" id="g(\d+)"/g)].map((x) => Number(x[1])))];
      let report = null;
      try { report = JSON.parse(read(reportPath)); } catch (e) { fail(`${reportPath}: missing or not valid JSON, so Reports > Español has nothing to show for "${m.name}"`); }
      if (report) {
        if (report.story !== m.id) fail(`${reportPath}: story "${report.story}" != registry story id "${m.id}"`);
        for (const n of gateNums) {
          const pu = (report.puertas || []).find((x) => x.n === n);
          if (!pu) { fail(`${reportPath}: no entry for Puerta ${n}, which the story scores`); continue; }
          if (!pu.label || !pu.prompt) fail(`${reportPath}: Puerta ${n} needs a grammar \`label\` and the Spanish \`prompt\``);
          if (!Array.isArray(pu.blanks) || !pu.blanks.length) { fail(`${reportPath}: Puerta ${n} has no blanks`); continue; }
          pu.blanks.forEach((b, i) => {
            const keys = (b.options || []).map((o) => o.k);
            if (keys.length < 2) fail(`${reportPath}: Puerta ${n} blank ${i + 1} needs at least two options`);
            if (!Array.isArray(b.right) || !b.right.length || b.right.some((k) => !keys.includes(k))) fail(`${reportPath}: Puerta ${n} blank ${i + 1} \`right\` must name one or more of its options`);
            if (pu.blanks.length > 1 && (b.key == null || !b.sentence)) fail(`${reportPath}: Puerta ${n} has several blanks, so each needs a \`key\` and its \`sentence\``);
          });
        }
        for (const pu of report.puertas || []) if (!gateNums.includes(pu.n)) fail(`${reportPath}: has Puerta ${pu.n}, which the story page does not`);
        // The story must send each blank's pick, or a replay would overwrite the first try.
        if ((report.puertas || []).some((x) => x.blanks && x.blanks.length > 1) && !/picks:/.test(page)) fail(`public${m.url}index.html: a Puerta has several blanks but its choice event carries no \`picks\``);
      }
    }
  }
  // AN ESPAÑOL COURSE (AA-268): a story row with `course`. Its steps are the stops of its path, its telemetry call is in
  // js/site.js, and report.json is made from the course's own words (scripts/build-espanol-course.mjs, held by its test).
  for (const m of storyEntries.filter((x) => x.course)) {
    const dir = path.join('public', m.url), page = read(path.join(dir, 'index.html')), site = read(path.join(dir, 'js/site.js'));
    const stops = Number((site.match(/STOPS = (\d+)/) || [])[1]), id = (site.match(/\bID = '([^']+)'/) || [])[1], name = (site.match(/\bNAME = '([^']+)'/) || [])[1];
    if (id !== m.id || name !== m.name) fail(`${dir}js/site.js: ID and NAME ("${id}", "${name}") must be registry course "${m.id}", "${m.name}"`);
    if (!/TM\.init\(\{ module: ID, stream: 'espanol', stepsTotal: STOPS \}\)/.test(site)) fail(`${dir}js/site.js: must call TM.init with its ID, stream 'espanol' and STOPS`);
    if (!/<script src="\/js\/story-tracking\.js"><\/script>/.test(page)) fail(`${dir}index.html: does not load /js/story-tracking.js, so nothing it does is recorded`);
    const rep = JSON.parse(read(path.join(dir, 'report.json')));
    const n = (rep.weeks || []).reduce((a, w) => a + w.stops.length, 0);
    if (rep.story !== m.id) fail(`${dir}report.json: story "${rep.story}" != registry id "${m.id}"`);
    if (n !== Number(m.stepsTotal) || stops !== Number(m.stepsTotal)) fail(`${dir}: ${n} stops in report.json, ${stops} in js/site.js, registry stepsTotal is ${m.stepsTotal}`);
    if ((rep.weeks || []).length !== m.course.weeks) fail(`registry: course "${m.id}" says ${m.course.weeks} weeks, its report.json has ${(rep.weeks || []).length}`);
    const names = (rep.weeks || []).map((w) => w.t);
    if (JSON.stringify(m.course.weekNames) !== JSON.stringify(names)) fail(`registry: course "${m.id}" course.weekNames must be its weeks' own names: ${names.join(', ')}`);
    // teacher (AA-268): what its dashboard card and pop-up say to a teacher. `checked` is exactly what its checkpoint can show;
    // `practiced` is said on the pop-up and /for-teachers/standards/ only, so it may not name a checked one.
    const tt = m.teacher || {}, tw = `registry: course "${m.id}" teacher`, keys = ['objective', 'grades', 'card', 'checked', 'practiced', 'source'];
    for (const k of keys) if (!tt[k] || !tt[k].length) fail(`${tw}.${k} is missing`);
    for (const k of Object.keys(tt)) if (![...keys, 'phrases', 'workbooks'].includes(k)) fail(`${tw} has unknown key "${k}" (allowed: ${keys.join(', ')}, phrases, workbooks)`);
    // `phrases` (optional): the unit's "Say it in Spanish" page for teachers, opened by the pop-up's button.
    if (tt.phrases && !fs.existsSync(path.join(root, 'public', tt.phrases))) fail(`${tw}.phrases: public${tt.phrases} does not exist`);
    const catalog = JSON.parse(read('public/data/skills.json')).skills, taught = [...new Set((rep.checks || []).flatMap((c) => (catalog[c.skill] || {}).standards || []))];
    for (const x of [...(tt.checked || []), ...(tt.practiced || [])]) if (!/^ACTFL \S/.test(x.code || '') || !String(x.how || '').trim()) fail(`${tw}: each standard needs a code ("ACTFL …", the name only) and how`);
    for (const x of tt.checked || []) if (!taught.includes(x.code)) fail(`${tw}.checked names "${x.code}", which no checkpoint question's skill carries`);
    for (const x of tt.practiced || []) if ((tt.checked || []).some((y) => y.code === x.code)) fail(`${tw}: "${x.code}" is both checked and practiced`);
    // `workbooks` (optional): free ones, one for each week. A unit without them leaves the key out, and the pop-up has no Print row.
    if ('workbooks' in tt && (tt.workbooks || []).length !== m.course.weeks) fail(`${tw}.workbooks: one PDF for each of its ${m.course.weeks} weeks`);
    for (const w of tt.workbooks || []) if (!fs.existsSync(path.join(root, 'public', w))) fail(`${tw}.workbooks: public${w} does not exist`);
    // Only the checkpoint is evidence: every question tagged with its own Can-Do's skill, and nothing else tagged.
    const want = new Map((rep.checks || []).map((c) => [`cp:${c.id}`, c.skill]));
    for (const [k, skill] of want) if (!m.items || !m.items[k] || m.items[k].skills.join() !== skill) fail(`registry: course "${m.id}" \`items\` "${k}" must name the skill of its Can-Do, ${skill}`);
    for (const k of Object.keys(m.items || {})) if (!want.has(k)) fail(`registry: course "${m.id}" \`items\` names "${k}", which is not a checkpoint question (nothing else is evidence)`);
  }
  for (const row of esList) {
    if (!storyEntries.some((m) => m.id === row.id)) fail(`registry: story "${row.id}" is in public/data/espanol.json but has no type 'story' registry entry, so it is not tracked or assignable`);
  }
}

// --- THE SKILL CATALOG (AA-130, SK1, 2026-12-19) ---------------------------------------
// One file, public/data/skills.json, names every skill any item can measure (docs/skills.md).
// Registry rows map their items to skills (`items`); events carry only the item; reports join
// at read time. Here:
//   - every skill has a good id (<domain>.<area>.<skill>[.<detail>]), a name, a studentName, a
//     canDo, a `standards` list, and a `reteach` that is one of its own items (null only when no
//     item names it yet);
//   - public/data/skills-es.json is exactly the es.* skills (scripts/sync-skills-es.js);
//   - a LAB's `items` are keyed by a 0-based step index inside 0…stepsTotal-1, every counted step
//     names at least one skill, and every skill is in the catalog.
// (A series nivel's `items` are checked in the SERIES section below.)
let SKILL_CATALOG = {};
const STANDARD_CODE = [
  /^ISTE 1\.[1-7]\.[a-d]$/,
  /^CSTA (MS|HS|[0-9K]+)-[A-Z]{3}-[A-Z]{2}-\d+$/,
  /^CCSS W\.[6-8]\.8$/,
  /^CASEL (Self-Awareness|Self-Management|Social Awareness|Relationship Skills|Responsible Decision-Making)$/,
  /^PFE (Saving|Investing|Managing Credit) 8-\d+$/,
  /^NGSS (MS|HS|[K1-5])-[A-Z]{2,3}\d-\d$/,
  /^ACTFL (Interpretive|Interpersonal|Presentational) Communication$/,
];
{
  const FILE = 'public/data/skills.json';
  try { SKILL_CATALOG = JSON.parse(read(FILE)).skills || {}; } catch (e) { fail(`${FILE}: missing or not valid JSON`); }
  const SK = SKILL_CATALOG;
  // Where each skill is measured: registry row id -> items key -> skills.
  const usedAt = {};
  for (const m of REGISTRY) {
    if (!m.items || typeof m.items !== 'object' || m.retired) continue;
    for (const [key, it] of Object.entries(m.items)) for (const k of (it && it.skills) || []) (usedAt[k] = usedAt[k] || []).push({ module: m.id, step: m.series || !/^\d+$/.test(key) ? key : Number(key) });
  }
  for (const [id, sk] of Object.entries(SK)) {
    if (!/^[a-z]+\.[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(id)) fail(`${FILE}: skill id "${id}" must be <domain>.<area>.<skill>[.<detail>] (lowercase)`);
    if (!sk || !String(sk.name || '').trim()) fail(`${FILE}: "${id}" needs a plain teacher-facing \`name\``);
    if (!sk || !String(sk.canDo || '').trim()) fail(`${FILE}: "${id}" has no \`canDo\` (the "I can…" line a teacher reads on its row)`);
    // AA-118 (ES1b): the student-facing name (an Estampa's "You'll practice" list).
    if (!sk || !String(sk.studentName || '').trim()) fail(`${FILE}: "${id}" needs a short, student-facing \`studentName\``);
    if (!sk || !Array.isArray(sk.standards) || sk.standards.some((c) => typeof c !== 'string' || !c.trim())) fail(`${FILE}: "${id}" needs \`standards\`, a list of codes`);
    // AA-159 (Curriculum & Learning Science, checked against each framework's own documents, see
    // `_standardsSources`): a skill has at least one code, and every code is in a current shape.
    // Old 2016-style ISTE codes ("ISTE 2b") fail on purpose.
    else {
      if (!sk.standards.length) fail(`${FILE}: "${id}" has empty \`standards\`; every skill needs at least one code`);
      for (const c of sk.standards) if (!STANDARD_CODE.some((re) => re.test(c))) fail(`${FILE}: "${id}" standard "${c}" is not a current code (ISTE 1.x.y, CSTA MS-XXX-XX-n, CCSS W.6-8.8, one of the five CASEL competencies, ACTFL Interpretive/Interpersonal/Presentational Communication)`);
    }
    // AA-142: a skill shown to teachers as class totals only (sel.self.trusted-adult). Which
    // skills must carry it (every skill a module-data classOnly step feeds) is held by
    // tests/mission-control.test.mjs, which can read module-data.js.
    if (sk && sk.classTotalsOnly !== undefined && sk.classTotalsOnly !== true) fail(`${FILE}: "${id}" \`classTotalsOnly\` is true or left out, got ${JSON.stringify(sk.classTotalsOnly)}`);
    const at = usedAt[id] || [];
    const r = sk && sk.reteach;
    if (r === null || r === undefined) { if (at.length) fail(`${FILE}: "${id}" needs \`reteach\` { module, step }, the item that teaches it best (default: its first item, ${JSON.stringify(at[0])})`); }
    else if (!at.some((x) => x.module === r.module && x.step === r.step)) fail(`${FILE}: "${id}" reteach ${JSON.stringify(r)} is not one of the items that name it (${at.map((x) => `${x.module}:${x.step}`).join(', ') || 'none'})`);
  }
  try {
    const { want, TO } = require('./sync-skills-es.js');
    if (read(TO) !== want()) fail(`${TO}: out of date with ${FILE} (it is a copy of the es.* skills). Run \`node scripts/sync-skills-es.js\` and commit the result.`);
  } catch (e) { fail(`public/data/skills-es.json: ${e.message}`); }
  // AA-144 (SK4): a GAME's `items` are keyed by round (cat:<category> / scn:<scenario id>) and a
  // VIDEO's by check stop (stop:<id>), since a game's step index names a different scenario every
  // play (docs/skills.md, "Games and videos"). Every key must name something that exists: a
  // category or scenario in the game's own bank, a ¿Ser o estar? item, a `check` stop of the
  // video's watch.json. Pattern Lab is never tagged (board ethics rule on efficacy).
  const ROUND = /^(cat|scn|stop):[a-z0-9][a-z0-9_.-]*$/i;
  const catKey = (c) => String(c).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const bankOf = (src) => {
    const i = src.indexOf('const scenarios = [');
    if (i < 0) return null;
    let k = src.indexOf('[', i), d = 0, q = null;
    const j = k;
    for (; k < src.length; k++) {
      const c = src[k];
      if (q) { if (c === '\\') { k++; continue; } if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if (c === '[') d++; else if (c === ']' && !--d) break;
    }
    const body = src.slice(j, k + 1);
    return { cats: new Set([...body.matchAll(/\bcategory:\s*["']([^"']+)["']/g)].map((x) => catKey(x[1]))), ids: new Set([...body.matchAll(/\bid:\s*["']([^"']+)["']/g)].map((x) => x[1])) };
  };
  const roundTargets = (m) => {
    if (m.id === 'take-the-bait') return { cats: new Set(['real-or-bait']), ids: new Set(), stops: new Set() };
    if (m.id === 'ser-o-estar') return { cats: new Set(), ids: new Set(JSON.parse(read('public/espanol/ser-o-estar/items.json')).map((x) => x.id)), stops: new Set() };
    if (m.type === 'video') {
      const w = JSON.parse(read(path.join('public', m.url, 'watch.json')));
      return { cats: new Set(), ids: new Set(), stops: new Set((w.stops || []).filter((x) => x.kind === 'check').map((x) => x.id)) };
    }
    const b = bankOf(read(path.join('public', m.url, 'index.html')));
    return b ? { ...b, stops: new Set() } : null;
  };
  const pl = REGISTRY.find((x) => x.id === 'pattern-lab');
  if (pl && pl.items) fail('public/data/modules-registry.json row "pattern-lab": has `items`. Pattern Lab is Practices and never tagged: a skill score from adaptive aptitude-style items would read as a test-prep claim (board ethics rule, AA-144)');
  for (const m of REGISTRY.filter((x) => x.items && (x.type === 'game' || x.type === 'video') && !x.retired)) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    let t = null;
    try { t = roundTargets(m); } catch (e) { fail(`${where}: cannot read what its \`items\` keys name (${e.message})`); continue; }
    if (!t) { fail(`${where}: has \`items\` but no scenario bank (\`const scenarios = [\`) to check them against`); continue; }
    for (const [key, it] of Object.entries(m.items)) {
      const kind = key.slice(0, key.indexOf(':')), id = key.slice(key.indexOf(':') + 1);
      if (!ROUND.test(key)) fail(`${where}: \`items\` key "${key}" must be cat:<category> or scn:<scenario id> for a game, stop:<id> for a video`);
      else if (m.type === 'video' ? kind !== 'stop' : kind === 'stop') fail(`${where}: \`items\` key "${key}": a ${m.type === 'video' ? "video's items are its check stops (stop:<id>)" : "game's items are rounds (cat: or scn:), not stops"}`);
      else if (kind === 'cat' && !t.cats.has(id)) fail(`${where}: \`items\` names category "${id}", which no scenario in its bank has (${[...t.cats].join(', ') || 'none'})`);
      else if (kind === 'scn' && !t.ids.has(id)) fail(`${where}: \`items\` names scenario "${id}", which is not in its bank`);
      else if (kind === 'stop' && !t.stops.has(id)) fail(`${where}: \`items\` names stop "${id}", which is not a \`check\` stop in its watch.json (opinion stops are never evidence)`);
      if (!it || !Array.isArray(it.skills) || !it.skills.length) { fail(`${where}: \`items\` "${key}" names no skills`); continue; }
      for (const k of it.skills) if (!SK[k]) fail(`${where}: "${key}" names skill "${k}", which is not in ${FILE}`);
    }
  }
  // AA-145 (SK5): a HISTORIA's `items` (a story row with no series) are keyed by what its answers
  // already carry (docs/skills.md, "Historias"): puerta:<n>, a scored Puerta in its report.json;
  // part:<chapter>.<question slug>, a graded stop (choose or pick) of El amanecer's script.js;
  // emb:<slot> / adu:<slot>, a slot of its checks.json (slot i is s<i+1>). Each must exist.
  const qSlug = (q) => String(q).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');   // derive.js questionSlug
  const STORY = /^(puerta|part|emb|adu):[a-z0-9][a-z0-9_.-]*$/;
  for (const m of REGISTRY.filter((x) => x.items && x.type === 'story' && !x.series && !x.course && !x.retired)) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    const dir = path.join('public', m.url || '');
    const rep = fs.existsSync(path.join(root, dir, 'report.json')) ? JSON.parse(read(path.join(dir, 'report.json'))) : { puertas: [] };
    const puertas = new Set((rep.puertas || []).map((p) => `puerta:${p.n}`));
    // A new version of a story (AA-267): report.json keeps the first one whole under `older`. A Puerta only it had stays
    // in `items` as `retired: true`, for good, so the answers already saved under that id still read right.
    const now = new Set(puertas);
    for (const p of (rep.older && rep.older.puertas) || []) {
      const k = `puerta:${p.n}`; puertas.add(k);
      if (!now.has(k) && !(m.items[k] && m.items[k].retired === true)) fail(`${where}: "${k}" is in the first version only (${dir}report.json \`older\`), so its \`items\` entry must stay, with \`retired: true\``);
    }
    for (const [k, it] of Object.entries(m.items)) if (it && it.retired && (now.has(k) || !rep.older)) fail(`${where}: "${k}" is \`retired\` but the story still scores it`);
    if ((Number(m.storyVersion) || 0) !== (rep.older ? Number(rep.v) : 0)) fail(`${where}: \`storyVersion\` must be the \`v\` of a report.json that has \`older\`, and absent without one`);
    const chk = fs.existsSync(path.join(root, dir, 'checks.json')) ? JSON.parse(read(path.join(dir, 'checks.json'))) : null;
    const slots = new Set();
    if (chk) (chk.slots || []).forEach((sl, i) => {
      if (String(sl.k).toLowerCase() !== `s${i + 1}`) fail(`${dir}checks.json: slot ${i + 1} is "${sl.k}"; the skills join reads slot i as s<i+1>`);
      slots.add(`emb:s${i + 1}`); slots.add(`adu:s${i + 1}`);
    });
    // The slots a first version asked (checks.json `older`) stay tagged, and only as `retired`: derive.js storyCheckRounds
    // reads version 1's answers for them, never the new story's (AA-287).
    if (chk && chk.older) {
      (chk.older.slots || []).forEach((sl, i) => { slots.add(`emb:s${i + 1}`); slots.add(`adu:s${i + 1}`); });
      for (const [k, it] of Object.entries(m.items)) if (/^(emb|adu):/.test(k) && !(it && it.retired === true)) fail(`${where}: "${k}" must be \`retired: true\`: slots are only read from a story's first version`);
    }
    const firstGates = ((rep.older && rep.older.puertas) || []).length;
    if (firstGates && (Number(m.firstGates) || 4) !== firstGates) fail(`${where}: \`firstGates\` must be ${firstGates}, the Puertas in ${dir}report.json \`older\``);
    const parts = new Set();
    const scriptFile = path.join(dir, 'script.js');
    if (fs.existsSync(path.join(root, scriptFile))) {
      const src = read(scriptFile);
      const chapters = [...src.matchAll(/\bid:'(c\d+)'/g)].map((x) => ({ id: x[1], at: x.index }));
      for (const x of src.matchAll(/type:'(choose|pick)',q:'([^']+)'/g)) {
        const ch = chapters.filter((c) => c.at < x.index).pop();
        if (ch) parts.add(`part:${ch.id}.${qSlug(x[2])}`);
      }
    }
    for (const [key, it] of Object.entries(m.items)) {
      if (!STORY.test(key)) fail(`${where}: \`items\` key "${key}" must be puerta:<n>, part:<chapter>.<question>, emb:<slot> or adu:<slot> (a historia, AA-145)`);
      else if (key.startsWith('puerta:') && !puertas.has(key)) fail(`${where}: \`items\` names "${key}", which is not a scored Puerta in ${dir}report.json`);
      else if (key.startsWith('part:') && !parts.has(key)) fail(`${where}: \`items\` names "${key}", which is not a graded (choose or pick) stop in ${scriptFile} (chapter id, then the question slugged)`);
      else if (/^(emb|adu):/.test(key) && !slots.has(key)) fail(`${where}: \`items\` names "${key}", which is not a slot of ${dir}checks.json`);
      if (!it || !Array.isArray(it.skills) || !it.skills.length) { fail(`${where}: \`items\` "${key}" names no skills`); continue; }
      for (const k of it.skills) if (!SK[k]) fail(`${where}: "${key}" names skill "${k}", which is not in ${FILE}`);
    }
    // Every graded item is tagged: each Puerta and each graded stop (AA-145 "every graded Puerta and
    // pause question"), so a new Puerta or stop can't ship untagged.
    for (const k of [...puertas, ...parts]) if (!m.items[k]) fail(`${where}: graded item "${k}" has no skills in \`items\` (tag it, docs/skills.md "Historias")`);
  }
  for (const m of REGISTRY.filter((x) => x.items && !x.series && !x.retired && x.type !== 'game' && x.type !== 'video' && x.type !== 'story' && x.type !== 'sim')) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    if (typeof m.items !== 'object' || Array.isArray(m.items)) { fail(`${where}: \`items\` must map a step index to { skills }`); continue; }
    if (m.type !== 'lab' && m.type !== 'challenge') fail(`${where}: only a lab, a Challenge, a game, a video or a series nivel may have \`items\` (got type "${m.type}")`);
    for (const [key, it] of Object.entries(m.items)) {
      const step = Number(key);
      if (!/^\d+$/.test(key) || step > Number(m.stepsTotal) - 1) fail(`${where}: \`items\` names step "${key}", outside 0…${Number(m.stepsTotal) - 1} (0-based, as in MODULE_DATA)`);
      if (!it || !Array.isArray(it.skills) || !it.skills.length) { fail(`${where}: counted step ${key} names no skills`); continue; }
      for (const k of it.skills) if (!SK[k]) fail(`${where}: step ${key} names skill "${k}", which is not in ${FILE}`);
    }
  }
  // AA-155 (JL2): a sim's `items` map its graded moments to { skill, level } (level 1-3, the
  // approved skill levels; check-3 may add level1Skill, what Level 1 players are asked instead).
  // Jolene's Lemonade: day-1…day-6 (sim_predict item), check-1…check-3 (sim_check item) and
  // stand-<dial> (sim_score's dials map: stand-taste is the lemons dial). The rwr.* skills are not
  // in the catalog yet (sims are parked in the skills join, docs/skills.md), so the id is checked
  // for shape only, and every key must be an item the page can send.
  for (const m of REGISTRY.filter((x) => x.items && x.type === 'sim' && !x.retired)) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    const LAB_ITEM = /^l[1-9]-(start|plan|finish|know|call|change)$/;   // a Skills Lab (AA-166): { skills: [catalog ids], level }
    const SIM_ITEM = /^(day-[1-9]|check-[1-9]|stand-(price|taste|sugar|juicer))$/;
    const SKILL_ID = /^[a-z]+(\.[a-z0-9-]+)+$/;
    let page = '';
    try { page = read(path.join('public', m.url || '', 'index.html')); } catch (e) { fail(`${where}: no page at ${m.url}`); }
    if (typeof m.items !== 'object' || Array.isArray(m.items)) { fail(`${where}: a sim's \`items\` must map an item id to { skill, level }`); continue; }
    for (const [key, it] of Object.entries(m.items)) {
      // Your Move (AA-262): l<level>-<item>, each with the words a teacher's report uses. Its page sends every one.
      if (m.shelf === 'your-move') {
        const where2 = `${where}: Your Move item "${key}"`;
        if (!/^l[1-5]-[a-z]+$/.test(key)) fail(`${where2} must be l<level>-<item>`);
        if (!it || !Array.isArray(it.skills) || !it.skills.length) { fail(`${where2} names no skills`); continue; }
        for (const k of it.skills) if (!SK[k]) fail(`${where2} names skill "${k}", which is not in ${FILE}`);
        if (it.level !== Number(key[1])) fail(`${where2} needs level ${key[1]} (got ${JSON.stringify(it.level)})`);
        if (!it.label) fail(`${where2} needs a \`label\``);
        if (it.teach !== undefined && !/^Level [1-5], Round [1-4]$/.test(it.teach)) fail(`${where2} \`teach\` must read "Level n, Round n"`);
        if (!read(path.join('public', m.url, 'game.js')).includes(`'${key}'`)) fail(`${where2} is not one the page sends`);
        continue;
      }
      if (m.shelf) {
        if (!LAB_ITEM.test(key)) fail(`${where}: Skills Lab item "${key}" must be l<level>- and a move the page teaches (start, plan, finish; know, call, change)`);
        if (!it || !Array.isArray(it.skills) || !it.skills.length) { fail(`${where}: Skills Lab item "${key}" names no skills`); continue; }
        for (const k of it.skills) if (!SK[k]) fail(`${where}: Skills Lab item "${key}" names skill "${k}", which is not in ${FILE}`);
        if (it.level !== Number(key[1])) fail(`${where}: Skills Lab item "${key}" needs level ${key[1]} (got ${JSON.stringify(it.level)})`);
        continue;
      }
      // AA-216: a sim whose items name catalog skills, as a Skills Lab's do. Its page sends each one as sim_check.
      // The Snowball's three (AA-291), Reasons for the Seasons' three (AA-292) and Wolves & Deer's two (AA-293): each shell.js COUNTS list, held by its test.
      if (['grow-curve', 'early-or-more-30', 'debt-payment', 'closest', 'singapore', 'buenos-aires', 'no-wolves', 'isle-royale'].includes(key) || /^mon-[a-z]+$/.test(key) || /^\d:[a-z]+$/.test(key) || /^l\d-[a-z]+$/.test(key)) {
        if (!it || !Array.isArray(it.skills) || !it.skills.length) { fail(`${where}: sim item "${key}" names no skills`); continue; }
        for (const k of it.skills) if (!SK[k]) fail(`${where}: sim item "${key}" names skill "${k}", which is not in ${FILE}`);
        if (!it.label) fail(`${where}: sim item "${key}" needs a \`label\`, its words in a teacher's report`);
        // <level>:<skill> (The Whole Computer, AA-220): the page builds it from its levels, held by tests/the-whole-computer.test.mjs.
        // l<level>-<question> (Talking Through Conflict, AA-255): its COUNTS list, held by tests/talking-through-conflict.test.mjs.
        if (key.startsWith('mon-') && page && !page.includes(key)) fail(`${where}: sim item "${key}" is not a check the page sends`);
        continue;
      }
      if (!SIM_ITEM.test(key)) fail(`${where}: sim item "${key}" must be day-<n>, check-<n> or stand-<dial>`);
      if (!it || !SKILL_ID.test(String(it.skill))) fail(`${where}: sim item "${key}" needs a skill id (got ${JSON.stringify(it && it.skill)})`);
      if (!it || !Number.isInteger(it.level) || it.level < 1 || it.level > 3) fail(`${where}: sim item "${key}" needs level 1, 2 or 3 (got ${JSON.stringify(it && it.level)})`);
      if (it && it.level1Skill !== undefined && !SKILL_ID.test(String(it.level1Skill))) fail(`${where}: sim item "${key}" level1Skill is not a skill id`);
      for (const k of [it && it.skill, it && it.level1Skill].filter(Boolean)) if (page && !page.includes(`'${k}'`) && !page.includes(`"${k}"`)) fail(`${where}: sim item "${key}" names skill "${k}", which the page never mentions`);
      const n = key.split('-')[1];
      if (page && key.startsWith('check-') && !page.includes(`item:'${key}'`)) fail(`${where}: sim item "${key}" is not a check the page sends`);
      if (page && key.startsWith('day-') && !(Number(n) <= (page.match(/\{key:'[a-z]+',/g) || []).length)) fail(`${where}: sim item "${key}" is past the page's last day`);
    }
  }
  // AA-143 (SK3): a lab that records no graded answer per Case yet (the Real World Ready and Room
  // to Think labs) is marked skillRole "practices" with the catalog skills it practises, so a later
  // growth view knows it is not evidence. Such a row has no `items`: it cannot prove anything.
  const ROLES = ['practices', 'introduces'];
  for (const m of REGISTRY.filter((x) => (x.skillRole !== undefined || x.practicesSkills !== undefined) && !x.retired)) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    if (!ROLES.includes(m.skillRole)) fail(`${where}: \`skillRole\` must be one of ${ROLES.join(', ')} (got ${JSON.stringify(m.skillRole)})`);
    if (m.items) fail(`${where}: has \`skillRole\` "${m.skillRole}" and \`items\`. A row with items proves skills; drop skillRole once its Cases are tagged`);
    if (m.type !== 'lab') fail(`${where}: only a lab carries \`skillRole\` today (got type "${m.type}")`);
    const ps = m.practicesSkills;
    if (!Array.isArray(ps) || !ps.length) fail(`${where}: \`skillRole\` needs \`practicesSkills\`, the catalog skills it practises`);
    else for (const k of ps) if (!SK[k]) fail(`${where}: \`practicesSkills\` names "${k}", which is not in ${FILE}`);
  }
}

// ---- classFormat and liveStops (AA-188, TL1, 2026-12-23) ----------------------------------------
// How a class uses each lesson today, on EVERY row: solo | present | live. A 'live' row also lists the
// stops the class votes on (docs/live-kit.md); tests/live-core.test.mjs holds them equal to the page.
{
  const reg = JSON.parse(read('public/data/modules-registry.json'));
  const catalog = new Set(Object.keys(JSON.parse(read('public/data/skills.json')).skills));
  for (const m of reg.modules) {
    const where = `modules-registry.json "${m.id}"`;
    if (!['solo', 'present', 'live'].includes(m.classFormat)) { fail(`${where}: needs a \`classFormat\`: 'solo', 'present' or 'live' (how a class uses it today)`); continue; }
    if (m.classFormat !== 'live') { if (m.liveStops !== undefined || m.liveStopsFrom !== undefined) fail(`${where}: has \`liveStops\` but its classFormat is '${m.classFormat}'. Only a 'live' lesson lists them`); continue; }
    // A series (AA-282): too many stops for a row, so `liveStopsFrom` names a generated file, { lessons: [{ id, name, stops }] }.
    // Each lesson is one class, held to the same rules; its id is the live record's `group`.
    const series = [];
    if (m.liveStopsFrom !== undefined) {
      let file = null;
      if (m.liveStops !== undefined) fail(`${where}: has both \`liveStops\` and \`liveStopsFrom\`. Keep one`);
      try { file = /^\/data\/[a-z0-9-]+\.json$/.test(m.liveStopsFrom) ? JSON.parse(read(`public${m.liveStopsFrom}`)) : null; } catch (e) { file = null; }
      if (!file || !Array.isArray(file.lessons) || !file.lessons.length) { fail(`${where}: \`liveStopsFrom\` "${m.liveStopsFrom}" is not a file in public/data with its \`lessons\``); continue; }
      const ids = new Set();
      file.lessons.forEach((l) => {
        if (!/^[a-z0-9-]{1,20}$/.test(l.id || '') || ids.has(l.id) || !String(l.name || '').trim()) fail(`${where}: ${m.liveStopsFrom} "${l.id}" needs its own short \`id\` and a \`name\``);
        ids.add(l.id); series.push([`${where}: ${m.liveStopsFrom} "${l.id}"`, l.stops]);
      });
    } else series.push([where, m.liveStops]);
    const seen = new Set();
    for (const [where, stops] of series) {
    if (!Array.isArray(stops) || !stops.length || stops.length > 12) { fail(`${where}: classFormat 'live' needs \`liveStops\`, 1 to 12 stops the class votes on (docs/live-kit.md)`); continue; }
    stops.forEach((s, k) => {
      const at = `${where}: liveStops[${k}]`;
      if (!s || typeof s.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(s.id) || seen.has(s.id)) fail(`${at} needs its own \`id\` (lowercase letters, numbers and hyphens)`);
      else seen.add(s.id);
      if (!s || typeof s.title !== 'string' || !s.title.trim()) fail(`${at} needs a \`title\`, the words the class report shows`);
      if (!s || !Array.isArray(s.choices) || s.choices.length < 2 || s.choices.length > 6 || new Set(s.choices).size !== s.choices.length) fail(`${at} needs 2 to 6 different \`choices\` (option ids)`);
      // A vote with no right answer (AA-255) says so with `answer: null`, and gives the report every choice's words.
      else if (s.answer === null) { if (!s.words || Object.keys(s.words).join() !== s.choices.join() || Object.values(s.words).some((w) => !String(w || '').trim())) fail(`${at}: a stop with no right answer (\`answer\`: null) needs \`words\`, one for each of its choices in order`); }
      else if (!s.choices.includes(s.answer)) fail(`${at}: its \`answer\` "${s.answer}" is not one of its choices`);
      if (!s || !(s.skill === null || catalog.has(s.skill))) fail(`${at} needs a \`skill\`: an id from skills.json, or null when the lesson has none`);
    });
    }
  }
}


// --- CLASSROOM POST COPY (AA-149, GC2, 2026-12-20) ------------------------------------------
// Every module a teacher can share (a url, not retired, not hidden: the dashboard catalog's own
// rule) carries `shareCopy: { what, lookFor, shareQuestion, reviewedFor[, skills] }`, its Google
// Classroom post (docs/share-copy-standard.md; composed by /js/gc-share.js shareBody()). FAILS on
// a missing or empty field, on words the student lines never use ("free", "no account"), and on a
// `skills` pick that isn't one of the row's own tags (the "By the end" lines are the tags' canDo,
// never retyped). WARNS, without failing, when the page folder's content hash moved since
// `reviewedFor` (scripts/lib/share-copy.js): the module changed, so someone re-reads its post,
// then runs `node scripts/share-copy.js --stamp <id>`. In GitHub Actions each warning is also a
// ::warning annotation titled "Steward note" (shown on the PR) and a line in the job summary.
// Length and reading level are tests/share-copy.test.mjs's (they need shareBody, an ES module).
{
  const { contentHash, isShareable, HASH_RE } = require('./lib/share-copy.js');
  const FIELDS = ['what', 'lookFor', 'shareQuestion'];
  const BANNED = /\bfree\b|\bno account\b/i;
  const stale = [];
  for (const m of REGISTRY) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    const sc = m.shareCopy;
    if (!isShareable(m)) continue;
    if (!sc || typeof sc !== 'object') { fail(`${where}: has no \`shareCopy\`, its Google Classroom post (docs/share-copy-standard.md). Write { what, lookFor, shareQuestion } and stamp it with \`node scripts/share-copy.js --stamp ${m.id}\``); continue; }
    for (const f of FIELDS) {
      const v = sc[f];
      if (typeof v !== 'string' || !v.trim()) fail(`${where}: \`shareCopy.${f}\` is missing or empty`);
      else if (BANNED.test(v)) fail(`${where}: \`shareCopy.${f}\` says "free" or "no account". The student lines never do (docs/share-copy-standard.md)`);
    }
    if (typeof sc.shareQuestion === 'string' && !/\?\s*$|\.\s*$/.test(sc.shareQuestion.trim())) fail(`${where}: \`shareCopy.shareQuestion\` should end with "?" (or "." for a "Say it in Spanish." prompt)`);
    if (sc.skills !== undefined) {
      const tags = new Set([...Object.values(m.items || {}).flatMap((it) => (it && !it.retired && it.skills) || []), ...(m.practicesSkills || [])]);
      if (!Array.isArray(sc.skills) || !sc.skills.length || sc.skills.length > 3) fail(`${where}: \`shareCopy.skills\` must list 1 to 3 skill ids`);
      else for (const k of sc.skills) if (!tags.has(k)) fail(`${where}: \`shareCopy.skills\` names "${k}", which is not one of this row's own skill tags`);
    }
    const known = new Set([...FIELDS, 'reviewedFor', 'skills']);
    for (const k of Object.keys(sc)) if (!known.has(k)) fail(`${where}: \`shareCopy\` has an unknown field "${k}"`);
    if (typeof sc.reviewedFor !== 'string' || !HASH_RE.test(sc.reviewedFor)) { fail(`${where}: \`shareCopy.reviewedFor\` must be a content hash like "sha256:0123456789ab" (run \`node scripts/share-copy.js --stamp ${m.id}\`)`); continue; }
    const now = contentHash(root, m);
    if (now && now !== sc.reviewedFor) stale.push({ m, now });
  }
  for (const { m, now } of stale) {
    const msg = `${m.id} (${m.name}): its page public${m.url} changed since its Classroom post was written (${m.shareCopy.reviewedFor} -> ${now}). Re-read shareCopy against the new page, then \`node scripts/share-copy.js --stamp ${m.id}\`.`;
    warn(`shareCopy: ${msg}`);
    if (process.env.GITHUB_ACTIONS === 'true') {
      console.log(`::warning title=Steward note (Classroom post)::${msg.replace(/\n/g, ' ')}`);
      if (process.env.GITHUB_STEP_SUMMARY) { try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- **Steward note:** ${msg}\n`); } catch (e) { /* summary is a courtesy */ } }
    }
  }
}

// --- VIDEOS (type 'video', Watch + Answer, AA-129, WA1, 2026-12-19) --------------------------
// A video is a registry row with `series: { id, name, episode }` and a url /videos/<series>/<slug>/.
// The folder holds the generated index.html (scripts/build-videos.js), watch.json (schema 1,
// docs/videos.md), the mp4, the captions and the poster. watch.json is checked by the same rules the
// page runs on (WatchCore.validateWatch in /js/watch-core.js): every stop inside the video, option
// ids unique per stop, answers only on checks and only from the stop's options, choose ≤ options,
// and every media file present. Students never type: a stop is tap-to-choose, so there is no text
// field to check for.
{
  const WC = require(path.join(root, 'public/js/watch-core.js'));
  const videos = REGISTRY.filter((m) => m.type === 'video' && !m.retired);
  const insiderVideos = insiderCatalog.VIDEOS || [];
  const wa = read('public/js/watch-answer.js');
  if (!/stream:\s*'video'/.test(wa)) fail("public/js/watch-answer.js: Telemetry.init must pass stream: 'video' (every video reports on the video stream)");
  const steps = Number((wa.match(/const STEPS = (\d+);/) || [])[1]);
  for (const m of videos) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    const s = m.series || {};
    if (!/^[a-z0-9-]+$/.test(String(s.id)) || typeof s.name !== 'string' || !s.name.trim() || !(Number.isInteger(s.episode) && s.episode > 0)) { fail(`${where}: a video needs \`series: { id, name, episode }\` (a slug, the series' display name, a whole number from 1)`); continue; }
    if (!new RegExp(`^/videos/${s.id}/[a-z0-9-]+/$`).test(String(m.url))) fail(`${where}: a video's url must be /videos/${s.id}/<episode-slug>/ (got ${m.url})`);
    if (m.stream !== 'video') fail(`${where}: a video must have stream: "video" (got ${JSON.stringify(m.stream)})`);
    if (Number(m.stepsTotal) !== steps) fail(`${where}: stepsTotal ${m.stepsTotal} != ${steps}, the STEPS public/js/watch-answer.js reports (opened + the 25/50/75/95% marks)`);
    if (!Array.isArray(m.gameNames) || m.gameNames[0] !== m.name) fail(`${where}: gameNames must start with its name "${m.name}"`);
    if (m.present !== true) fail(`${where}: a video has present: true (Present to class, ?clase=1)`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(m.added || ''))) fail(`${where}: needs added: "YYYY-MM-DD" (the dashboard's New row)`);
    if (!String(m.blurb || '').trim()) fail(`${where}: needs a blurb (the product page and the card)`);
    if (!m.teacher) fail(`${where}: needs a teacher block (the product page in teacher view)`);
    if (videos.filter((x) => x.series && x.series.id === s.id && x.series.episode === s.episode).length > 1) fail(`${where}: two videos are episode ${s.episode} of "${s.id}"`);
    const dir = path.join('public', m.url || '');
    let w = null;
    try { w = JSON.parse(read(path.join(dir, 'watch.json'))); } catch (e) { fail(`${dir}watch.json: missing or not valid JSON`); continue; }
    for (const p of WC.validateWatch(w, { id: m.id, exists: (rel) => fs.existsSync(path.join(root, dir, rel)) })) fail(`${dir}watch.json: ${p}`);
    if (w.series !== s.id || w.episode !== s.episode) fail(`${dir}watch.json: series/episode "${w.series}" ${w.episode} != the registry's "${s.id}" ${s.episode}`);
    if (w.title !== m.name.replace(/’/g, "'")) fail(`${dir}watch.json: title "${w.title}" != the registry name "${m.name}" (curly apostrophes aside)`);
    if (typeof w.duration === 'number' && Number(m.durationMinutes) !== Math.max(1, Math.round(w.duration / 60))) fail(`${where}: durationMinutes ${m.durationMinutes} != ${Math.max(1, Math.round(w.duration / 60))} (watch.json duration ${w.duration} s, rounded)`);
    if (m.teacher && Array.isArray(w.stops) && m.teacher.cases !== w.stops.length) fail(`${where}: teacher.cases ${m.teacher.cases} != ${w.stops.length} stops in watch.json`);
    const page = fs.existsSync(path.join(root, dir, 'index.html')) ? read(path.join(dir, 'index.html')) : '';
    if (page) {
      const tag = (page.match(/<main[^>]*id="wa"[^>]*>/) || [''])[0];
      const attr = (k) => (tag.match(new RegExp(`${k}="([^"]*)"`)) || [])[1];
      if (attr('data-module') !== m.id) fail(`${dir}index.html: data-module "${attr('data-module')}" != registry id "${m.id}" (it is the Telemetry module)`);
      if (attr('data-watch') !== `${m.url}watch.json`) fail(`${dir}index.html: data-watch must be ${m.url}watch.json`);
      for (const js of ['/js/watch-core.js', '/js/video-player.js', '/js/watch-answer.js', '/js/telemetry.js', '/js/auth-core.js']) if (!page.includes(`src="${js}"`)) fail(`${dir}index.html: does not load ${js}`);
      if (/<(textarea|input)\b(?![^>]*type="range")/i.test(page + wa)) fail(`${dir}: a text field on a video page. Stops are tap-to-choose only: students never type (AA-129)`);
    }
    const ins = insiderVideos.find((x) => x.module === m.id);
    if (!ins) fail(`insider: VIDEOS has no entry for video "${m.id}" (public/insider/registry.js builds it from the registry)`);
    else if (ins.stepsTotal !== Number(m.stepsTotal)) fail(`insider: VIDEOS "${m.id}" stepsTotal ${ins.stepsTotal} != ${m.stepsTotal}`);
  }
}

// --- SECOND QUESTIONS (AA-208, TA1) --------------------------------------------------------
// public/data/second-questions.json: the new question a student gets, on a later day, about a skill
// they missed (Try it again). William approves the words; this holds the facts: the skill is in the
// catalog and can have a badge, every lesson named really checks it, one choice is right (score 3),
// and the ids are ones firestore.rules #2c accepts, each used once.
{
  const FILE = 'public/data/second-questions.json';
  let qs = [];
  try { qs = JSON.parse(read(FILE)).questions; } catch (e) { fail(`${FILE}: missing or not valid JSON`); }
  if (!Array.isArray(qs) || !qs.length) fail(`${FILE}: no questions`);
  const ids = new Set();
  const text = (v) => typeof v === 'string' && v.trim().length > 0;
  for (const q of Array.isArray(qs) ? qs : []) {
    const at = `${FILE}: "${q && q.id}"`;
    if (!q || !/^[a-z]+(-[a-z0-9]+)*$/.test(String(q.id)) || String(q.id).length > 60) { fail(`${at}: an id is lowercase words and dashes, 60 characters at most`); continue; }
    if (ids.has(q.id)) fail(`${at}: used twice`);
    ids.add(q.id);
    const k = SKILL_CATALOG[q.skill];
    if (!k) fail(`${at}: skill "${q.skill}" is not in public/data/skills.json`);
    else if (k.classTotalsOnly || ['sel.self.trusted-adult', 'sel.self.reach-out'].includes(q.skill)) fail(`${at}: "${q.skill}" has no badge, so no second question`);
    if (!Array.isArray(q.lessons) || !q.lessons.length) fail(`${at}: names no lesson`);
    for (const id of q.lessons || []) {
      const row = REGISTRY.find((m) => m.id === id);
      if (!row || row.retired || !Object.values(row.items || {}).some((it) => ((it && it.skills) || []).includes(q.skill))) fail(`${at}: "${id}" does not check ${q.skill} (its \`items\` in modules-registry.json)`);
    }
    if (!text(q.situation)) fail(`${at}: no situation`);
    if (!Array.isArray(q.choices) || q.choices.length !== 3 || !q.choices.every((c) => c && text(c.text) && text(c.jodi) && [0, 1, 3].includes(c.score))) fail(`${at}: needs three choices, each with text, what Jodi says and a score of 0, 1 or 3`);
    else if (q.choices.filter((c) => c.score === 3).length !== 1) fail(`${at}: exactly one choice must score 3`);
  }
}

// --- SERIES niveles (Estampas, AA-115, ES1, 2026-12-18) ---------------------------------
// A series nivel is a story row with `series: { id, place, level }`, played by one shared player
// from its data file, public<url>level.json (schema 1, docs/estampas.md). The data file names its
// drawings, cards, actions and hints by key; /js/estampas-actors.js must draw every one. Its checks
// (items) must match the registry row's `items` both ways, and every skill an item names must be in
// the skill catalog (public/data/skills.json since AA-130; its es.* skills are copied to
// skills-es.json). Events carry the item id, never the skills.
{
  const A = require(path.join(root, 'public/js/estampas-actors.js'));
  const SKILLS_FILE = 'public/data/skills.json';
  const SK = SKILL_CATALOG;
  const series = REGISTRY.filter((m) => m.series && m.type !== 'video' && !m.retired);
  // A key may carry an argument ("pollitos:3", "garzaEn:arbol", "ruedaPaint:#D7262B"): it is valid when
  // the actors module draws it without throwing and returns a picture.
  const keyOk = (table, key) => {
    const [k, a] = String(key).split(':');
    if (typeof table[k] !== 'function') return false;
    if (table === A.ART) return a === undefined || (k === 'ruedaPaint' && /^#[0-9A-Fa-f]{6}$/.test(a));
    try { const out = A.card(String(key)); return typeof out === 'string' && out.includes('<svg'); } catch (e) { return false; }
  };
  const verbsIn = (t) => [...String(t).matchAll(/\{([^}:]+)(?::#[0-9A-Fa-f]{6})?\}/g)].map((x) => x[1].toLowerCase());
  for (const m of series) {
    const where = `public/data/modules-registry.json row "${m.id}"`;
    const s = m.series;
    if (m.type !== 'story') { fail(`${where}: only a story may have \`series\``); continue; }
    if (!s || !/^[a-z0-9-]+$/.test(String(s.id)) || !/^[a-z0-9-]+$/.test(String(s.place)) || !(Number.isInteger(s.level) && s.level > 0)) { fail(`${where}: \`series\` must be { id, place, level } (slugs and a whole number from 1)`); continue; }
    if (m.url !== `/espanol/${s.id}/${s.place}/n${s.level}/`) fail(`${where}: a series nivel's url must be /espanol/${s.id}/${s.place}/n${s.level}/ (got ${m.url})`);
    if (series.filter((x) => x.series.id === s.id && x.series.place === s.place && x.series.level === s.level).length > 1) fail(`${where}: two niveles share series ${s.id}/${s.place} level ${s.level}`);
    const lvPath = path.join('public', m.url, 'level.json');
    let L = null;
    try { L = JSON.parse(read(lvPath)); } catch (e) { fail(`${lvPath}: missing or not valid JSON (the nivel's data file)`); continue; }
    if (L.schema !== 1) fail(`${lvPath}: schema must be 1`);
    if (L.module !== m.id || L.series !== s.id || L.place !== s.place || L.level !== s.level) fail(`${lvPath}: module/series/place/level must be ${m.id}/${s.id}/${s.place}/${s.level}`);
    if (Number(m.stepsTotal) !== (L.scenes || []).length + 3) fail(`${where}: stepsTotal ${m.stepsTotal} != ${(L.scenes || []).length} scenes + checks + fork + end`);
    if (!/^\/assets\/audio\/espanol\/[a-z0-9-]+\/manifest\.json$/.test(String(L.audio || ''))) fail(`${lvPath}: \`audio\` must name the place's manifest, /assets/audio/espanol/<story>/manifest.json`);
    for (const k of [L.map, L.cardScene].filter(Boolean)) if (!keyOk(A.CARD, k) && !keyOk(A.ART, k)) fail(`${lvPath}: "${k}" is not a card or scene /js/estampas-actors.js draws`);
    const lineCheck = (l, at, hints) => {
      if (!l || typeof l.t !== 'string' || !l.t.trim()) { fail(`${lvPath}: ${at} has no text \`t\``); return; }
      const v = verbsIn(l.t);
      if (JSON.stringify(v) !== JSON.stringify(l.verbs || [])) fail(`${lvPath}: ${at} \`verbs\` ${JSON.stringify(l.verbs || [])} != the {words} in its text ${JSON.stringify(v)}`);
      if (hints) for (const w of v) if (!A.GL[w]) fail(`${lvPath}: ${at} underlines "${w}", which has no hint picture in /js/estampas-actors.js GL`);
      for (const a of l.acts || []) {
        if (!Array.isArray(a) || typeof a[0] !== 'number' || a[0] < 0 || a[0] > 1) fail(`${lvPath}: ${at} act ${JSON.stringify(a)} must start with a fraction of the clip (0–1)`);
        else if (a[1] && !A.ACTION_NAMES.includes(a[1])) fail(`${lvPath}: ${at} fires "${a[1]}", an action /js/estampas-actors.js does not have`);
        else if (a[2] !== undefined && !(Number.isInteger(a[2]) && a[2] < v.length)) fail(`${lvPath}: ${at} act ${JSON.stringify(a)} names verb ${a[2]}, but the line underlines ${v.length}`);
      }
    };
    const artCheck = (k, at) => { if (!keyOk(A.ART, k)) fail(`${lvPath}: ${at} art "${k}" is not a scene /js/estampas-actors.js draws`); };
    (L.scenes || []).forEach((sc, i) => { artCheck(sc.art, `scene ${sc.id}`); (sc.lines || []).forEach((l, j) => lineCheck(l, `scene ${sc.id} line ${j + 1}`, true)); });
    const F = L.fork || {};
    if (!F.id || !Array.isArray(F.options) || F.options.length < 2) fail(`${lvPath}: needs a \`fork\` with an id and two or more options`);
    else {
      artCheck(F.art, 'the fork');
      (F.lines || []).forEach((l, j) => lineCheck(l, `fork line ${j + 1}`, true));
      for (const o of F.options) { if (!keyOk(A.CARD, o.card)) fail(`${lvPath}: fork option "${o.id}" card "${o.card}" is not a card /js/estampas-actors.js draws`); if (!o.label) fail(`${lvPath}: fork option "${o.id}" needs a \`label\` (its accessible name)`); artCheck(o.art, `fork option ${o.id}`); (o.lines || []).forEach((l, j) => lineCheck(l, `fork option ${o.id} line ${j + 1}`, true)); }
    }
    const items = (m.items && typeof m.items === 'object') ? m.items : null;
    if (!items) { fail(`${where}: a series nivel needs \`items\` (itemId → { skills, answer, distractors, review })`); continue; }
    const seen = new Set();
    for (const it of L.items || []) {
      seen.add(it.id);
      const r = items[it.id];
      if (!r) { fail(`${lvPath}: item "${it.id}" is not in ${where} \`items\` (its skills, answer and distractor categories live there)`); continue; }
      const ids = (it.options || []).map((o) => o.id);
      if (!ids.includes(it.answer)) fail(`${lvPath}: item "${it.id}" answer "${it.answer}" is not one of its options`);
      if (r.answer !== it.answer) fail(`${where}: item "${it.id}" answer "${r.answer}" != the level file's "${it.answer}"`);
      for (const o of it.options || []) { if (!keyOk(A.CARD, o.id)) fail(`${lvPath}: item "${it.id}" option "${o.id}" is not a card /js/estampas-actors.js draws`); if (o.id !== it.answer && !o.category) fail(`${lvPath}: item "${it.id}" option "${o.id}" needs a distractor \`category\``); }
      const want = Object.fromEntries((it.options || []).filter((o) => o.id !== it.answer).map((o) => [o.id, o.category]));
      if (JSON.stringify(want) !== JSON.stringify(r.distractors || {})) fail(`${where}: item "${it.id}" distractors ${JSON.stringify(r.distractors)} != the level file's ${JSON.stringify(want)}`);
      if (!Array.isArray(r.skills) || !r.skills.length) fail(`${where}: item "${it.id}" names no skills`);
      for (const sk of r.skills || []) if (!SK[sk]) fail(`${where}: item "${it.id}" names skill "${sk}", which is not in ${SKILLS_FILE}`);
      if (r.review != null && !series.some((x) => x.id === r.review && x.series.id === s.id && x.series.level < s.level)) fail(`${where}: item "${it.id}" review "${r.review}" must be null or an earlier nivel of the same series`);
      artCheck(it.replay && it.replay.art, `item ${it.id} replay`);
      lineCheck(it.replay && it.replay.line, `item ${it.id} replay line`, false);
      if (!(m.evidence || []).some((ev) => ev.item === it.id && ev.event === 'choice')) fail(`${where}: \`evidence\` has no { claim, event: "choice", item: "${it.id}" } entry`);
    }
    for (const id of Object.keys(items)) if (!seen.has(id)) fail(`${where}: \`items\` has "${id}", which ${lvPath} does not ask`);
  }
}

// --- THE REPORTING CONTRACT v1 (AA-80, 2026-12-09) ---------------------------------------
// Every module reports the same way, so a new lab or historia shows up in Insider, Mission
// Control and the Friday email with no reporting code of its own:
//   - its registry row lists `events` (what it sends), `mastery` and `evidence`;
//   - every event its page sends is in `events`, and `events` names nothing it does not send
//     (scripts/lib/module-events.js reads the page and its shared /js/ scripts);
//   - every `meta` key any page under public/ sends is on the one allowlist,
//     public/js/event-meta.js (scripts/lib/meta-keys.js), and firestore.rules #11 lists the
//     same keys in its metaKeyPattern() (the `// META KEYS` marker).
{
  const { moduleSources, sentEvents } = require('./lib/module-events.js');
  const { loadAllowlist, rulesKeys, rulesShape, unknownMetaKeys, SOURCE: META_SOURCE } = require('./lib/meta-keys.js');
  const row = (m) => `public/data/modules-registry.json row "${m.id}"`;
  for (const m of REGISTRY) {
    if (!Array.isArray(m.events) || m.events.some((e) => typeof e !== 'string')) { fail(`${row(m)}: \`events\` must be a list of event names (the contract, AA-80)`); continue; }
    if (new Set(m.events).size !== m.events.length) fail(`${row(m)}: \`events\` lists a name twice`);
    if (!('mastery' in m)) fail(`${row(m)}: needs \`mastery\` ({ field, atLeast } or null)`);
    else if (m.mastery !== null && !(m.mastery && typeof m.mastery.field === 'string' && typeof m.mastery.atLeast === 'number' && Object.keys(m.mastery).length === 2)) fail(`${row(m)}: \`mastery\` must be { field, atLeast } or null, got ${JSON.stringify(m.mastery)}`);
    if (m.type === 'challenge' && typeof m.badgeThreshold === 'number' && !(m.mastery && m.mastery.field === 'finalScore' && m.mastery.atLeast === m.badgeThreshold)) fail(`${row(m)}: a Challenge's \`mastery\` is { field: 'finalScore', atLeast: ${m.badgeThreshold} } (its badgeThreshold)`);
    if (!Array.isArray(m.evidence)) fail(`${row(m)}: needs \`evidence\`, a list of { claim, event } (empty is fine for now)`);
    else for (const ev of m.evidence) {
      if (!ev || typeof ev.claim !== 'string' || !ev.claim.trim() || typeof ev.event !== 'string') fail(`${row(m)}: every \`evidence\` entry is { claim, event }`);
      else if (!m.events.includes(ev.event)) fail(`${row(m)}: \`evidence\` cites the event "${ev.event}", which is not in its \`events\``);
    }
    const sent = sentEvents(moduleSources(root, m));
    for (const [event, file] of sent) {
      if (!m.events.includes(event)) fail(`${file}: sends the event "${event}", which is not in ${row(m)} \`events\`. List it there (and give it a row in docs/data-dictionary.md).`);
    }
    for (const event of m.events) {
      if (!sent.has(event)) fail(`${row(m)}: \`events\` lists "${event}", but ${m.url ? `public${m.url} no longer sends it` : 'the module has no page'}. Take it off the list.`);
    }
  }
  let allow = null;
  try { allow = loadAllowlist(root); } catch (e) { fail(`${META_SOURCE}: ${e.message}`); }
  if (allow) {
    const files = [];
    const walkAll = (dir) => {
      for (const f of fs.readdirSync(path.join(root, dir))) {
        const rel = path.join(dir, f);
        // public/demo/ (AA-133) is a generated copy of public/: checked once, as public/.
        if (fs.statSync(path.join(root, rel)).isDirectory()) { if (f !== 'assets' && rel !== path.join('public', 'demo')) walkAll(rel); }
        else if (/\.(html|js|mjs)$/.test(f)) files.push({ file: rel, src: read(rel) });
      }
    };
    walkAll('public');
    const owner = (file) => REGISTRY.find((m) => m.url && file.startsWith(path.join('public', m.url)));
    for (const { file, event, key, line } of unknownMetaKeys(files, allow)) {
      const m = owner(file);
      fail(`${file}:${line}: the event "${event || '(a name built at run time)'}" sends the meta key "${key}", which is not on the allowlist in ${META_SOURCE}${m ? ` (${row(m)})` : ''}. Add it there and to metaKeyPattern() in firestore.rules #11 (META KEYS), with a row in docs/data-dictionary.md, or rename it to a listed key.`);
    }
    const inRules = rulesKeys(read('firestore.rules'));
    if (!inRules) fail('firestore.rules: the events rule (#11) has no metaKeyPattern() after a `// META KEYS` marker');
    else {
      const want = [...allow.keys].sort(), have = [...inRules].sort();
      for (const k of want) if (!have.includes(k)) fail(`firestore.rules: metaKeyPattern() is missing "${k}", which ${META_SOURCE} allows. The rule would refuse every event that carries it.`);
      for (const k of have) if (!want.includes(k)) fail(`firestore.rules: metaKeyPattern() allows "${k}", which ${META_SOURCE} does not. Keep the two lists the same.`);
      const shape = rulesShape(read('firestore.rules'));
      const same = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());
      if (!shape) fail('firestore.rules: metaValueOk / metaOk (rule #11) are missing');
      else {
        for (const k of ['maxString', 'maxList', 'maxMap', 'maxKeys']) {
          if (shape[k] !== allow[k]) fail(`firestore.rules: metaOk/metaValueOk use ${k} ${shape[k]}, ${META_SOURCE} says ${allow[k]}`);
        }
        if (shape.positions !== allow.maxKeys) fail(`firestore.rules: metaOk checks ${shape.positions} key positions; it needs one per key up to maxKeys (${allow.maxKeys})`);
        if (!same(shape.listKeys, allow.listKeys)) fail(`firestore.rules: the list keys in metaValueOk differ from ${META_SOURCE} listKeys`);
        if (!same(shape.mapKeys, allow.mapKeys)) fail(`firestore.rules: the map keys in metaValueOk differ from ${META_SOURCE} mapKeys`);
      }
    }
  }
}

// Printed BEFORE the pass/fail verdict and to stderr, so a warning cannot scroll off behind
// a green OK line or be swallowed by a CI step that only echoes the last line.
if (warnings.length) {
  const bar = '='.repeat(78);
  console.error(`\n${bar}\ncheck-modules: ${warnings.length} WARNING(S) — build not failed, but read these\n${bar}`);
  for (const w of warnings) console.error(` !  ${w}`);
  console.error(`${bar}\n`);
}
if (problems.length) {
  console.error(`check-modules: ${problems.length} problem(s)\n - ` + problems.join('\n - '));
  process.exit(1);
}
const internalTags = new Set(Object.keys(labTagIndex));
// The hidden count is printed, never implied. A module that is live and deliberately off
// every surface should be visible in the one place that knows about it — this line — so it
// is a decision somebody can see rather than something only the JSON remembers.
const hiddenNote = HIDDEN.length
  ? ` ${HIDDEN.length} hidden module(s) — ${HIDDEN.map(h => `${h.id} (hidden ${h.hiddenSince})`).join(', ')} — validated in full and asserted absent from the nav, the footer, the Labs page, the Español hub, the games hub, the dashboard, Mission Control, Insider and every Lab Pack hub.`
  : '';
console.log(`check-modules: ${warnings.length ? `OK with ${warnings.length} warning(s) above` : 'OK'} — ${REGISTRY.length} registry entries (${visibleGames.length} games, ${dashLabs.length} live labs across ${Object.keys(PACKS).length} packs, ${registry.filter(r => r.category === 'challenge').length} Challenges), ${internalTags.size} internal skill tags routable, ${courses.length} Insider courses and ${rows.length} doc rows all agree with the registry.${hiddenNote}`);
