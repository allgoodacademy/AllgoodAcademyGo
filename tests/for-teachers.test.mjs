// THE FOR TEACHERS PAGES (AA-261, OA2): the public page says what the lesson and skills.json say, the hub has every guide
// once, the standards page is the data, and the old addresses still work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { GUIDES, hasGuide } from '../public/mission-control/plan-config.js';
import { ROWS, FILTERS, rowFor, playbookUrl } from '../public/for-teachers/hub-data.js';
import { WHATS_NEW } from '../public/for-teachers/whats-new.js';

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const has = (p) => existsSync(new URL(`../${p}`, import.meta.url));
const json = (p) => JSON.parse(read(p));
const REG = json('public/data/modules-registry.json').modules, SKILLS = json('public/data/skills.json').skills, STD = json('content/standards.json');
const HELD = Object.keys(STD.held).filter((k) => k !== '_');
const page = read('public/for-teachers/index.html');
const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const main = plain(/<main[\s\S]*<\/main>/.exec(page)[0].replace(/<!--[\s\S]*?-->/g, ''));

const L = vm.runInNewContext(`${read('public/simulations/what-did-you-just-tell-it/model.js')}\n;({ T1, R })`, { window: {}, console });

test("the message to try is the lesson's own: words, kept lines and replies", () => {
    const list = /<ul data-nojs>([\s\S]*?)<\/ul>/.exec(page)[1];
    assert.deepEqual([...list.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1])), [...L.T1].map((p) => p.say), 'without JavaScript the page lists the same parts');
    assert.match(page, /<script src="\/simulations\/what-did-you-just-tell-it\/model\.js" defer>/);
    const js = read('public/for-teachers/try-it.js');
    assert.match(js, /R\.t1\(on\)/); assert.match(js, /T1\.forEach/);
    for (const p of L.T1) assert.ok(!js.includes(p.say) && !js.includes(p.mem), 'no copy of the lesson\'s words in try-it.js');
    assert.ok(L.R.t1({ quiz: true }).length > 10);
    // Nothing tapped is saved or sent.
    assert.doesNotMatch(js, /fetch\(|sendBeacon|gtag|Telemetry|localStorage|sessionStorage|AuthCore/);
});

test('the sample report is labelled, and its skills are what the lesson proves, in skills.json\'s words', () => {
    const rep = plain(/<div class="wide ft-report">[\s\S]*?<\/dl>/.exec(page)[0]);
    assert.ok(rep.includes('Sample class'));
    const proves = [...new Set(Object.values(REG.find((m) => m.id === 'what-did-you-just-tell-it').items).flatMap((i) => i.skills))];
    const names = [...page.matchAll(/<dt>([^<]+)<\/dt><dd>\d+%/g)].map((m) => plain(m[1]));
    assert.deepEqual([...names].sort(), proves.map((k) => SKILLS[k].name).sort());
    const first = proves.map((k) => SKILLS[k]).find((s) => s.name === names[0]);
    assert.ok(rep.includes(first.canDo), first.canDo);
});

test('the public page: the order, the tour, the form, no counts that go stale, no Firebase', () => {
    const at = ['Your students make the call', 'Then you see what to talk about', 'And the plan is already written', 'More to start with', 'Teachers ask', 'Want to pilot a lesson?'].map((t) => main.indexOf(t));
    assert.ok(at.every((x) => x >= 0)); assert.deepEqual([...at].sort((a, b) => a - b), at);
    assert.match(page, /data-welcome-video="for-teachers"/); assert.match(page, /id="message"[\s\S]*data-contact-form/);
    assert.doesNotMatch(page, /<script[^>]+src="[^"]*(firebase|auth-core|telemetry|session-hook|pageview)/);
    assert.match(read('public/for-teachers/hub.js'), /if \(host && hinted\(\)\)/);
    assert.doesNotMatch(main, /\bgrades? \d|middle school|high school/i);
    for (const m of page.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) { const p = m[1]; if (/^\/(mission-control\/)?$/.test(p)) continue; assert.ok(has(`public${p}${p.endsWith('/') ? 'index.html' : ''}`), p); }
});

