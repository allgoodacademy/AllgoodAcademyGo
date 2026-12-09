// Finds the telemetry event names a page emits, so check-invariants.js ([dictionary]) can ask
// whether each one has a row in docs/data-dictionary.md (AA-70).
//
// What counts as an event name:
//   1. a string literal passed straight to `.track(...)`: `window.Telemetry.track('audio_mode', …)`,
//      `tm.track("level_end", …)`, `TM.track('x', …)`;
//   2. a string literal passed to a local wrapper that forwards its first parameter to `.track(`
//      (or to the simulations' `send('track', name, …)`), followed transitively:
//      the stories' `const T=(e,d)=>TM.track(e,…)`, the simulations' `function track(n,m){send("track",n,m)}`,
//      help.js's `function track(name, meta)`, espanol-checks.js's `var track = function (ev, meta)`;
//   3. a wrapper that adds a fixed prefix (`send('track','dig_'+ev, …)`) yields `prefix + literal`,
//      and the bare prefix family (`dig_*`) is reported too;
//   4. a literal passed to a dispatcher after the method name 'track': Pattern Lab's
//      `tele('track', 'pattern_lab_start', …)` (AA-80).
// Names built at run time from anything else are invisible to this check; keep event names literal.
//
// Pure functions, no file access: tests/data-dictionary.test.mjs feeds it fixtures.
'use strict';

const NAME = /^[A-Za-z][A-Za-z0-9_.:-]{0,79}$/;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Drops // line comments and /* */ block comments well enough for event scanning: a commented-out
// call or a usage example in a header comment is not an event the page emits.
function stripComments(src) {
  // HTML comments first: one that mentions a glob (`room-to-think-lab/**`) would otherwise
  // open a JS block comment that swallows the page's script (AA-80).
  return src
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
}

const STR = `(['"\`])([A-Za-z][A-Za-z0-9_.:-]*)\\`;

