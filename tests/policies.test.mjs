// AA-35 (PL1): the public /policies/ page says what the policy files say, and the other
// public pages agree with it.
//
//   - every section the Playbook entries link to exists, and every policy entry is linked;
//   - the prices are the ones in public/mission-control/plan-config.js and
//     docs/playbook/policies/billing.md (the one place prices live);
//   - the retention sentence is the same on /policies/, /privacy.html and Mission Control's
//     consent screen;
//   - no public page states a response time for a deletion request (one isn't set:
//     docs/playbook/policies/deletion.md);
//   - the footer on every page carries the Policies link.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const text = (html) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const require = createRequire(import.meta.url);

const PAGE = 'public/policies/index.html';
const page = read(PAGE);
const pageText = text(page);
const section = (id) => {
    const m = new RegExp(`<section id="${id}">([\\s\\S]*?)</section>`).exec(page);
    assert.ok(m, `${PAGE} has no <section id="${id}">`);
    return text(m[1]);
};

test('each policy has its section, and the jump list reaches every one', () => {
    for (const id of ['student-data', 'deleting-data', 'accessibility', 'pro-billing', 'ai']) {
        section(id);
        assert.ok(page.includes(`href="#${id}"`), `the "On this page" list has no link to #${id}`);
    }
    assert.ok(page.includes('href="/privacy.html"') && page.includes('href="/terms.html"'), 'links the legal source');
    assert.match(section('ai'), /AI/);
    assert.ok(/<section id="ai">[\s\S]*?href="\/how-i-build\//.test(page), 'the AI section links to /how-i-build/');
});

test('every Playbook policy entry is public and links to a section that exists', () => {
    const { compile } = require('../scripts/build-playbook.js');
    const { entries, problems } = compile();
    assert.deepEqual(problems, []);
    const policies = entries.filter((e) => e.type === 'policy');
    assert.ok(policies.length >= 5);
    for (const e of policies) {
        assert.equal(e.public, true, `${e.file} should be public: true`);
        assert.match(e.publicUrl || '', /^\/policies\/#[a-z0-9-]+$/, `${e.file} needs an anchor`);
        section(e.publicUrl.split('#')[1]);
    }
});

test('prices match plan-config.js and the billing policy', async () => {
    const { PRO_PLANS } = await import('../public/mission-control/plan-config.js');
    const dollars = (cents) => '$' + (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
    const year = dollars(PRO_PLANS.year.amountCents);
    const month = dollars(PRO_PLANS.month.amountCents);
    const billing = read('docs/playbook/policies/billing.md');
    const s = section('pro-billing');
    for (const [where, t] of [[PAGE, s], ['docs/playbook/policies/billing.md', billing]]) {
        assert.ok(t.includes(`${year} a year`), `${where} should say "${year} a year"`);
        assert.ok(t.includes(`${month} a month`), `${where} should say "${month} a month"`);
    }
    // No other dollar amount anywhere on the page.
    assert.deepEqual([...new Set(pageText.match(/\$\d+(?:\.\d+)?/g))].sort(), [year, month].sort());
    // The approved refund terms, each of them.
    for (const phrase of ['30 days', 'first payment in full', 'once per teacher', 'Cancel any time', 'within 30 days of the renewal']) {
        assert.ok(s.includes(phrase), `the billing section lost "${phrase}"`);
    }
});

test('/terms.html agrees with the billing policy on price, refunds and cancelling', async () => {
    const { PRO_PLANS } = await import('../public/mission-control/plan-config.js');
    const dollars = (cents) => '$' + (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
    const terms = read('public/terms.html');
    const pro = text(/<section id="pro">([\s\S]*?)<\/section>/.exec(terms)[1]);
    assert.ok(pro.includes(`${dollars(PRO_PLANS.year.amountCents)} a year`) && pro.includes(`${dollars(PRO_PLANS.month.amountCents)} a month`), 'both prices');
    for (const phrase of ['first payment in full', 'once per teacher', 'within 30 days of the renewal', "Otherwise payments aren't refunded", 'Cancel any time', 'Plan & billing', 'end of the month or year you paid for']) {
        assert.ok(pro.includes(phrase), `Terms section 4a lost "${phrase}"`);
    }
    // The rule before 2026-12-19: any payment refunded within 30 days, cancel by email only.
    const all = text(terms);
    assert.doesNotMatch(all, /within 30 days of (a|any) payment/i);
    assert.doesNotMatch(all, /\$49 per year/);
});

test('the retention sentence is the same on /policies/, /privacy.html and the consent screen', () => {
    const SENTENCE = /each month, we automatically delete student records that haven't been used in the past 2 years/i;
    assert.match(read('docs/playbook/policies/retention.md'), SENTENCE);
    assert.match(section('student-data'), SENTENCE);
    assert.match(text(read('public/privacy.html')), SENTENCE);
    const mc = read('public/mission-control/index.html');
    const consent = text(/<div class="consent">([\s\S]*?)<\/div>/.exec(mc)[1]);
    assert.match(consent, SENTENCE);
    assert.doesNotMatch(consent, /while the account is active/i);
    for (const f of [PAGE, 'public/privacy.html', 'public/mission-control/index.html']) {
        // The rule before 2026-12-09. Privacy's dated "What changed on …" notes name it as
        // history, so those paragraphs are left out.
        const t = text(read(f).replace(/<p><strong>What changed on [\s\S]*?<\/p>/g, ' '));
        assert.doesNotMatch(t, /once a year|by hand|while the account is active/i, `${f} still has old retention wording`);
    }
});

test('the student-data and accessibility promises are the policy ones', () => {
    const s = section('student-data');
    for (const phrase of ['never need an account', 'never sold', 'never show ads', 'under 13', 'first name or nickname']) {
        assert.ok(s.includes(phrase), `the student data section lost "${phrase}"`);
    }
    const a = section('accessibility');
    assert.match(a, /2\.1 at level AA/);
    assert.match(a, /2\.2 AA/);
    assert.ok(section('deleting-data').includes('learning@allgoodacademy.com'));
});

test('no public page states a response time for a deletion request', () => {
    // A duration close to "reply / respond / confirm / delete ... request". The retention
    // rule (2 years, each month) and the 30-day refund are different promises, so the
    // deletion sections are the ones read here.
    const TIME = /\b(within|in|under)\s+(\d+|one|two|three|five|seven|ten|thirty)\s+(business\s+|working\s+)?(hour|day|week)s?\b|\b\d+\s*(business\s+|working\s+)?(hour|day)s?\b|\bsame day\b|\bpromptly within\b/i;
    assert.doesNotMatch(section('deleting-data'), TIME);
    const privacy = read('public/privacy.html');
    const del = /<section id="deletion">([\s\S]*?)<\/section>/.exec(privacy);
    assert.ok(del, 'privacy.html has its deletion section');
    assert.doesNotMatch(text(del[1]), TIME);
    assert.doesNotMatch(text(/<div class="consent">([\s\S]*?)<\/div>/.exec(read('public/mission-control/index.html'))[1]), TIME);
});

test('the copy is evergreen: no grade levels', () => {
    assert.doesNotMatch(pageText, /\bgrades?\s+\d|\b\d+(st|nd|rd|th) grade|K-12|middle school|high school/i);
});

test('the footer and the Help Center link to /policies/', () => {
    const { renderFooter } = require('../nav/footer.js');
    assert.ok(renderFooter().includes('<a href="/policies/">Policies</a>'));
    for (const f of ['public/home/index.html', 'public/help/index.html', PAGE]) {
        assert.ok(read(f).includes('<a href="/policies/">Policies</a>'), `${f}: footer has no Policies link`);
    }
    assert.ok(read('public/help/help.js').includes('href="/policies/"'));
    assert.ok(read('public/sitemap.xml').includes('https://allgoodacademy.com/policies/'));
});
