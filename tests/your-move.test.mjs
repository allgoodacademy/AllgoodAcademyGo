// YOUR MOVE (AA-262, YM1). Part of `npm test`; no browser. The walk is tests/your-move-walk.test.mjs.
//
//   the voice    every clip is the length its times were made for, every caption and word time is the approved one,
//                and the page loads one level's clips at a time.
//   the words    the three serious messages are word for word and have no Skip; nothing can be typed; no gambling words.
//   the wiring   levels, slugs and items agree everywhere; one level can be assigned; the lesson hides and opens in one step.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as derive from '../public/mission-control/derive.js';

const require = createRequire(import.meta.url), ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8'), json = (p) => JSON.parse(read(p));
const GAME = read('public/your-move/game.js'), SITE = read('public/your-move/site.js'), PAGE = read('public/your-move/index.html');
const INDEX = json('scripts/your-move/clips-index.json'), FILM = json('scripts/your-move/film-captions.json');
const REG = json('public/data/modules-registry.json').modules, ROW = REG.find((m) => m.id === 'your-move');
const DIR = path.join(ROOT, 'public/assets/audio/your-move');
const CLIPS = (() => { const w = {}; vm.runInNewContext(read('public/your-move/clips.js'), { window: w }); return JSON.parse(JSON.stringify(w.YM_CLIPS)); })();

/* An MP3's length, counted frame by frame (the header of each says how many samples it holds). */
function seconds(file) {
    const b = fs.readFileSync(file); let i = 0, t = 0;
    if (b.toString('latin1', 0, 3) === 'ID3') i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
    const R1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], R2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
    while (i + 4 < b.length) {
        if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) { i++; continue; }
        const v = (b[i + 1] >> 3) & 3, one = v === 3, hz = [44100, 48000, 32000][(b[i + 2] >> 2) & 3] / (one ? 1 : v === 2 ? 2 : 4), kb = (one ? R1 : R2)[b[i + 2] >> 4];
        if (!kb || !hz) { i++; continue; }
        const n = one ? 1152 : 576, len = Math.floor((n / 8) * kb * 1000 / hz) + ((b[i + 2] >> 1) & 1);
        if (!/^(Xing|Info)$/.test(b.toString('latin1', i + (one ? 36 : 21), i + (one ? 40 : 25))) && !/^(Xing|Info)$/.test(b.toString('latin1', i + (one ? 21 : 13), i + (one ? 25 : 17)))) t += n / hz;
        i += len;
    }
    return t;
}

test('voice: 140 clips, each its own file, no strays', () => {
    const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.mp3')).sort();
    assert.equal(files.length, 140);
    assert.deepEqual(Object.values(CLIPS).map((c) => c.f).sort(), files);
});
test('voice: every length, caption and word time is the approved one', () => {
    for (const [k, c] of Object.entries(INDEX)) {
        const x = CLIPS[k];
        assert.ok(x, `${k} is in clips.js`);
        assert.equal(x.d, c.d, `${k}: its length`);
        assert.deepEqual(x.c, c.c || [], `${k}: its captions`);
        assert.deepEqual(x.w || [], c.w || [], `${k}: its word times`);
        assert.equal(x.f, c.file, `${k}: its file`);
    }
    assert.deepEqual(CLIPS.film.c, FILM, 'the opening film');
});
test('voice: every file is as long as its times say', () => {
    for (const [k, c] of Object.entries(CLIPS)) {
        const s = seconds(path.join(DIR, c.f));
        assert.ok(Math.abs(s - c.d) < 0.12, `${k}: the file is ${s.toFixed(2)}s, its times were made for ${c.d}s`);
        const end = c.c.length ? c.c.at(-1)[2] : 0;
        assert.ok(end <= s + 0.05, `${k}: its last caption ends after the file does`);
    }
});

// Levels 1, 3 and 5. These words were approved as they are: change one only with William, and re-record it.
const SERIOUS = {
    "heavy": "That was a friend who messed up once. If it keeps happening, or it's meant to hurt, that's different. If somebody's hurting you or scaring you, it's not your fault, and it's not a card you play alone. Tell an adult you trust. If the first one doesn't help, tell another one.",
    "t4safe": "One serious thing. This is for regular stuff. If somebody's hurting you or scaring you, it's not your fault, and you don't owe them a talk. Tell an adult you trust. If the first one doesn't help, tell another one.",
    "f4big": "One serious thing. Some falls are a lot bigger than a car wash. You don't have to pick those up by yourself. Tell an adult you trust. If the first one doesn't help, tell another one."
};
test('the serious messages in Levels 1, 3 and 5 have no Skip, and keep every word', () => {
    const held = GAME.split('\n').filter((l) => /\{[^}]*hold:1\}/.test(l)).map((l) => [...l.slice(0, l.lastIndexOf('hold:1')).matchAll(/beat\('([a-z0-9]+)'/g)].at(-1)[1]);
    assert.deepEqual(held, Object.keys(SERIOUS));
    assert.match(GAME, /skb\.hidden=!!o\.hold/);
    for (const [k, words] of Object.entries(SERIOUS)) assert.equal(CLIPS[k].c.map((x) => x[0]).join(' '), words, k);
});
test('nothing can be typed, and nothing looks like a gamble', () => {
    assert.doesNotMatch(PAGE + GAME, /<input|<textarea|contenteditable|<select/i);
    const words = Object.values(CLIPS).flatMap((c) => c.c.map((x) => x[0])).join(' ') + PAGE.replace(/<script[\s\S]*?<\/script>|<[^>]+>/g, ' ') + [...GAME.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)].map((x) => x[1] || x[2]).join(' ');
    assert.doesNotMatch(words, /\b(poker|casino|jackpot|wager|gambl\w*|blackjack|roulette|bluff\w*|all in|ace of|(?:place|make|hedge) (?:a |your )?bets?|spades|hearts and)\b/i);
});
test('the picture says nothing a prototype would, and has no score', () => {
    assert.doesNotMatch(PAGE.replace(/<!--[\s\S]*?-->/g, ''), /\bv1\.\d|prototype|storyboard/i);
    assert.doesNotMatch(PAGE.replace(/<script[\s\S]*?<\/script>/g, ''), /\bscore|points\b|\d of \d right/i);
    assert.match(PAGE, /<title>Your Move: A Decision-Making Game for Middle and High School/);
    assert.match(PAGE, /Schmich/);
    assert.match(PAGE, /id="guide"[^>]*hidden|hidden[^>]*id="guide"/, 'the guide link waits for YM2');
});

