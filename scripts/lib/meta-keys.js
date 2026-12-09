// THE META ALLOWLIST, for Node (AA-80, the module reporting contract v1).
//
// The list itself lives in public/js/event-meta.js, because the browser needs it too:
// telemetry.js cleans every event's `meta` with it before writing. This file reads that
// list for the checks (scripts/check-modules.js) and the tests, and finds the `meta` keys a
// page sends, so a key nobody allowlisted fails the build instead of a write in production.
//
// firestore.rules (#11, events create) carries a third copy: rules cannot import. Its
// metaKeyPattern() (after the `// META KEYS` marker) must allow the same keys, its
// metaValueOk the same list and map keys and limits, and check-modules.js fails when not.
//
// What counts as a `meta` object a page sends (object literals only; a variable is invisible):
//   Telemetry.track('name', { … })     and the page's own track wrappers (event-names.js)
//   Telemetry.choice({ … })            → event 'choice'
//   Telemetry.complete({ … })          → event 'module_complete' (`summary` is lifted out)
//   Telemetry.step(n, { … })           → event 'step'
//   tele('choice' | 'complete' | 'track', …)  Pattern Lab's dispatcher
//   send('track' | 'complete' | 'step', name, { … })  the simulations' dispatcher
// Object.assign({ … }, { … }) and spreads of literal objects (`...(x ? { a } : {})`) count.
'use strict';

const fs = require('fs');
const path = require('path');
const { stripComments, wrappersOf, esc } = require('./event-names.js');

const SOURCE = 'public/js/event-meta.js';

/** The allowlist, read from public/js/event-meta.js (its JSON block). */
function loadAllowlist(root = path.join(__dirname, '..', '..')) {
  const src = fs.readFileSync(path.join(root, SOURCE), 'utf8');
  const start = src.indexOf('export const META = ');
  const end = src.indexOf('// END META');
  if (start === -1 || end === -1) throw new Error(`${SOURCE}: the META block is missing`);
  const json = src.slice(start + 'export const META = '.length, end).trim().replace(/;$/, '');
  const meta = JSON.parse(json);
  return {
    ...meta,
    keySet: new Set(meta.keys),
    listKeySet: new Set(meta.listKeys),
    mapKeySet: new Set(meta.mapKeys),
  };
}

/** The keys firestore.rules' metaKeyPattern() allows (its one alternation), or null. */
function rulesKeys(rulesSrc) {
  const m = /\/\/ META KEYS\s*\n\s*return '\^\(([^)']*)\)\$';/.exec(rulesSrc);
  return m ? m[1].split('|') : null;
}

/** The value limits and structured keys firestore.rules' metaValueOk/metaOk use, or null. */
function rulesShape(rulesSrc) {
  const fn = /function metaValueOk\(\w+, k\) \{([\s\S]*?)\n    \}\n    function metaOk\(m\) \{([\s\S]*?)\n    \}/.exec(rulesSrc);
  if (!fn) return null;
  const names = (re) => { const m = re.exec(fn[1]); return m ? m[1].split('|') : null; };
  const num = (re, src) => { const m = re.exec(src); return m ? Number(m[1]) : null; };
  return {
    maxString: num(/is string && [\w$]+(?:\[k\])?\.size\(\) <= (\d+)/, fn[1]),
    maxList: num(/is list && [^\n]*size\(\) <= (\d+)/, fn[1]),
    maxMap: num(/is map && [^\n]*size\(\) <= (\d+)/, fn[1]),
    maxKeys: num(/return n <= (\d+)\n/, fn[2]),
    positions: (fn[2].match(/metaValueOk\(m\[ks\[\d+\]\], ks\[\d+\]\)/g) || []).length,
    listKeys: names(/is list && k\.matches\('\^\(([^)']*)\)\$'\)/),
    mapKeys: names(/is map && k\.matches\('\^\(([^)']*)\)\$'\)/),
  };
}

// --- a small JS scanner: enough to walk an argument list without being fooled by strings ---

// Index just past the string/template starting at i.
function skipString(src, i) {
  const q = src[i];
  for (let j = i + 1; j < src.length; j++) {
    if (src[j] === '\\') { j++; continue; }
    if (q === '`' && src[j] === '$' && src[j + 1] === '{') { j = matchClose(src, j + 1) ; continue; }
    if (src[j] === q) return j + 1;
  }
  return src.length;
}

// Index of the bracket that closes the one at i.
function matchClose(src, i) {
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '"' || c === "'" || c === '`') { j = skipString(src, j) - 1; continue; }
    if (c === '(' || c === '{' || c === '[') depth++;
    else if (c === ')' || c === '}' || c === ']') { depth--; if (depth === 0) return j; }
  }
  return src.length - 1;
}

// Split src[from, to) at top-level commas.
function splitTop(src, from, to) {
  const parts = [];
  let depth = 0, start = from;
  for (let j = from; j < to; j++) {
    const c = src[j];
    if (c === '"' || c === "'" || c === '`') { j = skipString(src, j) - 1; continue; }
    if (c === '(' || c === '{' || c === '[') depth++;
    else if (c === ')' || c === '}' || c === ']') depth--;
    else if (c === ',' && depth === 0) { parts.push(src.slice(start, j)); start = j + 1; }
  }
  parts.push(src.slice(start, to));
  return parts.map((p) => p.trim()).filter(Boolean);
}

// The arguments of the call whose '(' is at `open`, as trimmed source strings.
function callArgs(src, open) {
  return splitTop(src, open + 1, matchClose(src, open));
}

/* The top-level keys of an object-literal expression, following spreads of literal objects
   and Object.assign. `dynamic` is true when some of it cannot be read statically. */
