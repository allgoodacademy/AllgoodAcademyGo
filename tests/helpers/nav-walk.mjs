// A STUDENT WHO CAN PLAY ANYTHING (NV1, AA-219): opens a lesson, presses its start control and keeps going, one tap at a
// time, without knowing the lesson. tests/nav-walk.test.mjs uses it to hold every page to one rule: the site nav is on
// screen the whole way (CONTRIBUTING.md). It needs no script per page, so a new module is covered the day it's listed.
//
// No Firebase: every outside host is blocked, and a lesson plays without it (it just can't save).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };

export async function serve() {
    const srv = createServer(async (req, res) => {
        try {
            let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
            if (p === '/') p = '/dashboard/index.html';   // firebase.json: the dashboard is the site root
            if (p.endsWith('/')) p += 'index.html';
            const file = normalize(join(ROOT, p));
            if (!file.startsWith(ROOT)) throw new Error('outside');
            const body = await readFile(file);
            res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    return { srv, base: `http://127.0.0.1:${srv.address().port}` };
}

// A student who has been here before.
export async function student(browser, base, size) {
    const ctx = await browser.newContext({ viewport: size, reducedMotion: 'reduce' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { try { localStorage.setItem('ag_signed_in', '1'); } catch { /* the defaults stand */ } });
    const page = await ctx.newPage();
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    return { ctx, page };
}

/* Where the nav is right now: '' when a student can see and press it, or what's wrong. */
export const navProblem = (page) => page.evaluate(() => {
    const bars = document.querySelectorAll('.ab-bar'), shell = bars[0];   // nav/app-bar.js
    if (bars.length !== 1) return bars.length ? 'there are two site menus on the page' : 'there is no site menu on the page';
    // Home is a tab, or on a phone in a lesson a button of its own beside Menu.
    const slim = shell.matches('.ab-lesson') && innerWidth <= 960;
    for (const [name, s] of slim ? [['its Home button', '.ab-home'], ['its Menu button', '.ab-more'], ['the Allgood Academy link', '.ab-brand']] : [['its Home tab', '.ab-tab[href="/"]'], ['the Allgood Academy link', '.ab-brand']]) {
        const e = shell.querySelector(s), r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (!r.width || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return `the nav is hidden (${name})`;
        if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth + 1) return `the nav is off the screen (${name} is at ${Math.round(r.left)}, ${Math.round(r.top)}, page scrolled ${Math.round(scrollY)})`;
        const top = document.elementFromPoint(x, y);
        if (!top || !(e === top || e.contains(top))) return `the nav is covered (${name} is under ${top ? `<${top.tagName.toLowerCase()}${top.id ? ` id="${top.id}"` : ''} class="${top.getAttribute('class') || ''}">` : 'nothing'})`;
        if (e.disabled || e.closest('[inert]')) return `the nav can't be pressed (${name} is inert)`;
    }
    // One logo and one Home on top (AA-264): nothing in the row right under the menu repeats them. An Español page's own
    // name goes back to /espanol/, which is not this.
    const line = shell.getBoundingClientRect().bottom;
    for (const e of document.querySelectorAll('a[href="/"], a[href="/dashboard/"], img[src*="/assets/brand/"], [aria-label="Home"]')) {
        const r = e.getBoundingClientRect();
        if (!e.closest('.ab-bar, .ab-foot') && r.width && r.bottom > line && r.top < line + 48 && e.checkVisibility({ visibilityProperty: true })) return `the row under the menu has its own ${e.matches('img') ? 'logo' : 'Home link'} (${e.outerHTML.slice(0, 90)})`;
    }
    return '';
});

/* The bar's own look, part by part: every computed style of every element in it, minus what moves with the page (which tab is
   lit) or with a reduced-motion rule. Two pages at one size must give the same answer (tests/nav-walk.test.mjs). */
export const barLook = (page) => page.evaluate(async () => {
    const out = {}, seen = {}, bar = document.querySelector('.ab-bar');
    bar.querySelectorAll('*').forEach((e) => e.style.setProperty('transition', 'none', 'important'));   // read where a style lands, not its way there
    bar.querySelectorAll('[aria-current]').forEach((e) => e.removeAttribute('aria-current'));
    if (document.activeElement && bar.contains(document.activeElement)) document.activeElement.blur();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const e of [bar, ...bar.querySelectorAll('*:not(svg *)')]) {
        const name = (e.className.baseVal === undefined ? e.className : 'svg') || e.tagName.toLowerCase(), key = `${name} ${(seen[name] = (seen[name] || 0) + 1)}`, cs = getComputedStyle(e), o = {};
        for (const p of cs) if (!/^(transition|animation|scroll-|--|perspective-origin|transform-origin|(max-|min-)?(block|inline)-size)/.test(p)) o[p] = cs.getPropertyValue(p);
        for (const p of ['min-width', 'min-height']) if (o[p] === 'auto') o[p] = '0px';   // the same thing, said by a flex parent
        out[key] = o;
    }
    return out;
});

// What is on the screen: the words a student can see, for telling one screen from the next.
const words = (page) => page.evaluate(() => {
    const out = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
        const t = n.data.trim(), e = n.parentElement;
        if (!t || e.closest('.ab-bar,script,style,noscript')) continue;
        const r = e.getBoundingClientRect();
        if (r.width && r.bottom > 0 && r.top < innerHeight && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) t.split(/\s+/).forEach((x) => out.add(x.toLowerCase()));
    }
    return [...out];
});
const alike = (a, b) => { const s = new Set(a), n = b.filter((x) => s.has(x)).length; return n / Math.max(1, new Set([...a, ...b]).size); };

/* Marks the next thing to press with data-nav-walk, and says what it is ('' when there's nothing yet). */
const choose = (page, tried) => page.evaluate((tried) => {
    document.querySelectorAll('[data-nav-walk]').forEach((e) => e.removeAttribute('data-nav-walk'));
    // Not part of playing: the ways out, starting over, a teacher's things.
    const NEVER = /^present|present mode|proyect|full ?screen|pantalla completa|start over|restart|reset|reinici|^teach|teach (it|this)|for teachers|(as a|with|your|my) class|^print|^copy|^share|settings|jump to|hub$|^home|home-|-home|salir|all levels|topics|dashboard|menu\b|^case \d|cover page|gu[ií]a|how to use|^back|volver|atr[aá]s/i;
    // Only when there's nothing better to press.
    const LATER = /listen|read (on|to|aloud|out)|re-read|^hear|hear (jodi|this|it)|sound|voice|speak|mute|sonido|escucha|otra vez|again|replay|skip|saltar|pause|pausa|close|cerrar|speed|🔊|▶|motion|timer|pick this one up|^en$|sources?/i;
    const GO = /^(start|play|begin|next|continue|go\b|keep going|let.?s|check|submit|send|done|lock|ready|see|show|reveal|open|run|try|empezar|empieza|comenzar|siguiente|seguir|sigue|continuar|vamos|comprobar|listo|entrar|jugar|abrir)|[→➜]$/i;
    const pointer = (e) => getComputedStyle(e).cursor === 'pointer';   // a card made of a <div>
    const all = [...new Set([...document.querySelectorAll('button,input[type=range],[role=button],[role=radio],[role=checkbox],[role=option],a[href^="#"],a.btn[href],summary,label:has(input),svg [tabindex],[data-go],[onclick]'), ...[...document.querySelectorAll('body *')].filter((e) => pointer(e) && !pointer(e.parentElement) && !e.closest('button,a,summary,label'))])].filter((e) => {
        if (e.disabled || e.closest('.ab-bar,[inert],.ab-foot,[data-story-rating],#ag-rating') || e.getAttribute('aria-disabled') === 'true') return false;
        if (e.matches('a[href]') && !(e.getAttribute('href') || '').startsWith('#')) return false;
        const r = e.getBoundingClientRect();
        return r.width > 8 && r.height > 8 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && getComputedStyle(e).pointerEvents !== 'none';
    }), nth = {};
    const list = all.map((e, i) => {
        const name = (e.getAttribute('aria-label') || e.textContent || e.id || '').replace(/\s+/g, ' ').trim().slice(0, 60), base = `${e.id}|${e.className && e.className.baseVal === undefined ? e.className : ''}|${name}`.replace(/\b(on|sel|selected|active|picked)\b/g, '');
        const key = `${base}|${(nth[base] = (nth[base] || 0) + 1)}`;
        const r = e.getBoundingClientRect(), pressed = e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-checked') === 'true';
        return { e, name, key, seen: r.bottom > 0 && r.top < innerHeight, score: Math.max(tried[key] || 0, e.navWalked || 0) * 10 + (NEVER.test(name) ? 1000 : LATER.test(name) ? 30 : e.type === 'range' ? 2 : 0) + (pressed ? 15 : 0) - (GO.test(name) ? 5 : 0) + (r.bottom > 0 && r.top < innerHeight ? 0 : 3) + i / 1000 };
    }).filter((x) => x.score < 900).sort((a, b) => a.score - b.score);
    if (!list.length) return null;
    list[0].e.setAttribute('data-nav-walk', ''); list[0].e.navWalked = (list[0].e.navWalked || 0) + 1;
    return { name: list[0].name, key: list[0].key };
}, tried);

/* Plays until `screens` different screens have gone by after the first press. `look(where)` runs on every one of them,
   from the first. Returns { screens, taps }. */
export async function stroll(page, { screens = 4, ms = 40000, look }) {
    const tried = {}, taps = [];
    let last = await words(page), n = 0;
    await look('the first screen');
    for (const until = Date.now() + ms; Date.now() < until && n < screens;) {
        const it = await choose(page, tried);
        if (it) {
            tried[it.key] = (tried[it.key] || 0) + 1; taps.push(it.name);
            const slid = await page.evaluate(() => {   // a slider goes to one end, then the other
                const e = document.querySelector('[data-nav-walk]'); if (!e || e.type !== 'range') return false;
                e.value = Number(e.value) >= Number(e.max) ? e.min : e.max; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); return true;
            }).catch(() => false);
            if (!slid) await page.locator('[data-nav-walk]').first().click({ timeout: 1500 }).catch(() => page.evaluate(() => { const e = document.querySelector('[data-nav-walk]'); if (e) (e.click ? e.click() : e.dispatchEvent(new MouseEvent('click', { bubbles: true }))); }).catch(() => {}));
        }
        await page.waitForTimeout(it ? 350 : 500);
        const now = await words(page);
        if (now.length && alike(last, now) < 0.6) { n++; last = now; }
        await look(`after "${taps.slice(-3).join('", "')}" (screen ${n + 1})`);
    }
    return { screens: n, taps };
}
