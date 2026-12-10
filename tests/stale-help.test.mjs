// The stale-help check (AA-74): no Help Center article, Playbook entry or Insider Help/Playbook
// page names a retired Insider route or page, a retired Mission Control status word, the yearly
// cleanup or the cancelled panel. The list and scanner: scripts/lib/stale-help.js; the same
// scan runs as check-invariants.js [help-words].
// Run: node --test tests/stale-help.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { scan, surfaces } = require('../scripts/lib/stale-help.js');
const root = new URL('..', import.meta.url).pathname;
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const list = (dir, out = []) => { for (const f of readdirSync(join(root, dir))) { const rel = join(dir, f); if (statSync(join(root, rel)).isDirectory()) list(rel, out); else out.push(rel); } return out; };

test('the scanner catches each retired thing', () => {
    const bad = [
        'Open **Users** and search.', 'Go to #/overview first.', 'See #/classrooms for every class.', 'Insider → Courses shows it.',
        'Two students need attention.', 'She is at risk.', 'needs-attention', 'Mark them Struggling.',
        'The yearly cleanup workflow runs in June.', 'retention-cleanup.yml', 'Use the Ask Claude panel.',
    ];
    for (const line of bad) assert.ok(scan(line).length, `should flag: ${line}`);
});

test('the scanner leaves what is live alone', () => {
    const fine = [
        '**Class** → **Overview** → **Assign several**',        // Mission Control's Overview tab
        'Needs support is `struggling` in the code.',              // a code span
        'One class: #/classrooms/ABC123 still opens.',             // a class code route is live
        'Pro has a yearly plan and a monthly plan.',               // billing, not cleanup
        'Open **People** → **Classes**. **Today** → **All time**.',
        'Quiet: no learning action for 4 days.',
    ];
    for (const line of fine) assert.deepEqual(scan(line), [], `should pass: ${line}`);
});

test('every Help and Playbook surface is free of retired words', () => {
    const all = surfaces({ read, list, vm });
    assert.ok(all.filter((s) => s.file.endsWith('.md')).length >= 10, 'reads the Playbook entries');
    assert.ok(all.some((s) => s.file === 'public/help/help-data.js' && s.text.length > 1000), 'reads the Help Center articles');
    const ins = all.find((s) => s.file.startsWith('public/insider/index.html'));
    assert.ok(ins && !ins.missing && /Playbook/.test(ins.text), 'reads Insider\'s Help and Playbook pages');
    const hits = all.flatMap((s) => scan(s.text).map((h) => `${s.file}:${h.line} "${h.match}" (${h.why})`));
    assert.deepEqual(hits, []);
});
