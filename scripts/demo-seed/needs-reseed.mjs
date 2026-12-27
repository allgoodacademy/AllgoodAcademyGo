#!/usr/bin/env node
// AA-133: does the demo's sample data need making again? Yes when a page the bot plays,
// module-data.js, or the bot itself changed since scripts/demo-seed/seed.json was made: the
// seed records a hash of these files (`inputs`), so no git history is needed.
//
//   node scripts/demo-seed/needs-reseed.mjs     prints yes/no; in GitHub Actions also writes
//                                               reseed=true|false to $GITHUB_OUTPUT
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../..');
export const INPUTS = [
    'public/mission-control/module-data.js',
    'public/jsh/digital-decisions-lab/social-intelligence/index.html',
    'public/jsh/digital-decisions-lab/privacy-security/index.html',
    'public/jsh/digital-decisions-lab/digital-citizenship/index.html',
    'public/jsh/digital-decisions-lab/professional-brand/index.html',
    'public/educational-games/read-the-signal/index.html',
    'public/espanol/el-mundial/index.html',
    'public/espanol/el-mundial/story.js',
    'public/espanol/el-mundial/player.js',
    'scripts/demo-seed/base-seed.mjs',
    'scripts/demo-seed/play.mjs',
    'tests/helpers/lab-walk.mjs',
];
export function inputsHash() {
    const h = createHash('sha256');
    for (const f of INPUTS) { h.update(f + '\0'); h.update(existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f)) : 'missing'); h.update('\0'); }
    return h.digest('hex').slice(0, 16);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    let have = null;
    try { have = JSON.parse(readFileSync(join(HERE, 'seed.json'), 'utf8')).inputs || null; } catch (e) { /* no seed yet */ }
    const need = have !== inputsHash();
    console.log(need ? `yes: the seed was made from ${have || 'nothing'}, its inputs are now ${inputsHash()}` : 'no: the committed seed is current');
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `reseed=${need}\n`);
}
