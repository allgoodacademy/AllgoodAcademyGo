// THE HUB (AA-261, OA2): /for-teachers/ for a signed-in teacher. Teaching guides and What's new; the
// other two tabs are pages (/for-teachers/standards/ and /for-schools/). The rows need no account, so
// they draw at once; a paid guide's button waits for her plan. Mission Control's Teacher guides tab
// was here until this: the same guides, the same rules (plan-config.js GUIDES), the same events.
import { GUIDES, GUIDE_BUNDLE, PRO_PRICE_LABEL, hasGuide } from '/mission-control/plan-config.js';
import { recordAction, gaParams } from '/mission-control/track.js';
import { wireGuides } from '/js/guide-actions.js';
import { FILTERS, ROWS, playbookUrl } from './hub-data.js';
import { WHATS_NEW } from './whats-new.js';
import { hinted, teacher, isPro, stampProGuide } from './teacher.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const guide = (id) => GUIDES.find((g) => g.id === id && hasGuide(g)) || null;
const paid = (g) => !!g.tpt && g.tpt !== 'FREE';
const NEW_TAB = '<span class="ft-sr"> (opens in a new tab)</span>';
let pro = null;   // null until her plan is read
let me = null;
let filter = 'all';

function track(name, params) {
    recordAction(name, params);
    if (typeof window.gtag !== 'function') return;
    try { window.gtag('event', name, { ...(gaParams(params) || {}), transport_type: 'beacon' }); } catch (e) { /* never break the page */ }
}
function mainButton(r) {
    const nm = `<span class="ft-sr">: ${esc(r.name)}</span>`;
    if (r.sheet) return `<a class="ft-btn white" href="${esc(r.sheet)}">Open${nm}</a><small>Free for everyone</small>`;
    const g = guide(r.guide);
    if (!g) return '';
    if (g.pdfUrl) return `<button class="ft-btn white" type="button" data-guide-pdf="${esc(g.pdfUrl)}" data-guide-id="${esc(g.id)}">Get the plan${nm}${NEW_TAB}</button><small>Free for everyone</small>`;
    const tpt = (label) => `<a class="ft-btn white" href="${esc(g.tptUrl)}" target="_blank" rel="noopener" data-guide-track="${esc(g.id)}">${label}${nm}${NEW_TAB}</a>`;
    if (!paid(g)) return `${tpt('Free on TPT')}<small>Free for everyone</small>`;
    if (pro === null) return '<small>Checking your plan…</small>';
    if (pro && g.storagePath) return `<button class="ft-btn white" type="button" data-guide-path="${esc(g.storagePath)}" data-guide-id="${esc(g.id)}">Download${nm}</button><small>Included with your Pro plan</small>`;
    return `${tpt(`${esc(g.tpt)} on TPT`)}<small>Included with Pro</small>`;
}
function extra(x) {
    if (x.href) return `<li><a href="${esc(x.href)}">${esc(x.label)}</a></li>`;
    const g = guide(x.guide);
    return g ? `<li><a href="${esc(g.tptUrl)}" target="_blank" rel="noopener" data-guide-track="${esc(g.id)}">${esc(g.kind)}: ${esc(g.title)}, free on TPT${NEW_TAB}</a></li>` : '';
}
const row = (r) => `<article class="ft-kit" data-g="${r.g}">
    <img src="${esc(r.img)}" alt="" width="136" height="77" decoding="async">
    <div class="n"><span class="k">${esc(r.topic)}</span><h2${r.g === 'es' ? ' lang="es"' : ''}>${esc(r.name)}</h2>${esc(r.what)}${r.more ? `<ul>${r.more.map(extra).join('')}</ul>` : ''}</div>
    ${r.playbook ? `<div class="pb"><a class="ft-btn line" href="${esc(playbookUrl(r.item))}">Playbook<span class="ft-sr">: ${esc(r.name)}</span></a></div>` : ''}
    <div class="get" data-row="${esc(r.item)}">${mainButton(r)}</div>
</article>`;

