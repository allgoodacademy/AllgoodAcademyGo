// TEACH IT LIVE: "is this class live right now?" (AA-188, TL1). For the student's Home and /join/.
// Requires /js/auth-core.js first (window.AuthCore), like every page.
// Cost: watchLive is one listener on one document per class (1 read, then 1 per move on the board
// while the page is open); liveNow is one read.
import { doc, getDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { LIVE_LESSONS, OVER_MS, isLive, liveUrl, toMs } from '/js/live-core.js';

const ref = (code) => { const c = window.AuthCore; return doc(c.db, 'artifacts', c.appId, 'classrooms', code, 'live', 'now'); };
// { code, lesson, name, url } while the class is live on a lesson this build knows, else null.
const shown = (code, rec) => {
    const url = isLive(rec) ? liveUrl(rec.lesson, code) : null;
    return url ? { code, lesson: rec.lesson, name: LIVE_LESSONS[rec.lesson].name, url } : null;
};

export async function liveNow(code) {
    try { const s = await getDoc(ref(code)); return s.exists() ? shown(code, s.data()) : null; } catch (e) { return null; }
}

// watchLive(codes, cb): cb([live classes]) whenever that list changes. Returns stop(). A class whose
// record can't be read (a student from before the join table) is simply never live here.
export function watchLive(codes, cb) {
    const now = new Map();
    let last = '[]', timer = 0, stopped = false;
    const emit = () => {
        if (stopped) return;
        clearTimeout(timer);
        const list = [], ends = [];
        for (const [code, rec] of now) {
            const s = shown(code, rec);
            if (s) { list.push(s); if (rec.changedAt) ends.push(toMs(rec.changedAt) + OVER_MS); }
        }
        if (ends.length) timer = setTimeout(emit, Math.max(1000, Math.min(...ends) - Date.now() + 500));
        const key = JSON.stringify(list);
        if (key !== last) { last = key; cb(list); }
    };
    const stops = codes.map((code) => onSnapshot(ref(code), (s) => { now.set(code, s.exists() ? s.data() : null); emit(); }, () => { now.delete(code); emit(); }));
    return () => { stopped = true; clearTimeout(timer); stops.forEach((f) => { try { f(); } catch (e) { /* gone */ } }); };
}
