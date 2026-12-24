// THE PRIVACY PAGE (AA-198, PP2): short, and every address other pages link to still lands.
// William approved the words on 2026-12-24. What each promise rests on is tested where it lives:
// policies.test.mjs (retention, deletion), visit-counts.test.mjs, activity-off.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const page = read('public/privacy.html');
const main = /<main[\s\S]*?<\/main>/.exec(page)[0].replace(/<!--[\s\S]*?-->/g, '');
const words = main.replace(/<noscript>[\s\S]*?<\/noscript>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

test('it stays under 900 words, with plain headings and no section numbers', () => {
    assert.ok(words.split(' ').length < 900, `${words.split(' ').length} words`);
    assert.deepEqual([...main.matchAll(/<h2[^>]*>([^<]*)/g)].map((m) => m[1]), ['The short version', 'What we collect', 'How we use it', 'Cookies and tracking',
        'Who helps us run the site', 'Children under 13', 'How long we keep it', "See or delete a student's data", 'Schools', 'Security', 'Changes and contact']);
    assert.doesNotMatch(words, /\bSection \d/);
});

test('every link to a part of the page lands on a part that exists', () => {
    const ids = new Set([...page.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
    for (const id of ['cookies', 'turn-off', 'activity', 'retention', 'deletion']) assert.ok(ids.has(id), `#${id}`);
    const bad = [], found = [];
    const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).forEach((e) => {
        const f = `${dir}/${e.name}`;
        if (e.isDirectory()) { if (!['node_modules', 'public/demo'].includes(e.name) && f !== 'public/demo') walk(f); return; }
        if (!/\.(html|m?js|json|md)$/.test(e.name)) return;
        for (const m of read(f).matchAll(/privacy\.html#([a-z][a-z0-9-]*)/g)) { found.push(m[1]); if (!ids.has(m[1])) bad.push(`${f}: #${m[1]}`); }
    });
    ['public', 'functions', 'docs', 'nav', 'scripts'].forEach(walk);
    for (const id of ['cookies', 'activity', 'retention', 'deletion']) assert.ok(found.includes(id), `something links to #${id}`);
    assert.deepEqual(bad, []);
});

test('nothing points at a numbered section of it any more', () => {
    const bad = [];
    const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).forEach((e) => {
        const f = `${dir}/${e.name}`;
        if (e.isDirectory()) { if (e.name !== 'node_modules' && f !== 'public/demo') walk(f); return; }
        // The 2026-09 audit describes the page as it was then.
        if (/\.(html|m?js|md)$/.test(e.name) && f !== 'docs/privacy-document-audit.md' && /privacy(\.html| policy| page)[`)]*,? (§|section )\d/i.test(read(f))) bad.push(f);
    });
    ['public', 'functions', 'docs', 'nav', 'scripts'].forEach(walk);
    assert.deepEqual(bad, []);
});
