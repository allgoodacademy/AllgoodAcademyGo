// CLASS FOCUS SKILLS (AA-134, FS1, approved by William in the mockup 2026-12-19). Loaded by
// /dashboard/index.html after the Next step card. Teachers only: it draws
//   - the focus sheet (dialog#fx-sheet, a Showcase sc-sheet): screen 1 "What should <class> work
//     on?" (an optional class type, up to 3 skills from the catalog, More topics, Not sure yet,
//     one optional line), screen 2 "Here's where to start" (the Labs that teach them, with the
//     real Assign button and Look inside, and a preview of what students see);
//   - the "<class> is working on" strip on the teacher's Home (stripHtml(), placed by
//     showcase-teacher.js above "Assigned to <class>"; never in the teacher's student view);
//   - the Comms fallback ask (window.Comms.setTeacherAsk; message-hq.js adds it for teachers only).
// The Next step card's step 3 opens the sheet (window.AAFocus.open), and the students' pills is
// showcase.js's. The rules are /dashboard/focus-core.js; every write is Mission Control's
// (window.agTeacher.saveFocus / focusLater / noteAsk), so the Showcase still only draws.
//
// Telemetry (teacher stream only): t_view mc:focus while the sheet is open; t_action
// focus_open | focus_save | focus_later | focus_assign with `source` (nextstep | home | comms).
import * as F from '/dashboard/focus-core.js';

const html = document.documentElement;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D = () => window.agDash;
const T = () => { const t = window.agTeacher; return t && t.ready ? t : null; };
const asStudent = () => { try { return sessionStorage.getItem('aa_asstu') === '1'; } catch (e) { return false; } };
const nsState = () => { try { return JSON.parse(localStorage.getItem('aa_ns_v1')) || {}; } catch (e) { return {}; } };

