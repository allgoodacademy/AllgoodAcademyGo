// The teacher guides the site hosts itself (GUIDES `pdfUrl`, AA-218). A free PDF anyone can open:
// the file is there, it's marked free, every page that offers it links the same file, and it stays
// out of the sitemap. A paid guide is never one of these (plan-config.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GUIDES, hasGuide } from '../public/mission-control/plan-config.js';

const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url));
const hosted = GUIDES.filter((g) => g.pdfUrl);

test('a hosted guide is a real PDF, free, and not in the sitemap', () => {
    assert.ok(hosted.length);
    const sitemap = read('sitemap.xml').toString();
    for (const g of hosted) {
        assert.match(g.pdfUrl, /^\/for-teachers\/guides\/[a-z0-9.-]+\.pdf$/, g.id);
        assert.equal(read(g.pdfUrl.slice(1)).subarray(0, 5).toString(), '%PDF-', g.id);
        assert.equal(g.tpt, 'FREE', g.id);
        assert.equal(g.storagePath, null, g.id);
        assert.ok(hasGuide(g), g.id);
        assert.ok(!sitemap.includes(g.pdfUrl), g.id);
    }
});

test('What Did You Just Tell It?: For teachers and the lesson link the same guide', () => {
    const { pdfUrl } = hosted.find((g) => g.id === 'what-did-you-just-tell-it');
    for (const p of ['for-teachers/index.html', 'simulations/what-did-you-just-tell-it/index.html']) {
        assert.ok(read(p).toString().includes(`href="${pdfUrl}"`), p);
    }
});

test('Talking Through Conflict: For teachers and its playbook link the lesson and the same guide', () => {
    const { pdfUrl } = hosted.find((g) => g.id === 'talking-through-conflict');
    for (const p of ['for-teachers/index.html', 'for-teachers/talking-through-conflict/index.html']) {
        const html = read(p).toString();
        assert.ok(html.includes(`href="${pdfUrl}"`), p); assert.ok(html.includes('href="/simulations/talking-through-conflict/"'), p);
    }
});
