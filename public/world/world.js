// THE ALLGOOD ACADEMY WORLD (AA-300): the map, its cards, the list and the story player. The dashboard
// (showcase.js) loads this file the first time somebody opens the world or a story, never before.
//
// Ported from the approved version (Dec 28, 2026). This file is only the machinery: the places and the
// stories are in stories.js, which stories are on is in cards.js, the look is in world.css. It draws in a
// shadow root, so the dashboard's styles and the world's never touch.
//
//   const W = await mount({ base, go, back, space, count });
//     base         where the site starts ('/' on the live site)
//     go(id)       somebody pressed "Meet him": put the story's address in the bar, then call W.story(id)
//     back()       somebody left a story: put the address back, then call W.shut()
//     space()      the Space button
//     count(what, id)   'story' opened, 'finish' reached the end, 'lesson' opened from its last screen.
//                       Never which answer was picked: nothing here even keeps it.
import { cards, isOn } from '/world/cards.js';
import { PLACES, STORIES, SPOKEN } from '/world/stories.js';

const BODY = `<div class="w">
<main id="view" class="home jump" aria-label="Map of the Allgood Academy world">
  <h1 class="sr" id="wt" tabindex="-1">The Allgood Academy world</h1>
  <div id="stage"><div id="tiles" role="img" aria-label="Jodi's Schoolhouse, the barn and the lemonade stand on the family farm, a lake shared with a summer camp, and a red clay road that leads out to places around the world and back home. Someone waves at most stops."></div></div>
</main>
<div id="bar">
  <div><button class="btn quiet" type="button" id="goSpace">Space</button><button class="btn quiet" type="button" id="goHome" hidden>Schoolhouse</button></div>
  <div class="seg" role="group" aria-label="How to find a lesson"><button type="button" id="mMap" aria-pressed="true">Map</button><button type="button" id="mList" aria-pressed="false">List</button></div>
</div>
<div id="nav" hidden><button type="button" id="left" aria-label="Move the map left">‹</button><button type="button" id="right" aria-label="Move the map right">›</button></div>
<section id="hello" aria-live="polite">
  <button type="button" id="globe" aria-label="Tap Jodi's globe to see the world"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M38 12a12 9 0 0 1 24 0" fill="none" stroke="#C08A24" stroke-width="5"/><circle cx="50" cy="55" r="40" fill="#2F6FB0"/><path d="M50 15a40 40 0 0 1 0 80a52 52 0 0 0 0-80Z" fill="#1F4F85"/><path d="M22 40c8-12 20-14 28-10c4 6-4 8-2 14s-8 6-8 12s-6 8-10 2s-10-10-8-18ZM60 34c10-4 20 2 24 10c2 8-6 6-8 12s-2 14-8 12s-2-12-8-14s-8-16 0-20ZM40 76c6-4 14-2 16 4s-14 8-16-4Z" fill="#5E9457"/><g fill="none" stroke="#F2CB5A" stroke-width="2"><circle cx="50" cy="55" r="40" stroke-width="4"/><ellipse cx="50" cy="55" rx="17" ry="40"/><path d="M10 55h80M16 36h68M16 74h68"/></g></svg></button>
  <p>Hey there. This little globe goes everywhere I go. <strong>Tap it, and pick someplace.</strong></p>
</section>
<section id="card" role="dialog" aria-labelledby="ct" hidden></section>
<section id="list" aria-label="List" hidden><div><h2>Ready now</h2><ul id="ready"></ul><h2>Around the world</h2><ul id="soon"></ul></div></section>
<section id="story" role="dialog" aria-modal="true" aria-label="A short true story" hidden>
  <img class="bg" id="bg" alt=""><div class="fr" id="fr"></div><div id="prop" aria-hidden="true"></div>
  <div id="bar2"><span id="pl2"></span><div id="pg" aria-hidden="true"><i></i></div><button class="x" type="button" id="sx" aria-label="Close the story">×</button></div>
  <div id="say"><div id="top"></div><p id="line" tabindex="-1" aria-live="polite"></p><div id="acts"></div></div>
</section>
</div>`;

