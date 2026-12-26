// PLAYS THE WHOLE COMPUTER (AA-220) in a real browser, as a careful student (every tap right) or a lost one (wrong turns,
// hints and wrong answers first). Ported from the approved build's own walk. Used by tests/the-whole-computer-walk.test.mjs
// and scripts that need a finished level. `look(name)` runs on every screen; problems() is what that usually checks.
import assert from 'node:assert/strict';

export const SIZES = { laptop: [1366, 650], short: [1000, 560], phone: [390, 844] };
export const LEVELS = [1, 2, 3, 5, 6, 8, 4];

/* What's wrong on this screen: something wider than the window, a page too short to use, a menu cut off by the shelf, a step
   that doesn't fit, or a yellow tag off the screen or on top of the thing it points at. [] when nothing is. */
export const problems = (page) => page.evaluate(() => {
    const W = window.__wc, Q = (s) => document.querySelector(s), lapEl = Q('#lap'), lap = !lapEl.hidden && !lapEl.classList.contains('prev'), root = lap ? lapEl : Q('#scene'), out = [];
    const vis = (e) => e.offsetHeight && !e.closest('[inert]') && !e.closest('.stack') && !e.closest('.tabs') && !e.closest('.was');
    const wide = Math.max(0, ...[...root.querySelectorAll('*')].filter(vis).map((e) => Math.round(e.getBoundingClientRect().right - innerWidth)));
    if (wide > 1) out.push(`${wide}px wider than the window`);
    if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
    const nav = document.querySelector('.nav-shell').getBoundingClientRect(), app = Q('#app').getBoundingClientRect();
    if (nav.top < 0 || !nav.height || Math.abs(app.top - nav.bottom) > 1) out.push(`the lesson starts at ${app.top}, the nav ends at ${nav.bottom}`);
    const cap = Q('#cap');
    if (!cap.hidden && Q('#say') && (Q('#say').getBoundingClientRect().bottom > cap.getBoundingClientRect().bottom + 1 || Q('#say').getBoundingClientRect().top < cap.getBoundingClientRect().top - 1)) out.push('her words are cut off');
    if (lap) {
        const pg = Q('.pg'), sh = Q('.shelf').getBoundingClientRect().top, b = Q('.jt>b'), mail = Q('.mw section');
        if (pg && pg.clientHeight < 140) out.push(`the page is only ${pg.clientHeight}px tall`);
        const cut = [...document.querySelectorAll('.drop button,#lap .cmn button')].filter((e) => vis(e) && e.getBoundingClientRect().bottom > sh + 1).map((e) => e.innerText.trim());
        if (cut.length) out.push(`cut off: ${cut.join(' | ')}`);
        if (b.scrollWidth > b.clientWidth + 1) out.push('the step is cut off');
        // A long message scrolls inside Mail, as mail does. Send stays on the screen.
        const send = mail && mail.querySelector('.cz'); if (send && (send.getBoundingClientRect().bottom > sh + 8 || send.getBoundingClientRect().top < mail.getBoundingClientRect().top)) out.push('Send is off the screen');
        if (sh > innerHeight - 20) out.push('the shelf is off the screen');
    }
    if (W.Voice.available) {
        for (const e of [!cap.hidden && Q('#say'), lap && Q('#job .jt>b')]) if (e) { const m = voiceParts(e.textContent, W.Voice.keys).miss.filter((x) => !/^You can skip \d of 6\.$/.test(x)); if (m.length) out.push(`no clip: ${m.join(' ')}`); }
        for (const b of document.querySelectorAll('[data-hear],.snd')) if (!b.hidden && vis(b)) { const r = b.getBoundingClientRect(); if (r.width < 24 || r.left < 0 || r.right > innerWidth + 1) out.push('a voice button is off the screen'); }
    }
    const t = Q('#tag'), T = W.tag();
    if (t && T) {
        const a = t.getBoundingClientRect(), e = T.el.getBoundingClientRect(), ox = Math.min(a.right, e.right) - Math.max(a.left, e.left), oy = Math.min(a.bottom, e.bottom) - Math.max(a.top, e.top);
        if (a.left < 0 || a.right > innerWidth || a.top < nav.bottom || a.bottom > innerHeight + 1) out.push('the tag is off the screen');
        if (ox > 2 && oy > 2) out.push(`the tag covers what it points at (${t.innerText.trim()})`);
        if (!e.height) out.push('the tag points at nothing');
    } else if (lap && !W.L().done && W.L().w.g) out.push(`no tag for ${W.target()}`);
    return out;
});

