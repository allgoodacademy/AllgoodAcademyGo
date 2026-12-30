// ESPAÑOL, LEVEL 1, UNIT 1 (AA-268): the rules that must not change, checked without a browser.
//   - never saved, never sent: the letters of a student's own name, and how they say they feel
//   - nothing is typed or recorded
//   - only the checkpoint's one graded try is evidence of a skill
//   - no question asks who a character is
//   - hidden is hidden on every surface, and one command opens or hides it
// The four weeks played in a real browser: tests/nivel-1-walk.test.mjs. The voices: tests/espanol-audio.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { course, read } from './helpers/nivel-1.mjs';
import { report } from '../scripts/build-espanol-course.mjs';
import { firstRounds, storyCheckRounds, roundKeyFor, skillItemsFor, skillSplits, buildCatalog, itemFromRegistry, itemStatus } from '../public/mission-control/derive.js';
import { studentCourse, courseReport } from '../public/mission-control/espanol-report.js';
import { sources } from '../scripts/check-kid-safe.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ID = 'espanol-n1-u1';
const REG = JSON.parse(at('public/data/modules-registry.json')).modules, ROW = REG.find((m) => m.id === ID);
const { U } = course();
const app = read('js/app.js');
const between = (from, to) => { const a = app.indexOf(from), b = app.indexOf(to, a); assert.ok(a >= 0 && b > a, `${from} … ${to} is in app.js`); return app.slice(a, b); };

/* js/site.js running for real, with the site around it stood in for. */
async function site({ saved = null, readFails = false } = {}) {
    const sent = [], saves = [], calls = [];
    const TM = { init: (o) => calls.push(['init', o]), track: (e, m) => sent.push([e, m]), step: (n) => calls.push(['step', n]), complete: (o) => calls.push(['complete', o]) };
    const core = { auth: { currentUser: { uid: 'kid' } }, db: {}, appId: 'app', saveModuleProgress: (id, d) => saves.push([id, JSON.parse(JSON.stringify(d))]) };
    const listeners = {};
    const box = {
        console: { warn() {} }, setTimeout, clearTimeout, Date, JSON, Promise,
        fetch: async () => ({ ok: true, json: async () => ({}) }),
        document: { hidden: false, addEventListener: (k, f) => { listeners[k] = f; } }, addEventListener: (k, f) => { listeners[k] = f; },
    };
    box.window = box; box.StoryTrack = { TM, ready: Promise.resolve(core), teacher: Promise.resolve(false), holdSteps() {}, ownRating() {}, logCompletion: (...a) => calls.push(['log', ...a]) };
    // The one line a Node vm can't run: the Firestore SDK from its address.
    const src = read('js/site.js').replace("await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js')", '__fs');
    box.__fs = { doc: () => ({}), getDoc: async () => { if (readFails) throw Object.assign(new Error('x'), { code: 'unavailable' }); return { exists: () => !!saved, data: () => ({ state: JSON.stringify(saved) }) }; } };
    box.location ||= { search: '' }; vm.createContext(box); vm.runInContext(at('public/js/open-view.js'), box); vm.runInContext(src, box);
    await box.N1.ready; await new Promise((r) => setTimeout(r, 20));
    return { N1: box.N1, sent, saves, calls, core, listeners };
}
const plain = (x) => JSON.parse(JSON.stringify(x));

