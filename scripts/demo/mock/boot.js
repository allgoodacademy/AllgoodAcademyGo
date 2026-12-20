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
        for (var i = 0; i < ATTRS.length; i++) {
            var v = el.getAttribute(ATTRS[i]);
            if (rootAbs(v)) { var n = fix(v); if (n !== v) sa.call(el, ATTRS[i], n); }
        }
        var st = el.getAttribute('style');
        if (st && /url\((['"]?)\/(?!\/)/.test(st) && P !== '/' && st.indexOf('url(' + P) < 0) sa.call(el, 'style', st.replace(/url\((['"]?)\/(?!\/)/g, 'url($1' + P));
    }
    function sweep(root) { fixEl(root); if (root.querySelectorAll) { var all = root.querySelectorAll('[src],[href],[poster],[action],[style],[data-href]'); for (var i = 0; i < all.length; i++) fixEl(all[i]); } }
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
    function startPersona(p, hash) {
        try {
            Object.keys(localStorage).forEach(function (k) { if (/^(aa_|ag_|ag-|mc_)/.test(k)) localStorage.removeItem(k); });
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
        + '#aa-pp .bx{background:#FBF6EE;border-radius:20px;max-width:980px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:24px;box-shadow:0 30px 80px rgba(0,0,0,.45)}'
        + '#aa-pp h2{font:700 26px/1.15 Gelasio,Georgia,serif;margin:0 0 4px}#aa-pp .sub{color:#4A5A60;margin:0 0 16px}'
        + '#aa-pp h3{font-size:13px;font-weight:700;line-height:1;letter-spacing:.06em;color:#245E6C;margin:18px 0 8px;text-transform:uppercase}'
        + '#aa-pp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;list-style:none;margin:0;padding:0}'
        + '#aa-pp .p{background:#fff;border:2px solid #EADFCB;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:6px}'
        + '#aa-pp .p.on{border-color:#357889}#aa-pp .p b{font-size:16px}#aa-pp .p span{color:#4A5A60;font-size:14px}'
        + '#aa-pp .p button{margin-top:auto;align-self:flex-start;border:0;border-radius:999px;background:#B83D12;color:#fff;font-weight:700;font-size:14px;font-family:inherit;padding:9px 16px;cursor:pointer;min-height:40px}'
        + '#aa-pp .p.t button{background:#2D6473}'
        + '#aa-pp button:focus-visible,#aa-bar button:focus-visible{outline:3px solid #17272C;outline-offset:2px}'
        + '#aa-pp .diff{margin-top:18px;background:#fff;border-radius:14px;padding:14px 16px;font-size:14px}#aa-pp .diff ul{margin:6px 0 0;padding-left:18px}'
        + '#aa-pp .x{float:right;border:0;background:#EADFCB;color:#17272C;border-radius:999px;width:44px;height:44px;font-size:22px;cursor:pointer}'
        + '#aa-bar{position:fixed;right:12px;bottom:12px;z-index:2147483000;max-width:min(560px,calc(100vw - 24px));background:#FFF7E8;color:#3B2A12;border:1px solid #EAD6AE;border-radius:16px;padding:8px 8px 8px 14px;font:13px/1.35 "Atkinson Hyperlegible Next",Verdana,sans-serif;box-shadow:0 8px 22px rgba(0,0,0,.28)}'
        + '#aa-bar .r{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#aa-bar .w{flex:1 1 180px;min-width:0}#aa-bar .w b{display:block;font-size:13px}'
        + '#aa-bar button{border:0;border-radius:999px;background:#3B2A12;color:#FFF7E8;font-weight:700;font-size:12px;font-family:inherit;padding:8px 12px;cursor:pointer;min-height:34px;min-width:34px}'
        + '#aa-bar button.l{background:transparent;color:#3B2A12;text-decoration:underline;padding:8px 6px}'
        + '#aa-bar .aa-banner{margin:0;font-size:11px;color:#5C4421}'
        + '#aa-bar .tip{margin:6px 0 2px;display:none}#aa-bar.open .tip{display:block}#aa-bar.min .tip,#aa-bar.min [data-a="tip"],#aa-bar.min [data-a="switch"],#aa-bar.min [data-a="reset"]{display:none}'
        + '@media print{#aa-bar,#aa-pp{display:none}}';
    function addCss() { if (!document.getElementById('aa-pp-css')) { var st = document.createElement('style'); st.id = 'aa-pp-css'; st.textContent = CSS; document.head.appendChild(st); } }
    function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; }
    var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var opener = null;
    // While the picker is up, the page underneath is inert (and its own focus traps stand down).
    var inerted = [];
    function inertPage(n) { [].forEach.call(document.body.children, function (c) { if (c !== n && !c.inert) { c.inert = true; inerted.push(c); } }); }
    function closePicker(n) { n.remove(); inerted.forEach(function (c) { c.inert = false; }); inerted = []; if (opener && opener.focus) opener.focus(); }
    function openPicker() {
        if (document.getElementById('aa-pp')) return;
        addCss();
        opener = document.activeElement;
        var c = cur(), groups = ['Teachers', 'Students'];
        var html = '<div id="aa-pp" role="dialog" aria-modal="true" aria-labelledby="aa-pp-h"><div class="bx">'
            + (c ? '<button class="x" type="button" aria-label="Close">\u00d7</button>' : '')
            + '<h2 id="aa-pp-h">Who are you today?</h2><p class="sub">Pick a person to see Allgood Academy the way they do. Each start resets the sample data, so you can try anything and start over. Nothing here is saved online.</p>'
            + groups.map(function (g) {
                return '<h3 id="aa-pp-' + g + '">' + g + '</h3><ul class="grid" aria-labelledby="aa-pp-' + g + '">' + PERSONAS.filter(function (p) { return p.g === g; }).map(function (p) {
                    var on = c && c.id === p.id;
                    return '<li class="p ' + (g === 'Teachers' ? 't' : '') + (on ? ' on' : '') + '"><b>' + esc(p.name) + '</b><span>' + esc(p.who) + '</span><button type="button" data-pp="' + esc(p.id) + '" aria-label="' + (on ? 'Start over as ' : 'Start as ') + esc(p.name) + '">' + (on ? 'Start over as this person' : 'Start as this person') + '</button></li>';
                }).join('') + '</ul>';
            }).join('')
            + '<div class="diff"><b>Free vs. Pro (Mr. Bell vs. Ms. Rivera)</b><ul><li>Free: one class, up to 30 students shown. \u201c+ New class\u201d opens the Pro panel.</li><li>Pro: as many classes as you need, switched from the class pill; every student shown; the Pro teacher guides included; a Pro badge next to the class code.</li><li>Everything students see, and every report, is the same on both.</li></ul></div>'
            + '</div></div>';
        var n = el(html); document.body.appendChild(n);
        inertPage(n);
        n.addEventListener('click', function (e) {
            var b = e.target.closest('[data-pp]'); if (b) { startPersona(find(b.getAttribute('data-pp'))); return; }
            if (e.target.closest('.x') || (e.target === n && cur())) closePicker(n);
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
        var b = el('<div id="aa-bar" role="region" aria-label="Demo person"><p class="aa-banner">Demo with sample students. Nothing here is real or saved.</p><div class="r"><div class="w"><b>Viewing as: ' + esc(c.name) + '</b></div>'
            + '<button type="button" class="l" data-a="tip" aria-expanded="false" aria-controls="aa-tip">What to try</button><button type="button" data-a="switch">Switch person</button><button type="button" data-a="reset">Reset</button><button type="button" class="l" data-a="min" aria-label="Make smaller" aria-expanded="true">\u2013</button></div>'
            + '<p class="tip" id="aa-tip">' + esc(c.tip) + '</p></div>');
        var setMin = function (m) { b.classList.toggle('min', m); var mb = b.querySelector('[data-a="min"]'); mb.setAttribute('aria-expanded', String(!m)); mb.setAttribute('aria-label', m ? 'Show the demo controls' : 'Make smaller'); mb.textContent = m ? '+' : '\u2013'; };
        try { if (sessionStorage.getItem('aa_bar_min') === '1') setMin(true); } catch (e) { /* blocked */ }
        b.addEventListener('click', function (e) {
            var a = e.target.closest('[data-a]'); if (!a) return;
            var act = a.getAttribute('data-a');
            if (act === 'switch') openPicker();
            if (act === 'reset') startPersona(c);
            if (act === 'tip') { var o = b.classList.toggle('open'); a.setAttribute('aria-expanded', String(o)); }
            if (act === 'min') { var m = !b.classList.contains('min'); setMin(m); try { sessionStorage.setItem('aa_bar_min', m ? '1' : '0'); } catch (e2) { /* blocked */ } }
        });
        document.body.appendChild(b);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar); else bar();
})();
