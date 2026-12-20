// Unit tests for the spam score (functions/spam-score.js, AA-126). Pure: no emulator needed,
// but it runs with the other functions tests (scripts/run-functions-tests.sh).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreMessage, typedParts } = require('../spam-score');

const hub = (topic, place = '(not given)', level = '(not given)') => `What's hard to teach: ${topic}\nLevel I teach: ${level}\nA place I'd love a story set in: ${place}`;

test('only what the visitor typed is scored: the form labels are stripped', () => {
    assert.deepEqual(typedParts(hub('por vs. para', 'Oaxaca', 'Spanish 2')), ['por vs. para', 'Oaxaca']);
    assert.deepEqual(typedParts("Hello\n\nWhat I teach: 8th grade\nI'd pilot this with my class: yes"), ['Hello', '8th grade']);
});

test('the Dec 19 shape (random strings + dotted Gmail) is spam', () => {
    const r = scoreMessage({ message: hub('hWbqPZkLrTxvMnDsYf', 'QzKmVtRpLwXnBgHs'), replyTo: 'j.o.h.n.s.m.i.t.h7@gmail.com' });
    assert.equal(r.spam, true);
    assert.deepEqual(r.signals, ['random-letters', 'dotted-gmail']);
});

test('a normal teacher message is not spam, from either form', () => {
    const t = 'Hi, I teach Spanish 2 in Atlanta, can I use El Mundial with my class?';
    assert.deepEqual(scoreMessage({ message: hub(t), replyTo: 'maria.lopez@gmail.com' }), { spam: false, signals: [] });
    assert.deepEqual(scoreMessage({ message: t }), { spam: false, signals: [] });
    assert.deepEqual(scoreMessage({ message: 'UAT test, please ignore', replyTo: 'UAT-TEST-2026-12-19@example.com' }), { spam: false, signals: [] });
});

test('real words that look odd are not "random": brand names, Spanish, consonant clusters', () => {
    for (const m of ['Strengths of the subjuntivo: por vs. para, ser vs. estar.', 'YouTube on an iPad at McDonald, AP Spanish, ELL', 'Schwarz und Pfeffer, Kraftwerk', '¿Qué pasó en la clase de español? Mañana', 'Read www.example.org/article please, it is good']) {
        assert.deepEqual(scoreMessage({ message: m }).signals, [], m);
    }
});

test('each signal on its own, and that one alone is never spam', () => {
    const one = (data, recent, sig) => { const r = scoreMessage(data, recent); assert.deepEqual(r.signals, [sig]); assert.equal(r.spam, false); };
    one({ message: 'thisisonelongwordwithnospacesatall' }, {}, 'long-no-spaces');
    one({ message: 'xkcd bdfg pqrs' }, {}, 'random-letters');
    one({ message: 'A real question about grammar', replyTo: 'a.b.c.d@gmail.com' }, {}, 'dotted-gmail');
    one({ message: 'A real question about grammar' }, { sameText: 4 }, 'repeated');
    one({ message: 'A real question about grammar' }, { sameAddress: 4 }, 'repeated');
    one({ message: 'https://example.com/x' }, {}, 'link-only');
    assert.deepEqual(scoreMessage({ message: 'A real question' }, { sameText: 3 }).signals, [], '3 sends is not "more than 3"');
    assert.deepEqual(scoreMessage({ message: 'A real question', replyTo: 'first.last@gmail.com' }).signals, [], 'one or two dots is normal');
});