let CAT = null;
fetch('/data/skills.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { CAT = j; changed(); }).catch((e) => console.warn('[Focus] skills.json', e));

const ctx = () => ({ catalog: CAT, registry: (D() && D().registry) || [], packs: (D() && D().packs) || [] });
const itemName = (id) => { const m = ctx().registry.find((x) => x.id === id); return (m && m.name) || id; };
const skillName = (id) => (CAT && CAT.skills[id] && CAT.skills[id].name) || id;
function teacherNow() {
    const d = D();
    return !!(d && d.ready && d.teacherMode === 'signed-in' && T() && html.classList.contains('ag-sc-teacher') && !asStudent());
}
const track = (name, params) => { const t = T(); if (t && t.track) t.track(name, params); };

/* ---------------------------------------------------------------- the sheet ---------------- */
let S = null;          // { code, step: 'pick' | 'done', subject, grades, skills, packs, notSure, gap, ctxOpen, source, msg, err, busy }
let opener = null;
function dlg() {
    const host = $('sc');
    if (!host) return null;
    let d = $('fx-sheet');
    if (!d) {
        d = document.createElement('dialog');
        d.id = 'fx-sheet';
        d.className = 'sc-sheet fx-sheet';
        d.setAttribute('aria-labelledby', 'fx-h');
        d.addEventListener('click', onClick);
        d.addEventListener('input', (e) => { if (S && e.target.matches('[data-fx-gap]')) S.gap = e.target.value; });
        d.addEventListener('close', onClose);
        host.appendChild(d);
    }
    return d;
}
function open(step = 'pick', source = 'home', from = null) {
    const t = T();
    if (!t || t.readOnly) return;
    const f = t.focus || {};
    const ty = t.teaching || {};
    const go = step === 'done' && F.hasFocus(f) ? 'done' : 'pick';
    S = { code: t.code, step: go, subject: ty.subject || '', grades: (ty.grades || []).slice(), skills: (f.skills || []).slice(), packs: (f.packs || []).slice(),
        notSure: !!f.notSure, gap: ty.gap || '', ctxOpen: !ty.subject && !(ty.grades || []).length, source, msg: '', err: '', busy: false };
    opener = from || document.activeElement;
    const d = dlg();
    if (!d) return;
    draw('h2');
    if (!d.open) d.showModal();
    draw('h2');
    track('focus_open', { source });
    if (t.view) t.view('mc:focus');
}
function onClose() {
    // 'close' fires a task after close(): if the sheet was opened again meanwhile, keep it.
    const d = dlg();
    if (d && d.open) return;
    S = null;
    const t = T();
    if (t && t.overlayClosed) t.overlayClosed();
    const back = opener && document.contains(opener) && opener.getClientRects().length ? opener : $('sc-hero-title');
    opener = null;
    if (back) back.focus({ preventScroll: true });
}
const chip = (on, attr, label, small) => `<button type="button" class="fx-chip" ${attr} aria-pressed="${on}">${esc(label)}${small ? `<small>${esc(small)}</small>` : ''}</button>`;

function pickScreen(t) {
    const n = S.skills.length;
    const ctxBox = S.ctxOpen
        ? `<fieldset class="fx-ctx"><legend>What\u2019s this class? <span class="fx-opt">Optional \u00b7 helps us build what you need</span></legend>
            <div class="fx-chips" role="group" aria-label="Subject">${F.SUBJECTS.map((s) => chip(S.subject === s, `data-fx-subj="${esc(s)}"`, s)).join('')}</div>
            <div class="fx-chips fx-grades" role="group" aria-label="Grades"><span class="fx-lab" aria-hidden="true">Grades</span>${F.GRADES.map((g) => chip(S.grades.includes(g), `data-fx-grade="${esc(g)}"`, g)).join('')}</div></fieldset>`
        : `<p class="fx-ctxline"><span>${esc([S.subject, S.grades.length ? `Grades ${S.grades.join(', ')}` : ''].filter(Boolean).join(' \u00b7 ') || 'Class type not set')}</span><button type="button" class="fx-link" data-fx="ctx">Change<span class="sr"> what this class is</span></button></p>`;
    const groups = CAT ? F.groups(CAT, ctx().registry).map((g, k) => `<fieldset class="fx-grp"><legend><span class="fx-gh">${esc(g.name)}</span> <span class="fx-gs">Digital Decisions</span></legend><div class="fx-skills">${g.ids.map((id) => {
        const s = CAT.skills[id];
        const on = S.skills.includes(id);
        return `<button type="button" class="sc-opt fx-skill" data-fx-skill="${esc(id)}" aria-pressed="${on}"${!on && n >= F.MAX ? ' aria-disabled="true"' : ''}><span class="fx-tick" aria-hidden="true">${on ? '\u2713' : ''}</span><b>${esc(s.name)}</b><small>${esc(s.canDo)}</small></button>`;
    }).join('')}</div></fieldset>`).join('') : '<p class="sc-faint" role="status">Loading the skill list\u2026</p>';
    const tps = F.topics(ctx().registry, ctx().packs);
    const topics = tps.length ? `<fieldset class="fx-grp"><legend><span class="fx-gh">More topics</span> <span class="fx-gs">Skills listed soon. Pick the topic and we\u2019ll suggest its first Lab.</span></legend><div class="fx-chips">${tps.map((tp) => chip(S.packs.includes(tp.id), `data-fx-pack="${esc(tp.id)}"`, tp.name, tp.pack)).join('')}</div></fieldset>` : '';
    const unsure = `<div class="fx-grp"><button type="button" class="sc-opt fx-unsure" data-fx="unsure" aria-pressed="${S.notSure}"><span class="fx-tick" aria-hidden="true">${S.notSure ? '\u2713' : ''}</span><b>Not sure yet</b><small>Show me where most teachers start. You can pick skills any time.</small></button></div>`;
    const gap = `<label class="fx-gap"><span>Something you want them to work on that isn\u2019t here? <span class="fx-opt">Optional</span></span><input type="text" maxlength="${F.GAP_MAX}" data-fx-gap value="${esc(S.gap)}" aria-describedby="fx-gap-n" placeholder="e.g. group work, test anxiety, being kind in the group chat"><small id="fx-gap-n" class="fx-gap-n">Goes to Allgood Academy only. Please don\u2019t include student names.</small></label>`;
    const any = n || S.packs.length || S.notSure;
    const count = S.msg || (n ? `${n} of ${F.MAX} skills picked` : any ? 'Ready' : 'Nothing picked yet');
    return `<div class="sc-sheet-h"><h2 id="fx-h" tabindex="-1">What should ${esc(t.className)} work on?</h2><button type="button" class="sc-round" data-fx="close" aria-label="Close">\u00d7</button></div>
        <div class="sc-sheet-b"><p class="fx-lede">Pick up to ${F.MAX} skills. We\u2019ll suggest the lesson that teaches them, and your students see them first on their Home. <b>Everything else stays open to them.</b></p>
        ${ctxBox}${groups}${topics}${unsure}${gap}
        ${S.err ? `<p class="sc-aserr" role="alert">${esc(S.err)}</p>` : ''}</div>
        <div class="sc-sheet-f"><span class="fx-count" role="status" aria-live="polite">${esc(count)}</span>
        <span class="fx-fb"><button type="button" class="sc-btn ghost" data-fx="later">Not now</button><button type="button" class="sc-btn go" data-fx="save"${any && !S.busy && CAT ? '' : ' disabled'}>Save and suggest a lesson</button></span></div>`;
}
function doneScreen(t) {
    const f = t.focus || {};
    const sug = F.suggest(f, ctx()).slice(0, 3);
    const lead = F.lead(sug);
    const assigned = t.assignedIds();
    const rows = sug.map((s, k) => {
        const why = s.popular ? 'Where most teachers start. 15 minutes (our estimate), no prep.'
            : s.topic ? `First Lab in ${s.topic.pack}.`
                : `Teaches ${s.hit.map((h) => `\u2018${skillName(h)}\u2019`).join(' and ')}.`;
        const name = itemName(s.id);
        const btn = assigned.includes(s.id) ? '<span class="fx-on">\u2713 Assigned</span>'
            : `<button type="button" class="sc-btn go" data-t="assign" data-tid="${esc(s.id)}" data-fx-assign>Assign to ${esc(t.className)}<span class="sr">: ${esc(name)}</span></button>`;
        return `<div class="fx-sug${k === 0 ? ' top' : ''}">${k === 0 && lead ? `<span class="fx-best">${esc(lead)}</span>` : ''}
            <div class="fx-sug-t"><b>${esc(name)}</b><small>${esc(why)}</small></div>
            <div class="fx-sug-b">${btn}<button type="button" class="sc-btn ghost" data-id="${esc(s.id)}">Look inside<span class="sr">: ${esc(name)}</span></button></div></div>`;
    }).join('');
    const pills = F.pills(f, { ...ctx(), student: true });
    const who = t.teacherName || 'Your teacher';
    return `<div class="sc-sheet-h"><h2 id="fx-h" tabindex="-1">Here\u2019s where to start</h2><button type="button" class="sc-round" data-fx="close" aria-label="Close">\u00d7</button></div>
        <div class="sc-sheet-b"><p class="fx-lede">Saved for ${esc(t.className)}. ${sug.length && sug[0].popular ? 'Most teachers start with this Lab. Pick skills any time and we\u2019ll match a lesson to them.' : sug.length > 1 ? 'These Labs teach what you picked. Start with the first one.' : 'This Lab teaches what you picked.'}</p>
        ${rows}
        ${pills.length ? `<div class="fx-preview"><p class="fx-pv-k">What your students will see at the top of Home</p><div class="fx-pv"><b>${esc(who)} wants you to work on</b><div class="fx-pills">${pills.map((p) => `<span class="fx-pill">${esc(p.name)}</span>`).join('')}</div><small>Plus everything else, still open to them.</small></div></div>` : ''}</div>
        <div class="sc-sheet-f"><button type="button" class="fx-link" data-fx="edit">Change skills</button><button type="button" class="sc-btn ghost" data-fx="close">Done</button></div>`;
}
function draw(focusSel) {
    const d = dlg();
    const t = T();
    if (!d || !S || !t) return;
    d.innerHTML = S.step === 'pick' ? pickScreen(t) : doneScreen(t);
    if (focusSel) { const el = d.querySelector(focusSel); if (el) el.focus({ preventScroll: focusSel !== 'h2' }); }
}
async function save() {
    const t = T();
    if (!t || !S || S.busy) return;
    const focus = F.clean({ skills: S.skills, packs: S.packs, notSure: S.notSure }, CAT, ctx().registry);
    if (!F.hasFocus(focus)) return;
    S.busy = true; S.err = '';
    draw('[data-fx="save"]');
    try {
        await t.saveFocus(focus, F.cleanTeaching({ subject: S.subject, grades: S.grades, gap: S.gap }));
        track('focus_save', { source: S.source, count: focus.skills.length });
        S.busy = false;
        S.step = 'done';
        draw('h2');
        changed();
    } catch (e) {
        console.warn('[Focus] saving failed', e);
        S.busy = false;
        S.err = 'That did not save. Nothing changed. Check your connection and try again.';
        draw('[data-fx="save"]');
    }
}
function onClick(e) {
    const d = dlg();
    if (e.target === d) { d.close(); return; }
    if (!S) return;
    const b = e.target.closest('button');
    if (!b) return;
    // The real Assign sheet and lesson page open on top of this one (showcase.js handles
    // data-t="assign" and data-id); this sheet stays, and redraws when the Assign sheet closes.
    if (b.hasAttribute('data-fx-assign')) { track('focus_assign', { source: S.source, itemId: b.dataset.tid }); return; }
    if (b.dataset.id) return;
    if (b.dataset.fxSubj) { S.subject = S.subject === b.dataset.fxSubj ? '' : b.dataset.fxSubj; draw(`[data-fx-subj="${CSS.escape(b.dataset.fxSubj)}"]`); return; }
    if (b.dataset.fxGrade) {
        const g = b.dataset.fxGrade;
        S.grades = S.grades.includes(g) ? S.grades.filter((x) => x !== g) : F.GRADES.filter((x) => x === g || S.grades.includes(x));
        draw(`[data-fx-grade="${CSS.escape(g)}"]`);
        return;
    }
    if (b.dataset.fxSkill) {
        const id = b.dataset.fxSkill;
        S.msg = '';
        if (S.skills.includes(id)) S.skills = S.skills.filter((x) => x !== id);
        else if (S.skills.length >= F.MAX) { S.msg = `That\u2019s ${F.MAX}. Unpick one to swap it.`; draw(`[data-fx-skill="${CSS.escape(id)}"]`); return; }
        else { S.skills.push(id); S.notSure = false; }
        draw(`[data-fx-skill="${CSS.escape(id)}"]`);
        return;
    }
    if (b.dataset.fxPack) {
        const p = b.dataset.fxPack;
        if (S.packs.includes(p)) S.packs = S.packs.filter((x) => x !== p); else { S.packs.push(p); S.notSure = false; }
        S.msg = '';
        draw(`[data-fx-pack="${CSS.escape(p)}"]`);
        return;
    }
    const a = b.dataset.fx;
    if (a === 'close') { d.close(); return; }
    if (a === 'ctx') { S.ctxOpen = true; draw('[data-fx-subj]'); return; }
    if (a === 'unsure') { S.notSure = !S.notSure; if (S.notSure) { S.skills = []; S.packs = []; } S.msg = ''; draw('[data-fx="unsure"]'); return; }
    if (a === 'edit') { S.step = 'pick'; S.ctxOpen = S.ctxOpen || (!S.subject && !S.grades.length); draw('h2'); return; }
    if (a === 'save') { save(); return; }
    if (a === 'later') {
        const t = T();
        const src = S.source;
        if (t) {
            t.focusLater(F.laterPatch(t.asks, t.assignedIds())).catch((err) => console.warn('[Focus] Not now', err && err.code)).then(changed);
            track('focus_later', { source: src });
        }
        d.close();
    }
}

/* ---------------------------------------------------------------- the teacher's Home strip -- */
function stripHtml() {
    if (!teacherNow() || !CAT) return '';
    const t = T();
    const f = t.focus;
    if (!F.hasFocus(f)) return '';
    const pills = F.pills(f, ctx());
    const list = pills.length ? pills.map((p) => `<span class="fx-pill"${p.canDo ? ` title="${esc(p.canDo)}"` : ''}>${esc(p.name)}</span>`).join('') : '<span class="fx-pill">Not picked yet</span>';
    const btns = t.readOnly ? '' : `<div class="fx-strip-b"><button type="button" class="sc-btn ghost" data-fx-open="pick">Change<span class="sr"> what ${esc(t.className)} is working on</span></button><button type="button" class="sc-btn ghost" data-fx-open="done">Suggested lessons</button></div>`;
    return `<section id="fx-home" class="fx-strip" aria-labelledby="fx-home-h"><div class="fx-strip-t"><h2 id="fx-home-h">${esc(t.className)} is working on</h2>
        <div class="fx-pills">${list}</div><p>Students see these first on their Home. Reports will lead with them too.</p></div>${btns}</section>`;
}
document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fx-open]');
    if (b) open(b.dataset.fxOpen, 'home', b);
});

