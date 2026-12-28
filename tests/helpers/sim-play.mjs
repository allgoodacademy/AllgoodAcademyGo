// What the walks of the drag simulations share (AA-292): The Snowball, Reasons for the Seasons and Wolves & Deer (AA-293), all on /js/sim-kit.js.
// The layout rules for one screen, and the ways a student works its controls.
// What is wrong with this screen: [] when nothing is. `over`: canvas words the Drag label may touch.
export const problems = (page, over = []) => page.evaluate((over) => {
    const out = [], q = (s) => document.querySelector(s), R = (e) => e.getBoundingClientRect(), shown = (e) => !!e && !e.closest('[hidden]') && R(e).width > 0 && getComputedStyle(e).display !== 'none';
    const S = R(q('#stage')), row = R(q('.lr-row')), bar = q('.ab-bar') ? R(q('.ab-bar')) : { bottom: 0 };
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page scrolls sideways');
    if (scrollY) out.push('page scrolled');
    if (row.top < bar.bottom - 1) out.push('the row is under the menu');
    if (S.top < row.bottom - 1) out.push('the field is under the row');
    // One thing on top of another. The picture runs under them all, so the ball is held to the words and controls too.
    const parts = ['#say', '#acts', '#dock', '#auto', '#ex', '#note', '#grab', '#cover', '#wrap'].filter((s) => shown(q(s))).map((s) => [s, q(s)]);
    for (const [n, e] of parts) { const r = R(e); if (r.left < S.left - 1 || r.right > S.right + 1 || r.top < S.top - 1 || r.bottom > S.bottom + 1) out.push(`${n} is cut off`); }
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        const [a, x] = parts[i], [b, y] = parts[j], A = R(x), B = R(y), w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        // The explanation is opened on top of the field on purpose.
        if (w > 1 && h > 1 && !(a === '#note' && b === '#grab')) out.push(`${a} is on ${b}`);
    }
    const wrap = q('#wrap'); if (shown(wrap) && wrap.scrollHeight > wrap.clientHeight + 1) out.push('the last screen scrolls');
    if (shown(q('#cover')) && R(q('#start')).bottom > Math.min(innerHeight, S.bottom)) out.push('Start is off the screen');
    document.querySelectorAll('#stage button, #stage a, #stage input, #grab').forEach((e) => { if (!shown(e)) return; const r = R(e); if (e.id === 'ex') { if (r.height < 24) out.push('small target #ex'); return; } if (r.height < 43.5 || r.width < 43.5) out.push(`small target ${e.id || e.textContent.slice(0, 20)}`); if (e.matches('button,a') && e.scrollWidth > e.clientWidth + 1) out.push(`words cut in ${e.id || e.textContent.slice(0, 20)}`); });
    // Words drawn on the picture: on the canvas, clear of the words around it, and not on each other.
    const T = window.__kit.words, top = shown(q('#say')) ? R(q('#say')).bottom - S.top : 0;
    for (const t of T) { const W = `"${t.s}"`; if (t.x < -1 || t.x + t.w > S.width + 1) out.push(`${W} runs off the side`); if (t.y + t.h > S.height + 1) out.push(`${W} runs off the bottom`);
        if (t.y < top - 1) out.push(`${W} is under Jodi's words`);
        for (const [n, e] of parts) { if (['#grab', '#say', '#note', '#wrap'].includes(n)) continue; const r = R(e), w = Math.min(r.right - S.left, t.x + t.w) - Math.max(r.left - S.left, t.x), h = Math.min(r.bottom - S.top, t.y + t.h) - Math.max(r.top - S.top, t.y); if (w > 1 && h > 1) out.push(`${n} is on ${W}`); } }
    const G = window.__kit.tags; G.forEach((a, i) => { if (a.x < 0 || a.x + a.w > S.width || a.y + a.h > S.height) out.push(`tag ${i} is cut off`); G.slice(i + 1).forEach((b) => { if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1) out.push('a tag is on a tag'); }); });
    const drag = q('#grab span'); if (shown(drag) && !q('#grab').hidden) { const r = R(drag); for (const t of T) if (!over.includes(t.s) && r.left - S.left < t.x + t.w - 1 && r.right - S.left > t.x + 1 && r.top - S.top < t.y + t.h - 1 && r.bottom - S.top > t.y + 1) out.push(`Drag is on "${t.s}"`); }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j], w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 2 && h > 2) out.push(`"${a.s}" is on "${b.s}"`); }
    return out;
}, over);

// In Present mode, anything too small to read from the back of a room: on the canvas and off it.
export const tooSmall = (page, px) => page.evaluate((px) => [...window.__kit.words.map((t) => [t.s, t.px]), ...[...document.querySelectorAll('#stage *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((x) => x.nodeType === 3 && x.data.trim())).map((e) => [e.textContent.slice(0, 40), parseFloat(getComputedStyle(e).fontSize)])].filter((t) => t[1] < px).map((t) => `"${t[0]}" is ${t[1]}px`), px);
export const present = (page) => page.evaluate(() => { TEACHER = { uid: 'walk' }; setPresent(true); });   // sim-kit.js: what the row's button does for a teacher
export const events = (page) => page.evaluate(() => window.__events || []);
export const live = (page) => page.evaluate(() => window.__kit.view.live);

// "Move it for me", or the arrow keys, to the end of the trail.
export async function carry(page, how, keys = 80) {
    if (how === 'keys') { await page.focus('#grab'); for (let i = 0; i < keys && await live(page); i++) await page.keyboard.press('ArrowRight'); }
    else { await page.click('#auto'); await page.waitForFunction(() => !window.__kit.view.live && !window.__kit.busy); }
}
// A button: pressed with a click, or found with Tab and pressed with Enter by a student with no mouse.
export async function press(page, how, sel) {
    if (how !== 'keys') return page.click(sel);
    for (let i = 0; i < 60; i++) { if (await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), sel)) return page.keyboard.press('Enter'); await page.keyboard.press('Tab'); }
    throw new Error(`Tab never reaches ${sel}`);
}
export async function set(page, how, v) {
    if (how === 'keys') {
        await page.focus('#slider');
        for (let i = 0; i < 500; i++) { const n = Number(await page.inputValue('#slider')); if (n === v) return; await page.keyboard.press(n < v ? 'ArrowRight' : 'ArrowLeft'); }
        throw new Error(`the slider never reached ${v}`);
    }
    await page.locator('#slider').fill(String(v));
}
