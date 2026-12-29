// THE VIEW FROM SPACE (AA-300), and the flight down to the world. The dashboard (showcase.js) loads this
// file only when it is needed: the once-per-device opening, or a press of "See it from space" / "Space".
// Who gets the opening is decided there (spaceDue), not here.
//
//   const S = await mount({ toWorld, toHome });
//     toWorld()   opens the map underneath and resolves with { host, top } once it is drawn
//     toHome()    shows Home underneath, and puts focus on it once called with (true)
//   S.show(fromPage)   fromPage: fade in from the page (a button was pressed); otherwise it is just there
//   S.hide()           gone at once, no flight (Back was pressed)
//
// Reduced motion: no flight, no fades. It opens, and it closes.
const BODY = `<section id="space" aria-label="Allgood Academy, seen from space" hidden>
 <div id="sp-pl"><i></i></div>
 <button id="sp-dot" type="button"><span>Jodi’s Schoolhouse</span></button>
 <div id="sp-sayhi"><img src="" alt="Allgood Academy"><h1 id="sp-t" tabindex="-1">Where to today?</h1><p>There’s a whole world down there, and people worth meeting.</p><div><button class="a" type="button" id="sp-fly">Fly down to the world</button><button type="button" id="sp-dash">Go to my dashboard</button></div></div>
</section><div class="sp-cl" id="sp-c1"></div><div class="sp-cl" id="sp-c2"></div><div id="sp-wh"></div>`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const anim = (e, frames, o) => e.animate(frames, { fill: 'forwards', ...o });
const picture = (src) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = src; });

export async function mount({ toWorld, toHome }) {
    const site = new URL('..', import.meta.url).href;
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('./space.css', import.meta.url).href;
    await Promise.all([
        new Promise((ok, no) => { css.onload = ok; css.onerror = () => { css.remove(); no(new Error('space.css did not load')); }; document.head.append(css); }),
        picture(`${site}assets/dashboard/orbit.jpg`),
    ]);
    const wrap = document.createElement('div');
    wrap.id = 'space-wrap';
    wrap.innerHTML = BODY;
    wrap.querySelector('img').src = `${site}assets/brand/allgood-lightbulb.svg`;
    document.body.append(wrap);
    const $ = (id) => document.getElementById(id);
    const sp = $('space'), planet = $('sp-pl'), white = $('sp-wh'), c1 = $('sp-c1'), c2 = $('sp-c2');
    const calm = () => !!window.AG_REDUCED_MOTION;
    let busy = false, turn = 0;

    // Nothing behind it can be reached while it is up.
    let quieted = [];
    function alone(on) {
        quieted.forEach((e) => { e.inert = false; });
        quieted = [];
        if (on) quieted = [...document.body.children].filter((e) => e !== wrap && !e.inert && !/^(SCRIPT|STYLE|TEMPLATE|LINK|NOSCRIPT)$/.test(e.tagName));
        quieted.forEach((e) => { e.inert = true; });
        document.documentElement.classList.toggle('ag-space', on);
    }
    const clear = (...els) => els.forEach((e) => e.getAnimations().forEach((a) => a.cancel()));
    function hide() {
        turn++;
        busy = false;
        sp.hidden = true;
        sp.classList.remove('go');
        clear(sp, planet, c1, c2, white);
        alone(false);
    }

    async function land(world) {
        if (busy) return;
        busy = true;
        const mine = ++turn;
        const gone = () => mine !== turn;   // hide() or another move took over
        sp.classList.add('go');
        if (!world) {
            toHome();
            if (!calm()) { await anim(sp, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).finished.catch(() => {}); if (gone()) return; }
            hide();
            toHome(true);
            return;
        }
        // The map loads during the flight; if it is slower than the flight, the clouds wait for it.
        const opening = Promise.resolve(toWorld()).catch(() => null);
        if (!calm()) {
            anim(planet, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)', offset: 0.35 }, { transform: 'scale(9)' }], { duration: 2700, easing: 'cubic-bezier(.55,.05,.7,.4)' });
            anim(c1, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 0.85, offset: 0.6 }, { opacity: 0, transform: 'scale(3)' }], { duration: 1700, delay: 900, easing: 'ease-in' });
            anim(c2, [{ opacity: 0, transform: 'scale(.5) rotate(160deg)' }, { opacity: 0.95, offset: 0.6 }, { opacity: 0, transform: 'scale(3) rotate(160deg)' }], { duration: 1600, delay: 1500, easing: 'ease-in' });
            anim(white, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 1950 });
            await wait(2720);
        }
        const W = await opening;
        if (gone()) return;
        if (!W) { hide(); toHome(); toHome(true); return; }   // the map could not load: Home, as it was
        if (!calm()) {
            sp.hidden = true;
            const down = anim(W.host, [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 1500, easing: 'cubic-bezier(.2,.7,.2,1)' });
            await anim(white, [{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-out' }).finished.catch(() => {});
            down.cancel();
            if (gone()) return;
        }
        hide();
        W.top();
    }

    async function show(fromPage) {
        if (busy || !sp.hidden) return;
        busy = true;
        const mine = ++turn;
        const still = calm() || !fromPage;
        if (!still) { await anim(white, [{ opacity: 0 }, { opacity: 1 }], { duration: 450 }).finished.catch(() => {}); if (mine !== turn) return; }
        sp.classList.remove('go');
        sp.hidden = false;
        alone(true);
        if (!still) {
            anim(planet, [{ transform: 'scale(4)' }, { transform: 'scale(1)' }], { duration: 1600, easing: 'cubic-bezier(.1,.7,.2,1)' });
            await anim(white, [{ opacity: 1 }, { opacity: 0 }], { duration: 900 }).finished.catch(() => {});
            await wait(700);
            if (mine !== turn) return;
            clear(white, planet);
        }
        $(fromPage ? 'sp-fly' : 'sp-t').focus({ preventScroll: true });
        busy = false;
    }
    $('sp-fly').onclick = $('sp-dot').onclick = () => land(true);
    $('sp-dash').onclick = () => land(false);
    sp.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); land(false); } });
    return { show, hide, isOpen: () => !sp.hidden || busy };
}
