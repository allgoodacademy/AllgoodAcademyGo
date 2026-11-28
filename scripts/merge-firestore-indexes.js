#!/usr/bin/env node
// Merges the Firestore indexes that exist in the live project into firestore.indexes.json,
// in place, so that deploying the file can never delete an index or a field override that
// somebody created in the console.
//
//   firebase firestore:indexes --project allgood-academy > live.json
//   node scripts/merge-firestore-indexes.js live.json
//
// Why: `firebase deploy --only firestore:indexes` refuses to run non-interactively when the
// project has an index or field override the file lacks, unless --force is passed, and
// --force DELETES them. The rules workflow runs this first, so the file it deploys is always
// a superset of what is live and --force has nothing to delete. Where both name the same
// index or the same field, the repo's version wins.
// Prints what it added (the live-only entries), so they can be committed to the file.
'use strict';
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'firestore.indexes.json');
function parseLoose(text) {
  // The CLI may print a line or two around the JSON.
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a === -1 || b <= a) throw new Error('no JSON object found in the live index listing');
  return JSON.parse(text.slice(a, b + 1));
}
const fieldsKey = (f) => `${f.fieldPath}:${f.order || f.arrayConfig || (f.vectorConfig ? 'vector' : '')}`;
const indexKey = (i) => `${i.collectionGroup}|${i.queryScope || 'COLLECTION'}|${(i.fields || []).map(fieldsKey).join(',')}`;
const overrideKey = (o) => `${o.collectionGroup}|${o.fieldPath}`;

function merge(repo, live) {
  const out = { indexes: [...(repo.indexes || [])], fieldOverrides: [...(repo.fieldOverrides || [])] };
  const added = { indexes: [], fieldOverrides: [] };
  const haveI = new Set(out.indexes.map(indexKey));
  for (const i of live.indexes || []) if (!haveI.has(indexKey(i))) { out.indexes.push(i); added.indexes.push(i); haveI.add(indexKey(i)); }
  const haveO = new Set(out.fieldOverrides.map(overrideKey));
  for (const o of live.fieldOverrides || []) if (!haveO.has(overrideKey(o))) { out.fieldOverrides.push(o); added.fieldOverrides.push(o); haveO.add(overrideKey(o)); }
  return { out, added };
}
module.exports = { merge, parseLoose };

if (require.main === module) {
  const livePath = process.argv[2];
  if (!livePath) { console.error('usage: node scripts/merge-firestore-indexes.js <live-indexes.json>'); process.exit(2); }
  const repo = JSON.parse(fs.readFileSync(file, 'utf8'));
  const live = parseLoose(fs.readFileSync(livePath, 'utf8'));
  const { out, added } = merge(repo, live);
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  const n = added.indexes.length + added.fieldOverrides.length;
  console.log(n ? `Kept ${added.indexes.length} index(es) and ${added.fieldOverrides.length} field override(s) that are live but not in firestore.indexes.json. Add them to the file:` : 'Every live index and field override is already in firestore.indexes.json.');
  if (n) console.log(JSON.stringify(added, null, 2));
}
