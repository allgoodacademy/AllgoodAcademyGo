// AA-35 (PL1), AA-191 (PG1): the policies say what the policy files say, and the other public pages
// agree with them. They are Help articles: the group 'Policies and privacy' in
// public/help/help-data.js, open to everyone at /help/#policies.
//
//   - every policy the Playbook entries link to exists, and every policy entry is linked;
//   - the prices are the ones in public/mission-control/plan-config.js and
//     docs/playbook/policies/billing.md (the one place prices live);
//   - the retention sentence is the same in Help, /privacy.html and Mission Control's
//     consent screen;
//   - no public page states a response time for a deletion request (one isn't set:
//     docs/playbook/policies/deletion.md);
//   - /policies/ and its old anchors still land in the right place, and nothing links there;
//   - Help search finds them, and the footer's legal links are Privacy and Terms.
// The browser side (redirects, keyboard, axe) is tests/policies-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { ARTICLES, GROUPS, POLICY_GROUP } from '../public/help/help-data.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const text = (html) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const require = createRequire(import.meta.url);

const PAGE = 'public/help/help-data.js';
const IDS = ['student-data', 'deleting-data', 'accessibility', 'pro-billing', 'ai'];
const policy = (id) => {
    const a = ARTICLES.find((x) => x.id === id && x.policy);
    assert.ok(a, `${PAGE} has no policy article "${id}"`);
    return a;
};
const section = (id) => { const a = policy(id); return `${a.title} ${a.steps.join(' ')}`; };
const pageText = IDS.map(section).join(' ');

test('the five policies are one Help group, open to everyone, with their legal source', () => {
    assert.equal(POLICY_GROUP, 'Policies and privacy');
    assert.deepEqual(ARTICLES.filter((a) => a.group === POLICY_GROUP).map((a) => a.id), IDS);
    assert.ok(GROUPS.teacher.includes(POLICY_GROUP) && GROUPS.student.includes(POLICY_GROUP));
    const links = (id) => policy(id).links.map((l) => l.href);
    assert.ok(links('student-data').includes('/privacy.html#retention'));
    assert.ok(links('deleting-data').includes('/privacy.html#deletion'));
    assert.ok(links('pro-billing').includes('#a/pro'));
    assert.ok(links('ai').includes('/about/#ai'));
    const privacy = read('public/privacy.html');
    for (const id of ['retention', 'deletion']) assert.ok(privacy.includes(`id="${id}"`), `/privacy.html#${id}`);
    const help = read('public/help/help.js');
    for (const href of ['/privacy.html', '/terms.html', '/for-schools/']) assert.ok(help.includes(`<a href="${href}">`), `the group's introduction links ${href}`);
});

test('a refund rule is stated in one Help article only', () => {
    const said = ARTICLES.filter((a) => /refund (it|your)|refunded/i.test(a.steps.join(' ') + (a.tip || ''))).map((a) => a.id);
    assert.deepEqual(said, ['pro-billing']);
    assert.ok(ARTICLES.find((a) => a.id === 'pro').links.some((l) => l.href === '#a/pro-billing'));
    assert.match(read('public/mission-control/plan-config.js'), /PRO_REFUND_POLICY_URL = '\/help\/#a\/pro-billing'/);
});

test('every Playbook policy entry is public and links to a section that exists', () => {
    const { compile } = require('../scripts/build-playbook.js');
    const { entries, problems } = compile();
    assert.deepEqual(problems, []);
    const policies = entries.filter((e) => e.type === 'policy');
    assert.ok(policies.length >= 5);
    for (const e of policies) {
        assert.equal(e.public, true, `${e.file} should be public: true`);
        assert.match(e.publicUrl || '', /^\/help\/#a\/[a-z0-9-]+$/, `${e.file} needs an anchor`);
        policy(e.publicUrl.split('#a/')[1]);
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
    // No other dollar amount in any policy.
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

test('the retention sentence is the same in Help, /privacy.html and the consent screen', () => {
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

test('/policies/ redirects to Help for good, and nothing links to it any more', () => {
    const { redirects } = JSON.parse(read('firebase.json')).hosting;
    for (const source of ['/policies', '/policies/', '/policies/**']) {
        // No fragment here: with one, the browser would drop the visitor's own (#pro-billing).
        assert.deepEqual(redirects.find((r) => r.source === source), { source, destination: '/help/?policies', type: 301 });
    }
    assert.ok(!fs.existsSync(path.join(root, 'public/policies')), 'the page is gone');
    const bad = [];
    const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).forEach((e) => {
        const f = `${dir}/${e.name}`;
        if (e.name === 'node_modules') return;
        if (e.isDirectory()) walk(f);
        else if (/\.(html|m?js|json|xml|txt|md)$/.test(e.name) && /(href=\\?["']|allgoodacademy\.com|: ?["'])\/policies(\/|["'#?])/.test(read(f))) bad.push(f);
    });
    ['public', 'functions', 'nav', 'content', 'docs/playbook'].forEach(walk);
    assert.deepEqual(bad, []);
});

test('the footer\'s legal links are Privacy and Terms; Help and For principals and IT stay', () => {
    const { renderFooter } = require('../nav/footer.js');
    const footer = renderFooter();
    const legal = /<footer class="ab-foot">([\s\S]*?)<\/footer>/.exec(footer)[1];
    assert.deepEqual([...legal.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => /privacy|terms|polic|cookie/.test(h)), ['/privacy.html', '/terms.html']);
    for (const href of ['/help/', '/for-schools/']) assert.ok(footer.includes(`href="${href}"`));
    for (const f of ['public/about/index.html', 'public/help/index.html', 'public/privacy.html']) assert.ok(read(f).includes(legal), `${f}: footer is current`);
});