test('the hub: every guide a teacher can get is on exactly one row, and every row is a lesson', () => {
    const shown = ROWS.flatMap((r) => [r.guide, ...(r.more || []).map((x) => x.guide)]).filter(Boolean);
    assert.deepEqual([...shown].sort(), GUIDES.filter(hasGuide).map((g) => g.id).sort());
    const links = ROWS.flatMap((r) => [r.sheet, ...(r.more || []).map((x) => x.href)]).filter(Boolean);
    for (const g of GUIDES) for (const l of [g.sheetUrl, g.paperUrl]) if (l) assert.equal(links.filter((x) => x === l).length, 1, `${g.id}: ${l}`);
    for (const l of links) assert.ok(has(`public${l}index.html`), l);
    for (const r of ROWS) {
        const m = REG.find((x) => x.id === r.item);
        assert.ok(m, r.item); assert.equal(r.img, m.thumb, `${r.item}: the thumbnail`);
        if (!r.pack) assert.equal(r.name.toLowerCase(), m.name.toLowerCase(), r.item);
        assert.ok(FILTERS.some(([id]) => id === r.g)); assert.equal(rowFor(m), r);
    }
});

test('a Playbook button only where the playbook exists', () => {
    const made = readdirSync(new URL('../content/playbooks/', import.meta.url)).map((f) => f.replace(/\.json$/, '')).sort();
    assert.deepEqual(ROWS.filter((r) => r.playbook).map((r) => r.item).sort(), made);
    for (const id of made) {
        assert.ok(has(`public${playbookUrl(id)}index.html`), id);
        const d = json(`content/playbooks/${id}.json`), html = read(`public${playbookUrl(id)}index.html`);
        assert.equal(/Why I built this/.test(html), !!d.whyIBuiltThis, `${id}: "Why I built this" shows only with William's words`);
        if (d.whyIBuiltThis) assert.match(html, /Why I built this<\/h2>[\s\S]*?<p>William<\/p>\n<\/section>/, `${id}: his words are signed`);
        for (const f of d.whatWeKnow) assert.ok(html.includes(`href="${f.url}"`), f.url);
    }
});

