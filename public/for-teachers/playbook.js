// A playbook page (AA-261). For a signed-in teacher, Teach it live and Assign it go where they do on
// the lesson's own page in the dashboard; for anyone else they stay links to sign-in.
import { recordAction, gaParams } from '/mission-control/track.js';
import { wireGuides } from '/js/guide-actions.js';
import { hinted, teacher, isPro, stampProGuide } from './teacher.js';

// A paid guide (scripts/build-for-teachers.js planButton) is a Download for a Pro teacher. For anyone else it stays the
// Teachers Pay Teachers link. storage.rules decides who gets the file, whatever this page shows.
async function proGuide(user) {
    const box = document.querySelector('[data-pro-guide]');
    if (!box || !await isPro(user)) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ft-btn white'; b.textContent = 'Download';
    b.dataset.guidePath = box.dataset.proPath; b.dataset.guideId = box.dataset.proGuide;
    const note = box.querySelector('.ft-paid-note');
    note.setAttribute('role', 'status'); note.textContent = 'Included with your Pro plan.';
    box.replaceChildren(b, note);
}
if (hinted()) {
    let user = null;
    teacher().then((t) => {
        if (!t) return;
        user = t.user;
        document.querySelectorAll('[data-teacher-href]').forEach((a) => { a.href = a.dataset.teacherHref; });
        return proGuide(user);
    });
    wireGuides({
        track: (name, params) => { recordAction(name, params); if (typeof window.gtag === 'function') window.gtag('event', name, gaParams(params)); },
        proUsed() { if (user) stampProGuide(user); },
        fail(message) { const n = document.querySelector('.ft-paid-note'); if (n) n.textContent = message; },
    });
}
