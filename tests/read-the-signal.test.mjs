// AA-175: Read the Signal never calls a "click here" message safe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const page = fs.readFileSync(new URL('../public/educational-games/read-the-signal/index.html', import.meta.url), 'utf8');
const list = page.match(/const scenarios = (\[[\s\S]*?\n\]);/);
// JSON round-trip: arrays from another vm realm are never deepStrictEqual to ours.
const scenarios = list ? JSON.parse(JSON.stringify(vm.runInNewContext(`(${list[1]})`))) : [];

test('no scenario marked safe has "click here" in its body', () => {
    assert.ok(scenarios.length >= 40, `read ${scenarios.length} scenarios from the page`);
    const bad = scenarios.filter((s) => s.answer === 'safe' && /click\s+here/i.test(s.body.replace(/<[^>]*>/g, '')));
    assert.deepEqual(bad.map((s) => s.id), []);
});

test('a round can still be drawn half safe, half not safe', () => {
    for (const answer of ['safe', 'not-safe']) {
        assert.ok(scenarios.filter((s) => s.answer === answer).length >= 5, answer);
    }
});