/* ---------------------------------------------------------------- the Comms fallback -------- */
function commsAsk() {
    if (!teacherNow()) return null;
    const t = T();
    const a = F.commsAsk({ teacher: true, readOnly: t.readOnly, code: t.code, className: t.className, focus: t.focus,
        nsHidden: !!nsState().hidden, assigned: t.assignedIds(), asks: t.asks, allowed: t.askAllowed('focus') });
    if (a) t.noteAsk('focus');   // shown (it lights the dot): this week's one ask
    return a;
}
let askHooked = false;
let lastAsk = null;
function syncComms() {
    if (!window.Comms || !window.Comms.setTeacherAsk) return;
    if (!askHooked) { askHooked = true; window.Comms.setTeacherAsk({ get: commsAsk, open: () => open('pick', 'comms', $('sc-comms')) }); }
    const k = (commsAsk() || {}).id || '';
    if (k !== lastAsk) { lastAsk = k; window.Comms.refresh(); }
}

/* ---------------------------------------------------------------- keeping in step ----------- */
// Something the strip, the card or the ask depends on changed: redraw them.
function changed() {
    const sc = window.agShowcase;
    if (sc && teacherNow()) sc.teacherHooks().renderCatalog();
    if (window.agNextStep) window.agNextStep.redraw();
    syncComms();
}
// The Assign sheet opened from screen 2 closed: show "✓ Assigned".
document.addEventListener('close', (e) => {
    if (e.target && e.target.id === 'sc-assign' && S && S.step === 'done') setTimeout(() => { draw(); const d = dlg(); const b = d && d.querySelector('.fx-sug .sc-btn'); if (b) b.focus(); }, 0);
}, true);
['ag:teacher', 'ag:dash', 'ag:role'].forEach((ev) => window.addEventListener(ev, () => setTimeout(syncComms, 0)));
setInterval(syncComms, 1500);

window.AAFocus = {
    ready: () => !!CAT,
    open,
    stripHtml,
    commsAsk,
    // The Next step card's step 3: has this class picked, and which Lab teaches it best.
    cardFacts() {
        const t = T();
        const f = t && t.focus;
        if (!F.hasFocus(f)) return { picked: false, lab: '' };
        const id = F.bestLab(f, ctx());
        return { picked: true, lab: id ? itemName(id) : '' };
    },
};
