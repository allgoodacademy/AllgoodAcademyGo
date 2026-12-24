// THE "TURN OFF ACTIVITY TRACKING" BUTTON (AA-192, PO1). Runs on /privacy.html and nowhere else.
//
//   not in a class    the button: this browser's switch (/js/activity-off.js)
//   in a class        no button: the section's "Email us" line is what they use. An admin turns it
//                     off for the account, on every device (docs/playbook/activity-off.md)
//   already off       says so; off on this browser alone also offers a way back on
//   storage blocked   says the choice can't be saved here, and never that tracking is off
//
// The class check reads this browser's own profile and memberships. It never creates an account:
// waitForAuthReady() only reports the one that is already here. If the check fails, the button
// shows: it stops new records either way, and the "Email us" line is always on the page.
//
// Pressing it adds 1 to a plain daily count (pageviews_daily, path /privacy/activity-off/): no uid,
// no nickname, nothing about who pressed it.
import { deviceOff, setDeviceOff, KEY } from '/js/activity-off.js';

const $ = (id) => document.getElementById(id);
const box = $('activity-box'), say = $('activity-status'), btn = $('activity-btn'), each = $('activity-each');
const WORDS = {
    on: 'Activity tracking is on in this browser.',
    off: 'Activity tracking is off in this browser.',
    offAccount: 'Activity tracking is off for this student, on every device.',
    blocked: 'Your browser is blocking storage for our site, so this choice can\u2019t be saved here.',
    notSaved: 'Your browser didn\u2019t save that choice, so nothing changed.',
};
let student = { inClass: false, accountOff: false };
let core = null;

// `words` is what a press just did. With tracking on and nothing pressed, the button says it all.
function draw(words = '') {
    const off = deviceOff();
    say.textContent = words || (student.accountOff ? WORDS.offAccount : off === null ? WORDS.blocked : off ? WORDS.off : '');
    btn.hidden = off === null || student.accountOff || (student.inClass && !off);
    btn.textContent = off ? 'Turn activity tracking back on' : 'Turn off activity tracking on this device';
    each.hidden = btn.hidden || off;
    if (each.hidden) btn.removeAttribute('aria-describedby'); else btn.setAttribute('aria-describedby', 'activity-each');
    box.hidden = btn.hidden && !say.textContent;
}

async function whoIsHere() {
    core = await import('/js/auth-core.js').then(() => window.AuthCore);
    const user = await core.waitForAuthReady();
    if (!user) return { inClass: false, accountOff: false };
    const me = await core.getAccount(user.uid);
    if (me.role === 'teacher') return { inClass: false, accountOff: false };
    if (me.classroomCode) return { inClass: true, accountOff: me.activityOff };
    const { collection, query, where, limit, getDocs } = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
    const mine = await getDocs(query(collection(core.db, 'artifacts', core.appId, 'classroom_members'), where('uid', '==', user.uid), limit(1)));
    return { inClass: !mine.empty, accountOff: me.activityOff };
}

btn.addEventListener('click', async () => {
    const turnOff = deviceOff() !== true;
    if (!setDeviceOff(turnOff)) { draw(WORDS.notSaved); return; }
    draw(turnOff ? WORDS.off : WORDS.on);
    if (turnOff) import('/js/pageview.js').then((m) => m.recordPageView('/privacy/activity-off/')).catch(() => {});
    // A class teacher's note goes when the family turns tracking back on.
    else if (core) core.clearDeviceOff().catch((e) => console.warn('[activity-off] note not cleared', e && e.code));
});
window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) draw(); });   // changed in another tab

// The button waits for the class check, but not for long; a late answer still redraws it.
const check = whoIsHere().then((s) => { student = s; }, (e) => { console.warn('[activity-off] could not check for a class', e && (e.code || e.message)); });
await Promise.race([check, new Promise((r) => setTimeout(r, 4000))]);
draw();
box.dataset.ready = '1';
check.then(() => { if (student.inClass || student.accountOff) draw(); });
