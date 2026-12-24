// AA-183 (PI1): /for-schools/, the one page for principals and IT, says only what the code and
// the policies already say.
//
//   - every script and connect address in the CSP (firebase.json) is on the page, and so is every
//     other outside address the CSP or a page loads from, unless it is excused below with why;
//   - prices are the ones in plan-config.js and the billing policy, limits are plan-config.js's;
//   - the retention and accessibility sentences are the policy articles' in Help, word for word;
//   - no claim of compliance, certification or results, no grade levels, no deletion deadline;
//   - it is in the sitemap, the footer, For teachers, Help and the Playbook.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARTICLES } from '../public/help/help-data.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const page = read('public/for-schools/index.html');
const main = /<main[\s\S]*?<\/main>/.exec(page)[0];
const text = (html) => html.replace(/<!--[\s\S]*?-->|<wbr>/g, '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const section = (html, id) => {
    const m = new RegExp(`<section id="${id}">([\\s\\S]*?)</section>`).exec(html);
    assert.ok(m, `no <section id="${id}">`);
    return m[1];
};
const listed = [...section(page, 'it').matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => m[1].replace(/<wbr>/g, ''));

// Is a CSP source (a host, or *.host) accounted for? A wildcard needs itself, or it is covered
// when the page lists that same wildcard; a plain host may sit under a listed wildcard.
const covered = (host, list = listed) => list.includes(host) || list.some((l) => l.startsWith('*.') && !host.startsWith('*.') && host.endsWith(l.slice(1)));

// In the CSP, but nothing a school opens uses it. Say why; never excuse a script or connect address.
const EXCUSED = {
    'fonts.googleapis.com': 'fonts are self-hosted (/assets/css/fonts.css); only the /AllgoodOS_Hurtado001 client demo links it',
    'fonts.gstatic.com': 'as above',
};
// Pages that are not the school product: client demos and the owner's own tool.
const NOT_SCHOOL = /^public\/(AllgoodOS_Hurtado001|allgoodos|insider)\//;

function policies() {
    const out = [];
    for (const h of JSON.parse(read('firebase.json')).hosting.headers) for (const x of h.headers) {
        if (!/^Content-Security-Policy/.test(x.key)) continue;
        const d = {};
        for (const part of x.value.split(';')) { const [name, ...src] = part.trim().split(/\s+/); d[name] = src.filter((s) => /^https?:/.test(s)).map((s) => new URL(s.replace('*.', 'wild--')).host.replace('wild--', '*.')); }
        out.push({ source: h.source, d });
    }
    return out;
}

test('every script and connect address in the CSP is on the page', () => {
    const missing = new Set();
    let seen = 0;
    for (const { d } of policies()) for (const dir of ['script-src', 'connect-src']) for (const host of d[dir] || []) { seen += 1; if (!covered(host)) missing.add(`${dir} ${host}`); }
    assert.ok(seen > 5, 'read the CSP');
    assert.deepEqual([...missing], [], 'add these to the "For IT" section of public/for-schools/index.html');
});

test('the check itself fails for an address nobody listed', () => {
    assert.equal(covered('cdn.example.com'), false);
    assert.equal(covered('*.example.com'), false);
    assert.equal(covered('firestore.googleapis.com'), true);
});

test('every other outside address in the CSP is on the page or excused', () => {
    const missing = new Set();
    for (const { d } of policies()) for (const [dir, hosts] of Object.entries(d)) {
        if (dir === 'frame-ancestors') continue;   // who may embed us, not what we load
        for (const host of hosts) if (!covered(host) && !EXCUSED[host]) missing.add(`${dir} ${host}`);
    }
    assert.deepEqual([...missing], []);
});

