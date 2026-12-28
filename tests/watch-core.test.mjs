// Watch + Answer (AA-129, WA1): the pure rules in public/js/watch-core.js, and check-modules
// failing the build on a broken watch.json.
//
// The check-modules cases build a throwaway copy of the site (symlinks to the real files) with
// ONE watch.json replaced by a broken one, then run scripts/check-modules.js against it
// (CHECK_MODULES_ROOT). Each must fail with the sentence a person would need to fix it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const WC = require(path.join(root, 'public/js/watch-core.js'));
const EP2_DIR = 'public/videos/why-your-brain/why-you-forget-what-you-studied';
const EP2 = JSON.parse(fs.readFileSync(path.join(root, EP2_DIR, 'watch.json'), 'utf8'));
const clone = (x) => JSON.parse(JSON.stringify(x));

test('both shipped watch.json files pass validateWatch', () => {
    for (const dir of fs.readdirSync(path.join(root, 'public/videos/why-your-brain'))) {
        const d = path.join(root, 'public/videos/why-your-brain', dir);
        const w = JSON.parse(fs.readFileSync(path.join(d, 'watch.json'), 'utf8'));
        assert.deepEqual(WC.validateWatch(w, { exists: (f) => fs.existsSync(path.join(d, f)) }), [], dir);
    }
});

test('validateWatch names each broken rule', () => {
    const cases = [
        ['a stop past the end', (w) => { w.stops[4].t = w.duration + 10; }, /must fall inside the duration/],
        ['a duplicate option id', (w) => { w.stops[1].options[1].id = w.stops[1].options[0].id; }, /is used twice/],
        ['an answer that is not an option', (w) => { w.stops[1].answer = ['nope']; }, /is not one of its option ids/],
        ['an answer on a reflection', (w) => { w.stops[0].answer = [w.stops[0].options[0].id]; }, /only check stops have answer/],
        ['choose above the options', (w) => { w.stops[0].choose = 9; }, /is more than its/],
        ['a check with no why', (w) => { delete w.stops[1].why; }, /needs a why/],
        ['stops out of order', (w) => { [w.stops[0].t, w.stops[1].t] = [w.stops[1].t, w.stops[0].t]; }, /must come after the stop before it/],
        ['no captions', (w) => { w.media.captions = []; }, /captions/],
        ['a typed-answer field', (w) => { w.stops[0].freeText = true; }, /unknown field "freeText"/],
        ['one option only', (w) => { w.stops[0].options = w.stops[0].options.slice(0, 1); w.stops[0].choose = 1; }, /at least two options/],
    ];
    for (const [name, breakIt, want] of cases) {
        const w = clone(EP2);
        breakIt(w);
        const problems = WC.validateWatch(w);
        assert.ok(problems.some((p) => want.test(p)), `${name}: got ${JSON.stringify(problems)}`);
    }
    assert.ok(WC.validateWatch(clone(EP2), { exists: () => false }).some((p) => /does not exist beside watch.json/.test(p)));
});

test('modes: unassigned is choose; assigned defaults to Answer to finish', () => {
    assert.equal(WC.resolveMode(false), 'choose');
    assert.equal(WC.resolveMode(true, undefined), 'answer');
    assert.equal(WC.resolveMode(true, 'watch'), 'watch');
    assert.equal(WC.resolveMode(true, 'choose'), 'choose');
    assert.equal(WC.resolveMode(true, 'bogus'), 'answer');
});

test('the gate: Answer to finish cannot pass the first unanswered stop (a skip does not open it)', () => {
    const stops = EP2.stops;
    assert.equal(WC.gateTime(stops, {}, EP2.duration), stops[0].t);
    assert.equal(WC.gateTime(stops, { [stops[0].id]: ['half'] }, EP2.duration), stops[1].t);
    const all = Object.fromEntries(stops.map((s) => [s.id, [s.options[0].id]]));
    assert.equal(WC.gateTime(stops, all, EP2.duration), EP2.duration);
});