// Function-like definitions: `function f(p`, `const f = (p`, `const f = function (p`, `var f = p =>`.
const DEF = /(?:function\s+([A-Za-z_$][\w$]*)\s*\(\s*([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:function\s*[\w$]*\s*)?\(\s*([A-Za-z_$][\w$]*)[^)]*\)\s*(?:=>)?|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*=>)/g;

function definitions(src) {
  const out = [];
  let m;
  DEF.lastIndex = 0;
  while ((m = DEF.exec(src))) {
    const name = m[1] || m[3] || m[5];
    const param = m[2] || m[4] || m[6];
    // The body we look at: up to 600 characters after the parameter list. Wrappers are short.
    out.push({ name, param, body: src.slice(m.index + m[0].length, m.index + m[0].length + 600) });
  }
  return out;
}

// Does `body` forward `param` (optionally behind a 'prefix'+) to a track sink? Returns the
// total prefix the event ends up with, or null. Sinks: `.track(`, `send('track',`, or a wrapper
// already known (whose own prefix stacks under ours).
function forwards(body, param, known) {
  const arg = `(?:(['"\`])([A-Za-z0-9_]*)\\1\\s*\\+\\s*)?${esc(param)}\\b`;
  const sinks = [
    [`\\.track\\(\\s*${arg}`, ''],
    [`\\bsend\\(\\s*['"\`]track['"\`]\\s*,\\s*${arg}`, ''],
    ...[...known].map(([w, pre]) => [`(?<![\\w$.])${esc(w)}\\(\\s*${arg}`, pre]),
  ];
  for (const [re, inner] of sinks) {
    const m = new RegExp(re).exec(body);
    if (m) return inner + (m[2] || '');
  }
  return null;
}

/**
 * The page's own track wrappers, followed to a fixpoint (a wrapper of a wrapper).
 * @param {string} code  comment-stripped source
 * @returns {Map<string, string>}  wrapper name → the prefix it adds ('' for none)
 */
function wrappersOf(code) {
  const defs = definitions(code);
  const wrappers = new Map();
  for (let changed = true; changed;) {
    changed = false;
    for (const d of defs) {
      if (wrappers.has(d.name)) continue;
      const prefix = forwards(d.body, d.param, wrappers);
      if (prefix !== null) { wrappers.set(d.name, prefix); changed = true; }
    }
  }
  return wrappers;
}

/**
 * @param {string} src  a page's or script's source
 * @returns {{ events: string[], prefixes: string[] }}  literal event names, and prefix families
 *          (each `dig_`-style prefix a wrapper adds), both sorted and de-duplicated
 */
function extractEvents(src) {
  const code = stripComments(String(src));
  const events = new Set();
  const prefixes = new Set();

  // 1. Literals straight into .track(
  const direct = new RegExp(`\\.track\\(\\s*${STR}1`, 'g');
  let m;
  while ((m = direct.exec(code))) events.add(m[2]);
  const directPick = new RegExp(`\\.track\\(\\s*[^,()'"\`?]*\\?\\s*${STR}1\\s*:\\s*${STR}3`, 'g');
  while ((m = directPick.exec(code))) { events.add(m[2]); events.add(m[4]); }

  // 1b. A dispatcher called with the method name first: Pattern Lab's
  //     `tele('track', 'pattern_lab_start', …)`, a simulation's `send('track', 'x', …)`.
  const dispatched = new RegExp(`(?<![\\w$.])[A-Za-z_$][\\w$]*\\(\\s*(['"\`])track\\1\\s*,\\s*${STR}2\\s*[,)]`, 'g');
  while ((m = dispatched.exec(code))) events.add(m[3]);

  // 2–3. Wrappers, to a fixpoint (a wrapper of a wrapper).
  for (const [w, prefix] of wrappersOf(code)) {
    if (prefix) prefixes.add(prefix);
    const call = new RegExp(`(?<![\\w$.])${esc(w)}\\(\\s*${STR}1`, 'g');
    while ((m = call.exec(code))) events.add(prefix + m[2]);
    // A choice between two literals: `track(n === 4 ? 'sb_explanation' : 'sb_transfer', …)`.
    const pick = new RegExp(`(?<![\\w$.])${esc(w)}\\(\\s*[^,()'"\`?]*\\?\\s*${STR}1\\s*:\\s*${STR}3`, 'g');
    while ((m = pick.exec(code))) { events.add(prefix + m[2]); events.add(prefix + m[4]); }
  }
  return {
    events: [...events].filter((e) => NAME.test(e)).sort(),
    prefixes: [...prefixes].sort(),
  };
}

/**
 * The event names the dictionary documents: every `backticked` token that looks like an event
 * name, plus prefix families written `dig_*`.
 * @param {string} md  docs/data-dictionary.md
 */
function documentedEvents(md) {
  const names = new Set();
  const families = new Set();
  const re = /`([A-Za-z][A-Za-z0-9_.:-]*)(\*)?`/g;
  let m;
  while ((m = re.exec(md))) {
    if (m[2]) families.add(m[1]); else names.add(m[1]);
  }
  return { names, families };
}

/** Is `event` covered by the dictionary (by name, or by a `prefix*` family)? */
function isDocumented(event, doc) {
  if (doc.names.has(event)) return true;
  for (const f of doc.families) if (event.startsWith(f)) return true;
  return false;
}

/**
 * @param {{ file: string, src: string }[]} files
 * @param {string} md  the dictionary's text
 * @returns {{ file: string, event: string }[]} every emitted event with no dictionary entry
 */
function undocumented(files, md) {
  const doc = documentedEvents(md);
  const out = [];
  for (const { file, src } of files) {
    const { events, prefixes } = extractEvents(src);
    for (const e of events) if (!isDocumented(e, doc)) out.push({ file, event: e });
    for (const p of prefixes) if (!doc.families.has(p)) out.push({ file, event: `${p}*` });
  }
  return out;
}

module.exports = { extractEvents, documentedEvents, isDocumented, undocumented, stripComments, wrappersOf, STR, esc };