const TABS = [['guides', 'Teaching guides', '/for-teachers/'], ['', 'Standards', '/for-teachers/standards/'], ['new', "What's new", '#new'], ['', 'Principals and IT', '/for-schools/']];
function draw(host) {
    host.innerHTML = `<h1 tabindex="-1">For teachers</h1>
<nav class="ft-sub" aria-label="For teachers">${TABS.map(([id, l, h]) => `<a href="${h}"${id ? ` data-tab="${id}"` : ''}>${esc(l)}</a>`).join('')}</nav>
<section class="ft-pane" id="pane-guides" aria-label="Teaching guides">
<p class="ft-intro"><strong>Playbook:</strong> why we made it and how to use it in class. <strong>Lesson plan:</strong> what to say and do, minute by minute, ready to print.</p>
<div class="ft-pro" id="pro-offer" hidden><p><strong>Every paid facilitator guide is included with Pro.</strong> Free guides stay free for everyone.</p><a class="ft-btn go" href="/?pro=guides#class">Get Pro · ${esc(PRO_PRICE_LABEL)}</a></div>
<div class="ft-filters" role="group" aria-label="Show">${FILTERS.map(([id, l]) => `<button type="button" data-f="${id}" aria-pressed="${id === filter}">${esc(l)}</button>`).join('')}</div>
<p class="ft-sr" role="status" id="shown"></p>
<div>${ROWS.map(row).join('')}</div>
<p class="ft-soft" id="bundle" hidden>Just the guides? <a href="${esc(GUIDE_BUNDLE.tptUrl)}" target="_blank" rel="noopener">${esc(GUIDE_BUNDLE.title)}, ${esc(GUIDE_BUNDLE.tpt)} on TPT${NEW_TAB}</a></p>
</section>
<section class="ft-pane" id="pane-new" aria-label="What's new" hidden>
<ul class="ft-news">${WHATS_NEW.map((n) => `<li><strong>${n.href ? `<a href="${esc(n.href)}">${esc(n.title)}</a>` : esc(n.title)}</strong>${esc(n.text)}</li>`).join('')}</ul>
</section>`;
    host.addEventListener('click', (e) => {
        const f = e.target.closest('[data-f]');
        if (f) {
            filter = f.dataset.f;
            host.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', String(b === f)));
            let n = 0;
            host.querySelectorAll('.ft-kit').forEach((k) => { k.hidden = filter !== 'all' && k.dataset.g !== filter; if (!k.hidden) n += 1; });
            document.getElementById('shown').textContent = `${n} ${n === 1 ? 'lesson' : 'lessons'} shown.`;
            return;
        }
        const t = e.target.closest('[data-tab]');
        if (t && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            history.pushState(null, '', t.dataset.tab === 'new' ? '#new' : location.pathname);
            pane();
        }
    });
    pane();
}
function pane() {
    const now = location.hash === '#new' ? 'new' : 'guides';
    document.getElementById('pane-guides').hidden = now !== 'guides';
    document.getElementById('pane-new').hidden = now !== 'new';
    document.querySelectorAll('.ft-hub [data-tab]').forEach((a) => { if (a.dataset.tab === now) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
function paintPlan() {
    for (const r of ROWS) { const g = r.guide && guide(r.guide); if (g && paid(g)) document.querySelector(`[data-row="${r.item}"]`).innerHTML = mainButton(r); }
    document.getElementById('pro-offer').hidden = pro;
    document.getElementById('bundle').hidden = pro;
}

const host = document.getElementById('hub');
if (host && hinted()) {
    draw(host);
    window.addEventListener('hashchange', pane);
    window.addEventListener('popstate', pane);
    wireGuides({
        track,
        proUsed: () => { if (me && pro) stampProGuide(me.user); },
        fail: (msg, b) => { const s = b.parentNode.querySelector('small'); s.className = 'err'; s.setAttribute('role', 'alert'); s.textContent = msg; },
    });
    teacher().then(async (t) => {
        me = t;
        if (!t) return;   // not a teacher's session: teacher.js put the public page back
        pro = await isPro(t.user);
        paintPlan();
        // The same view name the tab had in Mission Control, so Insider's guide figures carry on.
        try { window.Telemetry.teacher.view('mc:guides', { module: 'mission-control' }); } catch (e) { /* never break the page */ }
    });
}
