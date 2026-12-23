// INVITE A COLLEAGUE (AA-186, IC1, approved by William 2026-12-23). Loaded by
// /dashboard/index.html. The sheet (dialog#inv-sheet, a Showcase sc-sheet) with a ready message
// she can edit, Copy message, and on a phone the device's own Share. Opened from the avatar menu
// (showcase-teacher.js) and from the What's next card's one-time ask (nextstep.js) through
// window.AAInvite.open(source, opener, onClosed). The words, link and rules: invite-core.js.
//
// She sends it herself. What she types is never stored or sent anywhere by us.
// Telemetry (teacher stream, a signed-in teacher with a class): t_action invite_open and
// invite_copied, with `source` (menu | next) and `itemId` (the lesson).
import * as I from '/dashboard/invite-core.js';

const $ = (id) => document.getElementById(id);
const T = () => { const t = window.agTeacher; return t && t.ready ? t : null; };
let S = null;   // { row, source, opener, onClosed }

function lesson() {
    const d = window.agDash, t = T();
    if (!d) return null;
    const items = t ? t.assignedIds().map((id) => ({ id, ...t.progress(id), at: t.finishedAt(id) })) : [];
    return I.pickLesson({ items, registry: d.registry || [], lead: (d.start && d.start.lead) || '' });
}
const track = (name) => { const t = T(); if (t && S) t.track(name, { source: S.source, itemId: S.row.id }); };
const say = (text) => { const p = $('inv-stat'); if (p) p.textContent = text; };
const canShare = () => typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

function dlg() {
    let d = $('inv-sheet');
    if (d) return d;
    const host = $('sc');
    if (!host) return null;
    d = document.createElement('dialog');
    d.id = 'inv-sheet';
    d.className = 'sc-sheet inv-sheet';
    d.setAttribute('aria-labelledby', 'inv-h');
    d.innerHTML = `<div class="sc-sheet-h"><h2 id="inv-h" tabindex="-1">Invite a colleague</h2><button type="button" class="sc-round" data-inv="close" aria-label="Close">\u00d7</button></div>
        <div class="sc-sheet-b"><label class="inv-l" for="inv-msg">Your message</label>
        <p class="inv-note" id="inv-note">Change anything you like. You send it yourself, so we never see who it goes to.</p>
        <textarea id="inv-msg" rows="6" aria-describedby="inv-note"></textarea></div>
        <div class="sc-sheet-f"><p class="inv-stat" id="inv-stat" role="status" aria-live="polite"></p>
        <span class="inv-b"><button type="button" class="sc-btn ghost" data-inv="share" hidden>Share…</button><button type="button" class="sc-btn go" data-inv="copy">Copy message</button></span></div>`;
    d.addEventListener('click', onClick);
    d.addEventListener('close', onClose);
    const box = d.querySelector('#inv-msg');
    // Edited since: what is on the clipboard is no longer this message.
    box.addEventListener('input', () => say(''));
    // Copied by hand (Ctrl+C, or the phone's own menu): the link must still work when pasted.
    box.addEventListener('copy', (e) => {
        if (!S || !e.clipboardData) return;
        e.clipboardData.setData('text/plain', I.fullText(box.value.slice(box.selectionStart, box.selectionEnd), S.row));
        e.preventDefault();
        S.handCopied = true;
    });
    host.appendChild(d);
    return d;
}
function open(source, opener, onClosed) {
    const d = dlg(), row = lesson();
    if (!d || !row || d.open) return;
    S = { row, source, opener, onClosed };
    $('inv-msg').value = I.message(row);
    say('');
    d.querySelector('[data-inv="share"]').hidden = !canShare();
    d.showModal();
    $('inv-h').focus();
    track('invite_open');
}
function onClose() {
    const s = S;
    S = null;
    if (!s) return;
    if (s.onClosed) s.onClosed();
    const o = s.opener;
    const back = o && document.contains(o) && o.getClientRects().length ? o : document.querySelector('#ns-card:not([hidden]) [data-ns]') || $('sc-hero-title');
    if (back) back.focus({ preventScroll: true });
}
// True only when the message really reached the clipboard.
async function copy() {
    const box = $('inv-msg');
    try { await navigator.clipboard.writeText(I.fullText(box.value, S.row)); return true; } catch (e) { /* the old way, below */ }
    if (!S) return false;
    // Inside this sheet: everything outside a modal dialog is inert and can't be selected.
    S.handCopied = false;
    box.focus();
    box.select();
    try { return document.execCommand('copy') && S.handCopied; } catch (e) { return false; }
}
async function onClick(e) {
    const d = $('inv-sheet');
    if (e.target === d) { d.close(); return; }
    const b = e.target.closest('[data-inv]');
    if (!b || !S) return;
    if (b.dataset.inv === 'close') { d.close(); return; }
    if (b.dataset.inv === 'share') {
        try { await navigator.share({ text: I.fullText($('inv-msg').value, S.row) }); } catch (err) { /* she closed it */ }
        return;
    }
    const opened = S;
    say('');
    const ok = await copy();
    if (S !== opened) return;   // closed meanwhile
    say(ok ? I.COPIED : I.NOT_COPIED);
    if (ok) { track('invite_copied'); b.focus(); }
}
window.AAInvite = { open };