test('finish rules per mode', () => {
    const stops = EP2.stops;
    const answered = Object.fromEntries(stops.map((s) => [s.id, 'answered']));
    assert.equal(WC.isFinished({ playMode: 'watch', watchedPct: 94 }), false);
    assert.equal(WC.isFinished({ playMode: 'watch', watchedPct: 95 }), true);
    assert.equal(WC.isFinished({ playMode: 'answer', watchedPct: 100, stops, resolved: { ...answered, [stops[2].id]: 'skipped' } }), false);
    assert.equal(WC.isFinished({ playMode: 'answer', watchedPct: 100, stops, resolved: answered }), true);
    assert.equal(WC.isFinished({ playMode: 'think', watchedPct: 100, stops, resolved: { ...answered, [stops[1].id]: 'skipped' }, at: EP2.duration }), true);
    assert.equal(WC.isFinished({ playMode: 'answer', watchedPct: 90, stops, resolved: answered }), false);
});

test('progress marks fire once each; stops trigger only moving forward', () => {
    assert.deepEqual(WC.quartilesCrossed(60, new Set()), [25, 50]);
    assert.deepEqual(WC.quartilesCrossed(96, new Set([25, 50])), [75, 95]);
    assert.deepEqual(WC.quartilesCrossed(96, new Set([25, 50, 75, 95])), []);
    const s0 = EP2.stops[0];
    assert.equal(WC.stopCrossed(EP2.stops, {}, s0.t - 1, s0.t + 0.2).id, s0.id);
    assert.equal(WC.stopCrossed(EP2.stops, { [s0.id]: 'answered' }, s0.t - 1, s0.t + 0.2), null);
    assert.equal(WC.stopCrossed(EP2.stops, {}, s0.t + 1, s0.t - 1), null);
});

test('options shuffle only where shuffle is true, and stably for one seed', () => {
    const fixed = EP2.stops.find((s) => !s.shuffle);
    const mixed = EP2.stops.find((s) => s.shuffle);
    assert.deepEqual(WC.optionOrder(fixed, 7), fixed.options.map((o) => o.id));
    assert.deepEqual(WC.optionOrder(mixed, 7), WC.optionOrder(mixed, 7));
    assert.deepEqual([...WC.optionOrder(mixed, 7)].sort(), mixed.options.map((o) => o.id).sort());
});

test('class bars: hidden under 5 answers; right answers exact-match', () => {
    assert.equal(WC.classBarsVisible(4), false);
    assert.equal(WC.classBarsVisible(5), true);
    const check = EP2.stops.find((s) => s.kind === 'check');
    assert.equal(WC.isCorrect(check, check.answer), true);
    assert.equal(WC.isCorrect(check, [check.options.find((o) => !check.answer.includes(o.id)).id]), false);
    assert.equal(WC.isCorrect(EP2.stops.find((s) => s.kind === 'reflection'), ['x']), null);
    const b = WC.bars(check, { [check.answer[0]]: 3 }, 6);
    assert.equal(b.find((x) => x.id === check.answer[0]).pct, 50);
});

test('times and captions', () => {
    assert.equal(WC.fmtTime(187), '3:07');
    assert.equal(WC.sayTime(187), '3 minutes 7 seconds');
    const cues = WC.parseVtt(fs.readFileSync(path.join(root, EP2_DIR, 'captions.en.vtt'), 'utf8'));
    assert.ok(cues.length > 10);
    assert.ok(cues.every((c) => c.end > c.start && c.text));
});

