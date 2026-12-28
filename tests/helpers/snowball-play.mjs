// Plays The Snowball (AA-291) the way walk2.py did for the approved build: by dragging, by keyboard alone or with "Move it for
// me", with the layout rules checked on each screen.
import { createRequire } from 'node:module';
import { problems as wrong, events, carry, press, set, live } from './sim-play.mjs';

export { events };
export const problems = (page) => wrong(page, ['your guess']);

export const ID = 'snowball', PAGE = '/simulations/snowball/';
export const SNOW = createRequire(import.meta.url)('../../public/simulations/snowball/model.js');

export const open = async (page, base, q = '') => { await page.goto(`${base}${PAGE}${q}`); await page.waitForSelector('html[data-ready]', { state: 'attached' }); };

// The one move there is: the snowball to the end of its trail.
export async function move(page, how) {
    if (how === 'drag') {
        const q = await page.locator('#grab').boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2;
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y, { steps: 4 }); await page.mouse.move(x + 1900, y, { steps: 12 }); await page.mouse.up();
    } else await carry(page, how);
    if (await live(page)) throw new Error(`${how}: the snowball did not get there`);
}
/* The whole lesson. `right` answers all three counted questions right the first time; without it they are all missed first.
   `look(page, name)` runs on every screen. `until` stops before that screen's name. */
export async function play(page, { how = 'drag', right = false, look = async () => {}, from = 'cover', until = '' } = {}) {
    const at = async (n) => { if (n === until) return true; await page.waitForTimeout(60); await look(page, n); return false; };
    const act = (sel = '#acts .go') => press(page, how, sel);
    const parts = {
        async cover() { if (await at('cover')) return 1; await act('#start'); },
        async grow() {
            if (await at('grow')) return 1; await move(page, how); if (await at('pick')) return 1;
            await act(`.picks button:nth-of-type(${right ? 2 : 1})`); if (await at('picked')) return 1; await move(page, how); if (await at('sixty')) return 1; await act(); if (await at('why')) return 1; await act();
        },
        async race() {
            if (await at('race')) return 1; await move(page, how); if (await at('sam wins')) return 1;
            for (const [v, n] of right ? [[5800, 'tie']] : [[3000, 'short'], [7000, 'over'], [0, 'tie']]) {
                if (v) { await set(page, how, v); if (await at(`${n}: set`)) return 1; await move(page, how); } else await act('#acts .ghost');
                if (await at(n)) return 1;
            }
            await act();
        },
        async race2() {
            if (await at('race30')) return 1;
            for (const [v, n] of right ? [[3300, 'tie30']] : [[1800, 'short30'], [3300, 'tie30']]) { await set(page, how, v); if (await at(`${n}: set`)) return 1; await move(page, how); if (await at(n)) return 1; }
            await act();
        },
        async debt() {
            if (await at('debt')) return 1; await move(page, how); if (await at('gone')) return 1; await act(); if (await at('faster')) return 1;
            for (const [v, n] of right ? [[160, 'in time']] : [[120, 'slow'], [160, 'in time']]) { await set(page, how, v); if (await at(`${n}: set`)) return 1; await move(page, how); if (await at(n)) return 1; }
            await act(); await at('wrap');
        },
    };
    const order = Object.keys(parts);
    for (const k of order.slice(order.indexOf(from))) if (await parts[k]()) return;
}
