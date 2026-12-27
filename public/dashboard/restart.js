// START A NEW SEMESTER: THE SHEET (AA-185, RK1, approved by William 2026-12-23). Loaded by
// /dashboard/index.html after nextstep.js and focus.js. Teachers only: dialog#rk-sheet, a Showcase
// sc-sheet, opened by the "Starting a new semester?" card (nextstep.js) or by Start a new semester
// in the class menu (showcase-teacher.js), any time of year.
//   1. Save your results: one file. She goes on once it has downloaded or she says she doesn't
//      need it.
//   2. Get a fresh class: Pro makes another; Free replaces her one class, with the class code typed.
//   3. Pick a first lesson: three, each with the real Assign button. It ends on the new code.
// The rules are /dashboard/restart-core.js; every read and write is Mission Control's
// (window.agTeacher.saveResults / deletePreview / freshClass), so the Showcase still only draws.
//
// Telemetry (teacher stream only): t_view mc:restart while it is open; t_action restart_kit.
import { windowAt, canStart, firstLessons, freshName, NAME_MAX } from '/dashboard/restart-core.js';
import { hasFocus } from '/dashboard/focus-core.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D = () => window.agDash;
const T = () => { const t = window.agTeacher; return t && t.ready ? t : null; };
const track = (event, itemId) => { const t = T(); if (t) t.track('restart_kit', itemId ? { event, itemId } : { event }); };
const row = (id) => ((D() && D().registry) || []).find((m) => m.id === id) || {};

let CAT = null;        // skills.json, read when the sheet first opens
let S = null;          // { step: 1 | 2 | 3 | 'end', saved, name, carry, typed, preview, busy, err, note, window, before }
let opener = null;
let after = null;      // what to do once the dialog has closed, in place of giving focus back

