// A playbook page (AA-261). For a signed-in teacher, Teach it live and Assign it go where they do on
// the lesson's own page in the dashboard; for anyone else they stay links to sign-in.
import { recordAction, gaParams } from '/mission-control/track.js';
import { wireGuides } from '/js/guide-actions.js';
import { hinted, teacher } from './teacher.js';

if (hinted()) {
    teacher().then((t) => { if (t) document.querySelectorAll('[data-teacher-href]').forEach((a) => { a.href = a.dataset.teacherHref; }); });
    wireGuides({ track: (name, params) => { recordAction(name, params); if (typeof window.gtag === 'function') window.gtag('event', name, gaParams(params)); }, proUsed() {}, fail() {} });
}
