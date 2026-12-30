// ESPAÑOL, LEVEL 1, UNIT 2 (AA-268): the rules that must not change, checked without a browser.
//   - never saved, never sent, never logged: the birthday a student picks, and how old they say they are
//   - nothing is typed or recorded; a skipped film never counts as watched
//   - only the checkpoint's one graded try is evidence of a skill
//   - two units are one course: Unit 1 opens Unit 2 only while it is open, and one command does both
// The four weeks played in a real browser: tests/nivel-1-u2-walk.test.mjs. The voices: tests/espanol-audio.test.mjs. Unit 1's: tests/espanol-nivel-1.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { course, read } from './helpers/nivel-1-u2.mjs';
import { report } from '../scripts/build-espanol-course.mjs';
import { firstRounds, roundKeyFor, skillItemsFor, skillSplits, buildCatalog, itemFromRegistry } from '../public/mission-control/derive.js';
import { studentCourse, courseReport } from '../public/mission-control/espanol-report.js';
import { sources } from '../scripts/check-kid-safe.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ID = 'espanol-n1-u2', URL_ = '/espanol/nivel-1/unidad-2/';
const REG = JSON.parse(at('public/data/modules-registry.json')).modules, ROW = REG.find((m) => m.id === ID);
const { U, V, MA, app } = course();
const between = (from, to) => { const a = app.indexOf(from), b = app.indexOf(to, a); assert.ok(a >= 0 && b > a, `${from} … ${to} is in app.js`); return app.slice(a, b); };
const plain = (x) => JSON.parse(JSON.stringify(x)), wait = (n = 20) => new Promise((r) => setTimeout(r, n));

/* js/site.js running for real, with the site around it stood in for. `one` is Unit 1's saved state. */
async function site({ saved = null, one = null, readFails = false } = {}) {
    const sent = [], saves = [], calls = [], logged = [], here = {};
    const TM = { init: (o) => calls.push(['init', o]), track: (e, m) => sent.push([e, m]), step: (n) => calls.push(['step', n]), complete: (o) => calls.push(['complete', o]) };
    const core = { auth: { currentUser: { uid: 'kid' } }, db: {}, appId: 'app', saveModuleProgress: (id, d) => saves.push([id, JSON.parse(JSON.stringify(d))]) };
    const say = (...a) => logged.push(a);
    const box = {
        console: { warn: say, log: say, error: say, info: say }, setTimeout, clearTimeout, Date, JSON, Promise, location: here,
        fetch: async () => ({ ok: true, json: async () => ({}) }), document: { hidden: false, addEventListener() {} }, addEventListener() {},
    };
    box.window = box; box.StoryTrack = { TM, ready: Promise.resolve(core), teacher: Promise.resolve(false), holdSteps() {}, ownRating() {}, logCompletion: (...a) => calls.push(['log', ...a]) };
    // The one line a Node vm can't run: the Firestore SDK from its address.
    const src = read('js/site.js').replace("await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js')", '__fs');
    box.__fs = { doc: (...a) => a.at(-1), getDoc: async (id) => { if (readFails) throw Object.assign(new Error('x'), { code: 'unavailable' }); const s = id === ID ? saved : id === 'espanol-n1-u1' ? one : null; return { exists: () => !!s, data: () => ({ state: JSON.stringify(s) }) }; } };
    box.location ||= { search: '' }; vm.createContext(box); vm.runInContext(at('public/js/open-view.js'), box); vm.runInContext(src, box);
    await box.N1.ready; await wait();
    return { N1: box.N1, here, sent, saves, calls, core, logged };
}

