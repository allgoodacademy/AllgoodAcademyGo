// ONE CLICK-WALKER FOR THE FOUR v2 DIGITAL DECISIONS LABS (RT2, AA-102, 2026-12-11).
//
// Until RT2 each lab's walk test (privacy-security-walk, digital-citizenship-walk,
// professional-brand-walk) and the rating walk (rating-walk) carried its own copy of "play
// Case 1 to Case 7 with real clicks". They live here now; a change to a lab's Cases is a
// change to one walker.
//
//   import { playLab, next, pick } from './helpers/lab-walk.mjs';
//   const clicked = await playLab(page, 'digital-citizenship');            // the best answers
//   const clicked = await playLab(page, 'professional-brand', { how: (q) => ({ v: MISS[q] }), watches: 3 });
//
// Every walker ends on Case 7 with Jodi's debrief on screen, and returns what it clicked
// (the data-v words), so a test can check what the lab said back.

// Next: waits for the Case's Next, clicks it, waits for the next Case to open.
export async function next(page, n) {
    await page.waitForSelector(`#page-${n} .next:not([hidden])`, { timeout: 15000 });
    await page.click(`#page-${n} [data-from]`);
    await page.waitForSelector(`#page-${n + 1}:not([hidden])`);
}

// Picks one option of question q: { v } by its data-v, { pos } by its ON-SCREEN position,
// { rand } (0..1) at random, or the first one on screen. Waits until the lab marks it chosen. Returns its data-v.
export async function pick(page, q, how) {
    const btns = await page.$$(`[data-q="${q}"] button[data-v]`);
    let btn = btns[0];
    if (how && how.v) btn = await page.$(`[data-q="${q}"] [data-v="${how.v}"]`);
    else if (how && typeof how.pos === 'number') btn = btns[how.pos];
    else if (how && typeof how.rand === 'number') btn = btns[Math.floor(how.rand * btns.length)];   // AA-133's demo seed bot
    const v = await btn.getAttribute('data-v');
    await btn.click();
    await page.waitForFunction(([qq, vv]) => document.querySelector(`[data-q="${qq}"] [data-v="${vv}"]`).getAttribute('aria-pressed') === 'true', [q, v]);
    return v;
}

// The best answer to every question (what the rating walk plays).
export const BEST = {
    'social-intelligence': { c1: 'yep', c2: 'dm', c3: 'dm', c4: 'clean', c4b: 'good', c5: 'quiet', c6: 'wait', c6b: 'calm' },
    'digital-citizenship': { c1: 'check', c2a: 'newtab', c2b: 'district', c3: 'cant', c4a: 'no', c4b: 'share', c4c: 'filter', c5a: 'cant', c5b: 'private', c6a: 'report', c6b: 'block' },
    'professional-brand': { c1: 'unsure', c2a: 'rant', c2b: 'review', c3a: 'anyone', c3b: 'bug', c4a: 'credit', c4b: 'offer', c5a: 'everyone', c5w: 0, c6a: 'tag', c6b: 'both', c6c: 'no' },
};

// Professional Brand, Case 5: watch `watches` times, then message Theo (unless three watches
// already ended it).
export async function pbCase5(page, watches) {
    for (let i = 0; i < watches; i++) {
        await page.click('#keep-watching');
        if (i + 1 < 3) await page.waitForFunction((n) => document.querySelectorAll('#steplog .stp').length === n, i + 1);
    }
    if (watches < 3) await page.click('#msg-theo');
    await page.waitForSelector('#c5b-out .take');
}