const HERE = new URL('.', import.meta.url).href;   // pictures, wherever the site is served from
const W = 13000, H = 1560;                         // the drawing, in its own pixels
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- words in other languages ----
const CYRILLIC = /[\u0400-\u04FF]+/g;
// [from, to, lang] for every word of SPOKEN in a text.
function spoken(t) {
    const out = [...t.matchAll(CYRILLIC)].map((m) => [m.index, m.index + m[0].length, 'ru']);
    for (const [lang, list] of SPOKEN) {
        for (const w of list) {
            for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + w.length)) {
                if (!out.some((r) => i < r[1] && r[0] < i + w.length)) out.push([i, i + w.length, lang]);
            }
        }
    }
    return out.sort((a, b) => a[0] - b[0]);
}
function langHtml(t) {
    let out = '', at = 0;
    for (const [a, b, lang] of spoken(t)) { out += `${esc(t.slice(at, a))}<span lang="${lang}">${esc(t.slice(a, b))}</span>`; at = b; }
    return out + esc(t.slice(at));
}
// A story's words, each in a span of its own so they arrive one after another. *Stars* are the colored ones.
function words(text) {
    let n = 0;
    return text.replace(/\*([^*]+)\*([.,!?:;]+)/g, '*$1$2*').split(/(\*[^*]+\*)/).map((p) => {
        const em = p[0] === '*';
        const t = em ? p.slice(1, -1) : p;
        const said = spoken(t);
        let at = 0;
        const w = t.split(/(?<=\s)/).filter(Boolean).map((x) => {
            const from = at; at += x.length;
            const r = said.find((s) => s[0] < at && from < s[1]);
            const lead = /^\s*/.exec(x)[0];   // left outside the span, so a wrapped line never starts with it
            if (lead === x) return x;
            return `${lead}<span${r ? ` lang="${r[2]}"` : ''} style="animation-delay:${Math.min(n++ * 32, 900)}ms">${esc(x.slice(lead.length))}</span>`;
        }).join('');
        return em ? `<em>${w}</em>` : w;
    }).join('');
}

