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

// AA-180: an alert that asks you to act on your account through the message, and an intro with no total to go stale.
test('the Facebook login alert is not safe, and the intro names no total', () => {
    assert.equal(scenarios.find((s) => s.id === 'facebook-new-device-login').answer, 'not-safe');
    assert.doesNotMatch(page, /\d+ real scenarios/);
    assert.ok(page.includes("<p>Real scenarios, 10 a round. Can you spot what's really going on?</p>"));
});

// AA-179, AA-196: a safe message just gives information. None of them, on any topic, sends the reader to
// an address; the lesson is to open the site or app yourself. No exceptions.
const plain = (s) => [s.body, s.detail].filter(Boolean).join(' ').replace(/<[^>]*>/g, '');
const ADDRESS = /https?:|www\.|\b[a-z0-9-]+\.(?:com|org|net|edu|gov|io|co|app|me|us|info|biz|ly)\b/i;
test('no safe message has a web address in it', () => {
    const safe = scenarios.filter((s) => s.answer === 'safe');
    for (const id of ['nike-order-shipped', 'chegg-subscription-renewal', 'spotify-receipt-email', 'venmo-payment-received', 'chase-bank-purchase-alert']) assert.ok(safe.some((s) => s.id === id), `${id} is a safe message`);
    assert.deepEqual(safe.filter((s) => ADDRESS.test(plain(s))).map((s) => s.id), []);
    const chegg = scenarios.find((s) => s.id === 'chegg-subscription-renewal');
    assert.equal(chegg.body, 'Your Chegg Study subscription renews on September 15 for $14.95. No action is needed.');
    const nike = scenarios.find((s) => s.id === 'nike-order-shipped');
    assert.equal(nike.body, 'Your order #W482910 has shipped. Estimated delivery: September 14–16. No action is needed.');
});
