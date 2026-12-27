/* DEMO ONLY (AA-133). The first script on every /demo/ page (scripts/build-demo.mjs puts it,
   and the import map that sends every Firebase import to ./fb-*.js, first in <head>).
   1. Keeps the site's "/..." links, fetches and run-time addresses inside /demo/.
   2. Answers Google's analytics and Firestore REST calls locally: nothing leaves the browser.
   3. The persona picker ("Who are you today?"), the "Viewing as" bar and the demo banner.
   Personas come from scripts/demo-seed/personas.json, inlined at build time. */
(function () {
    var me = document.currentScript;
    var ROOT = new URL('..', me.src);          // https://…/demo/
    var P = ROOT.pathname;                      // /demo/
    var PERSONAS = __PERSONAS__;
    window.__AA_MOCKUP__ = true;

    // ---- 1. addresses ----
    function fix(u) {
        var url;
        try { url = new URL(u, location.href); } catch (e) { return u; }
        if (url.origin !== location.origin || P === '/' || url.pathname.indexOf(P) === 0) return u;
        url.pathname = P + url.pathname.replace(/^\//, '');
        return url.href;
    }
    window.__aaFix = fix;
    var rootAbs = function (v) { return typeof v === 'string' && v.charAt(0) === '/' && v.charAt(1) !== '/'; };

    // ---- 2. nothing leaves the browser ----
    var BLOCK = /googleapis\.com|apis\.google\.com|classroom\.google\.com|googletagmanager\.com|google-analytics\.com|identitytoolkit|securetoken|firebaseio\.com|firebaseapp\.com|gstatic\.com\/(?!firebasejs)/;
    window.__aaBlocked = function (u) { return BLOCK.test(String(u)); };
    var f0 = window.fetch;
    window.fetch = function (u, o) {
        var s = typeof u === 'string' ? u : (u && u.url) || String(u);
        if (BLOCK.test(s)) return Promise.resolve(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }));
        if (typeof u === 'string' || u instanceof URL) return f0.call(this, fix(String(u)), o);
        return f0.apply(this, arguments);
    };
    var xo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u) { var a = [].slice.call(arguments); a[1] = BLOCK.test(String(u)) ? 'data:application/json,{}' : fix(String(u)); return xo.apply(this, a); };
    if (navigator.sendBeacon) { var sb = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = function (u, d) { return BLOCK.test(String(u)) ? true : sb(fix(String(u)), d); }; }

    // Scripts, images and frames given an address from code: fixed (or dropped, for Google's
    // analytics) before the browser asks for it.
    [['HTMLScriptElement', 'src'], ['HTMLImageElement', 'src'], ['HTMLLinkElement', 'href'], ['HTMLIFrameElement', 'src'], ['HTMLSourceElement', 'src'], ['HTMLMediaElement', 'src'], ['HTMLAnchorElement', 'href']].forEach(function (pair) {
        var C = window[pair[0]]; if (!C) return;
        var d = Object.getOwnPropertyDescriptor(C.prototype, pair[1]); if (!d || !d.set) return;
        Object.defineProperty(C.prototype, pair[1], { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) {
            if (pair[0] !== 'HTMLAnchorElement' && BLOCK.test(String(v))) return;
            d.set.call(this, rootAbs(v) ? fix(v) : v);
        } });
    });
    var sa = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (n, v) {
        if ((n === 'src' || n === 'href') && this.tagName !== 'A' && BLOCK.test(String(v))) return;
        if ((n === 'src' || n === 'href' || n === 'action' || n === 'poster') && rootAbs(v)) v = fix(v);
        return sa.call(this, n, v);
    };
    if (P !== '/') {
        var rw = function (h) { return typeof h === 'string' ? h.replace(/(\s(?:src|href|poster|action)=["'])\/(?!\/)/g, '$1' + P).replace(/url\((['"]?)\/(?!\/)/g, 'url($1' + P) : h; };
        var ih = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
        Object.defineProperty(Element.prototype, 'innerHTML', { configurable: true, get: ih.get, set: function (v) { ih.set.call(this, rw(v)); } });
        var oh = Object.getOwnPropertyDescriptor(Element.prototype, 'outerHTML');
        if (oh && oh.set) Object.defineProperty(Element.prototype, 'outerHTML', { configurable: true, get: oh.get, set: function (v) { oh.set.call(this, rw(v)); } });
        var iah = Element.prototype.insertAdjacentHTML;
        Element.prototype.insertAdjacentHTML = function (pos, h) { return iah.call(this, pos, rw(h)); };
    }
    // Links, images and styles the pages build at run time.
    var ATTRS = ['src', 'href', 'poster', 'action', 'data-href'];
    function fixEl(el) {
        if (!el.getAttribute) return;
        roomEl(el);
        for (var i = 0; i < ATTRS.length; i++) {
            var v = el.getAttribute(ATTRS[i]);
            if (rootAbs(v)) { var n = fix(v); if (n !== v) sa.call(el, ATTRS[i], n); }
        }
        // Quoted or not, a path that already has the demo's folder stays: adding it again would never end.
        var st = el.getAttribute('style');
        if (st && P !== '/' && /url\((['"]?)\/(?!\/)/.test(st)) {
            var to = st.replace(/url\((['"]?)(\/(?!\/)[^'")]*)/g, function (all, q, path) { return 'url(' + q + (path.indexOf(P) === 0 ? path : P + path.slice(1)); });
            if (to !== st) sa.call(el, 'style', to);
        }
    }
    // The build made room for the "Viewing as" bar in the pages; this does the same for shared
    // stylesheets as they load, and for styles a script writes (its own <style>, or style="…").
    // Once each: --aa-bar marks it.
    /*__ROOM__*/
    var NEEDS = /\dvh\b|position:\s*(?:fixed|sticky)/;
    function roomEl(el) {
        var css = el.tagName === 'STYLE', v = css ? el.textContent : el.getAttribute('style');
        if (!v || el.id === 'aa-bar' || el.id === 'aa-pp-css' || v.indexOf('--aa-bar') >= 0 || !NEEDS.test(v)) return;
        if (css) el.textContent = makeRoomCss(v); else sa.call(el, 'style', makeRoom(v));
    }
    function roomRules(sheet) {
        for (var i = 0; i < sheet.cssRules.length; i++) {
            var r = sheet.cssRules[i], t = r.cssText;
            if (!r.selectorText) { if (r.cssRules && !/^@(?:-webkit-)?keyframes/.test(t)) roomRules(r); continue; }
            if (t.indexOf('--aa-') >= 0 || !/\dvh\b|position:\s*(?:fixed|sticky)|overflow/.test(t)) continue;
            var n = makeRoomCss(t);
            if (n !== t) { sheet.deleteRule(i); sheet.insertRule(n, i); }
        }
    }
    document.addEventListener('load', function (e) {
        if (e.target.tagName !== 'LINK' || !e.target.sheet) return;
        try { roomRules(e.target.sheet); } catch (x) { /* another host's stylesheet: can't be read */ }
    }, true);
    function sweep(root) { fixEl(root); if (root.querySelectorAll) { var all = root.querySelectorAll('[src],[href],[poster],[action],[style],[data-href],style'); for (var i = 0; i < all.length; i++) fixEl(all[i]); } }
    new MutationObserver(function (ms) {
        ms.forEach(function (m) { if (m.type === 'attributes') fixEl(m.target); else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) sweep(n); }); });
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ATTRS.concat(['style']) });
    // location.href = '/...' and other scripted page changes (Chromium's Navigation API).
    if (window.navigation && navigation.addEventListener) {
        navigation.addEventListener('navigate', function (e) {
            if (e.hashChange || (e.destination && e.destination.sameDocument) || !e.cancelable || e.downloadRequest) return;
            var to = e.destination.url, n = fix(to);
            if (n !== to) { e.preventDefault(); location.assign(n); }
        });
    }
    // Clicks on links that slipped past the observer.
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href]');
        if (a) { var h = a.getAttribute('href'); if (rootAbs(h)) sa.call(a, 'href', fix(h)); }
    }, true);

    // ---- 3. personas ----
    var PKEY = 'aa_mockup_persona';
    var find = function (id) { return PERSONAS.filter(function (p) { return p.id === id; })[0] || null; };
    function cur() { try { return find(localStorage.getItem(PKEY)); } catch (e) { return null; } }
    // Every start is a clean slate: the site's own keys (aa_/ag_/ag-/mc_, which include the
    // demo's data and accounts) and this tab's session storage, then a reload as that person.
    // A family's own choices on /privacy.html (ag_no_counts, ag_no_activity) belong to the real
    // site and share this storage: they stay (AA-192).
    function startPersona(p, hash) {
        try {
            Object.keys(localStorage).forEach(function (k) { if (/^(aa_|ag_(?!no_(?:counts|activity)$)|ag-|mc_)/.test(k)) localStorage.removeItem(k); });
            sessionStorage.clear();
            localStorage.setItem('aa_mockup_user_v1', p.user ? JSON.stringify(p.user) : 'out');
            if (p.user && p.user.provider === 'google.com') localStorage.setItem('aa_mockup_google', p.user.email);
            Object.keys(p.flags || {}).forEach(function (k) { localStorage.setItem(k, p.flags[k]); });
            localStorage.setItem(PKEY, p.id);
        } catch (e) { /* storage blocked: the demo can't keep a person */ }
        // The page being left keeps running until the reload lands; without this its
        // anonymous sign-in or a db save could overwrite the new person (seen live).
        var noop = function () {};
        try { Storage.prototype.setItem = noop; Storage.prototype.removeItem = noop; Storage.prototype.clear = noop; } catch (e) { /* ignore */ }
        var to = ROOT.href + (hash || '#home');
        if (location.href.split('#')[0] === to.split('#')[0]) { location.hash = hash || '#home'; location.reload(); } else location.assign(to);
    }
    window.__aaStartPersona = function (id) { var p = find(id); if (p) startPersona(p); };
    // Insider → Ops → Demo opens /demo/?persona=<id>.
    var asked = new URLSearchParams(location.search).get('persona');
    if (asked && find(asked)) { startPersona(find(asked)); return; }

    var CSS = '#aa-pp{position:fixed;inset:0;z-index:2147483001;background:rgba(10,18,24,.62);display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.5 "Atkinson Hyperlegible Next",Verdana,sans-serif;color:#17272C}'
        + '#aa-pp .aa-bx{background:#FBF6EE;border-radius:20px;max-width:980px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:24px;box-shadow:0 30px 80px rgba(0,0,0,.45)}'
        + '#aa-pp h2{font:700 26px/1.15 Gelasio,Georgia,serif;margin:0 0 4px}#aa-pp .aa-sub{color:#4A5A60;margin:0 0 16px}'
        + '#aa-pp h3{font-size:13px;font-weight:700;line-height:1;letter-spacing:.06em;color:#245E6C;margin:18px 0 8px;text-transform:uppercase}'
        + '#aa-pp .aa-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;list-style:none;margin:0;padding:0}'
        + '#aa-pp .aa-p{background:#fff;border:2px solid #EADFCB;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:6px}'
        + '#aa-pp .aa-p.aa-on{border-color:#357889}#aa-pp .aa-p b{font-size:16px}#aa-pp .aa-p span{color:#4A5A60;font-size:14px}'
        + '#aa-pp .aa-p button{margin-top:auto;align-self:flex-start;border:0;border-radius:999px;background:#B83D12;color:#fff;font-weight:700;font-size:14px;font-family:inherit;padding:9px 16px;cursor:pointer;min-height:40px}'
        + '#aa-pp .aa-p.aa-t button{background:#2D6473}'
        + '#aa-pp button:focus-visible{outline:3px solid #17272C;outline-offset:2px}'
        + '#aa-pp .aa-diff{margin-top:18px;background:#fff;border-radius:14px;padding:14px 16px;font-size:14px}#aa-pp .aa-diff ul{margin:6px 0 0;padding-left:18px}'
        + '#aa-pp .aa-x{float:right;border:0;background:#EADFCB;color:#17272C;border-radius:999px;width:44px;height:44px;font-size:22px;cursor:pointer}'
        // The page makes room for the bar: --aa-bar is the bar's height (0 with no bar).
        // scripts/demo/room.mjs takes it off every vh and every fixed box; this takes
        // it off the end of the page, and off where a focused or scrolled-to control may stop.
        + 'html{box-sizing:border-box!important;padding-bottom:var(--aa-bar,0px)!important;scroll-padding-bottom:var(--aa-bar,0px)!important}html,body{--aa-dock:var(--aa-bar,0px)!important}'
        + '@media print{#aa-bar,#aa-pp{display:none!important}html{--aa-bar:0px!important}}';
    // The bar lives in a shadow root, so no lesson's styles reach it (Start It's .r did, AA-179).
    var BAR_CSS = ':host{all:initial}*{box-sizing:border-box}'
        + '.bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;background:#FFF7E8;color:#3B2A12;border-top:1px solid #EAD6AE;padding:4px 12px;font:13px/1.3 "Atkinson Hyperlegible Next",Verdana,sans-serif;box-shadow:0 -4px 14px rgba(0,0,0,.18)}'
        + '.w{flex:1 1 0;min-width:0;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 12px}.w b{font-size:13px}'
        + '.aa-banner{margin:0;font-size:12px;color:#5C4421}'
        + '.btns{display:flex;align-items:center;gap:6px}'
        + 'button{border:0;border-radius:999px;background:#3B2A12;color:#FFF7E8;font:700 12px/1.2 "Atkinson Hyperlegible Next",Verdana,sans-serif;padding:6px 12px;cursor:pointer;min-height:34px;min-width:34px;white-space:nowrap}'
        + 'button.l{background:transparent;color:#3B2A12;text-decoration:underline;padding:6px}'
        + 'button:focus-visible{outline:3px solid #17272C;outline-offset:-1px}'
        + '.tip{flex:1 0 100%;margin:0 0 4px;max-height:30vh;overflow:auto;display:none}.open .tip{display:block}'
        // Minimized, a long name stays on one line (it wrapped on a phone, a line taller): it shows in full when open.
        + '.min .w b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
        + '.min{padding-block:0}.min .tip,.min [data-a="tip"],.min [data-a="switch"],.min [data-a="reset"]{display:none}'
        + '@media (max-width:640px){.bar:not(.min) .w{flex-basis:100%}.bar:not(.min) .btns{flex:1;justify-content:space-between}}';
    function addCss() { if (!document.getElementById('aa-pp-css')) { var st = document.createElement('style'); st.id = 'aa-pp-css'; st.textContent = CSS; document.head.appendChild(st); } }
    function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; }
    var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var opener = null;
    // While the picker is up, the page underneath is inert (and its own focus traps stand down).
    var inerted = [];
    function inertPage(n) { [].concat([].slice.call(document.body.children), document.getElementById('aa-bar') || []).forEach( function (c) { if (c !== n && !c.inert) { c.inert = true; inerted.push(c); } }); }
    function closePicker(n) { n.remove(); inerted.forEach(function (c) { c.inert = false; }); inerted = []; if (opener && opener.focus) opener.focus(); }
    function openPicker() {
        if (document.getElementById('aa-pp')) return;
        addCss();
        opener = document.activeElement;
        if (opener && opener.shadowRoot) opener = opener.shadowRoot.activeElement || opener;
        var c = cur(), groups = ['Teachers', 'Students'];
        // aa- on every class: a lesson's own .t or .p must not reach in (Start It's .t hid the teachers).
        var html = '<div id="aa-pp" role="dialog" aria-modal="true" aria-labelledby="aa-pp-h"><div class="aa-bx">'
            + (c ? '<button class="aa-x" type="button" aria-label="Close">\u00d7</button>' : '')
            + '<h2 id="aa-pp-h">Who are you today?</h2><p class="aa-sub">Pick a person to see Allgood Academy the way they do. Each start resets the sample data, so you can try anything and start over. Nothing here is saved online.</p>'
            + groups.map(function (g) {
                return '<h3 id="aa-pp-' + g + '">' + g + '</h3><ul class="aa-grid" aria-labelledby="aa-pp-' + g + '">' + PERSONAS.filter(function (p) { return p.g === g; }).map(function (p) {
                    var on = c && c.id === p.id;
                    return '<li class="aa-p' + (g === 'Teachers' ? ' aa-t' : '') + (on ? ' aa-on' : '') + '"><b>' + esc(p.name) + '</b><span>' + esc(p.who) + '</span><button type="button" data-pp="' + esc(p.id) + '" aria-label="' + (on ? 'Start over as ' : 'Start as ') + esc(p.name) + '">' + (on ? 'Start over as this person' : 'Start as this person') + '</button></li>';
                }).join('') + '</ul>';
            }).join('')
            + '<div class="aa-diff"><b>Free vs. Pro (Mr. Bell vs. Ms. Rivera)</b><ul><li>Free: one class, up to 30 students shown. \u201c+ New class\u201d opens the Pro panel.</li><li>Pro: as many classes as you need, switched from the class pill; every student shown; the Pro teacher guides included; a Pro badge next to the class code.</li><li>Everything students see, and every report, is the same on both.</li></ul></div>'
            + '</div></div>';
        var n = el(html); document.body.appendChild(n);
        inertPage(n);
        n.addEventListener('click', function (e) {
            var b = e.target.closest('[data-pp]'); if (b) { startPersona(find(b.getAttribute('data-pp'))); return; }
            if (e.target.closest('.aa-x') || (e.target === n && cur())) closePicker(n);
        });
        // A modal: Tab stays inside it; Escape closes it once a person is chosen.
        n.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && cur()) { closePicker(n); return; }
            if (e.key !== 'Tab') return;
            var f = n.querySelectorAll('button'); if (!f.length) return;
            var first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });
        var f = n.querySelector('button'); if (f) f.focus();
        // The page underneath may move focus to its own welcome card after this opens: while
        // the picker is up, focus stays in it.
        var keep = function (e) { if (!document.body.contains(n)) { document.removeEventListener('focusin', keep, true); return; } if (!n.contains(e.target)) { var b1 = n.querySelector('button'); if (b1) b1.focus(); } };
        document.addEventListener('focusin', keep, true);
    }
    window.__aaOpenPicker = openPicker;
    function bar() {
        try { if (window.parent !== window && window.parent.__AA_MOCKUP__) return; } catch (e) { /* cross-origin parent */ }
        if (document.getElementById('aa-bar')) return;
        addCss();
        var c = cur();
        if (!c) { try { if (localStorage.getItem('aa_mockup_nopicker') === '1') return; } catch (e) { /* blocked */ } openPicker(); return; }
        var host = document.createElement('div');
        host.id = 'aa-bar'; host.setAttribute('role', 'region'); host.setAttribute('aria-label', 'Demo person');
        // Inline and !important: a page's own "div" or "body > *" rules can't move or restyle it.
        var pin = { all: 'initial', position: 'fixed', left: '0', right: '0', bottom: '0', 'z-index': '2147483000' };
        Object.keys(pin).forEach(function (k) { host.style.setProperty(k, pin[k], 'important'); });
        var root = host.attachShadow({ mode: 'open' });
        root.innerHTML = '<style>' + BAR_CSS + '</style><div class="bar"><div class="w"><b>Viewing as: ' + esc(c.name) + '</b><p class="aa-banner">Demo with sample students. Nothing here is real or saved.</p></div><div class="btns">'
            + '<button type="button" class="l" data-a="tip" aria-expanded="false" aria-controls="aa-tip">What to try</button><button type="button" data-a="switch">Switch person</button><button type="button" data-a="reset">Reset</button><button type="button" class="l" data-a="min" aria-label="Make smaller" aria-expanded="true">\u2013</button></div>'
            + '<p class="tip" id="aa-tip">' + esc(c.tip) + '</p></div>';
        var b = root.querySelector('.bar');
        var setMin = function (m) { b.classList.toggle('min', m); var mb = b.querySelector('[data-a="min"]'); mb.setAttribute('aria-expanded', String(!m)); mb.setAttribute('aria-label', m ? 'Show the demo controls' : 'Make smaller'); mb.textContent = m ? '+' : '\u2013'; };
        try { if (sessionStorage.getItem('aa_bar_min') === '1') setMin(true); } catch (e) { /* blocked */ }
        b.addEventListener('click', function (e) {
            var a = e.target.closest('[data-a]'); if (!a) return;
            var act = a.getAttribute('data-a');
            if (act === 'switch') openPicker();
            if (act === 'reset') startPersona(c);
            if (act === 'tip') { var o = b.classList.toggle('open'); a.setAttribute('aria-expanded', String(o)); }
            if (act === 'min') { var m = !b.classList.contains('min'); setMin(m); try { sessionStorage.setItem('aa_bar_min', m ? '1' : '0'); } catch (e2) { /* blocked */ } }
            room();
        });
        // Scripts that measure the window measure what the bar leaves of it.
        var tall = 0;
        [[window, 'innerHeight'], [window.VisualViewport && VisualViewport.prototype, 'height']].forEach(function (x) {
            var d = x[0] && Object.getOwnPropertyDescriptor(x[0], x[1]); if (!d || !d.get) return;
            Object.defineProperty(x[0], x[1], { configurable: true, enumerable: d.enumerable, set: d.set, get: function () { return d.get.call(this) - tall; } });
        });
        function room() {
            var h = Math.ceil(b.getBoundingClientRect().height);
            if (h === tall) return;
            tall = h;
            document.documentElement.style.setProperty('--aa-bar', h + 'px');
            window.dispatchEvent(new Event('resize'));
        }
        // Beside <body>, not in it: pages lay out, empty and inert their body's children.
        document.documentElement.appendChild(host);
        room();
        if (window.ResizeObserver) new ResizeObserver(room).observe(b);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar); else bar();
})();
