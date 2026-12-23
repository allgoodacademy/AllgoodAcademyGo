// INVITE A COLLEAGUE (AA-186, IC1): the exact words, the link and what it carries, which lesson,
// the once-only rule, when a class finished a lesson (derive.js finishedAt), and the two events.
// No browser: the walk is tests/invite-walk.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as I from '../public/dashboard/invite-core.js';
import { finishedAt } from '../public/mission-control/derive.js';
import { T_ACTION_META, FIRST_PARTY_ONLY, actionMeta } from '../public/mission-control/track.js';
import { LEADS } from '../public/dashboard/lead-core.js';

const registry = JSON.parse(readFileSync(new URL('../public/data/modules-registry.json', import.meta.url))).modules;
const row = (id) => registry.find((m) => m.id === id);
const DIG = row('the-dig');
const DIG_LINK = 'https://allgoodacademy.com/simulations/the-dig/?utm_source=teacher&utm_medium=invite&utm_campaign=the-dig';

test('the words are exactly the approved ones, with the link shown short', () => {
    assert.equal(I.message(DIG), "I've been using Allgood Academy with my students and thought of you. It's free, and students don't need an account. Here's one to try: The Dig allgoodacademy.com/simulations/the-dig/");
    assert.equal(I.fullText(I.message(DIG), DIG), `I've been using Allgood Academy with my students and thought of you. It's free, and students don't need an account. Here's one to try: The Dig ${DIG_LINK}`);
    assert.equal(I.COPIED, 'Copied. Paste it into an email or a message.');
    assert.equal(I.ASK, 'Know another teacher who\u2019d like this?');
});

test('the link carries the three tags and nothing else, for every lesson in the registry', () => {
    for (const m of registry) {
        const u = new URL(I.linkFor(m));
        assert.equal(u.origin, 'https://allgoodacademy.com');
        assert.equal(u.pathname, m.url);
        assert.deepEqual([...u.searchParams], [['utm_source', 'teacher'], ['utm_medium', 'invite'], ['utm_campaign', m.id]]);
        assert.equal(u.hash, '');
        // telemetry.js keeps a tag only in this shape, and auth-core.js / firestore.rules a sign-up in this one.
        assert.match(m.id, /^[a-z0-9._-]{1,40}$/);
        assert.match(m.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
        assert.ok(I.message(m).endsWith(`${m.name} ${I.shortLink(m)}`));
    }
});

test('her edits are kept, and the link still works after them', () => {
    const s = I.shortLink(DIG);
    assert.equal(I.fullText(`Hi! Try ${s}.`, DIG), `Hi! Try ${DIG_LINK}.`);
    assert.equal(I.fullText(`(${s})\nBye`, DIG), `(${DIG_LINK})\nBye`);
    assert.equal(I.fullText(`https://${s}`, DIG), DIG_LINK, 'typed https:// is not doubled');
    assert.equal(I.fullText(DIG_LINK, DIG), DIG_LINK, 'a whole link stays as it is');
    assert.equal(I.fullText('No link, $& and $1', DIG), 'No link, $& and $1', 'taken out: nothing is put back');
});

test('which lesson: the one her class finished most recently, else the landing lead', () => {
    const items = [
        { id: 'social-intelligence', n: 4, done: 3, at: 100 },
        { id: 'privacy-security', n: 4, done: 4, at: 300 },
        { id: 'digital-citizenship', n: 4, done: 2, at: 900 },   // half done: not finished yet
        { id: 'gone-from-the-site', n: 4, done: 4, at: 950 },
        { id: 'aic', n: 0, done: 0, at: 0 },
    ];
    assert.equal(I.pickLesson({ items, registry, lead: 'the-dig' }).id, 'privacy-security');
    assert.equal(I.pickLesson({ items: items.slice(2), registry, lead: 'start-it' }).id, 'start-it');
    for (const l of LEADS) assert.equal(I.pickLesson({ registry, lead: l.id || l }).id, l.id || l, 'every landing lead is a lesson with a page');
    assert.equal(I.pickLesson({ registry, lead: '' }), null);
});

test('the ask: once only', () => {
    assert.equal(I.askNow({ asked: 0 }), true, 'never asked');
    assert.equal(I.askNow({ asked: 5, shownThisVisit: true }), true, 'stays put on the visit it first shows');
    assert.equal(I.askNow({ asked: 5, shownThisVisit: true, answered: true }), false, 'Not now, or the sheet opened');
    assert.equal(I.askNow({ asked: 5 }), false, 'never again on a later visit');
});

test('finishedAt: the first finished play, not a later replay; a game, the last play', () => {
    const lab = { id: 'x', type: 'lab', gameNames: ['X'] };
    const s = (sessions, scores = [], progress = {}) => ({ raw: { sessions, scores, progress } });
    assert.equal(finishedAt(s([{ module: 'x', completed: true, lastSeenAt: 500 }, { module: 'x', completed: true, lastSeenAt: 900 }, { module: 'x', lastSeenAt: 100 }, { module: 'y', completed: true, lastSeenAt: 50 }]), lab), 500);
    assert.equal(finishedAt(s([], [{ gameName: 'X', completed: true, lastUpdated: 700 }]), lab), 700);
    assert.equal(finishedAt(s([], [{ gameName: 'G', percentage: 60, lastUpdated: 40 }, { gameName: 'G', percentage: 80, lastUpdated: 60 }]), { id: 'g', type: 'game', gameNames: ['G'] }), 60);
    assert.equal(finishedAt(s([{ module: 'other', stream: 'dig', completed: true, lastSeenAt: 80 }]), { id: 'the-dig', type: 'sim', stream: 'dig' }), 80);
    assert.equal(finishedAt(s([], [], { v: { completed: true, lastUpdated: 33 } }), { id: 'v', kind: 'video' }), 33);
    assert.equal(finishedAt(s([]), lab), 0);
});

test('the events: where it was opened and which lesson, never the message', () => {
    for (const name of ['invite_open', 'invite_copied']) {
        assert.deepEqual(T_ACTION_META[name], ['source', 'itemId']);
        assert.deepEqual(actionMeta(name, { source: 'menu', itemId: 'the-dig', text: 'Hi Sam', classCode: 'ABC234' }), { source: 'menu', itemId: 'the-dig' });
    }
    assert.ok(FIRST_PARTY_ONLY.includes('itemId'));
});