test('levels and items agree: the page, the registry and the skills', () => {
    const slugs = [...SITE.match(/const SLUGS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    assert.deepEqual(ROW.levels.map((l) => l.slug), slugs);
    assert.deepEqual(ROW.levels.map((l) => l.minutes), [8, 6, 7, 5, 6]);
    assert.equal(ROW.minutes ?? 32, 32);
    const items = [...SITE.match(/const ITEMS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    assert.deepEqual(Object.keys(ROW.items).sort(), [...items].sort());
    const SK = json('public/data/skills.json').skills;
    for (const [k, it] of Object.entries(ROW.items)) for (const s of it.skills) assert.ok(SK[s], `${k}: ${s}`);
    assert.equal(ROW.pack, null); assert.equal(ROW.shelf, 'your-move'); assert.equal(ROW.type, 'sim'); assert.equal(ROW.classFormat, 'present');
    // The moves, the dream, the day and a move taken back are played, never sent.
    const sent = [...(SITE + GAME).matchAll(/\btrack\('([a-z_]+)', \{([^}]*)\}/g)].map((x) => `${x[1]}:${x[2]}`).join('\n');
    assert.doesNotMatch(sent, /move|dream|day|back/i);
});

const open = { ...ROW, hidden: false };
test('Mission Control: one level or the whole game, kept as an id and a level', () => {
    const cat = derive.buildCatalog(REG.map((m) => (m.id === ROW.id ? open : m)));
    const pack = cat.simPacks.find((p) => p.items.some((i) => i.id === 'your-move'));
    assert.equal(pack.name, 'Your Move'); assert.deepEqual(pack.items.map((i) => i.id), ['your-move']);
    assert.ok(!cat.simPacks.find((p) => /Simulations/.test(p.name)).items.some((i) => i.id === 'your-move'), 'not a simulation');
    assert.equal(derive.itemLevel('l2-price'), '2');
    assert.deepEqual(derive.extrasFromDoc({ sims: ['your-move'], mode: { 'your-move': 'the-price' } }).mode, { 'your-move': 'the-price' });
});
test('while it is hidden: only a tester can assign it, and nothing public names it', () => {
    if (!ROW.hidden) return;   // open: scripts/check-modules.js holds the other half
    assert.ok(!derive.buildCatalog(REG).simPacks.some((p) => p.items.some((i) => i.id === 'your-move')));
    assert.ok(derive.buildCatalog(REG, { preview: true }).simPacks.some((p) => p.items.some((i) => i.id === 'your-move')));
    for (const f of ['public/sitemap.xml', 'public/data/search-index.json', 'public/index.html', 'public/simulations/index.html', 'public/for-teachers/index.html', 'public/for-teachers/standards/index.html', 'public/jsh/index.html'])
        if (fs.existsSync(path.join(ROOT, f))) assert.ok(!/your-move|name-?blockers|mine-or-not|plan-for-blockers/.test(read(f)), `${f} names it`);
    assert.match(PAGE, /<meta name="robots" content="noindex">/);
});
test('the switch opens it everywhere and hides it again, and a half-turned one is caught', () => {
    const { turn, disagreements } = require('../scripts/lib/lesson-switch.js');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'switch-'));
    const files = ['public/data/modules-registry.json', 'public/data/simulations.json', 'public/your-move/index.html', 'public/help/help-data.js'];
    for (const f of files) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); }
    const at = (f) => fs.readFileSync(path.join(dir, f), 'utf8'), reg = () => JSON.parse(at(files[0])).modules, row = () => reg().find((m) => m.id === 'your-move');
    // From hidden, whichever way the site is today, so this also passes once the lesson is open.
    const off = { today: '2027-01-01', reason: 'It waits for its teacher guide, which comes next.' };
    turn(dir, 'your-move', false, off); const waits = at(files[3]);
    turn(dir, 'your-move', true, { today: '2027-01-05' });
    assert.deepEqual([row().hidden, disagreements(dir, reg())], [undefined, []]);
    assert.doesNotMatch(at(files[2]), /noindex/); assert.match(at(files[1]), /"added": "2027-01-05"/); assert.doesNotMatch(at(files[3]), /waits: 'your-move'/);
    const on = files.map(at);
    turn(dir, 'your-move', false, { ...off, today: '2027-01-06' });
    assert.deepEqual([row().hidden, disagreements(dir, reg())], [true, []]);
    assert.equal(at(files[3]), waits); assert.match(waits, /waits: 'your-move'/);
    fs.writeFileSync(path.join(dir, files[3]), on[3]);
    assert.equal(disagreements(dir, reg()).length, 1, 'its Help article shows while the lesson is hidden');
    fs.rmSync(dir, { recursive: true });
});