function dlg() {
    let d = $('rk-sheet');
    if (d) return d;
    const host = $('sc');
    if (!host) return null;
    d = document.createElement('dialog');
    d.id = 'rk-sheet';
    d.className = 'sc-sheet fx-sheet rk-sheet';
    d.setAttribute('aria-labelledby', 'rk-h');
    d.addEventListener('click', onClick);
    d.addEventListener('input', onInput);
    // While something is being saved the sheet stays: closing it would hide how it ended.
    d.addEventListener('cancel', (e) => { if (S && S.busy) e.preventDefault(); });
    d.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && S && S.busy) e.preventDefault();
        if (e.key === 'Enter' && e.target.matches('.rk-in')) { e.preventDefault(); const go = d.querySelector('[data-rk="fresh"]'); if (go && !go.disabled) go.click(); }
    });
    d.addEventListener('close', onClose);
    host.appendChild(d);
    return d;
}
function open(source = 'menu', from = null) {
    const t = T();
    const d = dlg();
    if (!t || t.readOnly || !d || d.open) return;
    const w = windowAt();
    S = { step: 1, saved: false, name: freshName(t.className, t.pro), carry: true, typed: '', preview: null, busy: '', err: '', note: '', window: w ? w.id : '' };
    opener = from || document.activeElement;
    after = null;
    if (!CAT) fetch('/data/skills.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { CAT = j; if (S && S.step === 3) draw(); }).catch((e) => console.warn('[New semester] skills.json', e));
    draw();
    d.showModal();
    focus('h2');
    if (source === 'menu') track('menu');
    t.view('mc:restart');
}
function onClose() {
    const d = dlg();
    if (d.open) return;
    S = null;
    const t = T();
    if (t) t.overlayClosed();
    if (window.agNextStep) window.agNextStep.redraw();
    const go = after, back = opener && document.contains(opener) && opener.getClientRects().length ? opener : $('sc-hero-title');
    after = opener = null;
    if (back) back.focus({ preventScroll: true });
    if (go) go();
}
const focus = (sel) => { const el = dlg().querySelector(sel); if (el) el.focus(); };

/* ---------------------------------------------------------------- the screens -------------- */
const head = (n, title) => `<div class="sc-sheet-h"><div><p class="rk-k">${n ? `New semester \u00b7 step ${n} of 3` : 'New semester \u00b7 done \u2713'}</p><h2 id="rk-h" tabindex="-1">${esc(title)}</h2></div>
    <button type="button" class="sc-round" data-rk="close" aria-label="Close"${S.busy ? ' disabled' : ''}>\u00d7</button></div>`;
// One polite line for what is happening, one alert for what went wrong.
const say = () => `<p class="rk-say" role="status" aria-live="polite">${esc(S.busy || S.note)}</p>${S.err ? `<p class="sc-aserr" role="alert">${esc(S.err)}</p>` : ''}`;
const off = () => (S.busy ? ' disabled' : '');

function step1(t) {
    const n = t.students.length;
    if (!n) {
        return `${head(1, 'Save your results')}<div class="sc-sheet-b"><p class="fx-lede">No students have joined ${esc(t.className)} yet, so there is nothing to save.</p></div>
            <div class="sc-sheet-f"><span></span><button type="button" class="sc-btn go" data-rk="to2">Next</button></div>`;
    }
    return `${head(1, 'Save your results')}
        <div class="sc-sheet-b"><p class="fx-lede">One file for <b>${esc(t.className)}</b>: each student, each lesson you assigned, whether they started or finished it, and how many questions they got right on the first try. It opens in Excel and Google Sheets.</p>
        ${t.hiddenCount ? `<p class="rk-small">The file has the ${n} students your plan shows.</p>` : ''}
        <button type="button" class="sc-btn ${S.saved ? 'ghost' : 'go'}" data-rk="save"${off()}>${S.saved ? 'Download it again' : 'Download my results'}</button>
        ${say()}</div>
        <div class="sc-sheet-f">${S.saved ? '<span></span><button type="button" class="sc-btn go" data-rk="to2">Next</button>'
        : `<button type="button" class="fx-link" data-rk="skip"${off()}>I don't need these</button><span class="rk-small">Next opens once the file has downloaded.</span>`}</div>`;
}
const able = (t) => canStart({ readOnly: t.readOnly, pro: t.pro, classes: t.classes.length });
const typedOk = (t) => S.typed.trim().toUpperCase() === t.code;
function step2(t) {
    if (!able(t)) {
        // Her Pro ended with several classes: Free can't make another, and replacing one leaves the rest.
        return `${head(2, 'Get a fresh class')}<div class="sc-sheet-b"><p class="fx-lede">Free has one class at a time, and you have ${t.classes.length} from when you had Pro. Delete the ones you\u2019re done with from the class menu, or get Pro to keep them all and make a new one.</p></div>
            <div class="sc-sheet-f"><button type="button" class="fx-link" data-rk="back">Back</button><button type="button" class="sc-btn go" data-rk="pro">See Pro</button></div>`;
    }
    const carry = hasFocus(t.focus) || (t.teaching && (t.teaching.subject || (t.teaching.grades || []).length));
    const old = esc(t.className), code = esc(t.code);
    const warn = t.pro ? `<p class="rk-small"><b>${old}</b> stays, with its students and reports. Switch between your classes from the class menu.</p>`
        : `<div class="rk-warn"><p><b>This replaces ${old}.</b> Free has one class at a time.</p>
            <ul><li>Its reports will be deleted. This can\u2019t be undone.</li><li>Your students keep their own work and accounts.</li><li>The old code, <b class="rk-c">${code}</b>, stops working.</li><li>Used Google Classroom? Your old posts have the old code, so share your lessons again.</li></ul>
            <div class="rk-prev" role="status" aria-live="polite">${S.preview === null ? 'Counting what goes\u2026' : S.preview || ''}</div>
            <label class="fx-gap" for="rk-typed"><span>Type the old class code, <span class="rk-c">${code}</span>, to replace it</span>
            <input class="rk-in" type="text" id="rk-typed" value="${esc(S.typed)}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="64"${off()}></label></div>
            <p class="rk-small">Pro keeps both classes. <button type="button" class="fx-link" data-rk="pro"${off()}>See Pro</button></p>`;
    return `${head(2, 'Get a fresh class')}
        <div class="sc-sheet-b"><p class="fx-lede">A new, empty class with its own code. Students join it the same way as before.</p>
        <label class="fx-gap" for="rk-name"><span>Name the new class</span><input class="rk-in" type="text" id="rk-name" value="${esc(S.name)}" maxlength="${NAME_MAX}" autocomplete="off"${off()}></label>
        ${carry ? `<label class="rk-check"><input type="checkbox" id="rk-carry"${S.carry ? ' checked' : ''}${off()}><span>Bring over the class type and focus skills<small>Students are never moved. They join with the new code.</small></span></label>` : '<p class="rk-small">Students are never moved. They join with the new code.</p>'}
        ${warn}${say()}</div>
        <div class="sc-sheet-f"><button type="button" class="fx-link" data-rk="back"${off()}>Back</button>
        <button type="button" class="sc-btn go" data-rk="fresh"${canGo(t) ? '' : ' disabled'}>${t.pro ? 'Make the new class' : 'Replace my class'}</button></div>`;
}
const canGo = (t) => !S.busy && !!S.name.trim() && (t.pro || (typeof S.preview === 'string' && typedOk(t)));
const WHY = {
    'the-dig': 'Your class reads layers of rock like scientists.',
    'start-it': 'Your class turns one big job into small ones.',
    focus: 'Teaches the focus skills you picked.',
    subject: 'Fits the class type you picked.',
    popular: 'Where most teachers start.',
};
const codeBox = (t) => `<div class="rk-code"><span>New class code</span><b>${esc(t.code)}</b><small>Students go to allgoodacademy.com/join and type it.</small></div>`;
function picks(t) {
    return firstLessons({ focus: t.focus, teaching: t.teaching, catalog: CAT, registry: (D() && D().registry) || [], packs: (D() && D().packs) || [] });
}
function step3(t) {
    const on = t.assignedIds();
    const list = picks(t).map(({ id, why }) => {
        const m = row(id), name = m.name || id, mins = Number(m.durationMinutes);
        const time = m.type === 'challenge' && m.minutes ? ` ${m.minutes}.` : mins ? ` ${mins} minutes.` : '';
        const btn = on.includes(id) ? '<span class="fx-on">\u2713 Assigned</span>'
            : `<button type="button" class="sc-btn go" data-t="assign" data-tid="${esc(id)}" data-rk-assign>Assign<span class="sr"> ${esc(name)} to ${esc(t.className)}</span></button>`;
        return `<div class="fx-sug"><div class="fx-sug-t"><b>${esc(name)}</b><small>${esc(WHY[why])}${esc(time)}</small></div>
            <div class="fx-sug-b">${btn}<button type="button" class="sc-btn ghost" data-id="${esc(id)}">Look inside<span class="sr">: ${esc(name)}</span></button></div></div>`;
    }).join('');
    const any = on.length > 0;
    return `${head(3, 'Pick a first lesson')}
        <div class="sc-sheet-b"><p class="fx-lede"><b>${esc(t.className)}</b> is ready. Assign a lesson now and it\u2019s waiting when students join.</p>
        ${say()}${list}<p class="sc-est">Times are our estimates.</p></div>
        <div class="sc-sheet-f"><span></span><button type="button" class="sc-btn ${any ? 'go' : 'ghost'}" data-rk="end">${any ? 'Next: get students in' : 'Pick one later'}</button></div>`;
}
function endScreen(t) {
    // The Assign sheet offered Google Classroom after each lesson; it is here too, beside the new
    // code, for the lesson or lessons she just assigned (its link carries that code).
    const hooks = window.agShowcase && window.agShowcase.teacherHooks();
    const list = t.assignedIds().map((id) => `<div class="rk-as"><p>Assigned: <b>${esc(row(id).name || id)}</b></p>${(hooks && hooks.gcControl(id)) || ''}</div>`).join('');
    return `${head(0, 'Get your students in')}
        <div class="sc-sheet-b">${codeBox(t)}${list || '<p class="fx-lede">Nothing is assigned yet. Every lesson has an Assign button.</p>'}</div>
        <div class="sc-sheet-f"><button type="button" class="sc-btn ghost" data-rk="close">Done</button><button type="button" class="sc-btn go" data-rk="wall">Show the code on screen</button></div>`;
}
function draw(focusSel) {
    const d = dlg(), t = T();
    if (!d || !S || !t) return;
    d.innerHTML = ({ 1: step1, 2: step2, 3: step3, end: endScreen })[S.step](t);
    if (focusSel) focus(focusSel);
}
function go(step) { Object.assign(S, { step, err: '', note: '', busy: '' }); draw('h2'); }

/* ---------------------------------------------------------------- what the buttons do ------ */
async function save() {
    const me = S;
    Object.assign(S, { busy: 'Reading your class\u2019s results\u2026', err: '', note: '' });
    draw('h2');
    try {
        const n = await T().saveResults();
        Object.assign(me, { busy: '', saved: true, note: `Downloaded: ${n} student${n === 1 ? '' : 's'}. Look in your Downloads folder.` });
        track('saved');
    } catch (e) {
        console.warn('[New semester] results file', e);
        Object.assign(me, { busy: '', err: 'The file did not download, so nothing was saved. Check your connection and try again.' });
    }
    if (S === me) draw(me.saved && !me.err ? '[data-rk="to2"]' : '[data-rk="save"]');
}
function toClass() {
    go(2);
    const t = T(), me = S;
    if (t.pro || !able(t) || me.preview !== null) return;
    t.deletePreview().then((p) => { me.preview = p.html; }).catch((e) => {
        console.warn('[New semester] delete preview', e);
        me.preview = false;
        // The server's own words when it says why (the demo: "This is the demo, so classes stay").
        me.err = e && e.code === 'functions/failed-precondition' && e.message ? e.message : 'We couldn\u2019t check this class right now, so nothing can be replaced yet. Go back and try again.';
    }).then(() => {
        if (S !== me || me.step !== 2) return;
        const box = dlg().querySelector('.rk-prev');
        if (me.err) {
            const el = document.activeElement, id = el && el.id;
            draw();
            focus(id && $(id) ? `#${id}` : 'h2');
            me.preview = null;   // Back, then Next, asks again
        } else if (box) { box.innerHTML = me.preview; syncGo(); }
    });
}
const syncGo = () => { const b = dlg().querySelector('[data-rk="fresh"]'); if (b) b.disabled = !canGo(T()); };
function onInput(e) {
    if (!S) return;
    if (e.target.id === 'rk-name') S.name = e.target.value;
    if (e.target.id === 'rk-typed') S.typed = e.target.value;
    if (e.target.id === 'rk-carry') S.carry = e.target.checked;
    syncGo();
}
async function fresh() {
    const t = T(), me = S;
    if (!canGo(t)) return;
    Object.assign(S, { busy: t.pro ? 'Making your new class\u2026' : 'Replacing your class\u2026', err: '', note: '' });
    draw('h2');
    try {
        const r = await t.freshClass({ name: me.name.trim(), replace: !t.pro, typed: me.typed, carry: me.carry, windowId: me.window });
        // The old class went and the new one wasn't made: the page is on its way to Home and its
        // "Make my free class" step. Nothing more to draw here.
        if (r.gone) { me.busy = 'Your old class is gone. Taking you to Home to make the new one\u2026'; draw('h2'); return; }
        me.busy = '';
        if (r.other) { t.toast(`Your old class was deleted. Now showing ${r.other}.`); dlg().close(); return; }
        track('fresh');
        go(3);
        if (r.carried === false) { me.note = 'Your focus skills did not come over. Pick them again from Home.'; draw('h2'); }
    } catch (e) {
        me.busy = '';
        me.err = e && e.stage === 'delete' ? 'We couldn\u2019t replace the class. Check your connection and try again.'
            : e && e.code === 'slow' ? 'The new class isn\u2019t confirmed yet. Check your connection, reload the page and look in the class menu before you try again.'
            : 'We couldn\u2019t make the class. Nothing changed. Please try again.';
        draw('[data-rk="fresh"]');
    }
}
function onClick(e) {
    const d = dlg();
    if (e.target === d) { if (!S || !S.busy) d.close(); return; }
    const b = e.target.closest('button');
    if (!b || !S || S.busy) return;
    // The real Assign sheet and the lesson page open on top (showcase.js handles both).
    if (b.hasAttribute('data-rk-assign')) { track('assign', b.dataset.tid); return; }
    const a = b.dataset.rk;
    if (a === 'close') d.close();
    if (a === 'save') save();
    if (a === 'skip') { track('skip_save'); toClass(); }
    if (a === 'to2') toClass();
    if (a === 'back') go(1);
    if (a === 'fresh') fresh();
    if (a === 'end') go('end');
    // The code wall and the Pro window belong to the page, which a modal dialog covers: close first.
    if (a === 'wall') { track('wall'); after = () => T().showWall(true); d.close(); }
    if (a === 'pro') { after = () => T().openPro('class'); d.close(); }
}
// The Assign sheet opened from step 3 closed: show the tick, and offer the next step.
document.addEventListener('close', (e) => {
    if (e.target && e.target.id === 'sc-assign' && S && S.step === 3) setTimeout(() => { if (S && S.step === 3) draw(T().assignedIds().length ? '[data-rk="end"]' : '[data-rk-assign]'); }, 0);
}, true);

window.AARestart = { open };
