// scripts/merge-firestore-indexes.js: deploying the repo's index file must never delete a
// live index. Run: node --test tests/firestore-indexes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { merge, parseLoose } = createRequire(import.meta.url)('../scripts/merge-firestore-indexes.js');

const repo = JSON.parse(readFileSync(new URL('../firestore.indexes.json', import.meta.url), 'utf8'));

test('the repo file is valid and has what Insider needs', () => {
  assert.ok(repo.indexes.some((i) => i.collectionGroup === 'sessions' && i.fields[0].fieldPath === 'stream'));
  assert.ok(repo.fieldOverrides.some((o) => o.collectionGroup === 'scenario_attempts' && o.indexes.some((x) => x.queryScope === 'COLLECTION_GROUP')));
});

test('live-only indexes and field overrides are kept; the repo wins where both have one', () => {
  const live = {
    indexes: [
      { collectionGroup: 'sessions', queryScope: 'COLLECTION', fields: [{ fieldPath: 'stream', order: 'ASCENDING' }, { fieldPath: 'startedAt', order: 'DESCENDING' }] },
      { collectionGroup: 'classrooms', queryScope: 'COLLECTION', fields: [{ fieldPath: 'teacherUid', order: 'ASCENDING' }, { fieldPath: 'createdAt', order: 'DESCENDING' }] },
    ],
    fieldOverrides: [
      { collectionGroup: 'events', fieldPath: 'meta', indexes: [] },
      { collectionGroup: 'scenario_attempts', fieldPath: 'timestamp', indexes: [] },
    ],
  };
  const { out, added } = merge(repo, live);
  assert.equal(out.indexes.length, repo.indexes.length + 1);
  assert.deepEqual(added.indexes.map((i) => i.collectionGroup), ['classrooms']);
  assert.deepEqual(added.fieldOverrides.map((o) => `${o.collectionGroup}.${o.fieldPath}`), ['events.meta']);
  const sa = out.fieldOverrides.find((o) => o.collectionGroup === 'scenario_attempts');
  assert.ok(sa.indexes.length > 0, "the repo's override is kept, not the live empty one");
  for (const i of live.indexes) assert.ok(out.indexes.some((x) => JSON.stringify(x.fields) === JSON.stringify(i.fields) && x.collectionGroup === i.collectionGroup), 'nothing live is missing from the merged file');
});

test('reads the JSON out of CLI output with stray lines around it', () => {
  assert.deepEqual(parseLoose('i  something\n{ "indexes": [], "fieldOverrides": [] }\n'), { indexes: [], fieldOverrides: [] });
  assert.throws(() => parseLoose('Error: nope'));
});