/* check-modules over a copy of the site whose Episode 2 watch.json is broken. */
function siteWith(watch) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wa1-'));
    const link = (from, to) => fs.symlinkSync(path.join(root, from), path.join(tmp, to));
    // Everything but public/ is linked; public/ is linked entry by entry except videos/, which is
    // rebuilt with Episode 2's watch.json written fresh.
    for (const e of fs.readdirSync(root)) if (e !== 'public' && e !== '.git' && e !== 'node_modules') link(e, e);
    fs.mkdirSync(path.join(tmp, 'public'));
    for (const e of fs.readdirSync(path.join(root, 'public'))) if (e !== 'videos') link(`public/${e}`, `public/${e}`);
    const walk = (rel) => {
        fs.mkdirSync(path.join(tmp, rel), { recursive: true });
        for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
            const r = `${rel}/${e.name}`;
            if (e.isDirectory()) walk(r);
            else if (r === `${EP2_DIR}/watch.json`) fs.writeFileSync(path.join(tmp, r), JSON.stringify(watch, null, 1));
            else link(r, r);
        }
    };
    walk('public/videos');
    return tmp;
}
function checkModules(watch) {
    const dir = siteWith(watch);
    try {
        execFileSync(process.execPath, [path.join(root, 'scripts/check-modules.js')], { env: { ...process.env, CHECK_MODULES_ROOT: dir }, encoding: 'utf8', stdio: 'pipe' });
        return { ok: true, out: '' };
    } catch (e) {
        return { ok: false, out: `${e.stdout}${e.stderr}` };
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

test('check-modules: the fixture copy of the site passes as is', () => {
    const r = checkModules(clone(EP2));
    assert.equal(r.ok, true, r.out);
});

test('check-modules fails the build on a broken watch.json', () => {
    const cases = [
        ['a stop past the end', (w) => { w.stops[4].t = w.duration + 30; }, /watch\.json: stops\[4\].*must fall inside the duration/],
        ['an answer on a reflection', (w) => { w.stops[0].answer = [w.stops[0].options[0].id]; }, /only check stops have answer/],
        ['a missing media file', (w) => { w.media.poster = 'missing.jpg'; }, /media file missing\.jpg does not exist/],
        ['a stop count that no longer matches the teacher block', (w) => { w.stops.pop(); }, /teacher\.cases 5 != 4 stops/],
        ['the wrong id', (w) => { w.id = 'someone-else'; }, /id must be "wybdt-ep2"/],
    ];
    for (const [name, breakIt, want] of cases) {
        const w = clone(EP2);
        breakIt(w);
        const r = checkModules(w);
        assert.equal(r.ok, false, `${name}: check-modules passed`);
        assert.match(r.out, want, name);
    }
});

// AA-188 (TL1): how a class uses each lesson is on every row, and a live one lists its stops.
test('check-modules fails a row with no classFormat, and a live row with no liveStops', () => {
    const REG = 'public/data/modules-registry.json';
    const run = (change) => {
        const dir = siteWith(clone(EP2));
        const reg = JSON.parse(fs.readFileSync(path.join(root, REG), 'utf8'));
        change(reg.modules.find((m) => m.id === 'the-dig'));
        // public/data is a link to the real one: swap in a folder of its own before writing.
        fs.unlinkSync(path.join(dir, 'public/data'));
        fs.cpSync(path.join(root, 'public/data'), path.join(dir, 'public/data'), { recursive: true });
        fs.writeFileSync(path.join(dir, REG), JSON.stringify(reg));
        try {
            execFileSync(process.execPath, [path.join(root, 'scripts/check-modules.js')], { env: { ...process.env, CHECK_MODULES_ROOT: dir }, encoding: 'utf8', stdio: 'pipe' });
            return '';
        } catch (e) { return `${e.stdout}${e.stderr}`; } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    };
    assert.match(run((m) => { delete m.classFormat; }), /"the-dig": needs a `classFormat`/);
    assert.match(run((m) => { delete m.liveStops; }), /classFormat 'live' needs `liveStops`/);
    assert.match(run((m) => { m.classFormat = 'present'; }), /has `liveStops` but its classFormat is 'present'/);
    assert.match(run((m) => { m.liveStops[0].answer = 'nope'; }), /`answer` "nope" is not one of its choices/);
    assert.match(run((m) => { m.liveStops[0].skill = 'made.up'; }), /needs a `skill`/);
    // A series keeps its stops in a generated file (AA-282), held to the same rules.
    assert.match(run((m) => { m.liveStopsFrom = '/data/math-with-jodi-live.json'; }), /has both `liveStops` and `liveStopsFrom`/);
    assert.match(run((m) => { delete m.liveStops; m.liveStopsFrom = '/data/nothing.json'; }), /is not a file in public\/data with its `lessons`/);
});
