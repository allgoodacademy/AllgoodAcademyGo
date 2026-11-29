#!/usr/bin/env node
// Prints every Jodi line in Social Intelligence as JSON: { "<line id>": "<text>" }.
// This is the list a future audio render works from. The line ids are the keys of
// public/assets/audio/social-intelligence/manifest.json, which maps each one to an mp3:
//
//   { "c1.intro": "/assets/audio/social-intelligence/c1-intro-<hash>.mp3", ... }
//
// The page reads that manifest at load. Missing or empty: no start card, no speaker toggle,
// no Hear buttons (Read mode). A line without an entry simply has no Hear button.
// Text is HTML (a few lines use <i> for stress); a renderer should strip the tags.
//
//   node scripts/list-si-audio-lines.js            # JSON to stdout
//   node scripts/list-si-audio-lines.js --plain    # id<TAB>text, tags stripped
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PAGE = path.join(__dirname, '..', 'public/jsh/digital-decisions-lab/social-intelligence/index.html');

function lines() {
  const src = fs.readFileSync(PAGE, 'utf8');
  const grab = (name) => {
    const m = src.match(new RegExp(`const ${name} = (\\{[^\\n]*\\}|\\{\\n[\\s\\S]*?\\n    \\});`));
    if (!m) throw new Error(`${PAGE}: const ${name} not found`);
    return m[1];
  };
  const fnStart = src.indexOf('function debriefId(');
  const fnEnd = src.indexOf('// ── small helpers');
  if (fnStart < 0 || fnEnd < 0) throw new Error(`${PAGE}: debriefId/lineText not found`);
  const code = `const JODI_LINES = ${grab('JODI_LINES')};
const DEBRIEF_ONE = ${grab('DEBRIEF_ONE')};
const DEBRIEF_GUT = ${grab('DEBRIEF_GUT')};
${src.slice(fnStart, fnEnd)}
const out = { ...JODI_LINES };
for (const a of Object.keys(DEBRIEF_ONE)) for (const b of Object.keys(DEBRIEF_GUT)) { const id = debriefId(a === 'x' ? null : a, b === 'x' ? null : b); out[id] = lineText(id); }
out;`;
  return vm.runInNewContext(code, {});
}

module.exports = { lines };

if (require.main === module) {
  const all = lines();
  if (process.argv.includes('--plain')) {
    for (const [id, t] of Object.entries(all)) console.log(`${id}\t${t.replace(/<[^>]+>/g, '')}`);
  } else {
    console.log(JSON.stringify(all, null, 2));
  }
}
