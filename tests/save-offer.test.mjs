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
    globalThis.document = {
        createElement: el,
        addEventListener() {}, removeEventListener() {},
        body: { appendChild: (n) => shown.push(n) },
    };
    return { store, shown };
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

test('every Español story and every simulation in the registry qualifies', async () => {
    for (const m of REGISTRY.modules.filter((x) => x.type === 'story' || x.type === 'sim')) {
        const { shown } = browser();
        const { maybeOffer } = await load();
        await maybeOffer({ module: m.id });
        assert.equal(shown.length, 1, m.id);
    }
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
