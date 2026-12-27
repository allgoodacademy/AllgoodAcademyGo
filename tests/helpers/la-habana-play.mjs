// Plays La Habana V2 (AA-267) in a browser, for the walks that need a finished story.
import assert from 'node:assert/strict';

/* Plays on until `stop(state)` says so: every line skipped, every question answered. pick(stopName) → 0 (estar) or 1. */
export async function play(page, { pick = () => 0, until: stop = (s) => s === 'end' } = {}) {
    for (const t0 = Date.now(); Date.now() - t0 < 150000;) {
        const s = await page.evaluate(() => {
            const q = (x) => document.querySelector(x), v = (e) => e && !e.hidden && e.getClientRects().length;
            if (v(q('.card.end'))) return 'end';
            if (v(q('.lens .go'))) return 'go:.lens .go';
            if (q('.panel .fb.ok, .panel .fb.no')) return 'go:.panel .go';
            if (q('.chip .go')) return 'go:.chip .go';
            if (q('.panel .opt:not([disabled])')) return q('.want') ? `stop:${q('.panel .q').textContent}` : 'pick';
            if (q('.chip') && q('.hot:not(.found)')) return 'go:.hot:not(.found)';
            window.LaHabana.skipTo(); return 'film';
        });
        const at = await page.evaluate(() => (document.querySelector('.lr-step b') || { textContent: '' }).textContent);
        if (stop(s, at)) return s;
        if (s.startsWith('go:')) await page.evaluate((x) => { const e = document.querySelector(x); if (e) e.click(); }, s.slice(3));
        else if (s.startsWith('stop:') || s === 'pick') await page.evaluate((k) => { const e = document.querySelector(`.panel .opt[data-k="${k}"]:not([disabled])`); if (e) e.click(); }, s === 'pick' ? 0 : pick(s.slice(5)));
        await page.waitForTimeout(60);
    }
    assert.fail(`the story never got there: ${await page.evaluate(() => document.getElementById('stage').innerText.slice(0, 200))}`);
}