export async function mount({ base, go, back, space, count }) {
    const host = document.createElement('div');
    host.id = 'ag-world-box';   // not 'world': that is its address, and the browser would jump to it on Back
    host.className = 'off';
    const R = host.attachShadow({ mode: 'open' });
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('./world.css', import.meta.url).href;
    const styled = new Promise((ok, no) => { css.onload = ok; css.onerror = () => { host.remove(); no(new Error('world.css did not load')); }; });
    R.append(css);
    const box = document.createElement('template');
    box.innerHTML = BODY;
    R.append(box.content);
    document.body.append(host);
    await styled;

    const $ = (id) => R.getElementById(id);
    const VW = () => host.clientWidth, VH = () => host.clientHeight;
    const calm = () => !!window.AG_REDUCED_MOTION;
    const TITLE = Object.fromEntries(cards().map((c) => [c.id, c.title]));
    // An off story leaves its place with no story at all: the pin, the card and the list all read this.
    const P = PLACES.map((p) => ({ ...p, meet: p.meet && isOn(p.meet) ? p.meet : '' }));
    const href = (url) => base + url.slice(1);

    // ---- the map ----
    const view = $('view'), stage = $('stage');
    const sharp = devicePixelRatio > 1.4 ? 'b' : 'a';
    $('tiles').innerHTML = [...Array(10).keys()].map((i) => `<img src="${HERE}m/${sharp}${i}.webp" alt="" decoding="async" draggable="false">`).join('');
    let z = 1, X = 0, Y = 0, at = 'home', from = null;
    const least = () => Math.max(VH() / H, VW() / W);
    function put() {
        const w = VW(), h = VH();
        X = Math.min(0, Math.max(w - W * z, X));
        Y = Math.min(0, Math.max(h - H * z, Y));
        stage.style.transform = `translate(${X}px,${Y}px) scale(${z})`;
        if (put.z !== z) { put.z = z; stage.style.setProperty('--iz', 1 / z); }
        $('left').disabled = X >= -2;
        $('right').disabled = X <= w - W * z + 2;
    }
    function look(x, y, k) { z = k; X = VW() / 2 - x * z; Y = VH() / 2 - y * z; put(); }
    const homeView = () => { const k = Math.max(least() * 1.35, Math.min(VW() / 760, VH() / 560)); look(VW() > 560 ? 4940 : 4970, 1270 + 130 / k, k); };
    const mid = () => (VW() / 2 - X) / z;
    function wide(x = 6640) {
        at = 'map';
        view.classList.remove('home');
        $('hello').hidden = true; $('goHome').hidden = false; $('nav').hidden = false;
        look(x, H / 2, least());
    }
    function home() {
        at = 'home';
        shut();
        view.classList.add('home');
        $('hello').hidden = false; $('goHome').hidden = true; $('nav').hidden = true;
        homeView();
    }
    P.forEach((p, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `pin ${p.meet ? 'on meet' : p.lessons || p.go ? 'on' : 'soon'}`;
        b.style.left = `${p.x}px`;
        b.style.top = `${p.y}px`;
        b.innerHTML = '<i></i><b></b>';
        b.lastChild.textContent = p.name;
        b.setAttribute('aria-label', `${p.name}: ${[p.meet && 'meet someone', p.go && 'where it all started', ...(p.lessons || []).map((l) => l[0])].filter(Boolean).join(', ') || `stops: ${p.stops}`}`);
        b.onclick = () => { if (!moved) open(i, b); };
        // Tabbing to a pin off the side brings it in.
        b.onfocus = () => { const c = p.x * z + X; if (at === 'map' && (c < 80 || c > VW() - 80)) { X = VW() / 2 - p.x * z; put(); } };
        stage.append(b);
        p.pin = b;
    });

    // ---- a place's card ----
    function open(i, b) {
        const p = P[i], c = $('card');
        from = b;
        const lesson = (l) => `<div class="l"><strong>${langHtml(l[0])}</strong><p>${langHtml(l[1])}</p><a class="btn" href="${esc(href(l[2]))}">Start<span class="sr"> ${langHtml(l[0])}</span></a></div>`;
        c.innerHTML = `<button class="x" type="button" aria-label="Close">×</button><h2 id="ct">${esc(p.name)}</h2>`
            + (p.meet ? `<div class="l"><strong>${esc(TITLE[p.meet])}</strong><p>${esc(STORIES[p.meet].line)}</p><button class="btn" type="button" id="go">${esc(STORIES[p.meet].button)}</button></div>` : '')
            + (p.go ? `<p class="say">In 2013 I got a summer job at a camp in Arizona. I’d never been on a plane before. About half the people I worked with came from other countries.</p><p class="say">We stayed friends. That’s how I ended up in a lot of these places. <strong>Follow a camp friend to:</strong></p><div class="to">${p.go.map((g, k) => `<button class="btn quiet" type="button" data-g="${k}">${esc(g[0])}</button>`).join('')}</div>`
                : p.lessons ? p.lessons.map(lesson).join('')
                : p.meet ? '' : `<p class="say">${p.said ? '' : '<strong>Stops:</strong> '}${esc(p.stops)}</p>`);
        c.hidden = false;
        c.scrollTop = 0;
        c.querySelector('.x').onclick = () => { shut(); if (from) from.focus({ preventScroll: true }); };
        c.querySelectorAll('[data-g]').forEach((g) => { g.onclick = () => { const k = P.findIndex((q) => q.name === p.go[g.dataset.g][1]); open(k, P[k].pin); }; });
        if (p.meet) $('go').onclick = () => go(p.meet);
        if (at === 'map') { const k = least() * 1.55; look(p.x + (VW() > 700 ? -120 / k : 0), p.y + (VW() > 700 ? 0 : 150 / k), k); }
        c.querySelector('.btn,.x').focus({ preventScroll: true });
    }
    function shut() {
        if ($('card').hidden) return;
        $('card').hidden = true;
        if (at === 'map') look(mid(), H / 2, least());
    }

    // ---- moving the map: drag, wheel, arrows ----
    let drag = null, moved = false, frame = 0;
    const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; put(); }); };   // once a frame, however fast the mouse
    view.addEventListener('pointerdown', (e) => { moved = false; if (at === 'map') drag = { x: e.clientX, y: e.clientY, X, Y }; });
    window.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const a = e.clientX - drag.x, b = e.clientY - drag.y;
        if (!moved && Math.hypot(a, b) < 6) return;
        moved = true;
        view.classList.add('drag');
        X = drag.X + a; Y = drag.Y + b;
        soon();
    });
    for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, () => { if (!drag) return; drag = null; view.classList.remove('drag'); setTimeout(() => { moved = false; }, 0); });
    let still = 0;
    view.addEventListener('wheel', (e) => {
        if (at !== 'map') return;
        e.preventDefault();
        X -= e.deltaX + e.deltaY;
        view.classList.add('drag');
        soon();
        clearTimeout(still);
        still = setTimeout(() => view.classList.remove('drag'), 120);
    }, { passive: false });
    const step = (s) => { X -= s * VW() * 0.6; put(); };
    $('left').onclick = () => step(-1);
    $('right').onclick = () => step(1);
    const top = () => P[0].pin.focus({ preventScroll: true });
    $('globe').onclick = () => { wide(); top(); };
    $('goHome').onclick = () => { mode(false); home(); $('globe').focus({ preventScroll: true }); };
    $('goSpace').onclick = space;

    // ---- the list: everything the map holds ----
    function mode(list) {
        $('list').hidden = !list;
        view.inert = list;
        $('mMap').setAttribute('aria-pressed', !list);
        $('mList').setAttribute('aria-pressed', list);
        if (list) { shut(); $('hello').hidden = true; $('nav').hidden = true; $('goHome').hidden = true; }
    }
    $('mList').onclick = () => mode(true);
    $('mMap').onclick = () => { mode(false); if (at === 'home') home(); else wide(mid()); };
    const li = (what, line, name) => `<li>${what}<span>${langHtml(line)}</span><span class="at">${esc(name)}</span></li>`;
    $('ready').innerHTML = P.flatMap((p) => [
        ...(p.meet ? [li(`<button type="button" data-m="${p.meet}">${esc(TITLE[p.meet])}</button>`, 'A short true story.', p.name)] : []),
        ...(p.lessons || []).map((l) => li(`<a href="${esc(href(l[2]))}">${langHtml(l[0])}</a>`, l[1], p.name)),
    ]).join('');
    $('soon').innerHTML = P.filter((p) => p.stops).map((p) => `<li><strong>${esc(p.name)}</strong><span>${esc(p.stops)}</span></li>`).join('');
    R.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { from = b; go(b.dataset.m); }; });

    // ---- a story ----
    let was = null, id = '', now = null, step1 = 'a', bit = 0, past = [], pic = '', ended = false;
    // How far along: the screens behind you, over the shortest way to the end.
    function left(k) {
        const seen = {};
        const f = (s) => { if (!s || s[0] === '/') return 0; if (s in seen) return seen[s]; seen[s] = 99; seen[s] = 1 + Math.min(...now.steps[s][2].map((o) => f(o[1]))); return seen[s]; };
        return f(k);
    }
    function show(p) {
        if (p === pic) return;
        pic = p;
        const f = $('fr'), old = [...f.children], i = new Image();
        i.className = 'pic out';
        i.alt = now.alt[p];
        i.src = `${HERE}s/${now.pics[p]}.webp`;
        i.style.setProperty('--f', (now.fits[p] || now.fit).split(' ')[0]);
        const back = `${HERE}s/${now.pics[p]}-b.webp`;
        f.append(i);
        (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(() => {
            if (!i.isConnected) return;
            $('bg').src = back;
            i.classList.remove('out');
            old.forEach((o) => { o.classList.add('out'); o.alt = ''; setTimeout(() => o.remove(), calm() ? 0 : 520); });
        });
    }
    function el(cls, html, press) {
        const b = document.createElement(press ? 'button' : 'div');
        if (press) { b.type = 'button'; b.onclick = press; }
        b.className = cls;
        b.innerHTML = html;
        return b;
    }
    // A choice's button. A lesson is a real link, so it opens like any other (a new tab too, if they ask).
    function choice(cls, html, to) {
        if (to[0] !== '/') return el(cls, html, () => pick(to));
        const a = document.createElement('a');
        a.className = cls;
        a.href = href(to);
        a.innerHTML = html;
        a.addEventListener('click', (e) => {
            const wrote = count('lesson', id);
            if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            // A count still on its way when the page goes is lost, so a plain click waits for it: 0.8 s at most.
            e.preventDefault();
            Promise.race([Promise.resolve(wrote).catch(() => {}), new Promise((r) => setTimeout(r, 800))]).then(() => { location.href = a.href; });
        });
        return a;
    }
    function pick(to) {
        if (!to) { back(); return; }
        past.push([step1, bit]);
        step1 = to; bit = 0;
        draw();
    }
    const HI = () => now.extras.e.hi;
    const HI_LANG = { German: 'de', French: 'fr', Italian: 'it' };
    function draw() {
        const [p, text, choices] = now.steps[step1];
        const bits = text.split('|'), last = bit >= bits.length - 1, m = now.extras[step1] || {};
        const fin = choices.some((c) => c[1] === ''), A = $('acts'), line = $('line');
        show(p);
        if (fin && !ended) { ended = true; count('finish', id); }
        $('story').classList.toggle('end', fin);
        line.innerHTML = words(bits[bit]);
        line.className = bits[bit].length < 74 && !m.w && !m.was && !m.hi && !m.cards ? 'sh' : '';
        $('pg').firstChild.style.transform = `scaleX(${Math.min(1, (past.length + 1) / (past.length + 1 + left(step1) * 1.7 - (last ? 1.7 : 0.7)))})`;
        const prop = $('prop'), key = step1 + (m.tk || m.tag ? '' : '-');
        if (prop.dataset.k !== key) { prop.dataset.k = key; prop.innerHTML = m.tk ? `<div class="tk">${esc(m.tk[0])}<i></i>${esc(m.tk[1])}<small>${esc(m.tk[2])}</small></div>` : m.tag ? `<div class="tag">${esc(m.tag)}</div>` : ''; }
        // What you guessed, and what it was.
        const mark = (ok, w) => (ok && w ? '<mark>You got it</mark>' : ok ? '<mark>This one</mark>' : w ? '<mark>Your guess</mark>' : '');
        const look2 = (ok, w) => (ok ? 'yes' : w ? 'was' : 'off');
        $('top').innerHTML = m.w ? `<div class="wrd"><b lang="${m.w[3]}">${esc(m.w[0])}</b><span>${esc(m.w[1])}</span><small>${esc(m.w[2])}</small></div>`
            : m.was && m.cards ? `<div class="res pcs">${['В', 'Д', 'К'].map((c) => `<div class="pc ${look2(c === m.cards, c === m.was)}"><span lang="ru">${c}</span>${mark(c === m.cards, c === m.was)}</div>`).join('')}</div>`
            : m.was ? `<div class="res his">${Object.keys(HI()).map((c) => `<div class="hi ${look2(c === m.ok, c === m.was)}"><b>${c}</b>${mark(c === m.ok, c === m.was)}</div>`).join('')}</div>` : '';
        A.className = '';
        A.replaceChildren();
        const nav = el('nav2', '');
        if ((past.length || bit) && !(fin && last)) nav.append(el('bk', 'Back', () => { if (bit) bit--; else [step1, bit] = past.pop(); draw(); }));
        if (!last) nav.append(el('nx', 'Next', () => { bit++; draw(); }));
        else if (fin || choices.length === 1) choices.forEach((c) => nav.append(choice('nx', `<span>${langHtml(c[0])}</span>`, c[1])));
        else {
            A.className = 'pop';
            let g = A;
            if (m.cards) {
                g = el('pcs', ''); A.append(g);
                choices.forEach((c) => { const b = choice('pc', `<span class="sr">The card marked </span><span lang="ru">${esc(c[0])}</span>`, c[1]); g.append(b); });
            } else if (m.hi) {
                g = el('his', ''); A.append(g);
                choices.forEach((c) => g.append(choice('hi', `<b lang="${HI_LANG[c[0]]}">${esc(m.hi[c[0]])}</b><span>${esc(c[0])}</span>`, c[1])));
            } else choices.forEach((c) => A.append(choice(`ans${c[0][0] === '“' ? ' say' : ''}`, `<span>${langHtml(c[0])}</span>`, c[1])));
        }
        if (nav.childElementCount) A.append(nav);
        $('say').scrollTop = 0;
        const next = nav.querySelector('.nx');
        (next && (!last || fin || choices.length === 1) && !first ? next : line).focus({ preventScroll: true });
        first = false;
    }
    let first = true;
    // Answers don't light up under a mouse that was already resting there: only once it moves.
    $('story').addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) $('acts').classList.add('live'); });
    const rest = [view, $('bar'), $('nav'), $('list'), $('card'), $('hello')];
    function story(which) {
        if (!isOn(which) || !STORIES[which]) return false;
        if (!$('story').hidden) { if (id === which) return true; } else {
            was = from;
            rest.forEach((e) => { e.dataset.inert = e.inert ? '1' : ''; e.inert = true; });
        }
        id = which; now = STORIES[which];
        step1 = 'a'; bit = 0; past = []; pic = ''; ended = false; first = true;
        $('fr').replaceChildren();
        $('prop').dataset.k = '';
        $('pl2').textContent = now.at;
        $('story').setAttribute('aria-label', `${TITLE[which]}, a short true story`);
        Object.values(now.pics).forEach((f) => { new Image().src = `${HERE}s/${f}.webp`; });
        $('story').hidden = false;
        host.classList.add('story');
        alone(true);
        count('story', id);
        draw();
        return true;
    }
    function endStory() {
        if ($('story').hidden) return;
        $('story').hidden = true;
        host.classList.remove('story');
        alone(false);
        rest.forEach((e) => { e.inert = e.dataset.inert === '1'; delete e.dataset.inert; });
        shut();
    }
    $('sx').onclick = back;

    // While a story fills the screen, nothing behind it can be reached: not the dashboard's bar, not Help.
    let quieted = [];
    function alone(on) {
        quieted.forEach((e) => { e.inert = false; });
        quieted = on ? [...document.body.children].filter((e) => e !== host && !e.inert && !/^(SCRIPT|STYLE|TEMPLATE|LINK|NOSCRIPT)$/.test(e.tagName)) : [];
        quieted.forEach((e) => { e.inert = true; });
    }
    const isOpen = () => !host.classList.contains('off') && !host.inert;
    window.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !isOpen() || e.defaultPrevented || document.querySelector('dialog[open]')) return;
        if (!$('story').hidden) back();
        else if (!$('card').hidden && R.activeElement) { shut(); if (from) from.focus({ preventScroll: true }); }
    });

    // The box sits under the dashboard's bar and above its bottom tabs (phones), whatever height they are.
    function fit() {
        host.classList.toggle('calm', calm());
        const bar = document.getElementById('sc-top'), tabs = document.querySelector('.sc-tabs');
        const low = tabs && getComputedStyle(tabs).position === 'fixed' ? tabs.offsetHeight : 0;
        host.style.bottom = `${low}px`;
        const r = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
        host.style.setProperty('--bt', `${Math.round(r + (low ? 10 : 14))}px`);
    }
    window.addEventListener('resize', () => {
        if (host.classList.contains('off')) return;
        const x = mid();
        view.classList.add('jump');
        fit();
        if (at === 'home') homeView(); else look(x, H / 2, least());
        requestAnimationFrame(() => view.classList.remove('jump'));
    });

    // What the dashboard calls.
    return {
        host,
        // The map, on screen. `keep` leaves it as it was (back from a story).
        open(keep = false) {
            const hidden = host.classList.contains('off');
            fit();
            host.classList.remove('off');
            if (hidden && !keep) { view.classList.add('jump'); mode(false); shut(); wide(); requestAnimationFrame(() => requestAnimationFrame(() => view.classList.remove('jump'))); }
        },
        close() { endStory(); host.classList.add('off'); },
        top,
        // `fresh`: not opened from the map or the list, so closing it lands on its own pin.
        story(which, fresh = false) {
            const p = P.find((q) => q.meet === which);
            if ($('story').hidden && (fresh || !from)) from = p ? p.pin : null;
            return story(which);
        },
        // Out of the story and back to what opened it (a pin, a line in the list).
        shut() { if ($('story').hidden) return false; endStory(); if (was && was.isConnected) was.focus({ preventScroll: true }); else top(); return true; },
        inStory: () => !$('story').hidden,
    };
}