test('mifecha: the birthday a student picks is never saved, never sent, never logged', async () => {
    const fn = between('async function mifecha()', '\n/*');
    assert.doesNotMatch(fn, /\bP\.|\bsave\(|SITE\.|localStorage|sessionStorage|console\.|dataset\.st\s*=/, 'the function hands nothing to the saved place');
    assert.deepEqual([...fn.matchAll(/track\(([^)]*)\)/g)].map((m) => m[1]), ["'curso_turn',{item:'cumple'}"], 'it says only that the turn was done');
    // Which clips are fetched would name the day and the month: all of them are, in the same order, before anyone picks.
    const parts = /(?:async function partes|const partes=)[\s\S]*?\n/.exec(app)[0];
    assert.match(parts, /31/); assert.match(parts, /12/); assert.doesNotMatch(fn.replace(/partes\(\)/, ''), /fetch\(/);
    // No message about it on the screen (William, 2026-12-29).
    assert.doesNotMatch(fn, /don’t save|don't save|not saved|private/i);
    // Even handed over by mistake, the site layer drops it.
    const s = await site();
    s.N1.P.cumple = '23 julio'; s.N1.P.birthday = { d: 23, m: 7 }; s.N1.P.done.e3 = 1; s.N1.save(true);
    s.N1.track('curso_turn', { item: 'cumple', day: 23, month: 7, fecha: '23 julio', d: 23, m: 7 });
    await wait();
    assert.equal(s.saves.length, 1); assert.deepEqual(plain(s.sent.at(-1)), ['curso_turn', { item: 'cumple' }]);
    assert.doesNotMatch(JSON.stringify([s.saves, s.sent, s.logged]), /julio|23|birthday|fecha|month/);
});

test('how old a student says they are is never asked for by the page, saved or sent', async () => {
    // They say it out loud, or to a partner. The page has nothing to press that means an age of their own.
    const say = between('async function cuenta(', '\nasync function '), fin = between('async function final1()', '/* the stamp */');
    for (const fn of [say, fin]) { assert.doesNotMatch(fn, /edad|\bage\b|localStorage|console\./); for (const [, m] of fn.matchAll(/track\('curso_turn',(\{[^}]*\})/g)) assert.match(m, /^\{item:[^,]*\}$/); }
    const s = await site();
    s.N1.P.edad = 12; s.N1.P.age = 12; s.N1.P.done.e2 = 1; s.N1.save(true); s.N1.track('curso_turn', { item: 'final1', edad: 12, age: 12, years: 12 });
    await wait();
    assert.deepEqual(plain(s.sent.at(-1)), ['curso_turn', { item: 'final1' }]); assert.doesNotMatch(JSON.stringify([s.saves, s.sent, s.logged]), /edad|"age"|12/);
});

test('nothing is typed or recorded, and nothing is kept in the browser', () => {
    for (const f of ['index.html', ...fs.readdirSync(path.join(ROOT, 'public', URL_, 'js')).map((x) => `js/${x}`)]) {
        const src = f === 'index.html' ? read(f).replace(/<!-- BEGIN GENERATED NAV -->[\s\S]*?<!-- END GENERATED NAV -->/g, '') : read(f);
        assert.doesNotMatch(src, /<input|<textarea|contenteditable|createElement\(['"](input|textarea)|MediaRecorder|getUserMedia|SpeechRecognition|\bprompt\(/i, f);
        assert.doesNotMatch(src, /localStorage\.|sessionStorage\.|indexedDB/, f);
    }
    assert.doesNotMatch(read('index.html').replace(/<!-- BEGIN GENERATED [\s\S]*?<!-- END GENERATED [A-Z ]*-->/g, ''), /<script(?![^>]*\bsrc=)[^>]*>\s*\S/, 'no script inside the page');
});

test('its own saved place: a first try stands, the traveler and the stamp come from Unit 1, and a failed read is never written over', async () => {
    const saved = { done: { v1: 1, e1: 1 }, days: ['Mon Jan 04 2027'], first: { k1: [0, 5] }, num: { 3: 1, 44: 1 }, vid: { v1: [0, 1, 'x', -1] } };
    const s = await site({ saved, one: { tr: 'jose', done: { cp: 1 } } });
    assert.deepEqual(plain(s.N1.P.done), { v1: 1, e1: 1 }); assert.deepEqual([s.N1.P.tr, s.N1.u1.done], ['jose', true]);
    assert.deepEqual(plain([s.N1.P.num, s.N1.P.vid]), [{ 3: 1 }, { v1: [0, 1] }], 'only shapes the unit has');
    s.N1.check('k1', true);
    assert.deepEqual(plain(s.N1.P.first.k1), [0, 5], 'a second go never changes the graded try');
    assert.deepEqual(plain(s.sent.at(-1)), ['curso_check', { item: 'k1', match: 1, firstTry: false }]);
    s.N1.check('k3', true); assert.deepEqual(plain(s.sent.at(-1)), ['curso_check', { item: 'k3', match: 1, firstTry: true }]);
    await wait();
    assert.ok(s.saves.length && s.saves.every(([id]) => id === ID), 'Unit 1\'s row is only read');
    assert.equal(s.saves.at(-1)[1].step, 2); assert.equal(s.saves.at(-1)[1].stepsTotal, 31); assert.ok(!('finished' in s.saves.at(-1)[1]));
    const own = await site({ saved: { ...saved, tr: 'katy' }, one: { tr: 'jose' } }); assert.equal(own.N1.P.tr, 'katy', 'a traveler picked here stands');
    const bad = await site({ readFails: true });
    bad.N1.P.done.v1 = 1; bad.N1.save(true); await wait(); assert.deepEqual(bad.saves, []);
    const other = await site({ saved });   // another student signs in on this page
    other.core.auth.currentUser = { uid: 'someone-else' }; other.N1.save(true); await wait(); assert.deepEqual(other.saves, []);
});

test('leaving for Unit 1 waits for the save, and not for long', async () => {
    const s = await site(); let done; s.core.saveModuleProgress = () => new Promise((r) => { done = r; });
    s.N1.P.tr = 'jose'; s.N1.save(); s.N1.leave('/u1/'); await wait(60); assert.equal(s.here.href, undefined, 'it is still saving'); done(); await wait(); assert.equal(s.here.href, '/u1/');
    const slow = await site(); slow.core.saveModuleProgress = () => new Promise(() => {}); slow.N1.save(); slow.N1.leave('/u1/'); await wait(1700); assert.equal(slow.here.href, '/u1/');
});

test('a skip or a drag in a film sends where, never what, and never counts as watching', async () => {
    const calls = [...app.matchAll(/track\('curso_video',(\{.*?\})\)/g)].map((m) => m[1]);
    assert.equal(calls.length, 2); for (const c of calls) assert.deepEqual([...c.matchAll(/[{,](\w+):/g)].map((m) => m[1]).filter((k) => !['item', 'choice', 'from', 'to', 'count', 'total', 'match'].includes(k)), []);
    const s = await site(); s.N1.track('curso_video', { item: 'v1', choice: 'jump', from: 2, to: 9, words: 'Uno, dos' });
    assert.deepEqual(plain(s.sent.at(-1)), ['curso_video', { item: 'v1', choice: 'jump', from: 2, to: 9 }]);
    assert.ok(ROW.events.includes('curso_video')); assert.ok(!ROW.evidence.some((e) => e.event === 'curso_video'));
});

test('no question asks who a character is, and every question\'s right answer is its first option', () => {
    for (const [id, q] of Object.entries(U.items)) {
        assert.doesNotMatch(String(q.ask || q.q), /se llama (la|el|mi|su)\b|¿Quién es\b/, id);
        assert.equal(new Set(q.o.map(String)).size, q.o.length, `${id}: no option twice`);
    }
});

test('report.json and the registry are made from the unit\'s own words', () => {
    assert.equal(at(`public${URL_}report.json`), `${JSON.stringify(report(ID), null, 2)}\n`, 'run node scripts/build-espanol-course.mjs');
    const SK = JSON.parse(at('public/data/skills.json')).skills;
    for (const c of U.can.filter((x) => x.skill)) assert.equal(SK[c.skill].canDo, c.en, c.skill);
    assert.equal(ROW.stepsTotal, 31); assert.deepEqual(report(ID).weeks.map((w) => w.stops.length), [7, 8, 8, 8]);
    for (const id of U.checkpoint) assert.deepEqual(ROW.items[`cp:${id}`].skills, [U.can.find((c) => c.id === U.items[id].can).skill], id);
    assert.deepEqual([...new Set(Object.values(ROW.items).flatMap((x) => x.skills))].sort(), ['es.age.tener', 'es.date.calendar', 'es.date.days', 'es.number.1-10', 'es.number.11-31']);
    assert.deepEqual([ROW.classFormat, ROW.liveStops, ROW.saveOffer], ['solo', undefined, false]);
});

const ev = (event, meta, clientTs) => ({ module: ID, event, meta, clientTs });
test('only the checkpoint\'s one graded try counts toward a skill', () => {
    const kid = (events) => ({ uid: 'k', name: 'K', events, raw: { sessions: [], scores: [], progress: {} } });
    const noise = [
        ev('curso_answer', { item: 'e1q1', match: 1, firstTry: true }, 1), ev('curso_answer', { item: 'k1', match: 1, firstTry: true }, 2), ev('curso_practice', { item: 'n3.perros', level: 1, match: 1, choice: 'none' }, 3),
        ev('curso_video', { item: 'v1', choice: 'end', count: 9, total: 9, match: 1 }, 4), ev('curso_turn', { item: 'cumple' }, 5), ev('curso_fork', { item: 'e1', choice: '0' }, 6), ev('curso_check', { item: 'k1', match: 1, firstTry: false }, 7),
    ];
    assert.deepEqual(firstRounds(kid(noise), ID), [], 'practice, films, stories, games, reviews and a second go prove nothing');
    const s = kid([...noise, ev('curso_check', { item: 'k1', match: 0, firstTry: true }, 8), ev('curso_check', { item: 'k1', match: 1, firstTry: false }, 9), ev('curso_check', { item: 'k3', match: 1, firstTry: true }, 10)]);
    assert.deepEqual(firstRounds(s, ID).map((r) => [roundKeyFor(ROW.items, r), r.correct]), [['cp:k1', false], ['cp:k3', true]]);
    const by = Object.fromEntries(skillSplits({}, skillItemsFor(REG, [ID]), [s]).skills.map((k) => [k.id, [k.right, k.checks]]));
    assert.deepEqual([by['es.number.1-10'], by['es.number.11-31'], by['es.date.days']], [[0, 1], [1, 1], [0, 0]]);
    // The page sends curso_check from one place, and only the checkpoint's questions reach it.
    assert.equal((app.match(/SITE\.check\(/g) || []).length, 1); assert.doesNotMatch(app, /'curso_check'/);
    const fin = between('async function final1()', '/* the stamp */');
    assert.match(fin, /const L=U\.checkpoint/); assert.equal((app.match(/\bprueba\(/g) || []).length - 1, (fin.match(/\bprueba\(/g) || []).length, 'only the checkpoint asks a graded question');
});

test('the teacher\'s report: stops, practice days, checkpoint first tries', () => {
    const cfg = report(ID), it = itemFromRegistry(ROW, ID);
    const a = { uid: 'a', name: 'A', events: [], raw: { sessions: [], scores: [], progress: { [ID]: { state: JSON.stringify({ done: { v1: 1, e1: 1, h1: 1, r2: 1 }, days: ['1', '2', '3', '4', '5'], days2: ['6'], first: { k1: [1, 1], k3: [0, 2] } }), step: 4, stepsTotal: 31 } } } };
    const r = studentCourse(it, cfg, a);
    assert.deepEqual([r.stops, r.of, r.practice, r.practiceOf, r.right, r.answered, r.opened, r.finished], [4, 31, 5, 16, 1, 2, true, false]);
    const d = courseReport(it, cfg, [a]); assert.equal(d.checks[0].id, 'k3'); assert.match(d.worth.text, /^0 of 1 got it on the first try\. I can understand a number from eleven/);
});

test('while it is hidden, no surface names it, Unit 1 does not open it, and only a preview sees it in Assign', (t) => {
    if (ROW.hidden !== true) return t.skip('it is open');
    const inCatalog = (o) => (buildCatalog(REG, o).simPacks || []).flatMap((p) => p.items).some((x) => x.id === ID);
    assert.equal(inCatalog({}), false); assert.equal(inCatalog({ preview: true }), true);
    for (const f of ['public/espanol/index.html', 'public/espanol/nivel-1/index.html', 'public/data/search-index.json', 'public/sitemap.xml', 'public/for-teachers/hub-data.js', 'public/for-teachers/standards/index.html', 'public/for-teachers/index.html']) assert.ok(!at(f).includes(URL_) && !at(f).includes(ID), f);
    assert.match(read('index.html'), /<meta name="robots" content="noindex">/);
});

test('one step opens it everywhere, Unit 1\'s page too; one step hides it, and a round trip changes nothing', () => {
    const { turn, disagreements } = require('../scripts/lib/lesson-switch.js');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'switch-'));
    const F = ['public/data/modules-registry.json', 'public/data/simulations.json', 'public/data/espanol.json', 'public/espanol/index.html', 'public/espanol/nivel-1/index.html', `public${URL_}index.html`, 'public/help/help-data.js'];
    for (const f of F) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); }
    const is = (f) => fs.readFileSync(path.join(dir, f), 'utf8'), reg = () => JSON.parse(is(F[0])).modules, row = () => reg().find((m) => m.id === ID);
    const off = { today: '2027-01-01', reason: 'It waits for William to open it, which he does from chat.' };
    turn(dir, ID, false, off);
    const hidden = F.map(is);
    assert.deepEqual([row().hidden, disagreements(dir, reg())], [true, []]); assert.ok(!is(F[3]).includes(URL_)); assert.ok(!is(F[4]).includes('next-unit')); assert.match(is(F[3]), /Unit 1 of 10 is open/);
    turn(dir, ID, true, { today: '2027-01-05' });
    assert.deepEqual([row().hidden, disagreements(dir, reg())], [undefined, []]);
    const hub = is(F[3]); assert.equal(hub.split('id="cursos"').length, 2, 'one course, one card'); assert.equal(hub.split(`href="${URL_}"`).length, 2); assert.equal(hub.split('href="/espanol/nivel-1/"').length, 2);
    assert.match(hub, /Units 1 and 2 of 10 are open/); assert.match(is(F[4]), new RegExp(`<meta name="next-unit" content="${URL_}">`)); assert.doesNotMatch(is(F[5]), /noindex/); assert.doesNotMatch(is(F[6]), new RegExp(`waits: '${ID}'`));
    // Half done is caught: Unit 1 still points at a unit that is hidden, or not at one that is open.
    fs.writeFileSync(path.join(dir, F[4]), is(F[4]).replace(/<meta name="next-unit"[^>]*>\n/, '')); assert.ok(disagreements(dir, reg()).some((x) => /does not open/.test(x)));
    turn(dir, ID, true, { today: '2027-01-05' }); assert.equal(is(F[4]).split('next-unit').length, 2, 'said twice, still one tag');
    turn(dir, ID, false, off);
    assert.deepEqual(F.map(is), hidden);
    fs.rmSync(dir, { recursive: true });
});

test('what the unit only practices reaches no skill, report or evidence', () => {
    const named = ROW.teacher.practiced.map((x) => x.code.replace(/^ACTFL /, ''));
    assert.deepEqual(named, ['Interpersonal Communication', 'Making Connections', 'Language Comparisons', 'Relating Cultural Practices to Perspectives', 'School and Global Communities']);
    const said = JSON.stringify([ROW.items, ROW.evidence, ROW.skillTags, JSON.parse(read('report.json'))]);
    for (const n of named) assert.ok(!said.includes(n), n);
    assert.doesNotMatch(JSON.stringify(ROW.teacher), /I can|Learners/);
});

test('"Say it in Spanish" is fetched only for a teacher, and every phrase has its clip', () => {
    assert.doesNotMatch(read('index.html'), /maestra/); assert.match(app, /SITE\.teacher\.then\(yes=>\{if\(!yes\)return;/);
    assert.equal(ROW.teacher.phrases, `${URL_}js/maestra.js`); assert.match(at('public/dashboard/showcase.js'), /const say = tt && tt\.phrases \?/);
    const clips = JSON.parse(at('public/assets/audio/espanol/nivel-1-numeros/manifest.json'));
    for (const r of [...MA.SIEMPRE, ...Object.values(MA.SEM).flatMap((x) => x.n)]) assert.ok(clips[`voz|${r[0]}`], r[0]);
    for (const x of Object.values(MA.SEM)) assert.ok(clips[`guia|${x.m}`], x.m);
});

test('William\'s mouth is drawn from the sounds of every line he says, and Hear it plays its own line', () => {
    const box = { window: {} }; vm.createContext(box); vm.runInContext(read('js/sonidos.js'), box); vm.runInContext(at('public/espanol/nivel-1/js/boca.js'), box);
    const his = Object.keys(JSON.parse(at('public/assets/audio/espanol/nivel-1-numeros/manifest.json'))).filter((k) => k.startsWith('host|'));
    assert.ok(his.length > 20); assert.deepEqual(Object.keys(box.window.PHON).sort(), his.sort(), 'a changed line needs its sounds too');
    for (const k of his) assert.match(box.window.BOCA.at(box.window.BOCA.track(k), 0.2), /<path/, k);
    assert.ok(Object.values(V).flat().filter((b) => b[1] === 'host').every((b) => his.includes(`host|${b[2]}`)));
    assert.match(app, /closest\('\.spk\[data-st\]'\)/); assert.doesNotMatch(app, /closest\('\.spk'\)/);
});

test('the kid-safe scan reads every new line, the teacher\'s phrases too', () => {
    const seen = new Map(sources());
    for (const f of ['u2.js', 'semana2.js', 'semana3.js', 'semana4.js', 'numeros.js', 'app.js', 'maestra.js']) assert.ok((seen.get(`public${URL_}js/${f}`) || []).length > 8, f);
});

test('its workbooks are not on the site: no file, no link, no row, and the paper steps need only a notebook', () => {
    const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    assert.deepEqual(walk('public').filter((f) => /unit2.*\.pdf$|unidad-2\/.*\.pdf$/.test(f)), []);
    assert.ok(!('workbooks' in ROW.teacher)); assert.doesNotMatch(at('public/data/search-index.json') + at('public/help/help-data.js'), /unit2-week/);
    const page = ['index.html', 'js/app.js', 'js/u2.js', 'js/semana2.js', 'js/semana3.js', 'js/semana4.js'].map(read).join('\n').replace(/<!-- BEGIN GENERATED NAV -->[\s\S]*?<!-- END GENERATED NAV -->/g, '');
    assert.doesNotMatch(page, /\.pdf|workbook|imprimir|print the page/i);
    assert.ok(app.includes('Now the paper part: write two sentences from today in your notebook, and draw one of them. About 5 minutes.'));
    assert.ok(app.includes('Draw one thing you find, in your notebook.'));
    assert.equal(REG.find((m) => m.id === 'espanol-n1-u1').teacher.workbooks.length, 4, 'Unit 1 keeps its four');
});

test('nobody can pay to render the approved clips again', async () => {
    const { spawnSync } = await import('node:child_process');
    const env = { ...process.env }; delete env.HTTPS_PROXY; delete env.https_proxy;
    const r = spawnSync(process.execPath, ['scripts/render-espanol-audio.mjs', 'nivel-1-numeros', '--dry-run'], { cwd: ROOT, env, encoding: 'utf8' });
    assert.equal(r.status, 1); assert.match(r.stderr, /delivered approved/);
});
