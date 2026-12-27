// THE APP BAR (AA-261): the For teachers pages carry the dashboard's own bar, generated. Its tabs are the dashboard's, in
// the same order, with the same names and icons, and each opens the matching one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { TABS } = require('../nav/app-bar.js');
const { PAGES } = require('../nav/nav.js');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const show = read('public/dashboard/showcase.js');
const dash = new Function(`return ${/const TABS = (\[\[.*?\]\]);/.exec(show)[1]}`)();
const appPages = PAGES.filter((p) => p.skin === 'app');
const barOf = (html) => /<!-- BEGIN GENERATED NAV -->[\s\S]*?<!-- END GENERATED NAV -->/.exec(html)[0];

test("the tabs are the dashboard's: same order, names and icons", () => {
    assert.deepEqual(TABS.map(([id, name, short]) => [id, name, short]), dash);
    for (const [id, , , , , svg] of TABS) {
        const theirs = new RegExp(`\\n    ${id}: '(<svg[^']*</svg>)'`).exec(show);
        assert.ok(theirs, `showcase.js UI has an icon for ${id}`);
        const path = (s) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
        assert.equal(path(svg), path(theirs[1]), id);
    }
});

test('each tab opens the matching dashboard tab; Class is a teacher\'s only, For teachers is never a student\'s', () => {
    for (const [id, , , href, who] of TABS) {
        assert.equal(href, id === 'teachers' ? '/for-teachers/' : id === 'home' ? '/' : `/#${id}`);
        assert.equal(who || '', id === 'class' ? 'teacher' : id === 'teachers' ? 'adult' : '');
    }
    assert.match(show, /PAGE_TABS = \{ teachers: '\/for-teachers\/' \}/);
    assert.match(show, /v === 'class' \|\| PAGE_TABS\[v\] \? ' sc-tonly' : ''/, 'and on the dashboard both are the teacher\'s side only');
});

test('only the pages of AA-261 carry it, and it keeps the visit-source script', () => {
    assert.deepEqual(appPages.map((p) => p.file).sort(), ['public/for-teachers/index.html', 'public/for-teachers/standards/index.html', 'public/for-teachers/talking-through-conflict/index.html', 'public/for-teachers/what-did-you-just-tell-it/index.html']);
    for (const p of appPages) {
        const bar = barOf(read(p.file));
        assert.match(bar, /ag_src/, p.file);
        assert.doesNotMatch(bar, /<script[^>]+src=/, 'nothing loads with the bar');
        assert.equal((bar.match(/aria-current="page"/g) || []).length, 1, p.file);
    }
});
