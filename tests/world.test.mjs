// THE WORLD'S DATA (AA-300): public/world/cards.js (which stories are on) and stories.js (places and
// stories). Every step leads somewhere, every picture exists and is described, every lesson link is a
// real page, and an off story can't be reached. The walk through it all: tests/world-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const read = (f) => readFileSync(join(PUBLIC, f), 'utf8');
const load = (f) => import(`data:text/javascript;base64,${Buffer.from(read(f)).toString('base64')}`);
const { CARDS, cards, isOn, FIRST } = await load('world/cards.js');
const { PLACES, STORIES, SPOKEN } = await load('world/stories.js');
const has = (f) => existsSync(join(PUBLIC, 'world', f));
const page = (url) => existsSync(join(PUBLIC, url, 'index.html')) || JSON.parse(readFileSync(join(PUBLIC, '../firebase.json'), 'utf8')).hosting.rewrites?.some((r) => r.source === url);

test('cards and stories are the same list', () => {
    assert.deepEqual(CARDS.map((c) => c.id).sort(), Object.keys(STORIES).sort());
    assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
    assert.ok(cards().length > FIRST, 'there is something behind See all');
    for (const c of CARDS) {
        assert.equal(typeof c.on, 'boolean', `${c.id}: on is true or false`);
        assert.match(c.id, /^[a-z0-9-]+$/, 'the id is the address and the count');
        assert.ok(c.title && c.place && has(`s/${c.pic}-t.webp`), `${c.id}: a title, a place and a picture`);
        assert.equal(PLACES.filter((p) => p.meet === c.id).length, 1, `${c.id}: one place on the map`);
    }
});

test('every step leads somewhere and every way ends', () => {
    for (const [id, s] of Object.entries(STORIES)) {
        const seen = new Set(), walk = (k) => {
            if (k === '' || k[0] === '/') return;
            assert.ok(s.steps[k], `${id}: "${k}" is a step`);
            if (seen.has(k)) return;
            seen.add(k);
            assert.ok(s.steps[k][2].length, `${id}.${k} has a way on`);
            s.steps[k][2].forEach(([label, to]) => { assert.ok(label.trim(), `${id}.${k}: a button has words`); walk(to); });
        };
        walk('a');
        assert.deepEqual(Object.keys(s.steps).filter((k) => !seen.has(k)), [], `${id}: no step nobody can reach`);
        // From every step the end can be reached, so nobody goes round for ever.
        const ends = new Set(Object.keys(s.steps).filter((k) => s.steps[k][2].some((c) => c[1] === '')));
        assert.equal(ends.size, 1, `${id}: one last screen`);
        for (let n = -1; n !== ends.size;) { n = ends.size; for (const [k, st] of Object.entries(s.steps)) if (st[2].some((c) => ends.has(c[1]))) ends.add(k); }
        assert.equal(ends.size, Object.keys(s.steps).length, `${id}: every step gets to the end`);
        assert.deepEqual(Object.keys(s.extras).filter((k) => !s.steps[k]), [], `${id}: extras belong to steps`);
        for (const [k, st] of Object.entries(s.steps)) if (!st[2].some((c) => c[1] === '')) assert.ok(!st[2].some((c) => c[1][0] === '/'), `${id}.${k}: lessons are offered on the last screen only`);
    }
});

test('every picture exists, has a description, and every file is used', () => {
    const used = new Set();
    for (const [id, s] of Object.entries(STORIES)) {
        for (const [k, st] of Object.entries(s.steps)) assert.ok(s.pics[st[0]], `${id}.${k}: picture "${st[0]}"`);
        for (const [k, f] of Object.entries(s.pics)) {
            assert.ok((s.alt[k] || '').length > 12, `${id}: "${k}" has a description`);
            for (const x of [`${f}.webp`, `${f}-b.webp`]) { assert.ok(has(`s/${x}`), `${id}: s/${x}`); used.add(x); }
        }
    }
    CARDS.forEach((c) => used.add(`${c.pic}-t.webp`));
    const spare = readdirSync(join(PUBLIC, 'world/s')).filter((f) => !used.has(f));
    assert.deepEqual(spare.filter((f) => !f.endsWith('-t.webp')), [], 'no picture nobody sees');
    for (const l of 'ab') for (let i = 0; i < 10; i++) assert.ok(has(`m/${l}${i}.webp`));
});

