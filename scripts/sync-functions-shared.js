#!/usr/bin/env node
// Cloud Functions are deployed from functions/ alone, so anything they share with the site
// is COPIED into functions/shared/ by this script and committed.
//   node scripts/sync-functions-shared.js           copy
//   node scripts/sync-functions-shared.js --check   fail if a copy is out of date (CI, npm test)
// What is shared:
//   public/data/modules-registry.json -> functions/shared/modules-registry.json
//   public/insider/registry.js        -> functions/shared/insider-registry.mjs
//     (the rollup builds its module lists with the same code Insider's page runs)
//   public/mission-control/derive.js      -> functions/shared/mc-derive.mjs
//   public/mission-control/module-data.js -> functions/shared/module-data.mjs
//   public/mission-control/plan-config.js -> functions/shared/plan-config.mjs
//     (the Friday class report email computes with Mission Control's own code, AA-40)
//   public/data/how-i-build-articles.json -> functions/shared/how-i-build-articles.json
//     (the How I build articles, in hub order, for insider_summary/blog, AA-41)
//   public/js/metrics.js                  -> functions/shared/metrics.mjs
//     (the metric definitions, AA-77: registry.js and derive.js import it, and their copies
//      here import ./metrics.mjs instead of ../js/metrics.js)
//   public/dashboard/lead-core.js         -> functions/shared/lead-core.mjs
//     (the landing leads and the day their count starts, for insider_summary/sources, AA-174)
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const header = (from) => `// GENERATED COPY of ${from} (scripts/sync-functions-shared.js). Edit that file, then re-run the script.\n`;
const HEADER = header('public/insider/registry.js');
// The site's copies import ../js/metrics.js; the functions' copies sit next to metrics.mjs.
const localMetrics = (s) => s.replace(/from '\.\.\/js\/metrics\.js'/g, "from './metrics.mjs'");
const PAIRS = [
  ['public/data/modules-registry.json', 'functions/shared/modules-registry.json', (s) => s],
  ['public/insider/registry.js', 'functions/shared/insider-registry.mjs', (s) => HEADER + localMetrics(s)],
  ['public/mission-control/derive.js', 'functions/shared/mc-derive.mjs', (s) => header('public/mission-control/derive.js') + localMetrics(s)],
  ['public/mission-control/module-data.js', 'functions/shared/module-data.mjs', (s) => header('public/mission-control/module-data.js') + s],
  ['public/mission-control/plan-config.js', 'functions/shared/plan-config.mjs', (s) => header('public/mission-control/plan-config.js') + s],
  ['public/data/how-i-build-articles.json', 'functions/shared/how-i-build-articles.json', (s) => s],
  ['public/js/metrics.js', 'functions/shared/metrics.mjs', (s) => header('public/js/metrics.js') + s],
  ['public/dashboard/lead-core.js', 'functions/shared/lead-core.mjs', (s) => header('public/dashboard/lead-core.js') + s],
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