const WALK = {
    // opts.how(q) → { v } | { pos }; defaults to BEST.
    async 'social-intelligence'(page, opts = {}) {
        const how = opts.how || ((q) => ({ v: BEST['social-intelligence'][q] }));
        const c = {};
        c.c1 = await pick(page, 'c1', how('c1')); await next(page, 1);
        c.c2 = await pick(page, 'c2', how('c2')); await next(page, 2);
        c.c3 = await pick(page, 'c3', how('c3')); await next(page, 3);
        c.c4 = await pick(page, 'c4', how('c4'));
        await page.waitForSelector('#c4-try:not([hidden])');
        c.c4b = await pick(page, 'c4b', how('c4b')); await next(page, 4);
        c.c5 = await pick(page, 'c5', how('c5')); await next(page, 5);
        c.c6 = await pick(page, 'c6', how('c6'));
        await page.waitForSelector('[data-q="c6b"] button[data-v]', { timeout: 15000 });
        c.c6b = await pick(page, 'c6b', how('c6b')); await next(page, 6);
        return c;
    },
    // Privacy & Security takes on-screen positions (so a different shuffle means a different
    // answer): opts = { c1, c4, c4b, c5b, c6 } positions, or c1v / c4v by data-v; `calls(i)`
    // for Case 2's five messages, `perms` for Case 3, `flags` for Case 5.
    async 'privacy-security'(page, p = {}) {
        const c = {};
        c.c1 = await pick(page, 'c1', p.c1v ? { v: p.c1v } : { pos: p.c1 ?? 0 });
        await next(page, 1);
        for (let i = 0; i < 5; i++) {
            await page.click(`#sort-btns [data-call="${p.calls ? p.calls(i) : 'scam'}"]`);
            if (i < 4) await page.click('[data-sort-next]');
        }
        c.c2order = await page.evaluate(() => DEAL.c2.slice());
        await next(page, 2);
        const perms = p.perms || { camera: 'deny', torch: 'allow', contacts: 'deny', location: 'deny', mic: 'deny' };
        for (const [k, a] of Object.entries(perms)) await page.click(`#perms .prow[data-p="${k}"] [data-a="${a}"]`);
        await page.click('#perm-check');
        await next(page, 3);
        c.c4 = await pick(page, 'c4', p.c4v ? { v: p.c4v } : { pos: p.c4 ?? 0 });
        await page.waitForSelector('#c4-more:not([hidden])');
        c.c4b = await pick(page, 'c4b', { pos: p.c4b ?? 2 });
        await next(page, 4);
        for (const f of p.flags || ['school', 'alone', 'where']) await page.click(`#fish [data-f="${f}"]`);
        await page.click('#fish-check');
        await page.waitForSelector('#c5-more:not([hidden])');
        c.c5b = await pick(page, 'c5b', { pos: p.c5b ?? 0 });
        await next(page, 5);
        c.c6 = await pick(page, 'c6', { pos: p.c6 ?? 0 });
        await next(page, 6);
        return c;
    },
    async 'digital-citizenship'(page, opts = {}) {
        const how = opts.how || ((q) => ({ v: BEST['digital-citizenship'][q] }));
        const c = {};
        c.c1 = await pick(page, 'c1', how('c1'));
        await next(page, 1);
        c.c2a = await pick(page, 'c2a', how('c2a'));
        await page.waitForSelector('#c2-more:not([hidden])');
        c.c2b = await pick(page, 'c2b', how('c2b'));
        await next(page, 2);
        c.c3 = await pick(page, 'c3', how('c3'));
        for (const k of ['real', 'other', 'fake']) {
            await page.click(`#srcs [data-look="${k}"]`);
            await page.waitForSelector(`#srcs [data-s="${k}"] .res`);
        }
        await next(page, 3);
        c.c4a = await pick(page, 'c4a', how('c4a'));
        for (let i = 1; i <= 3; i++) {
            await page.click('#trace-back');
            await page.waitForFunction((n) => document.querySelectorAll('#trace2 .hop').length === n, i);
        }
        await page.waitForSelector('#c4-more:not([hidden])');
        c.c4b = await pick(page, 'c4b', how('c4b'));
        await page.waitForSelector('#c4-slide:not([hidden])');
        c.c4c = await pick(page, 'c4c', how('c4c'));
        await next(page, 4);
        c.c5a = await pick(page, 'c5a', how('c5a'));
        for (const k of ['ask', 'irs', 'img']) {
            await page.click(`#checks [data-run="${k}"]`);
            await page.waitForSelector(`#checks [data-c="${k}"] .res`);
        }
        await page.waitForSelector('#c5-more:not([hidden])');
        c.c5b = await pick(page, 'c5b', how('c5b'));
        await next(page, 5);
        c.c6a = await pick(page, 'c6a', how('c6a'));
        await page.waitForSelector('#c6-more:not([hidden])');
        c.c6b = await pick(page, 'c6b', how('c6b'));
        await next(page, 6);
        return c;
    },
    // opts.watches: Case 5's Keep watching count (default BEST's 0).
    async 'professional-brand'(page, opts = {}) {
        const how = opts.how || ((q) => ({ v: BEST['professional-brand'][q] }));
        const c = {};
        c.c1 = await pick(page, 'c1', how('c1'));
        await next(page, 1);
        c.c2a = await pick(page, 'c2a', how('c2a'));
        await page.waitForSelector('#c2-more:not([hidden])');
        c.c2b = await pick(page, 'c2b', how('c2b'));
        await next(page, 2);
        c.c3a = await pick(page, 'c3a', how('c3a'));
        await page.waitForSelector('#c3-more:not([hidden])');
        c.c3b = await pick(page, 'c3b', how('c3b'));
        await next(page, 3);
        c.c4a = await pick(page, 'c4a', how('c4a'));
        await page.waitForSelector('#c4-more:not([hidden])');
        c.c4b = await pick(page, 'c4b', how('c4b'));
        await next(page, 4);
        c.c5a = await pick(page, 'c5a', how('c5a'));
        await page.waitForSelector('#c5-steps:not([hidden])');
        await pbCase5(page, opts.watches || 0);
        await next(page, 5);
        c.c6a = await pick(page, 'c6a', how('c6a'));
        await page.waitForSelector('#c6-more:not([hidden])');
        c.c6b = await pick(page, 'c6b', how('c6b'));
        await page.waitForSelector('#c6-del:not([hidden])');
        c.c6c = await pick(page, 'c6c', how('c6c'));
        await next(page, 6);
        return c;
    },
};

export const LABS = Object.keys(WALK);

// Plays a lab from Case 1 to Case 7 and waits for Jodi's debrief there.
export async function playLab(page, lab, opts) {
    if (!WALK[lab]) throw new Error(`no walker for lab "${lab}"`);
    const c = await WALK[lab](page, opts);
    await page.waitForSelector('#page-7:not([hidden]) #c7-jodi .jodi');
    return c;
}
