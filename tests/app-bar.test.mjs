// THE SITE MENU (AA-261, AA-264): every page carries the dashboard's own bar, generated. Its tabs are the dashboard's, in
// the same order, with the same names and icons, and each opens the matching one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { TABS } = require('../nav/app-bar.js');
const { PAGES, tabOf, urlOf } = require('../nav/nav.js');
const MODULES = require('../public/data/modules-registry.json').modules;
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const show = read('public/dashboard/showcase.js');
const dash = new Function(`return ${/const TABS = (\[\[.*?\]\]);/.exec(show)[1]}`)();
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

test('every page carries it with its own tab marked, keeps the visit-source script and loads nothing', () => {
    for (const p of PAGES) {
        const bar = barOf(read(p.file));
        assert.match(bar, /ag_src/, p.file);
        assert.doesNotMatch(bar, /<script[^>]+src=/, `${p.file}: nothing loads with the bar`);
        if (p.sourceOnly) { assert.doesNotMatch(bar, /ab-bar/, 'the dashboard draws its own'); continue; }
        const marked = [...bar.matchAll(/<a class="ab-(?:tab|pill)[^"]*" href="([^"]+)" aria-current="page"/g)].map((m) => m[1]);
        const tab = tabOf(p);
        const to = { signin: '/mission-control/', help: '/help/' }[tab] || (TABS.find(([id]) => id === tab) || [])[3];
        assert.deepEqual(marked, to ? [to] : [], p.file);
        if (p.activity) assert.ok(tab, `${p.file}: a lesson always has a tab`);
    }
});

test('a lesson is marked under the tab the dashboard shows it in', () => {
    const tab = (url) => tabOf(PAGES.find((p) => urlOf(p.file) === url));
    for (const m of MODULES.filter((x) => x.url && x.pack === 'espanol' && PAGES.some((p) => urlOf(p.file) === x.url))) assert.equal(tab(m.url), 'espanol', m.id);
    assert.equal(tab('/simulations/watercycle/'), 'sims');
    assert.equal(tab('/educational-games/takethebait/'), 'games');
    assert.equal(tab('/educational-games/digital-decisions/'), 'labs', 'a Challenge sits with the Labs of its pack');
    assert.equal(tab('/jsh/skills-labs/make-the-call/'), 'labs');
    assert.equal(tab('/videos/why-your-brain/why-you-forget-what-you-studied/'), 'videos');
});
