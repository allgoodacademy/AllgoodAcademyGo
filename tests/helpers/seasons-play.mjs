// Plays Reasons for the Seasons (AA-292) the way walk.py did for the approved build: by dragging Earth around, by keyboard alone
// or with "Move it for me", with the layout rules checked on each screen.
import { createRequire } from 'node:module';
import { problems, events, carry, press, set, live } from './sim-play.mjs';

export { problems, events };
export const ID = 'reasons-for-the-seasons', PAGE = '/simulations/seasons/';
export const SUN = createRequire(import.meta.url)('../../public/simulations/seasons/model.js');

export const open = async (page, base, q = '') => { await page.goto(`${base}${PAGE}${q}`); await page.waitForSelector('html[data-ready]', { state: 'attached' }); };

// The one move there is: Earth along its orange dots to the end. `look` runs once, part of the way round.
export async function move(page, how, look) {
    if (how === 'drag') {
        const q = await page.locator('#grab').boundingBox(), g = await page.evaluate(() => window.__sun.geo());
        await page.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await page.mouse.down();
        for (let i = 1; i <= 45; i++) {
            const a = g.a0 + (g.a1 - g.a0) * i / 45;
            await page.mouse.move(g.l + g.cx - g.RX * Math.sin(a), g.t + g.cy - g.RY * Math.cos(a));
            if (i === 14 && look) await look();
        }
        await page.mouse.up();
    } else await carry(page, how);
    if (await live(page)) throw new Error(`${how}: Earth did not get there`);
}

/* The whole lesson. `right` answers all three counted questions right the first time; without it they are all missed first.
   `look(page, name)` runs on every screen. `until` stops before that screen's name. */
export async function play(page, { how = 'drag', right = false, look = async () => {}, from = 'cover', until = '' } = {}) {
    const at = async (n) => { if (n === until) return true; await page.waitForTimeout(60); await look(page, n); return false; };
    const act = (sel = '#acts .go') => press(page, how, sel), pick = (n) => act(`.picks button:nth-of-type(${n})`), go = (n) => move(page, how, n && (() => look(page, n)));
    const parts = {
        async cover() { if (await at('cover')) return 1; await act('#start'); },
        async trade() { if (await at('trade')) return 1; await go('trade, part way'); if (await at('traded')) return 1; await act(); },
        async closest() {
            if (await at('closest')) return 1; await pick(right ? 2 : 1); if (await at('miles')) return 1;
            await go('miles, part way'); if (await at('not distance')) return 1; await act();
        },
        async tilt() {
            if (await at('lean')) return 1; await set(page, how, 10); if (await at('lean 10')) return 1;
            if (how === 'keys') { await page.focus('#slider'); await page.keyboard.press('Home'); } else await set(page, how, 0);
            if (await at('no lean')) return 1; await go('no lean, part way'); if (await at('no seasons')) return 1; await act();
            if (await at('17 hours')) return 1; await set(page, how, 40); if (await at('too much')) return 1; await set(page, how, 34); if (await at('done')) return 1; await act();
            if (await at('to winter')) return 1; await go(); if (await at('stronger')) return 1; await act(); if (await at('beam')) return 1; await act();
        },
        async cities() {
            if (await at('singapore')) return 1; await pick(right ? 3 : 1); if (await at('singapore, picked')) return 1; await go(); if (await at('singapore, seen')) return 1; await act();
            if (await at('buenos aires')) return 1; await pick(right ? 2 : 1); if (await at('buenos aires, picked')) return 1; await go(); if (await at('buenos aires, seen')) return 1; await act(); await at('wrap');
        },
    };
    const order = Object.keys(parts);
    for (const k of order.slice(order.indexOf(from))) if (await parts[k]()) return;
}
