// How I build (AA-41): the generated pages against the approved mockups and the content rules.
// Run: node --test tests/how-i-build.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const data = JSON.parse(read('content/articles.json'));
const build = require('../scripts/build-how-i-build.js');

const ENT = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/g, (e) => ENT[e] || e).replace(/\s+/g, ' ').trim();
const between = (html, start, end) => { const i = html.indexOf(start); assert.ok(i >= 0, `missing ${start}`); const j = html.indexOf(end, i); return html.slice(i, j + end.length); };

const MOCKUPS = {
    'teaching-ser-vs-estar': 'docs/mockups/article-teaching-ser-vs-estar-v1.3.html',
    'mistakes-that-teach': 'docs/mockups/article-mistakes-that-teach-v1.2.html',
    'digital-citizenship-lessons': 'docs/mockups/article-digital-citizenship-lessons-v1.2.html',
};

for (const [slug, file] of Object.entries(MOCKUPS)) {
    test(`${slug}: header, body and end blocks read word for word as the mockup`, () => {
        const mock = read(file), page = read(`public/how-i-build/${slug}/index.html`);
        for (const [a, b] of [['<header class="head">', '</header>'], ['<article class="body">', '</article>'], ['<div class="vote" id="vote">', '</p>\n      </div>'], ['<div class="try">', '</a>\n      </div>']]) {
            assert.equal(text(between(page, a, b)), text(between(mock, a, b)), `${slug}: ${a} differs from the mockup`);
        }
        assert.equal(text(between(page, '<p class="contact">', '</p>')), text(between(mock, '<p class="contact">', '</p>')));
        assert.equal(/<title>([^<]*)<\/title>/.exec(page)[1], /<title>([^<]*)<\/title>/.exec(mock)[1], `${slug}: <title>`);
        assert.ok(page.includes(`<link rel="canonical" href="https://allgoodacademy.com/how-i-build/${slug}/">`));
    });
}

test('the pillar links down to its related article, and that article links back up', () => {
    const pillar = read('public/how-i-build/digital-citizenship-lessons/index.html');
    const child = read('public/how-i-build/mistakes-that-teach/index.html');
    const mock = read(MOCKUPS['digital-citizenship-lessons']);
    assert.equal(text(between(pillar, '<div class="related">', '</a>\n      </div>')), text(between(mock, '<div class="related">', '</a>\n      </div>')));
    assert.match(between(child, '<div class="related">', '</div>\n      <div class="try">'), /href="\/how-i-build\/digital-citizenship-lessons\/"/);
    assert.ok(!read('public/how-i-build/teaching-ser-vs-estar/index.html').includes('class="related"'), 'Related is hidden when empty');
});

test('the hub: mockup copy, topics in order, launch state, no dates or counts', () => {
    const hub = read('public/how-i-build/index.html'), mock = read('docs/mockups/how-i-build-hub-v1.9.html');
    assert.equal(text(between(hub, '<header class="wrap intro">', '</header>')), text(between(mock, '<section class="wrap intro">', '</section>')));
    assert.equal(text(between(hub, '<section class="try">', '</section>')), text(between(mock, '<section class="try">', '</section>')));
    // AA-194: the mockup's "Start here" card (the AI page) is gone, with its list and its CSS.
    assert.ok(!/pinned|class="never"|Start here|AI never/.test(hub), 'no AI card on the hub');
    const order = [...hub.matchAll(/data-topic="([a-z-]+)"/g)].map((m) => m[1]);
    assert.deepEqual(order, ['instructional-design', 'jodis-schoolhouse', 'spanish'], 'Simulations stays hidden until it has an article');
    assert.deepEqual([...hub.matchAll(/data-f="([a-z-]+)"/g)].map((m) => m[1]), ['all', ...order]);
    assert.ok(hub.includes('<span class="label">Jodi\'s Schoolhouse · Digital Decisions</span>'));
    for (const t of data.topics.filter((x) => order.includes(x.id))) assert.ok(hub.includes(`<p>${t.intro.replace(/&/g, '&amp;')}</p>`), `${t.id} intro`);
    assert.ok(!/\b20\d\d\b/.test(text(between(hub, '<main class="wrap">', '</main>'))), 'no dates on cards');
    assert.ok(hub.includes('/js/pageview-hub.js'), 'the hub counts page views');
    assert.ok(hub.includes('<script src="/js/visit-counts.js" data-ga="public"></script>'), 'the marketing GA4 tag stays, through the one loader');
});

