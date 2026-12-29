// The one-time "Save your progress?" offer (public/js/save-offer.js), AA-44: it shows after
// the first finished lesson, Challenge, Español story or simulation, and never after a game
// or Pattern Lab. Run: node --test tests/save-offer.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const REGISTRY = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url), 'utf8'));
const byType = (t) => REGISTRY.modules.find((m) => m.type === t && !m.hidden && !m.retired);

// A minimal browser: localStorage, an anonymous user, fetch of the registry, and a body that
// records what was appended. setTimeout runs at once so the card is shown synchronously.
function browser({ anonymous = true, seen = false } = {}) {
    const store = new Map(seen ? [['ag_save_offer_seen', '1']] : []);
    const shown = [];
    globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
    globalThis.window = { AuthCore: { auth: { currentUser: { isAnonymous: anonymous } } } };
    globalThis.fetch = async () => ({ json: async () => REGISTRY });
    globalThis.setTimeout = (fn) => fn();
    const el = () => ({ setAttribute() {}, addEventListener() {}, remove() {}, querySelector: () => ({ addEventListener() {} }) });
    // ratings: the rating UIs on screen (RT2: the card waits while one is displayed).
    const ratings = [];
    globalThis.document = {
        createElement: el,
        addEventListener() {}, removeEventListener() {},
        getElementById: () => null,
        querySelectorAll: () => ratings,
        body: { appendChild: (n) => shown.push(n) },
    };
    return { store, shown, ratings };
}

let n = 0;
const load = () => import(`../public/js/save-offer.js?v=${n++}`);

for (const type of ['lab', 'challenge', 'story', 'sim']) {
    test(`offered once after the first finished ${type}`, async () => {
        const m = byType(type);
        assert.ok(m, `the registry has a ${type}`);
        const { store, shown } = browser();
        const { maybeOffer } = await load();
        await maybeOffer({ module: m.id, gameName: (m.gameNames || [])[0] });
        assert.equal(shown.length, 1);
        assert.equal(store.get('ag_save_offer_seen'), '1');
        await maybeOffer({ module: m.id });
        assert.equal(shown.length, 1, 'never a second time on this device');
    });
}

test('every Español story and every simulation in the registry qualifies, but for a row that says no', async () => {
    for (const m of REGISTRY.modules.filter((x) => x.type === 'story' || x.type === 'sim')) {
        const { shown } = browser();
        const { maybeOffer } = await load();
        await maybeOffer({ module: m.id });
        assert.equal(shown.length, m.saveOffer === false ? 0 : 1, m.id);   // the Español course never asks a student to sign in (AA-268)
    }
    assert.deepEqual(REGISTRY.modules.filter((m) => m.saveOffer === false).map((m) => m.id), ['espanol-n1-u1', 'espanol-n1-u2']);
});

test('never after a game, Pattern Lab included', async () => {
    for (const m of REGISTRY.modules.filter((x) => x.type === 'game')) {
        const { store, shown } = browser();
        const { maybeOffer } = await load();
        await maybeOffer({ module: m.id, gameName: (m.gameNames || [])[0] });
        assert.equal(shown.length, 0, m.id);
        assert.equal(store.get('ag_save_offer_seen'), undefined, `${m.id} must not use up the one offer`);
    }
});

test('never for a saved (non-anonymous) student, or once already seen', async () => {
    const story = byType('story');
    let b = browser({ anonymous: false });
    await (await load()).maybeOffer({ module: story.id });
    assert.equal(b.shown.length, 0);
    b = browser({ seen: true });
    await (await load()).maybeOffer({ module: story.id });
    assert.equal(b.shown.length, 0);
});

// RT2 (AA-102): never while a rating box is showing; it waits, then shows once the box is gone,
// and the device is not marked seen until the card has really shown.
test('waits while a rating box is showing, and is marked seen only once shown', async () => {
    const m = byType('lab');
    const env = browser();
    const box = { getClientRects: () => [1], closest: () => null, hasAttribute: () => false };
    env.ratings.push(box);
    const queued = [];
    globalThis.setTimeout = (fn) => queued.push(fn);
    const o = await load();
    await o.maybeOffer({ module: m.id, gameName: m.name });
    queued.shift()();                       // the 1.2 s paint delay: a box is showing
    assert.equal(env.shown.length, 0, 'not while the box shows');
    assert.equal(env.store.get('ag_save_offer_seen'), undefined, 'not marked seen yet');
    env.ratings.length = 0;                 // rated (the box hid) or the student left the end screen
    queued.shift()();
    assert.equal(env.shown.length, 1, 'shown once the box is gone');
    assert.equal(env.store.get('ag_save_offer_seen'), '1');
});

// RT3 (AA-105): stars save on tap and the box stays open. A box marked `data-ag-rated` is
// answered: it holds the card only while it is where the card opens, at the top of the screen (the card
// must never cover it). AA-193: there is no Send to put the box away, so a rated box lower on the
// screen no longer holds it.
test('a saved (data-ag-rated) box holds the card only while the card would cover it', async () => {
    const m = byType('story');
    const env = browser();
    let top = 100;
    const box = { getClientRects: () => [1], closest: () => null, hasAttribute: (a) => a === 'data-ag-rated', getBoundingClientRect: () => ({ top, bottom: top + 200 }) };
    env.ratings.push(box);
    const queued = [];
    globalThis.setTimeout = (fn) => queued.push(fn);
    globalThis.window.innerHeight = 800;
    const o = await load();
    await o.maybeOffer({ module: m.id, gameName: m.name });
    queued.shift()();
    assert.equal(env.shown.length, 0, 'not while the rated box is where the card opens');
    top = -400;                              // scrolled past it, to the debrief
    queued.shift()();
    assert.equal(env.shown.length, 1, 'shown once the rated box is off screen');
});
test('AA-193: a saved box low on the screen does not hold the card; an unanswered one does', async () => {
    const m = byType('story');
    const env = browser();
    let rated = false;
    env.ratings.push({ getClientRects: () => [1], closest: () => null, hasAttribute: (a) => a === 'data-ag-rated' && rated, getBoundingClientRect: () => ({ top: 420, bottom: 620 }) });
    const queued = [];
    globalThis.setTimeout = (fn) => queued.push(fn);
    globalThis.window.innerHeight = 800;
    const o = await load();
    await o.maybeOffer({ module: m.id, gameName: m.name });
    queued.shift()();
    assert.equal(env.shown.length, 0, 'the ask comes first');
    rated = true;
    queued.shift()();
    assert.equal(env.shown.length, 1, 'rated, and clear of the card');
});
