#!/usr/bin/env node
// public/data/skills-es.json is a COPY of the es.* skills in public/data/skills.json (AA-130, SK1),
// kept so the pages that read it (the dashboard's Estampas pages, showcase.js) keep working.
// Edit skills.json, then:
//   node scripts/sync-skills-es.js           write the copy
//   node scripts/sync-skills-es.js --check   fail if the copy is out of date (check-modules runs this rule too)
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const FROM = 'public/data/skills.json';
const TO = 'public/data/skills-es.json';

function want() {
  const all = JSON.parse(fs.readFileSync(path.join(root, FROM), 'utf8')).skills || {};
  const skills = Object.fromEntries(Object.entries(all).filter(([id]) => id.startsWith('es.')));
  return JSON.stringify({
    _comment: [
      'GENERATED COPY (AA-130, SK1, 2026-12-19) of the es.* skills in public/data/skills.json, the one skill',
      'catalog. Do not edit: change skills.json, then run `node scripts/sync-skills-es.js`. Kept for the pages',
      'that read the Español skills by this name (the dashboard\'s Estampas pages). scripts/check-modules.js fails',
      'when the two differ. The rules (ids, never renaming a live id, studentName, canDo) are in skills.json and',
      'docs/skills.md.',
    ],
    skills,
  }, null, 2) + '\n';
}
module.exports = { want, FROM, TO };

if (require.main === module) {
  const have = fs.existsSync(path.join(root, TO)) ? fs.readFileSync(path.join(root, TO), 'utf8') : null;
  const next = want();
  if (process.argv.includes('--check')) {
    if (have !== next) { console.error(`✗ ${TO} is out of date with ${FROM}: run \`node scripts/sync-skills-es.js\` and commit the result.`); process.exit(1); }
    console.log(`sync-skills-es: OK (${TO} matches ${FROM}).`);
  } else if (have !== next) { fs.writeFileSync(path.join(root, TO), next); console.log(`wrote ${TO}`); }
}
