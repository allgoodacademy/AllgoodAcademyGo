// Plays Wolves & Deer (AA-293) the way walk.py did for the approved build: by dragging time, by keyboard alone or with
// "Move it for me", with the layout rules checked on each screen.
import { createRequire } from 'node:module';
import { problems, events, carry, press, set, live } from './sim-play.mjs';

export { problems, events };
export const ID = 'wolves-and-deer', PAGE = '/simulations/wolves-and-deer/';
export const VALLEY = createRequire(import.meta.url)('../../public/simulations/wolves-and-deer/model.js');

export const open = async (page, base, q = '') => { await page.goto(`${base}${PAGE}${q}`); await page.waitForSelector('html[data-ready]', { state: 'attached' }); };

// The one move there is: time, to the green line. `look` runs once, part of the way.
export async function move(page, how, look) {
    if (how === 'drag') {
        const q = await page.locator('#grab').boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2, w = page.viewportSize().width;
        await page.mouse.move(x, y); await page.mouse.down();
        if (look) { await page.mouse.move(x + w * 0.2, y, { steps: 6 }); await look(); }
        await page.mouse.move(x + w * 1.5, y, { steps: 14 }); await page.mouse.up();
    } else await carry(page, how);
    if (await live(page)) throw new Error(`${how}: time did not get there`);
}

/* The whole lesson. `right` answers every guess right and keeps the valley going the first time; without it each guess is missed
   and the valley fails three ways first. `look(page, name)` runs on every screen. `until` stops before that screen's name. */
export async function play(page, { how = 'drag', right = false, look = async () => {}, from = 'cover', until = '' } = {}) {
    const at = async (n) => { if (n === until) return true; await page.waitForTimeout(60); await look(page, n); return false; };
    const act = (sel = '#acts .go') => press(page, how, sel), pick = (n) => act(`.picks button:nth-of-type(${n})`), go = (n) => move(page, how, n && (() => look(page, n))), wolves = (v) => set(page, how, v);
    const parts = {
        async cover() { if (await at('cover')) return 1; await act('#start'); },
        async gone() {
            if (await at('start')) return 1; await go('calm, part way'); if (await at('calm')) return 1; await pick(right ? 2 : 1);
            if (await at('no wolves')) return 1; await go('no wolves, part way'); if (await at('crash')) return 1; await act();
        },
        async back() { if (await at('10 back')) return 1; await pick(right ? 2 : 1); if (await at('10 back, picked')) return 1; await go('waves, part way'); if (await at('waves')) return 1; await act(); },
        async call() {
            if (await at('your turn')) return 1;
            if (!right) {
                await wolves(3); await wolves(2); if (await at('set to 2')) return 1; await go(); if (await at('trees ran low')) return 1; await act();
                await wolves(40); await go(); if (await at('40, winter 10')) return 1; await act(); await go(); if (await at('40 fails')) return 1; await act();
                await wolves(0); await go(); if (await at('no pack')) return 1; if (await at('skip ahead')) return 1; await act();
            }
            await wolves(14); if (await at('set to 14')) return 1; await go(); if (await at('winter 10')) return 1; await act(); await go('second run, part way'); if (await at('winter 20')) return 1;
            if (right) await act(); else await wolves(10); await go(); if (await at('30 winters')) return 1; await act();
        },
        async isle() { if (await at('isle')) return 1; await pick(right ? 1 : 3); if (await at('isle, picked')) return 1; await go('isle, part way'); if (await at('isle, seen')) return 1; await act(); await at('wrap'); },
    };
    const order = Object.keys(parts);
    for (const k of order.slice(order.indexOf(from))) if (await parts[k]()) return;
}
