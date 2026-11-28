#!/usr/bin/env node
// Cloud Functions are deployed from functions/ alone, so anything they share with the site
// is COPIED into functions/shared/ by this script and committed.
//   node scripts/sync-functions-shared.js           copy
//   node scripts/sync-functions-shared.js --check   fail if a copy is out of date (CI, npm test)
// What is shared:
//   public/data/modules-registry.json -> functions/shared/modules-registry.json
//   public/insider/registry.js        -> functions/shared/insider-registry.mjs
//     (the rollup builds its module lists with the same code Insider's page runs)
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const HEADER = '// GENERATED COPY of public/insider/registry.js (scripts/sync-functions-shared.js). Edit that file, then re-run the script.\n';
const PAIRS = [
  ['public/data/modules-registry.json', 'functions/shared/modules-registry.json', (s) => s],
  ['public/insider/registry.js', 'functions/shared/insider-registry.mjs', (s) => HEADER + s],
];
const check = process.argv.includes('--check');
let stale = 0;
for (const [from, to, wrap] of PAIRS) {
  const want = wrap(fs.readFileSync(path.join(root, from), 'utf8'));
  const dest = path.join(root, to);
  const have = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : null;
  if (have === want) continue;
  if (check) { console.error(`✗ ${to} is out of date with ${from} — run \`node scripts/sync-functions-shared.js\` and commit the result.`); stale++; } else { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, want); console.log(`wrote ${to}`); }
}
if (check && !stale) console.log('sync-functions-shared: OK — functions/shared/ matches the site.');
process.exit(stale ? 1 : 0);