/* `how` is what the student plays with: 'mouse' (and a keyboard), 'keys' (never a pointer) or 'touch' (a finger, no Ctrl keys:
   tap a line to highlight it, tap the empty tab bar for its menu, press and hold for the others). */
export function player(page, { lost = false, how = 'mouse', look = async () => {} } = {}) {
    const keys = how === 'keys', touch = how === 'touch';
    const k = page.keyboard, W = (f, a) => page.evaluate(`(${f})(window.__wc, ${JSON.stringify(a ?? null)})`);
    const wait = (s) => page.waitForSelector(s), until = (f) => page.waitForFunction(f), next = () => hit('#next');
    const at = (sel) => typeof sel === 'string' ? page.locator(sel).first() : sel;
    const hit = async (sel, { button } = {}) => {
        const e = at(sel);
        if (keys) { await e.focus(); return k.press('Enter'); }
        if (touch) return button ? e.dispatchEvent('contextmenu', { bubbles: true, clientX: 200, clientY: 200 }) : e.tap();
        return e.click(button ? { button } : {});
    };
    const drag = async (sel) => {
        const e = page.locator(sel).first(); await e.scrollIntoViewIfNeeded();
        if (keys) { await e.evaluate((x) => x.closest('[tabindex]').focus()); return k.press('Enter'); }
        if (touch) return e.tap();
        const rs = await e.evaluate((x) => [...x.getClientRects()].map((r) => [r.left, r.top, r.right, r.bottom])), a = rs[0], z = rs[rs.length - 1];
        await page.mouse.move(a[0] + 1, (a[1] + a[3]) / 2); await page.mouse.down();
        await page.mouse.move((a[0] + a[2]) / 2, (a[1] + a[3]) / 2, { steps: 4 }); await page.mouse.move(z[2] - 1, (z[1] + z[3]) / 2, { steps: 6 }); await page.mouse.up();
    };
    // The picture: a drag, or its keys (arrows move it, + makes it bigger).
    const nudge = async (key, n) => { for (let i = 0; i < n; i++) { await page.locator('#mv').focus(); await k.press(key); } };
    const grab = async (sel, dx, dy) => {
        await page.locator(sel).evaluate((x) => { const r = x.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 80) x.scrollIntoView({ block: 'center' }); });   // in a short window, scroll to it first
        const r = await page.locator(sel).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up();
    };
    const image = async (v) => {
        if (keys && v !== 'squish') {
            if (await W('(w)=>w.L().mk.cl')) return nudge('+', 1);
            return nudge(await W('(w)=>!!w.L().w.ttl') ? 'ArrowDown' : 'ArrowRight', 1);
        }
        const s = await page.locator('.slide.mk').boundingBox(), ttl = await W('(w)=>!!w.L().w.ttl'), had = await W('(w)=>w.L().mk.cl');
        if (v === 'squish') return grab('#mv [data-h="e"]', s.width * 0.2, 0);
        return had ? grab('#mv [data-h="se"]', s.width * 0.13, s.height * 0.13) : grab('#mv', ttl ? 0 : s.width * 0.44, ttl ? s.height * 0.36 : 0);
    };
    let stuck = 0;
    // One tap, done the way a person does it: a drag, a key, two fingers, or a click.
    async function tap(a) {
        const menu = () => page.$('.cmn');
        if (a.startsWith('sel:')) return drag(`.fact[data-f="${a[4]}"] span`);
        if (a === 'ts') { if (keys) { await page.locator('.tt').focus(); return k.press('Control+a'); } return drag('.tt span'); }
        if (a === 'copy' && !(await menu())) return k.press('Control+c');
        if (a === 'paste' && !(await menu())) return k.press('Control+v');
        if (a === 'typeall') return k.type(await W('(w)=>w.L().w.q'));
        if (a === 'ea') return k.type(await W('(w)=>{const L=w.L(),x=L.w;return {nm:x.doc,tt:x.ttl,pq:x.pq,to:x.ml&&x.ml.pre}[L.ed]}'));
        if (a === 'enter' || a === 'eo') return k.press('Enter');
        if (a === 'zu') return k.press('Control+z');
        if (a.startsWith('im:')) {
            await image(a.slice(3));
            if (!keys && await W('(w)=>w.L().w.id') !== 'big' && await W('(w)=>w.target()') === a && ++stuck > 4) { await hit('.h'); if (!(await page.$('.jb .it'))) await hit('.h'); await hit('.jb .it'); stuck = 0; }
            return undefined;
        }
        if (a === 'tmn') return keys || touch ? hit('.tbe') : hit('.tbe', { button: 'right' });
        if (a.startsWith('ctx:')) return hit('.fact.hl span', { button: 'right' });
        if (a.startsWith('ctxb:')) return hit(`[data-cx="${a}"]`, { button: 'right' });
        return hit(`#lap [data-a="${a}"]:not(:disabled)`);
    }
    // Where a lost student goes first, before finding the way.
    const WANDER = { j1: ['app:files', 'hint', 'launch', 'lapp:calc', 'app:browser', 'x:t0', 'app:browser', 'open:class', 'plus', 'omni', 'enter', 'typeall', 'enter', 'bk'], c1: ['hint', 'sel:0', 'ctx:fact', 'copy', 'hint'], c2: ['hint', 'hint', 'tab:t1', 'sel:0', 'ctx:fact', 'copy', 'tab:t0', 'ctxb:0', 'paste', 'hint', 'undo', 'ctxb:1'],
        f1: ['tab:t3', 'no:share', 'menu:File', 'sub', 'dl:pptx', 'dlb', 'app:files', 'ff:Downloads', 'app:browser', 'tab:t1', 'mark', 'confirm', 'back', 'add', 'addm:file', 'browse', 'fold:Recent', 'pick:0'], f2: ['done', 'hint', 'hint'], big: ['hint', 'hint'], x1: ['hint', 'rl', 'app:files', 'app:browser'], x2: ['hint', 'rl'], m2: ['hint', 'hint'], s2: ['hint', 'hint'] };
    const WRONG = { ts: 'bold', 'sjp:0': 'sjp:1', 'tp:1': 'tp:0', rep: 'rea', clip: 'send', 'gs:s': 'gs:a' };
    const ready = "!document.querySelector('#lap').hidden&&document.querySelector('#lap.prev')&&!__wc.L().done&&!document.querySelector('#cap').hidden&&document.querySelector('#next')";
    async function sit(tag) { await until(ready); await look(`${tag}, before sitting down`); await next(); await wait('#lap:not(.prev)'); await until("!document.querySelector('#lap').inert"); }
    async function solve(tag) {
        await sit(tag);
        if (lost) for (const a of WANDER[tag] || []) { await tap(a); await look(`${tag}, lost at ${a}`); }
        const id = await W('(w)=>w.L().w.id'), done = new Set();
        let n = 0;
        while (await W('(w)=>!w.L().done&&w.L().w.id') === id && n < 80) {
            const t = await W('(w)=>w.target()'); await look(`${tag}, at ${t}`); n++;
            if (lost && ['m2', 's2', 'x2'].includes(id)) {
                let alt = WRONG[t];
                if (t.startsWith('im:11') && !done.has('sq')) alt = 'SQ';
                if (alt && !done.has(t)) { done.add(t); if (alt === 'SQ') { done.add('sq'); await image('squish'); } else await tap(alt); await look(`${tag}, wrong with ${alt}`); continue; }
            }
            await tap(t);
        }
        assert.ok(n < 80, `${tag} never ended (at ${await W('(w)=>w.target()')})`);
        await until("document.querySelector('#lap').hidden||document.querySelector('#lap.prev')");
    }
    const tabs = async () => { await wait('[data-t]'); for (const n of [0, 1, 2]) await hit(`[data-t="${n}"]`); };
    const finish = async (l) => { await wait('.sk'); await look(`Level ${l}, how you did`); const said = await page.innerText('.rk p'); await next(); await wait('button.slot'); await look(`the lid after ${l}`); return said; };
    async function level(l, { open = true } = {}) {
        if (open) await hit(`[data-l="${l}"]`);
        if (l === 1) {
            for (const n of [1, 2, 3]) { await until(`document.querySelectorAll('.leg li').length===${n}&&__wc.tag()`); await look(`the stack, ${n}`); if (keys) await hit('.stack'); else await page.dispatchEvent('.stack', 'click'); }
            await wait('#next'); await look('the stack, all of it'); await next(); await wait('#pad'); await look('the touchpad'); await hit('#pad'); await until("document.querySelectorAll('.fing i').length===2"); await look('two fingers'); await hit('#pad', { button: 'right' }); await wait('#next'); await look('the menu'); await next();
            await solve('tour'); await solve('j1'); await look('your turn'); await next(); await solve('j2');
        } else if (l === 2) {
            await wait('#src'); await look('highlight'); await drag('#src span'); await wait('#src.hl'); await look('copy'); await k.press('Control+c'); await wait('.hold.full'); await look('the text field'); await hit('#tf'); await look('paste'); await k.press('Control+v'); await wait('#next'); await next();
            await until("!document.querySelector('.hold.full')"); await drag('#src span'); await wait('#src.hl'); await look('two fingers to copy'); await hit(keys ? '#src' : '#src span', { button: 'right' }); await look('the copy menu'); await hit('#m1 button:not(:disabled)'); await hit('#tf', { button: 'right' }); await look('the paste menu'); await hit('#m2 button:not(:disabled)'); await wait('#next'); await next();
            await solve('c1'); await next(); await solve('c2');
        } else if (l === 3) {
            await wait('#d'); await look('three places'); await hit('#d'); await wait('#u:not(:disabled)'); await hit('#u'); await wait('[data-o]'); await look('how many copies'); await hit(`[data-o="${lost ? 0 : 2}"]`); await next(); await hit(`[data-o="${lost ? 0 : 1}"]:not(:disabled)`); await look('the typo'); await next(); await look('the file name');
            for (const n of [0, 1, 2]) await hit(`[data-n="${n}"]`);
            await next(); await solve('f1'); await hit(`[data-o="${lost ? 0 : 1}"]`); await look('the closed tab'); await next(); await solve('p_page'); await next(); await solve('f2');
            for (let q = 0; q < 4; q++) { await until("document.querySelector('.sk')||(document.querySelector('#lap.prev')&&!document.querySelector('#lap').hidden&&!__wc.L().done)"); if (await page.$('.sk')) break; await solve('p'); }
        } else if (l === 5) {
            await wait('#mv'); await look('the picture'); const s = await page.locator('.s5').boundingBox();
            await (keys ? nudge('ArrowDown', 12) : grab('#mv', 0, s.height * 0.38)); await wait('.side1'); await look('the handles'); await (keys ? hit('#do') : grab('#mv [data-h="e"]', s.width * 0.25, 0)); await wait('.kbd.on'); await look('undo'); await k.press('Control+z'); await wait('.corn1'); await look('the corner'); await (keys ? nudge('+', 3) : grab('#mv [data-h="se"]', s.width * 0.1, s.height * 0.1)); await until("!document.querySelector('.corn1')"); await look('the title'); await drag('#t5'); await wait('.tt.hl'); await hit('#b5'); await wait('#next'); await look('bold'); await next();
            await solve('m1'); await next(); await solve('m2');
        } else if (l === 6) {
            await wait('[data-e]'); await look('the inbox'); await hit('[data-e="0"]'); await look('an email nobody can answer'); await hit('[data-e="2"]'); await wait('#next'); await look('the good one'); await next(); await wait('#r1'); await look('reply'); await hit('#r1'); await hit('#r2'); await wait('#next'); await look('reply all'); await next();
            await solve('s1'); await next(); await solve('s2');
        } else if (l === 8) {
            await tabs(); await look('every tab is broken'); await hit(`[data-o="${lost ? 1 : 0}"]`); await next(); await until("!document.querySelector('.t3 .no')"); await tabs(); await look('one tab is broken'); await hit(`[data-o="${lost ? 1 : 0}"]:not(:disabled)`); await next(); await wait('[data-s]');
            for (const n of [0, 1, 2]) { await hit(`[data-s="${n}"]`); await look(`who can open it, ${n}`); }
            await next(); await solve('x1'); await next(); await solve('x2');
        } else if (l === 9) {
            for (let n = 1; n < 7; n++) { if (lost && n > 3) { await sit(`q${n}`); await hit('[data-a="skip"]'); await until("document.querySelector('#lap').hidden||document.querySelector('#lap.prev')"); } else await solve(`q${n}`); }
            await wait('.qr'); await look('the quick check, how it went'); await next(); await wait('button.slot'); await look('the lid after the quick check'); return '';
        } else { await wait('.chain'); await look('the big job'); await next(); await solve('big'); }
        return finish(l);
    }
    return { tap, solve, sit, level, next, drag, grab, W, start: async () => { await wait('#st'); await look('the cover'); await hit('#st'); await wait('button.slot'); await look('the lid'); } };
}
