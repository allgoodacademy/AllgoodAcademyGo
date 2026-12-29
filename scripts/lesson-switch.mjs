#!/usr/bin/env node
// OPEN OR HIDE A FINISHED LESSON, IN ONE STEP (AA-262). See scripts/lib/lesson-switch.js for what moves.
//
//   node scripts/lesson-switch.mjs your-move on
//   node scripts/lesson-switch.mjs your-move off --reason "Why it waits, in a sentence."
//
// Then commit what changed. scripts/check-modules.js fails a lesson whose parts disagree.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { turn, before } = createRequire(import.meta.url)('./lib/lesson-switch.js');
const [id, to, ...rest] = process.argv.slice(2);
const opt = (k) => { const i = rest.indexOf(`--${k}`); return i < 0 ? '' : rest[i + 1] || ''; };
if (!id || !['on', 'off'].includes(to)) { console.error('Usage: node scripts/lesson-switch.mjs <lesson id> on | off --reason "…"'); process.exit(1); }
if (to === 'off' && opt('reason').length <= 30) { console.error('Hiding a lesson needs --reason (a full sentence).'); process.exit(1); }
// The Classroom post's review stamp hashes the page. The switch changes only the noindex tag, so a current stamp stays current.
const require = createRequire(import.meta.url);
const { contentHash } = require('./lib/share-copy.js');
// (On an Español course it also turns on the link from the unit before it, so that unit's stamp is kept current too.)
const rows = JSON.parse(readFileSync(join(root, 'public/data/modules-registry.json'), 'utf8')).modules, mine = rows.find((m) => m.id === id);
const fresh = [mine, mine && before(rows, mine)].filter((m) => m && m.shareCopy && m.shareCopy.reviewedFor === contentHash(root, m)).map((m) => m.id);
turn(root, id, to === 'on', { today: new Date().toISOString().slice(0, 10), reason: opt('reason') });
for (const x of fresh) execFileSync(process.execPath, [join(root, 'scripts/share-copy.js'), '--stamp', x], { stdio: 'inherit' });
// The sitemap and the standards page are built too, so the lesson lands where their builders put it.
for (const s of ['build-search-index.mjs', 'sync-functions-shared.js', 'build-how-i-build.js', 'build-for-teachers.js']) execFileSync(process.execPath, [join(root, 'scripts', s)], { stdio: 'inherit' });
console.log(`${id} is ${to === 'on' ? 'open: it shows on Home, in Assign, in search and in the sitemap' : 'hidden: only an admin or a UAT-TEST teacher with ?live=preview sees it'}. Commit the changed files.`);
