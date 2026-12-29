// ACTIVITY OFF (AA-192, PO1): the browser switch, the button's one home, and that no page writes
// an activity record around the gate. What it does end to end: tests/activity-off-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const files = (dir = '') => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const p = path.posix.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.(html|m?js)$/.test(e.name) ? [p] : [];
});
// public/demo/ is a built copy of these pages (scripts/build-demo.mjs), never committed.
const ALL = files().filter((f) => !f.startsWith('demo/')).map((f) => [f, read(f)]);
const { KEY, deviceOff, setDeviceOff } = await import('../public/js/activity-off.js');
const store = (over = {}) => {
    const m = new Map();
    globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), ...over };
    return m;
};

test('the switch: on by default, off when set, back on again', () => {
    const m = store();
    assert.equal(deviceOff(), false);
    assert.equal(setDeviceOff(true), true);
    assert.equal(m.get(KEY), '1');
    assert.equal(deviceOff(), true);
    assert.equal(setDeviceOff(false), true);
    assert.equal(deviceOff(), false);
});

test('it fails closed: unreadable storage is null (record nothing), and a choice not kept is never claimed', () => {
    const no = () => { throw new Error('blocked'); };
    store({ getItem: no, setItem: no });
    assert.equal(deviceOff(), null);
    assert.equal(setDeviceOff(true), false);
    store({ setItem() {} });   // accepts the write and forgets it
    assert.equal(setDeviceOff(true), false);
});

test('the button is on /privacy.html and nowhere else', () => {
    const only = (re, want) => assert.deepEqual(ALL.filter(([, s]) => re.test(s)).map(([f]) => f).sort(), want, String(re));
    only(/id="activity-btn"|src="[^"]*activity-off-button/, ['privacy.html']);
    only(/Turn off activity tracking on this device/, ['js/activity-off-button.js', 'privacy.html']);
    only(/setDeviceOff\(/, ['js/activity-off-button.js', 'js/activity-off.js']);
    only(/privacy(\.html)?#activity/, []);   // no link to it from another page
});

test('the section says what William approved, word for word, after "Turn off visit counts"', () => {
    const p = read('privacy.html');
    const sec = p.slice(p.indexOf('<h3 id="activity">'), p.indexOf('<h3 id="storage">'));
    assert.ok(p.indexOf('id="turn-off"') > 0 && p.indexOf('id="turn-off"') < p.indexOf('id="activity"'));
    assert.equal(sec.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(), 'Turn off activity tracking We record answers and time in lessons so teachers can help. You can turn that off, and lessons still work. Skill badges, star ratings and thumbs stop too. '
        + "Turn off activity tracking on this device Press it on each browser your child uses. In a teacher's class, or want old records deleted? Email us your child's nickname, the class code and the teacher's name.");
});

test('no page writes an activity record around the gate', () => {
    // The only files that may name each collection in a write.
    const writers = (name) => ALL.filter(([, s]) => new RegExp(`(addDoc|setDoc)\\([^;]{0,200}'${name}'`, 's').test(s)).map(([f]) => f).sort();
    assert.deepEqual(writers('scenario_attempts'), ['js/auth-core.js']);
    assert.deepEqual(writers('launches'), ['dashboard/index.html', 'educational-games/index.html', 'jsh/index.html', 'simulations/index.html']);   // one page at four addresses (AA-264, scripts/build-hubs.js)
    assert.match(read('dashboard/index.html'), /activityAllowed\(user\)\.then\(\(ok\) => ok && addDoc\([^;]*'launches'/);
    assert.deepEqual(writers('sessions').filter((f) => f !== 'js/telemetry.js'), []);
    assert.deepEqual(writers('events').filter((f) => f !== 'js/telemetry.js'), ['js/join-question.js']);
    assert.match(read('js/join-question.js'), /activityAllowed/);
    assert.match(read('js/telemetry.js'), /activity-off\.js/);
});

test('starting a demo person keeps the choices made on /privacy.html', () => {
    const boot = fs.readFileSync(fileURLToPath(new URL('../scripts/demo/mock/boot.js', import.meta.url)), 'utf8');
    const wipes = new RegExp(boot.match(/if \(\/(.+)\/\.test\(k\)\) localStorage\.removeItem/)[1]);
    for (const k of [KEY, 'ag_no_counts']) assert.ok(!wipes.test(k), `${k} stays`);
    for (const k of ['ag_role', 'ag_account', 'aa_mockup_persona', 'mc_x', 'ag-x']) assert.ok(wipes.test(k), `${k} goes`);
});