test('every outside address a school page loads from is on the page', () => {
    const missing = new Set();
    const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).forEach((e) => {
        const f = `${dir}/${e.name}`;
        if (e.isDirectory()) return walk(f);
        if (!/\.(html|js|mjs|css)$/.test(e.name) || NOT_SCHOOL.test(f) || f.startsWith('public/demo/')) return;
        const src = read(f);
        const loads = [
            ...src.matchAll(/<(?:script|img|iframe|audio|video|source)\b[^>]*\bsrc=["'](https:\/\/[^"'/]+)/g),
            ...src.matchAll(/<link\b(?=[^>]*\brel=["'](?:stylesheet|preconnect|preload))[^>]*\bhref=["'](https:\/\/[^"'/]+)/g),
            ...src.matchAll(/(?:from|import\()\s*["'](https:\/\/[^"'/]+)/g),
            ...src.matchAll(/(?:fetch\(|url\(|\.src\s*=)\s*["'`]?(https:\/\/[^"'`/)]+)/g),
        ];
        for (const m of loads) { const host = new URL(m[1]).host; if (host !== 'allgoodacademy.com' && !covered(host)) missing.add(`${host} (${f})`); }
        return undefined;
    });
    walk('public');
    assert.deepEqual([...missing], []);
});

// AA-198: the pictures and icons are ours. A mention in a comment is fine; one in code is not, however
// it is built (a src, a stylesheet, a url(), a string a script puts together).
const PICTURES_AND_ICONS = /unsplash\.com|cdnjs|cloudflare\.com/i;
const code = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}(,])\/\/.*$/gm, '$1');
test('no lesson, game, simulation, Challenge or story, nor any other school page, asks Unsplash or cdnjs for anything', () => {
    const bad = [], seen = [];
    const walk = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).forEach((e) => {
        const f = `${dir}/${e.name}`;
        if (e.isDirectory()) return walk(f);
        if (!/\.(html|m?js|css|json|svg)$/.test(e.name) || NOT_SCHOOL.test(f) || f.startsWith('public/demo/')) return undefined;
        seen.push(f);
        if (PICTURES_AND_ICONS.test(code(read(f)))) bad.push(f);
        return undefined;
    });
    walk('public');
    for (const kind of ['jsh', 'educational-games', 'simulations', 'espanol', 'videos', 'js', 'assets/css']) assert.ok(seen.some((f) => f.startsWith(`public/${kind}/`)), `read ${kind}`);
    assert.deepEqual(bad, []);
    for (const { source, d } of policies()) assert.doesNotMatch(Object.values(d).flat().join(' '), PICTURES_AND_ICONS, `the CSP for ${source}`);
    // The check itself: it catches each way in, and leaves a comment alone.
    for (const s of ['<img src="https://images.unsplash.com/photo-1">', '<link rel="stylesheet" href="//cdnjs.cloudflare.com/a.css">', "s.src = 'https://cdnjs.cloudflare.com/x.js'", 'a{background:url(https://images.unsplash.com/p)}']) assert.match(code(s), PICTURES_AND_ICONS, s);
    assert.doesNotMatch(code('<!-- never hotlink images.unsplash.com -->'), PICTURES_AND_ICONS);
});

test('the addresses the code builds are listed: sign-in, functions, guides, payments, Classroom', async () => {
    const plan = await import('../public/mission-control/plan-config.js');
    const core = read('public/js/auth-core.js');
    const want = [
        /authDomain: "([^"]+)"/.exec(core)[1],
        `us-central1-${/projectId: "([^"]+)"/.exec(core)[1]}.cloudfunctions.net`,
        'firebasestorage.googleapis.com', 'identitytoolkit.googleapis.com', 'securetoken.googleapis.com', 'firestore.googleapis.com',
        // Firebase's Google popup loads apis.google.com; the CSP doesn't name it (AA-183 Steward notes).
        'apis.google.com', 'accounts.google.com',
        ...Object.values(plan.PRO_PLANS).map((p) => new URL(p.checkoutUrl).host),
        new URL(plan.STRIPE_PORTAL_LOGIN_URL).host,
        new URL(/SHARE_BASE = '([^']+)'/.exec(read('public/js/gc-share.js'))[1]).host,
    ];
    for (const host of want) assert.ok(listed.includes(host), `${host} is not on the page`);
});

test('prices and limits match plan-config.js and the billing policy', async () => {
    const { PRO_PLANS, FREE_CLASS_LIMIT, FREE_STUDENT_LIMIT } = await import('../public/mission-control/plan-config.js');
    const dollars = (c) => '$' + (c % 100 ? (c / 100).toFixed(2) : String(c / 100));
    const [year, month] = [dollars(PRO_PLANS.year.amountCents), dollars(PRO_PLANS.month.amountCents)];
    const billing = read('docs/playbook/policies/billing.md');
    const cost = text(section(page, 'cost'));
    for (const t of [cost, billing]) assert.ok(t.includes(`${year} a year`) && t.includes(`${month} a month`));
    assert.deepEqual([...new Set(text(main).match(/\$\d+(?:\.\d+)?/g))].sort(), [year, month].sort());
    assert.equal(FREE_CLASS_LIMIT, 1, 'the page says "one class"');
    assert.ok(cost.includes('one class') && cost.includes(`first ${FREE_STUDENT_LIMIT} students`));
});

test('student data and accessibility say what the policy articles in Help say', () => {
    const pol = (id) => ARTICLES.find((a) => a.id === id && a.policy).steps.join(' ');
    const data = text(section(page, 'student-data'));
    const kept = /Each month, we automatically delete[\s\S]*?traced back to any student\./.exec(pol('student-data'))[0];
    assert.ok(data.includes(kept), 'the retention sentences are the policy ones');
    assert.ok(data.includes('We delete everything tied to that student and confirm by reply.'));
    assert.equal(text(section(page, 'accessibility')), `Accessibility ${pol('accessibility')}`);
    const TIME = /\b(within|in|under)\s+(\d+|one|two|three|five|seven|ten|thirty)\s+(business\s+|working\s+)?(hour|day|week)s?\b/i;
    assert.doesNotMatch(data, TIME, 'no response time is set for a deletion request');
});

test('no claims we cannot back up, and William\'s copy rules', () => {
    const t = text(main);
    assert.doesNotMatch(t, /\b(FERPA|COPPA|GDPR|SOC ?2|CIPA|complian(t|ce)|certifi(ed|cation)|guarantee|proven|research-based|evidence-based)\b/i);
    assert.doesNotMatch(t, /\bgrades?\s+\d|\b\d+(st|nd|rd|th) grade|K-12|middle school|high school|College Board|student accounts/i);
    assert.ok(t.includes('no account needed'));
});

test('people can find it', () => {
    assert.ok(read('public/sitemap.xml').includes('<loc>https://allgoodacademy.com/for-schools/</loc>'));
    // help.js: the introduction to Help's policies (AA-191).
    for (const f of ['public/for-teachers/index.html', 'public/help/help.js']) {
        const body = read(f).replace(/<footer[\s\S]*?<\/footer>/g, '');
        assert.match(body, /href="\/for-schools\/(#it)?"/, `${f} links to it outside the footer`);
    }
    const footer = /<footer class="site-footer">[\s\S]*?<\/footer>/.exec(page)[0];
    assert.match(footer, /<h4>Teach<\/h4>(?:(?!<h4>)[\s\S])*href="\/for-schools\/"/);
    assert.ok(read('public/help/help-data.js').includes('allgoodacademy.com/for-schools/'));
    assert.ok(read('docs/playbook/principal-it.md').includes('https://allgoodacademy.com/for-schools/'));
});