test('the standards page is the data: each lesson once, with its codes, or in a named list', () => {
    const B = require('../scripts/build-for-teachers.js');
    const html = read('public/for-teachers/standards/index.html');
    const trs = new Map([...html.matchAll(/<tr[^>]*>\s*<th scope="row"[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => [plain(m[1]), plain(m[2])]));
    const off = new Set([...STD.noneYet, ...HELD, ...REG.filter((m) => m.hidden).map((m) => m.id)]);   // a hidden lesson isn't out yet
    assert.equal(trs.size, REG.length - off.size, 'every module is a row or in a named list');
    for (const m of REG) {
        const row = trs.get(plain(m.name));
        if (off.has(m.id)) { assert.equal(row, undefined, `${m.id} is held back, so it has no row`); continue; }
        assert.ok(B.standardsOf(m).length && row, `${m.id} has no standards: tag its items, or add it to noneYet in content/standards.json`);
        // Every code an item's skill carries is in the row, read here straight from skills.json.
        // A retired item (a story's first version) is not taught any more, so it claims nothing.
        // A lesson content/standards.json tags by hand shows those codes instead, and an Español course the ones it checks.
        const codes = STD.casel[m.id] || (m.course && m.teacher.checked.map((x) => x.code)) || Object.values(m.items || {}).filter((i) => !i.retired).flatMap((i) => i.skills || []).flatMap((k) => SKILLS[k].standards || []);
        for (const c of new Set(codes)) assert.ok(row.includes(c.replace(/^\S+ /, '')), `${m.id}: ${c}`);
    }
    // A course: checked and practiced said apart, each standard once (AA-268).
    const es = REG.find((m) => m.id === 'espanol-n1-u1');
    assert.equal(trs.get(plain(es.name)), 'Checked in Week 4: ACTFL Interpretive Communication Practiced, not scored: ACTFL Interpersonal Communication, Relating Cultural Practices to Perspectives, Language Comparisons');
    for (const id of STD.noneYet) assert.equal(B.standardsOf(REG.find((m) => m.id === id)).length, 0, `${id} has standards now: take it off noneYet`);
    for (const id of HELD) assert.ok(B.disagreement(REG.find((m) => m.id === id)), `${id}: the two files agree now, so take it off held`);
    assert.match(plain(html), /built around CASEL competencies/);
    assert.doesNotMatch(plain(html), /(every|all) lessons? (is|are|meet)/i);
});

// AA-261: four labs once carried ISTE 2b and 2c in their 2016 sense, which the current standards give to something else.
test('every ISTE code a registry row claims is a current one, and one of its items teaches it', () => {
    for (const m of REG) {
        const claims = (m.skillTags || []).filter((t) => t.framework.toUpperCase() === 'ISTE').map((t) => t.code);
        const taught = new Set(Object.values(m.items || {}).flatMap((i) => i.skills || []).flatMap((k) => SKILLS[k].standards || []));
        for (const c of claims) {
            assert.match(c, /^1\.[1-7]\.[a-d]$/, `${m.id}: write ISTE "${c}" in the current form, 1.x.y (iste.org/standards/students)`);
            assert.ok(taught.has(`ISTE ${c}`), `${m.id}: the registry claims ISTE ${c}, but no item's skill carries it. Fix the tag, or the skill in skills.json`);
        }
    }
});

test('the article and the teacher sheet name the same ISTE codes as the standards page', () => {
    const B = require('../scripts/build-for-teachers.js');
    const iste = (id) => B.standardsOf(REG.find((m) => m.id === id)).filter((c) => c.startsWith('ISTE ')).map((c) => c.slice(5));
    const a = json('content/articles.json').articles.find((x) => x.slug === 'digital-citizenship-lessons').standards;
    for (const [lab, , codes] of a.rows) assert.deepEqual(codes.split(', '), iste(REG.find((m) => m.name === lab).id), `content/articles.json: ${lab}`);
    assert.deepEqual(iste('ddc'), ['1.2.a', '1.2.b', '1.2.c', '1.2.d', '1.3.b', '1.6.b'], 'the sheet writes these as a range: change its footer too');
    assert.match(read('public/for-teachers/digital-decisions-teacher-sheet/index.html'), /ISTE Standards for Students 1\.2\.a&ndash;1\.2\.d, 1\.3\.b and 1\.6\.b ·/);
});

test("what's new: newest first; links work", () => {
    assert.equal(WHATS_NEW[0].title, 'New simulation: Talking Through Conflict');
    for (const n of WHATS_NEW) { assert.ok(n.title && n.text); if (n.href) assert.ok(has(`public${n.href}index.html`), n.href); }
});

test('old addresses: #guides goes to For teachers, and Mission Control has no guides tab left', () => {
    assert.match(read('public/dashboard/index.html'), /location\.hash === '#guides' && !student\) location\.replace\('\/for-teachers\/'\)/);
    assert.doesNotMatch(read('public/mission-control/teacher.js'), /data-pane="guides"|pane-guides|renderGuides/);
    for (const f of ['real-world-ready-teacher-sheet/index.html', 'real-world-ready-paper/index.html', 'digital-decisions-teacher-sheet/index.html', 'room-to-think-teacher-sheet/index.html', 'guides/what-did-you-just-tell-it-lesson-plan-v1.0.pdf', 'guides/talking-through-conflict-lesson-plan-v1.0.pdf']) assert.ok(has(`public/for-teachers/${f}`), f);
});

test('guide_download keeps its fields, and only Storage decides who gets a paid PDF', () => {
    const js = read('public/js/guide-actions.js');
    for (const via of ["'site' : 'tpt'", "via: 'site'", "via: 'pro'"]) assert.ok(js.includes(via), via);
    assert.match(js, /getDownloadURL/);
    assert.match(read('public/for-teachers/hub.js'), /data-guide-path/);
    for (const g of GUIDES.filter((x) => x.storagePath)) assert.ok(!g.pdfUrl, g.id);
});