test('one article in a topic spans the row; a second switches it to the grid; moving topic keeps the URL', () => {
    const { execFileSync } = require('node:child_process');
    const { mkdtempSync, writeFileSync } = require('node:fs');
    const os = require('node:os'), path = require('node:path');
    const hubFor = (d) => {
        const f = path.join(mkdtempSync(path.join(os.tmpdir(), 'hib-')), 'articles.json');
        writeFileSync(f, JSON.stringify(d));
        return execFileSync(process.execPath, ['scripts/build-how-i-build.js', '--print-hub'], { cwd: new URL('..', import.meta.url).pathname, env: { ...process.env, HOW_I_BUILD_DATA: f }, encoding: 'utf8' });
    };
    const section = (html, id) => between(html, `data-topic="${id}"`, '</section>');
    assert.match(section(read('public/how-i-build/index.html'), 'spanish'), /<div class="grid solo">/);
    // A second Spanish article: the topic switches from full width to the grid, lead first.
    const two = structuredClone(data);
    two.articles.push({ ...structuredClone(data.articles.find((a) => a.slug === 'teaching-ser-vs-estar')), slug: 'test-second-spanish', title: 'A second one' });
    two.launchedSlugs.push('test-second-spanish');
    const sp = section(hubFor(two), 'spanish');
    assert.match(sp, /<div class="grid"><article class="card lead">/);
    assert.match(sp, /<article class="card"><span class="label">Spanish<\/span><h3><a href="\/how-i-build\/test-second-spanish\/">/, 'non-lead cards have no art');
    // Moving an article's topic moves its card and keeps its URL.
    const moved = structuredClone(data);
    moved.articles.find((a) => a.slug === 'mistakes-that-teach').topic = 'simulations';
    const hub = hubFor(moved);
    assert.ok(!hub.includes('data-topic="instructional-design"'), 'a topic left empty is hidden');
    assert.ok(section(hub, 'simulations').includes('href="/how-i-build/mistakes-that-teach/"'));
});

test('titles: seoTitle in the tab, H1 on the page, brand only when it fits in 60', () => {
    for (const a of data.articles) {
        const t = build.pageTitle(a);
        assert.ok(t.length <= 60, t);
        const page = read(`public/how-i-build/${a.slug}/index.html`);
        assert.ok(page.includes(`<title>${t}</title>`));
        assert.ok(page.includes(`<h1>${a.title}</h1>`.replace(/&/g, '&amp;')));
        assert.ok(page.includes(`<meta name="description" content="${a.dek.replace(/"/g, '&quot;').replace(/'/g, '&#39;')}">`), 'meta description = dek');
        assert.match(page, /"@type":"Article","headline":"[^"]*"/);
        assert.ok(page.includes(`"headline":${JSON.stringify(a.title)}`), 'JSON-LD headline = H1');
        assert.ok(existsSync(new URL(`../public/how-i-build/${a.slug}/share.png`, import.meta.url)));
    }
    assert.equal(build.pageTitle({ title: 'x'.repeat(50) }), 'x'.repeat(50), 'no brand suffix past 60 characters');
});

test('Try it in class carries src=blog and the slug as the campaign', () => {
    for (const a of data.articles) {
        const page = read(`public/how-i-build/${a.slug}/index.html`);
        assert.ok(page.includes(`href="${a.tryIt.url}?src=blog&amp;utm_campaign=${a.slug}"`), a.slug);
    }
});

test('content rules: no outside links in body text, never "proven", no free-text field', () => {
    for (const a of data.articles) {
        const body = between(read(`public/how-i-build/${a.slug}/index.html`), '<article class="body">', '</article>');
        const beforeSources = body.split('<p class="refs-h">')[0].replace(/<section class="std"[\s\S]*?<\/section>/, '');
        for (const m of beforeSources.matchAll(/href="([^"]+)"/g)) assert.ok(m[1].startsWith('/how-i-build/'), `${a.slug}: inline link ${m[1]}`);
        assert.ok(!/\bproven\b/i.test(body), a.slug);
        assert.ok(!/<textarea|<input/i.test(read(`public/how-i-build/${a.slug}/index.html`)), 'no text field anywhere');
    }
});

