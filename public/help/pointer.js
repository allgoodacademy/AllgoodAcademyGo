/* THE POINTER (AA-132, NS1): one engine that points at a real button and says what to do,
 * right beside it. Used by the teacher's Next step card (/dashboard/nextstep.js) through
 * window.AgHelp.point(); built so the ? Help "Show me" tours can move onto it later.
 *
 *   point(steps, { onMark, onEnd })   steps: [{ sel, say, mark? }]
 *     sel   a selector, or a list tried in order: the first that is on screen and can be pressed
 *     say   what the bubble says (HTML we wrote: never anything a person typed)
 *     mark  a name handed to onMark(mark) when this step's button is pressed
 *   stop()      ends it (onEnd('stop'))
 *   active()    is one running?
 *
 * RULES THIS FILE KEEPS
 *   - It rings the target and puts the bubble right beside it: below if there's room, else
 *     above, with an arrow at the target's centre, clamped inside the viewport, or inside the
 *     open dialog when the target is in one (the Assign sheet). It never covers its target.
 *   - The page dims behind the ring, but not inside a dialog (that has its own backdrop).
 *   - It never presses anything. It moves on when the person presses the ringed button: one
 *     sub-step per click, and it jumps ahead when they got further on their own.
 *   - It never points at something that isn't there: with no target on screen, the bubble
 *     says "Close what's open to get back to your dashboard." under the top bar.
 *   - Keyboard and screen readers: the bubble's words are a polite live region, × is a real
 *     button (44 px), Esc stops it, and focus is never trapped.
 */
const MISSING = 'Close what\u2019s open to get back to your dashboard.';
const GAP = 14;          // target edge to bubble edge (the arrow sits in it)
const EDGE = 12;         // bubble to viewport / dialog edge

const P = { run: 0, on: false, steps: null, i: 0, ring: null, pop: null, words: null, timer: 0, busy: false, opts: {}, shown: null, lastHtml: '' };

// The open modal dialog on top, if any (what's under it can't be pressed).
function topModal() {
    const open = [...document.querySelectorAll('dialog[open]')].filter((d) => { try { return d.matches(':modal'); } catch (e) { return true; } });
    if (!open.length) return null;
    const a = document.activeElement;
    return open.find((d) => d.contains(a)) || open[open.length - 1];
}
function shown(el) {
    if (!el || !el.getClientRects().length) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    if (getComputedStyle(el).visibility === 'hidden' || el.closest('[hidden], [inert]')) return false;
    // Under an open modal dialog it can't be pressed, so it isn't "there".
    const m = topModal();
    return !m || m.contains(el);
}
function find(sel) {
    for (const one of [].concat(sel || [])) {
        let all = [];
        try { all = [...document.querySelectorAll(one)]; } catch (e) { /* bad selector */ }
        const el = all.find(shown);
        if (el) return el;
    }
    return null;
}

// Where we are: the current step's button, or (the person went ahead on their own) the furthest
// later step whose button is on screen. Never back.
function target() {
    const here = find(P.steps[P.i].sel);
    if (here) return here;
    for (let j = P.steps.length - 1; j > P.i; j--) {
        const el = find(P.steps[j].sel);
        if (el) { P.i = j; return el; }
    }
    return null;
}

export function active() { return P.on; }

export function point(steps, opts = {}) {
    stop('replaced');
    if (!steps || !steps.length) return;
    P.run += 1;   // a press still settling from an earlier pointer must not move this one
    Object.assign(P, { on: true, steps, i: 0, opts, busy: false, shown: null, lastHtml: '' });
    P.ring = document.createElement('div');
    P.ring.className = 'agp-ring';
    P.ring.setAttribute('aria-hidden', 'true');
    P.pop = document.createElement('div');
    P.pop.className = 'agp-pop';
    P.pop.setAttribute('role', 'group');
    P.pop.setAttribute('aria-label', 'Show me');
    P.pop.innerHTML = '<div class="agp-words" aria-live="polite"></div><button type="button" class="agp-x" aria-label="Stop showing me">\u00d7</button><span class="agp-arrow" aria-hidden="true"></span>';
    P.words = P.pop.querySelector('.agp-words');
    P.pop.querySelector('.agp-x').addEventListener('click', () => stop('stop'));
    draw();
    P.timer = setInterval(draw, 250);
}

export function stop(how = 'stop') {
    if (!P.on) return;
    clearInterval(P.timer);
    const hadFocus = P.pop && P.pop.contains(document.activeElement);
    if (P.ring) P.ring.remove();
    if (P.pop) P.pop.remove();
    const end = P.opts.onEnd;
    Object.assign(P, { on: false, steps: null, ring: null, pop: null, words: null, shown: null });
    if (hadFocus) { const m = document.getElementById('sc-main'); if (m) m.focus({ preventScroll: true }); }
    if (end) { try { end(how); } catch (e) { /* the caller's problem, not the page's */ } }
}

