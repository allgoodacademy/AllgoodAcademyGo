// OPEN VIEW (/js/open-view.js, docs/open-view.md): a signed-in teacher, and Look inside, open every week, case and level.
// This holds the one rule, and fails a lesson that locks something and doesn't ask it. In a browser: tests/open-view-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const SRC = read('public/js/open-view.js');
const el = () => ({ hidden: false, isConnected: false, innerHTML: '', parts: {}, setAttribute() {}, addEventListener(e, f) { this.press = f; }, focus() {}, querySelector(s) { return (this.parts[s] ||= el()); } });
function page(search = '', store = {}) {
    const touched = [];
    const box = { location: { search }, console, setTimeout, Promise, sessionStorage: { getItem: (k) => { touched.push(k); return store[k] ?? null; } }, document: { readyState: 'loading', addEventListener() {}, createElement: el } };
    box.window = box; vm.runInNewContext(SRC, box);
    return { V: box.AgOpen, touched, box };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test('a student, or anyone we can\'t place, keeps the locks and is saved', async () => {
    for (const who of [() => Promise.resolve(false), () => Promise.reject(new Error('offline'))]) {
        const { V } = page(); V.start(who()); await tick();
        assert.deepEqual([V.open(), V.quiet(), V.line().hidden], [false, false, true]);
    }
});

test('a teacher opens everything once the account is known; the switch puts the locks back; neither view saves', async () => {
    let yes, told = 0; const { V } = page(); V.on(() => { told++; }); V.start(new Promise((r) => { yes = r; }));
    assert.equal(V.open(), false, 'the student\'s view until then');
    yes(true); await tick();
    const l = V.line(), press = () => l.querySelector('button').press();
    assert.deepEqual([V.open(), V.quiet(), told, l.hidden, l.querySelector('span').textContent, l.querySelector('button').textContent], [true, true, 1, false, 'Teacher view: everything is open.', 'See it as a student']);
    press(); assert.deepEqual([V.open(), V.quiet(), told], [false, true, 2]);
    press(); assert.equal(V.open(), true);
});

test('an account that can\'t be read is asked again, and only for someone signed in', async () => {
    const { V, box } = page(); let n = 0;
    box.setTimeout = (f) => setTimeout(f, 0); box.AuthCore = { auth: { currentUser: { uid: 't', isAnonymous: false } }, getAccount: () => (n++ < 2 ? Promise.reject(new Error('offline')) : Promise.resolve({ role: 'teacher' })) };
    V.start(Promise.resolve(false)); for (let i = 0; i < 12; i++) await tick();
    assert.deepEqual([V.open(), n], [true, 3]);
    const g = page(); let asked = 0; g.box.AuthCore = { auth: { currentUser: { uid: 'g', isAnonymous: true } }, getAccount: () => { asked++; return Promise.resolve({ role: 'teacher' }); } };
    g.V.start(Promise.resolve(false)); await tick(); assert.deepEqual([g.V.open(), asked], [false, 0]);
});

test('Look inside opens everything, saves nothing, and is only in the address', () => {
    const { V } = page('?look=1');
    assert.deepEqual([V.open(), V.quiet(), V.link('/a/'), V.link('/a/?b=1')], [true, true, '/a/?look=1', '/a/?b=1&look=1']);
    for (const q of ['', '?look=0', '?look=11', '?outlook=1', '?teacher=1']) { const p = page(q).V; assert.deepEqual([p.open(), p.quiet(), p.link('/a/')], [false, false, '/a/'], q); }
});

test('nothing in the browser\'s storage can open a lesson, and nothing is kept there', async () => {
    const all = { aa_asstu: '1', ag_role: 'teacher', ag_account: '1', look: '1' };
    const a = page('', all); a.V.start(Promise.resolve(false)); await tick(); assert.equal(a.V.open(), false);
    assert.deepEqual(a.touched, ['aa_asstu'], 'the dashboard\'s own student view, which can only put the locks back');
    const t = page('', all); t.V.start(Promise.resolve(true)); await tick(); assert.deepEqual([t.V.open(), t.V.quiet()], [false, true]);
    assert.doesNotMatch(SRC, /setItem|localStorage|cookie/);
});

/* ---------- every lesson with a lock asks the rule ---------- */
// What a lock looks like in our lessons. A new way to lock something goes in this list.
const LOCK = /highestUnlocked|save\.unlocked|\(locked\)|Cases you've already reached|to unlock\b|Vuelve mañana|After Week \$/;
// Lessons that lock something and don't ask yet: the second pull request (docs/open-view.md). Take a line out when it asks; never add one.
const WAITING = [
    'educational-games/takethebait',
    ...['ai-companions', 'creating-with-ai', 'fact-checking-ai', 'thinking-with-ai'].map((x) => `jsh/ai-decisions-lab/${x}`),
    ...['digital-citizenship', 'privacy-security', 'professional-brand', 'social-intelligence'].map((x) => `jsh/digital-decisions-lab/${x}`),
    ...['conflict-has-a-winner', 'money-as-a-skill', 'reading-the-room'].map((x) => `jsh/real-world-ready-lab/${x}`),
    ...['ten-voices-one-source', 'the-cost-of-later', 'the-question-decides-the-answer', 'where-you-say-it'].map((x) => `jsh/room-to-think-lab/${x}`),
];
function lessons() {
    const root = new URL('../public/', import.meta.url).pathname, out = {};
    for (const area of ['educational-games', 'jsh', 'espanol', 'simulations']) for (const f of fs.readdirSync(path.join(root, area), { recursive: true })) {
        if (!f.endsWith('index.html') || f.split('/').length < 2) continue;
        const dir = path.join(area, path.dirname(f)), html = fs.readFileSync(path.join(root, area, f), 'utf8');
        const own = [...html.matchAll(/<script[^>]* src="([^"?]+)/g)].map((m) => (m[1].startsWith('/') ? m[1].slice(1) : path.join(dir, m[1]))).filter((p) => p.startsWith(dir) && fs.existsSync(path.join(root, p)));
        out[dir] = { html, all: [html, ...own.map((p) => fs.readFileSync(path.join(root, p), 'utf8'))].join('\n') };
    }
    return out;
}
test('a lesson that locks a week, a case or a level asks AgOpen', () => {
    const L = lessons(), locks = Object.keys(L).filter((d) => LOCK.test(L[d].all));
    const asks = (d) => L[d].html.includes('src="/js/open-view.js"') && /AgOpen/.test(L[d].all) && /\.open\(\)/.test(L[d].all);
    assert.ok(locks.includes('espanol/nivel-1') && locks.includes('espanol/nivel-1/unidad-2'), 'the search still finds Español, Level 1');
    assert.deepEqual(locks.filter((d) => !asks(d)).sort(), [...WAITING].sort(), 'load /js/open-view.js and ask AgOpen.open() where it locks (docs/open-view.md)');
});
