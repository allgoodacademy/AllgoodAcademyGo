// TEACH IT LIVE, the ballots nobody deleted (AA-188, TL1). When a class ends, the board deletes every
// ballot (public/js/live-board.js). A teacher who shuts the laptop instead leaves them behind, so once
// a day this deletes the ballots of every class whose live record has ended, is gone, or has not
// changed for 3 hours (nobody can vote in it by then: firestore.rules 6g). A class that is live right
// now is left alone. It also marks a stale record ended.
// Reads: one per ballot still stored plus one per class they are in, so it grows with what was
// left behind that day, never with the size of the database. No name or letter is ever logged.
const OVER_MS = 3 * 60 * 60 * 1000;
const toMs = (t) => (!t ? 0 : typeof t === 'number' ? t : typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : 0);

async function sweepBallots({ db, appId, now = Date.now, log = console }) {
    const prefix = `artifacts/${appId}/classrooms/`;
    const byClass = new Map();
    // select() with no fields: the sweep needs to know a ballot is there, never what it says.
    for (const d of (await db.collectionGroup('live_ballots').select().get()).docs) {
        if (!d.ref.path.startsWith(prefix)) continue;
        const cls = d.ref.parent.parent;
        if (!byClass.has(cls.path)) byClass.set(cls.path, { cls, refs: [] });
        byClass.get(cls.path).refs.push(d.ref);
    }
    let classes = 0, ballots = 0;
    for (const { cls, refs } of byClass.values()) {
        const live = await cls.collection('live').doc('now').get();
        const r = live.exists ? live.data() : null;
        if (r && r.phase !== 'end' && now() - toMs(r.changedAt) < OVER_MS) continue;
        for (let i = 0; i < refs.length; i += 400) {
            const batch = db.batch();
            refs.slice(i, i + 400).forEach((x) => batch.delete(x));
            await batch.commit();
        }
        if (r && r.phase !== 'end') await live.ref.update({ phase: 'end' });
        classes += 1; ballots += refs.length;
    }
    log.info('live ballot sweep', { classes, ballots });
    return { classes, ballots };
}
module.exports = { sweepBallots, OVER_MS };
