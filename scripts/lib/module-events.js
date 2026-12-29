// What a module SENDS (AA-80, the module reporting contract v1): the event names its page
// emits, so scripts/check-modules.js can hold the registry row's `events` to them.
//
// A module's sources are every .html/.js/.mjs file under its `url` folder (but not a page inside it that is another module's own,
// such as Español Unit 2 inside /espanol/nivel-1/), plus the shared
// /js/ scripts its page names (espanol-checks.js sends ev_embarque / ev_aduana for the
// stories). telemetry.js itself is not a source: what it sends is described below.
//
// The events:
//   - every literal custom event (scripts/lib/event-names.js extractEvents), with a simulation's own scripts also read as one;
//   - the core ones telemetry.js sends for the calls the page makes:
//       Telemetry.init(…)      → module_open (restart() sends it again, as a replay)
//       Telemetry.step(…)      → step
//       Telemetry.choice(…)    → choice
//       Telemetry.complete(…)  → module_complete
//     on window.Telemetry, the stories' TM, Take the Bait's tm, a simulation's T, or through
//     Pattern Lab's tele('step', …) / a simulation's send('step', …) dispatcher.
'use strict';

const fs = require('fs');
const path = require('path');
const { extractEvents, stripComments } = require('./event-names.js');

const NOT_A_SOURCE = new Set(['telemetry.js', 'event-meta.js']);

function walk(dir, not = []) {
  if (!fs.existsSync(dir) || not.includes(path.resolve(dir))) return [];
  const out = [];
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) out.push(...walk(p, not));
    else if (/\.(html|js|mjs)$/.test(f)) out.push(p);
  }
  return out;
}

/** The module's sources as [{ file (repo-relative), src }]; [] for a module with no page. */
function moduleSources(root, entry) {
  if (!entry || !entry.url) return [];
  const inside = JSON.parse(fs.readFileSync(path.join(root, 'public/data/modules-registry.json'), 'utf8')).modules
    .filter((m) => m.url && m.url !== entry.url && m.url.startsWith(entry.url)).map((m) => path.resolve(root, 'public', m.url.replace(/^\//, '')));
  const own = walk(path.join(root, 'public', entry.url), inside).map((p) => ({ file: path.relative(root, p), src: fs.readFileSync(p, 'utf8') }));
  const shared = new Set();
  for (const { src } of own) {
    const re = /['"]\/js\/([a-z0-9-]+\.js)['"]/g;
    let m;
    while ((m = re.exec(src))) if (!NOT_A_SOURCE.has(m[1])) shared.add(m[1]);
  }
  const extra = [...shared].sort()
    .map((f) => path.join(root, 'public', 'js', f))
    .filter((p) => fs.existsSync(p))
    .map((p) => ({ file: path.relative(root, p), src: fs.readFileSync(p, 'utf8') }));
  return [...own, ...extra];
}

const RECEIVER = String.raw`\b(?:Telemetry|TM|tm|T)\s*\??\.\s*`;
const DISPATCH = String.raw`(?<![\w$.])(?:tele|send)\(\s*['"]`;
const CORE = [
  ['module_open', new RegExp(`${RECEIVER}init\\s*\\(`)],
  ['step', new RegExp(`${RECEIVER}step\\s*\\(|${DISPATCH}step['"]`)],
  ['choice', new RegExp(`${RECEIVER}choice\\s*\\(|${DISPATCH}choice['"]`)],
  ['module_complete', new RegExp(`${RECEIVER}complete\\s*\\(|${DISPATCH}complete['"]`)],
];

/** The core events one source causes telemetry.js to send. */
function coreEvents(src) {
  const code = stripComments(String(src));
  return CORE.filter(([, re]) => re.test(code)).map(([name]) => name);
}

/**
 * Every event a module sends, with the first file that sends it.
 * @param {{ file: string, src: string }[]} sources
 * @returns {Map<string, string>}  event name → file
 */
function sentEvents(sources) {
  const out = new Map();
  for (const { file, src } of sources) {
    for (const e of [...coreEvents(src), ...extractEvents(src).events]) if (!out.has(e)) out.set(e, file);
  }
  // A lesson split into plain scripts that share one scope (The Whole Computer, AA-220): site.js defines track(), play.js calls
  // it. Read together, the way the page runs them.
  // The drag simulations' ev() is in /js/sim-kit.js (AA-292).
  const own = sources.filter(({ file }) => /simulations\/[^/]+\/[^/]+\.js$|js\/sim-kit\.js$/.test(file));
  if (own.length > 1) for (const e of extractEvents(own.map((x) => x.src).join('\n')).events) if (!out.has(e)) out.set(e, (own.find((x) => new RegExp(`['"\`]${e}['"\`]`).test(x.src)) || own[0]).file);
  return new Map([...out.entries()].sort((a, b) => a[0].localeCompare(b[0])));
}

module.exports = { moduleSources, coreEvents, sentEvents };
