// The Whole Computer (AA-220, WC1): the practice laptop's rules (public/simulations/the-whole-computer/model.js), played by
// thousands of made-up students, and the page's promises that a string can hold. Part of `npm test`.
// The approved build's own check ran 20,000 random students per job; WHOLE_RUNS=20000 does that here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const M = createRequire(import.meta.url)('../public/simulations/the-whole-computer/model.js');
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), DIR = 'public/simulations/the-whole-computer/';
const [PAGE, SITE, SHELL, SCREENS, PLAY, CSS] = ['index.html', 'site.js', 'shell.js', 'screens.js', 'play.js', 'lesson.css'].map((f) => read(DIR + f));
const RUNS = Number(process.env.WHOLE_RUNS || 1500);
// The same made-up students every run, so a failure can be seen again.
let seed = 20261226; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const scored = (w) => !w.tour && !w.guide && !w.qc;

test('every job: always taking the next right step finishes it, with no miss, a hint for every step, and exactly its level\'s skills', () => {
    for (const id in M.W) {
        const L = M.start(id), seen = new Set();
        for (let n = 0; !L.done; n++) {
            const t = M.target(L); assert.ok(n < 110, `${id} never ends`); assert.ok(M.offers(L).includes(t), `${id}: ${t} is not on the screen`);
            if (!L.w.tour) { seen.add(M.skillAt(L)); assert.ok(M.hintText(L), `${id}: no hint at ${t}`); }
            M.act(L, t);
        }
        assert.deepEqual(L.miss, {}, id);
        if (scored(L.w)) assert.deepEqual([...seen].sort(), [...M.LV[L.w.lv]].sort(), `${id}: the skills it checks`);
    }
});
test(`no random student gets stuck (${RUNS} for each job)`, () => {
    for (const id in M.W) for (let r = 0; r < RUNS; r++) {
        const L = M.start(id), log = [];
        for (let i = 0, k = 1 + rnd() * 40 | 0; i < k && !L.done; i++) { const o = M.offers(L).filter((x) => x !== 'skip'), a = o[rnd() * o.length | 0]; log.push(a); M.act(L, a); }
        for (let s = 0; !L.done; s++) {
            const t = M.target(L), at = `${id} at ${t} after ${log.slice(-6).join(' ')}`;
            assert.ok(s < 140, `stuck: ${at}`); assert.ok(M.offers(L).includes(t), `not on the screen: ${at}`);
            if (!L.w.tour) assert.ok(M.hintText(L) && !/undefined/.test(M.hintText(L) + L.say), `no hint: ${at}`);
            if (scored(L.w)) assert.ok(M.LV[L.w.lv].includes(M.skillAt(L)), `a skill from another level: ${at}`);
            M.act(L, t);
        }
    }
});
test('26 skills, 43 checks: the catalog, the registry and the lesson say the same thing', () => {
    const cat = JSON.parse(read('public/data/skills.json')), all = cat.skills || cat, reg = JSON.parse(read('public/data/modules-registry.json')), row = (reg.modules || reg).find((m) => m.id === 'the-whole-computer');
    assert.equal(Object.keys(M.SK).length, 26);
    const ids = new Set(Object.values(row.items).flatMap((i) => i.skills));
    assert.deepEqual([ids.size, [...ids].every((s) => s.startsWith('dc.device.'))], [26, true]);
    assert.deepEqual(Object.keys(row.items).sort(), Object.keys(M.LV).flatMap((l) => M.LV[l].map((s) => `${l}:${s}`)).sort());
    for (const [key, item] of Object.entries(row.items)) { const c = all[item.skills[0]], k = M.SK[key.split(':')[1]]; assert.deepEqual([c.studentName, c.canDo], [k.n, k.line], `${key}: the name and the "I can" line, word for word`); }
    assert.equal(row.levels.length, 8);
});
test('the page: the real site nav, no outside requests, the lesson files by name', () => {
    assert.match(PAGE, /<!-- BEGIN GENERATED NAV -->[\s\S]*class="ab-bar ab-lesson"[\s\S]*<!-- END GENERATED NAV -->/);
    assert.match(CSS, /:root\{--nav:var\(--site-h,0px\)\}/); assert.doesNotMatch(CSS, /#nav\b/);
    assert.match(CSS, /#app\{position:fixed;inset:var\(--nav\) 0 0;/);
    for (const [n, s] of Object.entries({ SITE, SHELL, SCREENS, PLAY, CSS })) assert.deepEqual((s.match(/https?:\/\/[^\s'")]+/g) || []).filter((u) => !/w3\.org|gstatic\.com\/firebasejs/.test(u)), [], n);
});
test('nothing a student types is read, saved or sent: there is no field to type in, and no key is kept', () => {
    for (const s of [PAGE.replace(/<!-- BEGIN GENERATED NAV[\s\S]*END GENERATED NAV -->/, ''), SITE, SHELL, SCREENS, PLAY]) assert.doesNotMatch(s, /<(input|textarea|form)\b|contenteditable/i);
    assert.doesNotMatch(PAGE, /message-hq/);
    const keys = new Set([...(SITE + SHELL + PLAY).matchAll(/(?:track|send)\('(?:track'\s*,\s*')?\w+'\s*,\s*\{([^}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/(?:^|,)\s*(\w+)\s*[:,}]/g)].map((x) => x[1])));
    for (const k of keys) assert.ok(['level', 'item', 'match', 'firstTry', 'choice', 'try', 'mode', 'step'].includes(k), `an event field nobody listed: ${k}`);
});
test('page listeners a scene adds are taken away when a student leaves it, and only this lesson\'s', () => {
    assert.match(SHELL, /const onDoc=.*offDoc=/); assert.doesNotMatch(SHELL + PLAY, /document\.addEventListener\s*=/);
    assert.match(PLAY, /function goHome\(\)\{[^\n]*offDoc\(\)/); assert.equal((PLAY.match(/document\.addEventListener\(/g) || []).length, 1, 'only the text-selection listener stays on');
});
test('no company names or logos on the practice laptop, apart from the teacher notes, the line that says what a browser is, and the Word file type', () => {
    const said = (SHELL + SCREENS + PLAY + read(DIR + 'model.js')).replace(/^\s*(\/\/|\/\*).*$/gm, '');
    assert.match(PLAY, /Not made by or connected with Google\./);
    assert.deepEqual([...new Set((said.match(/Google|Gmail|Chrome\b|Microsoft|ChromeOS/g) || []))].sort(), ['Chrome', 'Google', 'Microsoft']);
});