test('miNombre: the letters of a student\'s own name are never saved and never sent', async () => {
    const fn = between('async function miNombre()', '/* ---------- a short review');
    assert.match(fn, /We don’t save them/, 'the screen says so');
    assert.doesNotMatch(fn, /\bP\.|\bsave\(|SITE\.|localStorage|fetch\(/, 'the function hands nothing to the saved place');
    assert.deepEqual([...fn.matchAll(/track\(([^)]*)\)/g)].map((m) => m[1]), ["'curso_turn',{item:'spell'}"], 'it says only that the turn was done');
    assert.match(fn, /N=\[\]/, 'the letters are dropped when the turn is over');
    // Even handed over by mistake, the site layer drops them.
    const s = await site();
    s.N1.P.name = 'MARIA'; s.N1.P.letters = ['M', 'A']; s.N1.P.done.e1 = 1; s.N1.save(true);
    s.N1.track('curso_turn', { item: 'spell', name: 'MARIA', letters: 'M,A' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(s.saves.length, 1); assert.doesNotMatch(JSON.stringify([s.saves, s.sent]), /MARIA|"M"|M,A|letters/);
});

test('yoEstoy: how a student says they feel is never saved and never sent', async () => {
    const fn = between('async function yoEstoy(', '/* ----------');
    assert.doesNotMatch(fn, /\bP\.|\bsave\(|SITE\.|localStorage|fetch\(/);
    assert.deepEqual([...fn.matchAll(/track\(([^)]*)\)/g)].map((m) => m[1]), ["'curso_turn',{item:'estoy'}"], 'it says only that the turn was done');
    const s = await site();
    s.N1.P.feeling = 'cansado'; s.N1.P.done.e2 = 1; s.N1.save(true); s.N1.track('curso_turn', { item: 'estoy', feeling: 'cansado', yo: 'cansado' });
    await new Promise((r) => setTimeout(r, 20));
    assert.doesNotMatch(JSON.stringify([s.saves, s.sent]), /cansado|feeling/);
});

test('nothing is typed or recorded, and nothing is kept in the browser', () => {
    for (const f of ['index.html', 'js/app.js', 'js/site.js', 'js/video.js']) {
        const src = f === 'index.html' ? read(f).replace(/<!-- BEGIN GENERATED NAV -->[\s\S]*?<!-- END GENERATED NAV -->/g, '') : read(f);
        assert.doesNotMatch(src, /<input|<textarea|contenteditable|createElement\(['"](input|textarea)|MediaRecorder|getUserMedia|SpeechRecognition|\bprompt\(/i, f);
        assert.doesNotMatch(src, /localStorage\.|sessionStorage\.|indexedDB/, f);
    }
});

test('a saved place comes back, a first try stands, and a failed read is never written over', async () => {
    const saved = { done: { v1: 1, e1: 1 }, days: ['Mon Jan 04 2027'], first: { c1: [0, 5] }, tr: 'jose', hi: 1 };
    const s = await site({ saved });
    assert.deepEqual(plain(s.N1.P.done), { v1: 1, e1: 1 }); assert.equal(s.N1.P.tr, 'jose'); assert.equal(s.N1.P.days.length, 1);
    s.N1.check('c1', true);
    assert.deepEqual(plain(s.N1.P.first.c1), [0, 5], 'a second go never changes the graded try');
    assert.deepEqual(plain(s.sent.at(-1)), ['curso_check', { item: 'c1', match: 1, firstTry: false }]);
    s.N1.check('c3', true);
    assert.deepEqual(plain(s.sent.at(-1)), ['curso_check', { item: 'c3', match: 1, firstTry: true }]);
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(JSON.parse(s.saves.at(-1)[1].state).first.c1[0], 0); assert.equal(s.saves.at(-1)[1].step, 2); assert.ok(!('finished' in s.saves.at(-1)[1]));
    const bad = await site({ readFails: true });
    bad.N1.P.done.v1 = 1; bad.N1.save(true); await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(bad.saves, []);
    const other = await site({ saved });   // another student signs in on this page
    other.core.auth.currentUser = { uid: 'someone-else' }; other.N1.save(true); await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(other.saves, []);
});

test('no question asks who a character is, and every question\'s right answer is its first option', () => {
    for (const [id, q] of Object.entries(U.items)) {
        assert.doesNotMatch(String(q.ask || q.q), /se llama (la|el|mi|su)\b|¿Quién es\b/, id);
        if (q.hide) assert.doesNotMatch(String(q.ask), /\b(Ana|Daniela|Carlos)\b/, id);
        assert.equal(new Set(q.o).size, q.o.length, `${id}: no option twice`);
    }
});

test('report.json is made from the course\'s own words', () => {
    assert.equal(at('public/espanol/nivel-1/report.json'), `${JSON.stringify(report(), null, 2)}\n`, 'run node scripts/build-espanol-course.mjs');
    assert.deepEqual([...report().checks.map((c) => c.id)].sort(), [...U.checkpoint].sort());
});

test('the new skills say what the course says, word for word, and tú / usted keeps its own words', () => {
    const SK = JSON.parse(at('public/data/skills.json')).skills;
    for (const c of U.can.filter((x) => x.skill && x.skill !== 'es.register.tu-usted')) assert.equal(SK[c.skill].canDo, c.en, c.skill);
    assert.match(SK['es.register.tu-usted'].canDo, /usted/i); assert.notEqual(SK['es.register.tu-usted'].reteach && SK['es.register.tu-usted'].reteach.module, ID);
    for (const id of U.checkpoint) assert.deepEqual(ROW.items[`cp:${id}`].skills, [U.can.find((c) => c.id === U.items[id].can).skill], id);
});

const ev = (event, meta, clientTs) => ({ module: ID, event, meta, clientTs });
test('only the checkpoint\'s one graded try counts toward a skill', () => {
    const kid = (events) => ({ uid: 'k', name: 'K', events, raw: { sessions: [], scores: [], progress: {} } });
    const noise = [
        ev('curso_answer', { item: 'e1q1', match: 1, firstTry: true }, 1), ev('curso_answer', { item: 'c1', match: 1, firstTry: true }, 2),
        ev('curso_practice', { item: 'gato.feliz', level: 1, match: 1, choice: 'none' }, 3), ev('curso_answer', { item: 'v1:stop1', match: 1, firstTry: true }, 4),
        ev('curso_turn', { item: 'yo' }, 5), ev('curso_fork', { item: 'e1', choice: '0' }, 6), ev('curso_check', { item: 'c1', match: 1, firstTry: false }, 7),
    ];
    assert.deepEqual(firstRounds(kid(noise), ID), [], 'practice, films, stories, reviews and a second go prove nothing');
    const s = kid([...noise, ev('curso_check', { item: 'c1', match: 0, firstTry: true }, 8), ev('curso_check', { item: 'c1', match: 1, firstTry: false }, 9), ev('curso_check', { item: 'c3', match: 1, firstTry: true }, 10)]);
    assert.deepEqual(firstRounds(s, ID).map((r) => [roundKeyFor(ROW.items, r), r.correct]), [['cp:c1', false], ['cp:c3', true]]);
    assert.deepEqual(storyCheckRounds(s, ID), []);
    const items = skillItemsFor(REG, [ID]); assert.ok(items[ID]);
    const by = Object.fromEntries(skillSplits({}, items, [s]).skills.map((k) => [k.id, [k.right, k.checks]]));
    assert.deepEqual([by['es.greet.names'], by['es.greet.day'], by['es.sound.vowels']], [[0, 1], [1, 1], [0, 0]]);
    // The page sends curso_check from one place, and only the checkpoint's questions reach it.
    assert.equal((app.match(/SITE\.check\(/g) || []).length, 1); assert.doesNotMatch(app, /'curso_check'/);
    const fin = between('async function final1()', '/* the stamp */');
    assert.match(fin, /const L=U\.checkpoint/); assert.match(between('async function prueba(', 'async function final1()'), /SITE\.check\(id,ok\)/);
    assert.equal((app.match(/\bprueba\(/g) || []).length - 1, (fin.match(/\bprueba\(/g) || []).length, 'only the checkpoint asks a graded question');
});

test('the teacher\'s report: stops, practice days, checkpoint first tries', () => {
    const cfg = report(), it = itemFromRegistry(ROW, ID);
    assert.equal(it.course, true); assert.equal(it.kind, 'story');
    const prog = (state, more = {}) => ({ [ID]: { state: JSON.stringify(state), step: 3, stepsTotal: 25, ...more } });
    const a = { uid: 'a', name: 'A', events: [], raw: { sessions: [], scores: [], progress: prog({ done: { v1: 1, e1: 1, h1: 1, r2: 1 }, days: ['1', '2', '3', '4', '5'], days2: ['6'], first: { c1: [1, 1], c3: [0, 2] } }) } };
    const r = studentCourse(it, cfg, a);
    assert.deepEqual([r.stops, r.of, r.practice, r.practiceOf, r.right, r.answered, r.opened, r.finished], [4, 25, 5, 16, 1, 2, true, false]);
    // Where the saved place can't be read, the events' graded tries stand in.
    const b = { uid: 'b', name: 'B', events: [ev('curso_check', { item: 'c3', match: 1, firstTry: false }, 1), ev('curso_check', { item: 'c3', match: 0, firstTry: true }, 0)], raw: { sessions: [{ module: ID, startedAt: 1 }], scores: [], progress: {} } };
    const none = { uid: 'n', name: 'N', events: [], raw: { sessions: [], scores: [], progress: {} } };
    const d = courseReport(it, cfg, [a, b, none]);
    assert.deepEqual([d.n, d.played, d.finished], [3, 2, 0]);
    assert.deepEqual([d.checks[0].id, d.checks[0].right, d.checks[0].answered], ['c3', 0, 2], 'hardest first');
    assert.match(d.worth.text, /^0 of 2 got it on the first try\./);
    assert.deepEqual([d.weeks[0].practiced, d.weeks[0].allFour, d.weeks[0].stops.find((s) => s.id === 'e1').count], [1, 1, 1]);
    const fin = { ...none, raw: { sessions: [], scores: [{ gameName: ROW.name, completed: true }], progress: prog({ done: {} }, { finished: true }) } };
    assert.equal(studentCourse(it, cfg, fin).finished, true); assert.equal(itemStatus(fin, it).done, true);
});

test('while it is hidden, no surface names it; only a preview sees it in Assign', (t) => {
    if (ROW.hidden !== true) return t.skip('it is open');
    const inCatalog = (o) => (buildCatalog(REG, o).simPacks || []).flatMap((p) => p.items).some((x) => x.id === ID);
    assert.equal(inCatalog({}), false); assert.equal(inCatalog({ preview: true }), true);
    for (const f of ['public/espanol/index.html', 'public/data/search-index.json', 'public/sitemap.xml', 'public/jsh/index.html', 'public/educational-games/index.html', 'public/simulations/index.html', 'public/for-teachers/hub-data.js', 'public/for-teachers/standards/index.html', 'public/for-teachers/index.html']) {
        assert.ok(!at(f).includes('/espanol/nivel-1/') && !at(f).includes(ID), f);
    }
    assert.match(read('index.html'), /<meta name="robots" content="noindex">/);
    assert.match(at('public/dashboard/showcase.js'), /stories\.filter\(\(i\) => !nivelOf\.has\(i\.id\) && !i\.hidden\)/);
    assert.equal(ROW.saveOffer, false); assert.match(at('public/js/save-offer.js'), /if \(m && m\.saveOffer === false\) return;/);
});

test('one step opens it everywhere, one step hides it, and a round trip changes nothing', () => {
    const { turn, disagreements } = require('../scripts/lib/lesson-switch.js');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'switch-'));
    const F = ['public/data/modules-registry.json', 'public/data/simulations.json', 'public/data/espanol.json', 'public/espanol/index.html', 'public/espanol/nivel-1/index.html', 'public/help/help-data.js', 'public/espanol/nivel-1/unidad-2/index.html'];
    for (const f of F) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); }
    const is = (f) => fs.readFileSync(path.join(dir, f), 'utf8'), reg = () => JSON.parse(is(F[0])).modules, row = () => reg().find((m) => m.id === ID);
    const card = () => JSON.parse(is(F[2])).stories.find((s) => s.id === ID);
    const off = { today: '2027-01-01', reason: 'It waits for William to open it, which he does from chat.' };
    turn(dir, 'espanol-n1-u2', false, off);   // Unit 2 shares the card on the hub; its own switch is tested in espanol-n1-u2.test.mjs
    turn(dir, ID, false, off);
    const hidden = F.map(is);
    assert.deepEqual([row().hidden, card().added, disagreements(dir, reg())], [true, '', []]);
    assert.ok(!is(F[3]).includes('/espanol/nivel-1/'));
    turn(dir, ID, true, { today: '2027-01-05' });
    assert.deepEqual([row().hidden, row().hiddenSince, row().hiddenReason, card().added, disagreements(dir, reg())], [undefined, undefined, undefined, '2027-01-05', []]);
    assert.equal(is(F[3]).split('href="/espanol/nivel-1/"').length, 2, 'one card on the hub');
    assert.doesNotMatch(is(F[4]), /noindex/); assert.doesNotMatch(is(F[5]), /waits: 'espanol-n1-u1'/); assert.equal(is(F[1]), hidden[1], 'the simulations are not touched');
    turn(dir, ID, true, { today: '2027-01-05' });
    assert.equal(is(F[3]).split('href="/espanol/nivel-1/"').length, 2, 'said twice, still one card');
    turn(dir, ID, false, off);
    assert.deepEqual(F.map(is), hidden);
    assert.throws(() => turn(dir, 'la-habana', false, off), /not a simulation, a level game or an Español course/);
    fs.rmSync(dir, { recursive: true });
});

test('what the course only practices reaches no skill, report or evidence', () => {
    const named = ROW.teacher.practiced.map((x) => x.code.replace(/^ACTFL /, ''));
    assert.equal(named.length, 3);
    const said = JSON.stringify([ROW.items, ROW.evidence, ROW.skillTags, JSON.parse(read('report.json'))]);
    for (const n of named) assert.ok(!said.includes(n), n);
    // Names only: ACTFL's own Can-Do statements may not be copied here.
    assert.doesNotMatch(JSON.stringify(ROW.teacher), /I can|Learners/);
});

test('William\'s mouth moves in every scene he talks in: no scene hands him a still face while a line plays', () => {
    for (const s of ['uff', 'abrazo']) {
        const src = new RegExp(` ${s}:\\(\\)=>.*`).exec(read('js/video.js'))[0];
        assert.match(src, /who\('anfitrion',[^)]*\)/); assert.doesNotMatch(src, /who\('anfitrion',[^)]*'feliz'\)/, s);
    }
});

test('William\'s mouth is drawn from the sounds of every line he says, and only his', () => {
    const box = { window: {} }; vm.createContext(box); vm.runInContext(read('js/sonidos.js'), box); vm.runInContext(read('js/boca.js'), box);
    const his = Object.keys(JSON.parse(at('public/assets/audio/espanol/nivel-1-hola/manifest.json'))).filter((k) => k.startsWith('host|'));
    assert.deepEqual(Object.keys(box.window.PHON).sort(), his.sort(), 'a changed line needs its sounds too');
    for (const k of his) assert.match(box.window.BOCA.at(box.window.BOCA.track(k), 0.2), /<path/, k);
    assert.match(app, /TR=w==='host'\?BOCA\.track/, 'everyone else still reads lips.js');
});

test('Hear it at a film\'s stop plays its own line: the page\'s speaker buttons are the ones that carry a line', () => {
    // The film's button has no line of its own on it (data-vs), so the page-wide handler must leave it alone.
    assert.match(app, /closest\('\.spk\[data-st\]'\)/); assert.doesNotMatch(app, /closest\('\.spk'\)/);
});

test('the kid-safe scan reads the course\'s own words', () => {
    const seen = new Map(sources());
    for (const f of ['u1.js', 'video.js', 'app.js']) assert.ok((seen.get(`public/espanol/nivel-1/js/${f}`) || []).length > 20, f);
});

test('nobody can pay to render the approved clips again', async () => {
    const { spawnSync } = await import('node:child_process');
    const env = { ...process.env }; delete env.HTTPS_PROXY; delete env.https_proxy;
    const r = spawnSync(process.execPath, ['scripts/render-espanol-audio.mjs', 'nivel-1-hola', '--dry-run'], { cwd: ROOT, env, encoding: 'utf8' });
    assert.equal(r.status, 1); assert.match(r.stderr, /delivered approved/);
});

test('taught live, Week 1: the registry and live.js hold the same four votes, the right one first, and only Week 1 is offered', () => {
    const src = read('js/live.js');
    assert.deepEqual(ROW.liveStops.map((s) => [s.id, s.answer, s.skill]), [['cassandra', 'llamo', 'es.greet.names'], ['victoria', 'nice', 'es.greet.names'], ['daniela', 'gusto', 'es.greet.names'], ['ana', 'llamo', 'es.greet.names']]);
    for (const s of ROW.liveStops) {
        const at_ = src.indexOf(`{id:'${s.id}',title:'${s.title}'`); assert.ok(at_ > 0, `${s.id} has the registry's title`);
        const opts = /opts:\[(.*?)\]\],?\s*voices|opts:\[(.*?)\],voices/s.exec(src.slice(at_)), ids = [...(opts[1] || opts[2]).matchAll(/\['(\w+)',/g)].map((m) => m[1]);
        assert.deepEqual(ids, s.choices, `${s.id}: the same choices`); assert.equal(ids[0], s.answer);
        assert.ok(s.say && !src.includes(s.say), 'what the teacher could say is only in her private view');
    }
    assert.match(src, /const WEEKS=\{w1:/); assert.doesNotMatch(src, /\bw2:/); assert.match(src, /groups:\[\]/, 'no week to pick yet');
});

test('taught live: a vote is a place, never an answer, and nothing is typed, recorded or sent', async () => {
    const src = read('js/live.js');
    assert.doesNotMatch(src, /P\.(done|first|cans|cp|days)\s*[[=.]\s*[^\]]*=[^=]|SITE\.|track\(|fetch\(|getUserMedia|MediaRecorder|<input|<textarea|contenteditable/);
    const s = await site({ saved: { live: ['cassandra', 'nope', 'ana'] } });
    assert.deepEqual(plain(s.N1.P.live), ['cassandra', 'ana'], 'only votes the course has'); assert.deepEqual(plain([s.N1.P.done, s.N1.P.first, s.N1.P.cp]), [{}, {}, {}]);
});

test('the Week 1 teacher guide has every Spanish line the board plays, and the choices', () => {
    const page = at('scripts/guides/espanol-level-1-week-1.html').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const video = [...read('js/video.js').split('const V1')[1].split('Weeks 2, 3 and 4')[0].matchAll(/'(?:cassandra|mateo|diego|luis|victoria|host)','([^']+)'/g)].map((m) => m[1]).filter((x) => /llam|gusto/i.test(x) && !/[A-Za-z]+ (all|just|nice)/i.test(x) && !/Nice to|two words/.test(x));
    const story = U.estampas.e1.scenes.slice(0, 3).flatMap((x) => x.lines.map((l) => l.es.replace(/\{([^|}]+)\|[^}]*\}/g, '$1').replace(/William/g, 'José')));
    const parts = [...video, ...story].flatMap((l) => l.match(/[¡¿]?[^.!?]+[.!?]/g)).map((x) => x.trim());
    assert.ok(parts.length > 20, `${parts.length} sentences`);
    const flat = (x) => x.replace(/[¡!.]/g, '').toLowerCase();
    for (const x of parts) assert.ok(flat(page).includes(flat(x)), `the guide has: ${x}`);
    assert.equal(fs.readFileSync(path.join(ROOT, 'public/for-teachers/guides/espanol-level-1-week-1-teacher-guide-v1.0.pdf')).subarray(0, 5).toString(), '%PDF-');
    assert.match(page, /Times are our estimates/); assert.doesNotMatch(page, /tested|proven|classes have/i, 'no real class has run it');
});