function objectKeys(expr) {
  const out = { keys: [], dynamic: false };
  const e = expr.trim();
  if (/^Object\.assign\s*\(/.test(e)) {
    const open = e.indexOf('(');
    for (const a of callArgs(e, open)) mergeInto(out, objectKeys(a));
    return out;
  }
  if (e[0] !== '{') { out.dynamic = true; return out; }
  const close = matchClose(e, 0);
  for (const part of splitTop(e, 1, close)) {
    if (part.startsWith('...')) {
      // A spread: collect the literal objects inside it (`...(x ? { a } : {})`), anything else is dynamic.
      const inner = part.slice(3);
      let found = false;
      for (let j = 0; j < inner.length; j++) {
        const c = inner[j];
        if (c === '"' || c === "'" || c === '`') { j = skipString(inner, j) - 1; continue; }
        if (c === '{') { const end = matchClose(inner, j); mergeInto(out, objectKeys(inner.slice(j, end + 1))); found = true; j = end; }
      }
      // Literal only when every branch is one: `...(x ? { a } : {})`. `...(meta || {})` is not.
      if (!found || !inner.includes('?')) out.dynamic = true;
      continue;
    }
    const kv = /^(?:(['"])([^'"]+)\1|([A-Za-z_$][\w$]*))\s*:/.exec(part);
    if (kv) { out.keys.push(kv[2] || kv[3]); continue; }
    const short = /^([A-Za-z_$][\w$]*)$/.exec(part);
    if (short) { out.keys.push(short[1]); continue; }
    out.dynamic = true;   // computed key, method, …
  }
  return out;
}
function mergeInto(out, o) { out.keys.push(...o.keys); out.dynamic = out.dynamic || o.dynamic; }

const lineOf = (src, i) => src.slice(0, i).split('\n').length;
const STRLIT = /^(['"`])([A-Za-z][A-Za-z0-9_.:-]*)\1$/;
const literal = (a) => { const m = STRLIT.exec(a || ''); return m ? m[2] : null; };

/**
 * Every meta object literal a source sends, with the event it goes with.
 * @param {string} src
 * @returns {{ event: string|null, keys: string[], dynamic: boolean, line: number }[]}
 *          event null: a track() call whose name is not a literal.
 */
function extractMeta(src) {
  const code = stripComments(String(src));
  const out = [];
  const push = (event, expr, at, lift) => {
    if (expr == null) return;
    const o = objectKeys(expr);
    const keys = lift ? o.keys.filter((k) => k !== 'summary') : o.keys;
    out.push({ event, keys: [...new Set(keys)], dynamic: o.dynamic, line: lineOf(code, at) });
  };
  const CORE = { choice: 'choice', complete: 'module_complete', step: 'step' };
  let m;

  // Telemetry methods, on any receiver the pages use for it.
  const method = /\b(?:Telemetry|TM|tm|T)\s*\??\.\s*(track|choice|complete|step)\s*\(/g;
  while ((m = method.exec(code))) {
    const open = m.index + m[0].length - 1;
    const args = callArgs(code, open);
    if (m[1] === 'track') push(literal(args[0]), args[1], m.index);
    else if (m[1] === 'step') push('step', args[1], m.index);
    else push(CORE[m[1]], args[0], m.index, m[1] === 'complete');
  }

  // Dispatchers: tele('choice', {…}), tele('track', 'x', {…}), send('complete', null, {…}).
  const disp = /(?<![\w$.])(tele|send)\s*\(\s*(['"])(track|choice|complete|step)\2\s*,/g;
  while ((m = disp.exec(code))) {
    const open = code.indexOf('(', m.index);
    const args = callArgs(code, open).slice(1);
    const kind = m[3];
    if (m[1] === 'send') {
      // send(kind, name, meta)
      if (kind === 'track') { if (literal(args[0])) push(literal(args[0]), args[1], m.index); }
      else push(CORE[kind], args[1], m.index, kind === 'complete');
    } else if (kind === 'track') push(literal(args[0]), args[1], m.index);
    else if (kind === 'step') push('step', args[1], m.index);
    else push(CORE[kind], args[0], m.index, kind === 'complete');
  }

  // The page's own track wrappers: the stories' T('x', {…}), the simulations' track('x', {…}).
  for (const [w, prefix] of wrappersOf(code)) {
    if (w === 'send' || w === 'tele') continue;
    const call = new RegExp(`(?<![\\w$.])${esc(w)}\\s*\\(`, 'g');
    while ((m = call.exec(code))) {
      // Skip the wrapper's own definition.
      const before = code.slice(Math.max(0, m.index - 12), m.index);
      if (/function\s*$/.test(before)) continue;
      const open = m.index + m[0].length - 1;
      const args = callArgs(code, open);
      const name = literal(args[0]);
      if (!name) continue;
      push(prefix + name, args[1], m.index);
    }
  }
  return out;
}

/**
 * Every meta key a set of files sends that is not on the allowlist.
 * @param {{ file: string, src: string }[]} files
 * @param {{ keySet: Set<string> }} allow
 * @returns {{ file: string, event: string|null, key: string, line: number }[]}
 */
function unknownMetaKeys(files, allow) {
  const out = [];
  for (const { file, src } of files) {
    for (const call of extractMeta(src)) {
      for (const key of call.keys) if (!allow.keySet.has(key)) out.push({ file, event: call.event, key, line: call.line });
    }
  }
  return out;
}

module.exports = { SOURCE, loadAllowlist, rulesKeys, rulesShape, extractMeta, objectKeys, unknownMetaKeys };
