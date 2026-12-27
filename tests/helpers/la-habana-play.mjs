// Plays La Habana V2 (AA-267), La selva V2 (AA-286), El Mundial V2 (AA-287) or El Viaje V2 (AA-288: the same player) in a browser, for the walks that need a finished story.
import assert from 'node:assert/strict';

/* Plays on until `stop(state)` says so: every line skipped, every question answered. pick(question, chapter) → 0 or 1: the option,
   in story.js's order (La Habana: 0 estar. La selva: 0 one, 1 more than one. El Mundial and El Viaje: 0 preterite, 1 imperfect; RIGHT picks what William wants). */
export const RIGHT = (q, at) => ({ 2: 1, 3: 0, 4: 0, 5: 1 })[at[0]];
export const RIGHT_MUNDIAL = (q, at) => ({ 2: 0, 3: 1, 4: 0, 5: 1 })[at[0]];
export const RIGHT_VIAJE = (q, at) => ({ 3: 1, 4: 0, 5: 1, 6: 0 })[at[0]];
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
            (window.LaHabana || window.LaSelva || window.ElMundial || window.ElViaje).skipTo(); return 'film';
        });
        const at = await page.evaluate(() => (document.querySelector('.lr-step b') || { textContent: '' }).textContent);
        if (stop(s, at)) return s;
        if (s.startsWith('go:')) await page.evaluate((x) => { const e = document.querySelector(x); if (e) e.click(); }, s.slice(3));
        else if (s.startsWith('stop:') || s === 'pick') await page.evaluate((k) => { const e = document.querySelector(`.panel .opt[data-k="${k}"]:not([disabled])`); if (e) e.click(); }, s === 'pick' ? 0 : pick(s.slice(5), at));
        await page.waitForTimeout(60);
    }
    assert.fail(`the story never got there: ${await page.evaluate(() => document.getElementById('stage').innerText.slice(0, 200))}`);
}