test('every lesson link is a real page', () => {
    const urls = [...PLACES.flatMap((p) => (p.lessons || []).map((l) => l[2])), ...Object.values(STORIES).flatMap((s) => Object.values(s.steps).flatMap((x) => x[2].map((c) => c[1]))).filter((u) => u[0] === '/')];
    assert.ok(urls.length > 15);
    for (const u of urls) { assert.match(u, /^\/[a-z0-9/-]+\/$/, u); assert.ok(page(u), `${u} is a page`); }
});

test('every place says something, and a camp friend leads to a real place', () => {
    const names = PLACES.map((p) => p.name);
    assert.equal(new Set(names).size, names.length);
    for (const p of PLACES) {
        assert.ok(p.meet || p.lessons || p.go || p.stops, `${p.name} has something on its card`);
        assert.ok(p.x > 0 && p.x < 13000 && p.y > 0 && p.y < 1560, `${p.name} is on the map`);
        (p.go || []).forEach(([, to]) => assert.ok(names.includes(to), `${to} is a place`));
    }
});

test('an off story is nowhere: the dashboard and the map read the switch and nothing else', () => {
    assert.equal(isOn('nobody'), false);
    // All twelve are on since 2026-12-29, so each is switched off here in turn to prove the switch.
    assert.deepEqual(cards().map((c) => c.id).slice(0, 4), ['bus', 'fiji', 'cuba', 'paris']);
    assert.equal(cards().length, 12);
    for (const c of CARDS) {
        const was = c.on; c.on = false;
        const gone = !cards().includes(c) && !isOn(c.id);
        c.on = was;
        assert.ok(gone, c.id);
        if (c.on) continue;
        // Its place stays only for what else is there.
        const p = PLACES.find((x) => x.meet === c.id);
        assert.ok(p.lessons || p.go || p.stops, `${p.name} still has something without the story`);
    }
    // The map's places lose an off story before anything is drawn, and a story opens only if it is on.
    const js = read('world/world.js'), sc = read('dashboard/showcase.js');
    assert.match(js, /meet: p\.meet && isOn\(p\.meet\) \? p\.meet : ''/);
    assert.match(js, /if \(!isOn\(which\) \|\| !STORIES\[which\]\) return false;/);
    assert.match(sc, /if \(id && !personOn\(id\)\)/);
    // Havana has both its story (on since 2026-12-29) and its lesson.
    assert.ok(isOn('cuba') && PLACES.some((p) => p.name === 'Havana, Cuba' && p.meet === 'cuba' && p.lessons.some((l) => l[2] === '/espanol/la-habana/')));
});

test('words in other languages are marked, and no outside host, GA or answer is in the world', () => {
    const text = JSON.stringify(STORIES);
    for (const [lang, words] of SPOKEN) { assert.match(lang, /^[a-z]{2}(-[A-Za-z]+)?$/); words.forEach((w) => assert.ok(text.includes(w) || JSON.stringify(PLACES).includes(w), `"${w}" is still in a story or on a card`)); }
    for (const f of ['world/world.js', 'world/space.js', 'world/world.css', 'world/space.css', 'world/stories.js', 'world/cards.js']) {
        const src = read(f);
        assert.doesNotMatch(src, /https?:\/\/(?!www\.w3\.org)/, `${f}: nothing from another host`);
        assert.doesNotMatch(src, /gtag|dataLayer|localStorage|sessionStorage/, `${f}: no analytics, nothing kept`);
    }
});