// The box everything is clamped to, in viewport coordinates: the viewport, or the dialog.
function bounds(host) {
    const vp = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    if (host === document.body) return vp;
    const r = host.getBoundingClientRect();
    return { left: Math.max(vp.left, r.left), top: Math.max(vp.top, r.top), right: Math.min(vp.right, r.right), bottom: Math.min(vp.bottom, r.bottom) };
}
// Viewport coordinates -> the host's own (a dialog's absolutely placed children scroll with it).
function origin(host) {
    if (host === document.body) return { x: 0, y: 0 };
    const r = host.getBoundingClientRect();
    return { x: r.left + host.clientLeft - host.scrollLeft, y: r.top + host.clientTop - host.scrollTop };
}

function draw() {
    if (!P.on) return;
    const el = target();
    const st = P.steps[P.i];
    const host = (el && el.closest('dialog[open]')) || topModal() || document.body;
    if (P.pop.parentNode !== host || P.ring.parentNode !== host) {
        const had = P.pop.contains(document.activeElement);
        host.append(P.ring, P.pop);
        if (had) P.pop.querySelector('.agp-x').focus();
    }
    P.pop.classList.toggle('in-dlg', host !== document.body);
    P.ring.classList.toggle('in-dlg', host !== document.body);
    const n = P.steps.length > 1 && el ? `<span class="agp-k">${P.i + 1} of ${P.steps.length}</span>` : '';
    const html = n + (el ? st.say : MISSING);
    if (html !== P.lastHtml) { P.words.innerHTML = html; P.lastHtml = html; }

    // A new button to press: keyboard users get there with one Tab-free hop.
    if (el && el !== P.shown) {
        const prev = P.shown;
        P.shown = el;
        const a = document.activeElement;
        if (!a || a === document.body || a === prev || (a.matches && a.matches('[data-ns="go"]')) || P.pop.contains(a)) {
            try { el.focus({ preventScroll: true }); } catch (e) { /* not focusable */ }
        }
    }
    if (!el) P.shown = null;

    const B = bounds(host);
    const o = origin(host);
    const pw = Math.min(300, B.right - B.left - 2 * EDGE);
    P.pop.style.width = pw + 'px';
    if (!el) {
        P.ring.hidden = true;
        const bar = host === document.body && document.getElementById('sc-top');
        const top = bar ? Math.max(0, bar.getBoundingClientRect().bottom) + 12 : B.top + EDGE;
        P.pop.classList.remove('b', 'a');
        Object.assign(P.pop.style, { left: (B.left + (B.right - B.left - pw) / 2 - o.x) + 'px', top: (top - o.y) + 'px' });
        return;
    }
    let r = el.getBoundingClientRect();
    if (r.top < B.top || r.bottom > B.bottom) { el.scrollIntoView({ block: 'center' }); r = el.getBoundingClientRect(); }
    P.ring.hidden = false;
    Object.assign(P.ring.style, { left: (r.left - 6 - o.x) + 'px', top: (r.top - 6 - o.y) + 'px', width: (r.width + 12) + 'px', height: (r.height + 12) + 'px' });
    const ph = P.pop.offsetHeight || 90;
    const roomBelow = B.bottom - r.bottom - GAP - EDGE;
    const roomAbove = r.top - B.top - GAP - EDGE;
    const below = ph <= roomBelow || (ph > roomAbove && roomBelow >= roomAbove);
    let top = below ? r.bottom + GAP : r.top - GAP - ph;
    top = Math.max(B.top + EDGE, Math.min(B.bottom - EDGE - ph, top));
    const left = Math.max(B.left + EDGE, Math.min(B.right - EDGE - pw, r.left + r.width / 2 - pw / 2));
    P.pop.classList.toggle('b', below);
    P.pop.classList.toggle('a', !below);
    Object.assign(P.pop.style, { left: (left - o.x) + 'px', top: (top - o.y) + 'px' });
    P.pop.querySelector('.agp-arrow').style.left = Math.max(18, Math.min(pw - 18, r.left + r.width / 2 - left)) + 'px';
}

// Pressing the ringed button moves the pointer on: exactly one sub-step per press (a second
// click before the page catches up is not another step).
document.addEventListener('click', (e) => {
    if (!P.on || P.busy || (P.pop && P.pop.contains(e.target))) return;
    const st = P.steps[P.i];
    const el = find(st.sel);
    if (!el || !el.contains(e.target)) return;
    if (st.mark && P.opts.onMark) { try { P.opts.onMark(st.mark); } catch (err) { /* never break the click */ } }
    const at = P.i, run = P.run;
    P.busy = true;
    setTimeout(() => {
        if (!P.on || P.run !== run) return;
        P.busy = false;
        P.i = Math.max(P.i, at + 1);
        if (P.i >= P.steps.length) stop('done'); else draw();
    }, 150);
}, true);
window.addEventListener('keydown', (e) => {
    // A dialog's Esc is the dialog's; otherwise Esc stops the pointer.
    if (e.key === 'Escape' && P.on && !topModal()) stop('stop');
});
window.addEventListener('resize', () => { if (P.on) draw(); });
document.addEventListener('scroll', () => { if (P.on) draw(); }, true);