test('feed and sitemap list every article by its H1 and canonical URL', () => {
    const feed = read('public/how-i-build/feed.xml'), map = read('public/sitemap.xml');
    for (const a of data.articles) {
        assert.ok(feed.includes(`<title>${a.title.replace(/&/g, '&amp;').replace(/'/g, '&#39;')}</title>`), a.slug);
        assert.ok(map.includes(`<loc>https://allgoodacademy.com/how-i-build/${a.slug}/</loc>`));
    }
    assert.ok(map.includes('<loc>https://allgoodacademy.com/how-i-build/</loc>'));
    assert.ok(!map.includes('/how-i-build/ai/'), 'the retired AI page is not listed');
});

// AA-194 (AI1): the AI page is three sentences on About. Copy approved by William, word for word.
const AI_NOTE = 'I set the vision, and AI tools help me build it. I check research claims and anything about student safety, and I play every new lesson through once. AI never chats with your students or grades anyone.';

test('the AI page is retired: its address goes to the three sentences on About, and Help says the same', async () => {
    for (const gone of ['public/how-i-build/ai', 'public/assets/founder/william-spirit-week.jpg']) assert.ok(!existsSync(new URL(`../${gone}`, import.meta.url)), gone);
    const { redirects } = JSON.parse(read('firebase.json')).hosting;
    for (const source of ['/how-i-build/ai', '/how-i-build/ai/']) {
        assert.deepEqual(redirects.find((r) => r.source === source), { source, destination: '/about/#ai', type: 301 });
    }
    const about = read('public/about/index.html');
    assert.equal(/<p class="[^"]*" id="ai">([^<]*)<\/p>\s*<p class="hb-link"><a href="\/how-i-build\/">How I build Allgood Academy →<\/a>/.exec(about)?.[1], AI_NOTE);
    const { ARTICLES } = await import('../public/help/help-data.js');
    assert.deepEqual(ARTICLES.find((a) => a.id === 'ai').steps, [AI_NOTE]);
});

test('no page links to the retired AI page, uses its photo or repeats its promises', () => {
    const left = readdirSync(new URL('../public', import.meta.url), { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && /\.(html|js|mjs|json|xml|css)$/.test(f.name)).map((f) => join(f.parentPath, f.name))
        .filter((f) => /how-i-build\/ai\b|william-spirit-week|nothing ships unchecked|before anything ships|no copied voices|no fake people|make fake people/i.test(readFileSync(f, 'utf8')));
    assert.deepEqual(left, []);
});

test('the footer link still points at the hub', () => {
    // AA-42: the shared footer (nav/footer.js) labels the hub link "Articles".
    for (const a of data.articles) assert.ok(read(`public/how-i-build/${a.slug}/index.html`).includes('<a href="/how-i-build/">Articles</a>'));
});

test('article.js: anonymous by construction', () => {
    const js = read('public/js/article.js').replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/\buid\b|document\.cookie|currentUser|displayName|getAuth/.test(js), 'touches no identity or cookie');
    assert.match(js, /fieldPaths: \['day', 'slug'\]/, 'only day and slug are sent, plus one increment');
    assert.match(js, /credentials: 'omit'/);
    assert.ok(!/memo\.id[^;]*fetch|JSON\.stringify\(\{[^}]*\bid\b/.test(js), 'the per-browser id is never sent');
    for (const f of ['reads', 'up', 'down', 'down_too_long', 'down_not_what_i_needed', 'down_already_knew', 'try_clicks']) assert.ok(js.includes(`'${f}'`), f);
    for (const e of ['article_read', 'article_vote', 'try_it_click']) assert.ok(js.includes(`'${e}'`), `GA4 ${e}`);
    const rules = read('firestore.rules');
    assert.match(rules, /match \/artifacts\/\{appId\}\/article_daily\/\{docId\}/);
});
