// TEACH IT LIVE, the rules with no page (AA-188, TL1): public/js/live-core.js, and that The Dig, the
// registry and the kit agree about its stops. The browser walk is tests/teach-live-walk.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../public/js/live-core.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const registry = JSON.parse(read('public/data/modules-registry.json'));
const page = read('public/simulations/the-dig/index.html');
const start = () => L.newRecord({ run: 'run12345', lesson: 'the-dig', teacherUid: 't', group: 'mixed', stops: ['meet', 'cut'], order: { meet: ['no', 'same', 'cliff', 'cant'], cut: ['older', 'younger', 'same'] } });
const b = (stop, round, pick, more) => ({ run: 'run12345', stop, round, pick, pace: '', ...more });

test('a class goes lobby, film, vote, count, answers, talk, second vote, rock, next case', () => {
    let r = L.moves.film(start());
    assert.equal(r.phase, 'film');
    r = L.moves.ask(r, 0, 1); assert.deepEqual([r.phase, r.stopId, r.round], ['vote', 'meet', 1]);
    r = L.moves.close(r); assert.equal(r.phase, 'count');
    r = L.moves.show(r, { no: 3, same: 3 }, false); assert.deepEqual([r.phase, r.counts.meet.r1], ['bars', { no: 3, same: 3 }]);
    r = L.moves.talk(r, 1000); assert.equal(r.until, 61000);
    r = L.moves.more(r, 2000); assert.equal(r.until, 91000);
    r = L.moves.ask(r, 0, 2); r = L.moves.show(L.moves.close(r), { no: 6 }, true);
    assert.deepEqual(r.counts.meet, { r1: { no: 3, same: 3 }, r2: { no: 6 }, hands: [2] });
    r = L.moves.rock(r); assert.deepEqual([r.phase, r.done, L.doneStops(r)], ['rock', 1, ['meet']]);
    r = L.moves.ask(r, 1, 1); assert.equal(r.stopId, 'cut');
    const own = L.moves.own(r); assert.equal(own.phase, 'own');
    assert.equal(L.moves.back(own).phase, 'vote', 'back to the vote the class left');
    assert.equal(L.moves.end(own).phase, 'end');
});
test('something to tap first: a stop waits in film, round 0, and no vote is open until the board opens it', () => {
    let r = L.moves.before(L.moves.film(start()), 1);
    assert.deepEqual([r.phase, r.stopId, r.round, L.isBefore(r), L.isLive(r)], ['film', 'cut', 0, true, true]);
    assert.equal(L.isBefore(L.moves.film(start())), false, 'the intro is not a stop');
    r = L.moves.back(L.moves.own(r)); assert.deepEqual([r.phase, r.stopId, r.round], ['film', 'cut', 0], 'everyone back lands on the same step');
    r = L.moves.ask(r, 1, 1); assert.deepEqual([r.phase, r.round, r.done], ['vote', 1, 0]);
});
test('their turn (AA-282): no vote is open, everyone back lands on it, and it belongs to the vote after it', () => {
    let r = L.moves.tryIt(L.moves.before(start(), 1)); assert.deepEqual([r.phase, r.stopId, r.round, L.isTry(r), L.isBefore(r)], ['film', 'cut', L.TRY, true, false]);
    assert.equal(L.isTry(L.moves.film(start())), false, 'the intro is not their turn'); r = L.moves.back(L.moves.own(r)); assert.equal(L.isTry(r), true);
    assert.match(L.trackOf(r, '').map((s) => `${s.label}${s.state === 'on' ? '*' : ''}`).join(' '), /Vote 2\*/); r = L.moves.ask(r, 1, 1); assert.deepEqual([r.phase, r.round], ['vote', 1]);
});
test('back from their own pace lands where the class was in the stop', () => {
    const v = L.moves.ask(start(), 0, 1), shown = L.moves.show(v, { no: 5 }, false);
    assert.equal(L.moves.back(L.moves.own(shown)).phase, 'bars');
    assert.equal(L.moves.back(L.moves.own(L.moves.rock(shown))).phase, 'rock');
});
test('counting: this run, this stop, this round, and a letter the stop has', () => {
    const r = L.moves.ask(start(), 0, 2);
    const all = [b('meet', 2, 'A'), b('meet', 2, 'A'), b('meet', 2, 'D'), b('meet', 1, 'B'), b('', 0, ''), b('cut', 1, 'A'), b('meet', 2, 'E'), { ...b('meet', 2, 'A'), run: 'other' }];
    assert.equal(L.hereOf(r, all), 7); assert.equal(L.answeredOf(r, all), 3);
    assert.deepEqual(L.tally(r, all), { no: 2, same: 0, cliff: 0, cant: 1 });
});
test('70% on one answer is agreement; below it the room is split', () => {
    assert.equal(L.isSplit({ a: 7, b: 3 }), false); assert.equal(L.isSplit({ a: 69, b: 31 }), true); assert.equal(L.isSplit({}), true);
});
test('hands are whole numbers from 0 to 99', () => {
    assert.deepEqual(L.cleanHands(L.moves.ask(start(), 0, 1), { no: '12', same: '-4', cliff: '250', cant: 'x' }), { no: 12, same: 0, cliff: 99, cant: 0 });
});
test('live until it ends or 3 hours pass; an unsaved time is now', () => {
    const now = 1e12, r = { ...start(), changedAt: now - L.OVER_MS + 1000 };
    assert.equal(L.isLive(r, now), true); assert.equal(L.isLive({ ...r, changedAt: now - L.OVER_MS }, now), false);
    assert.equal(L.isLive({ ...r, phase: 'end' }, now), false); assert.equal(L.isLive({ ...r, changedAt: null }, now), true);
    assert.equal(L.isLive({ ...r, phase: 'party' }, now), false); assert.equal(L.isLive(null, now), false);
});
test('the report: both votes, and one case to look at again', () => {
    const stops = [{ id: 'meet', title: 'Met?', answer: 'no' }, { id: 'cut', title: 'The cut', answer: 'younger' }, { id: 'x', title: 'Skipped', answer: 'y' }];
    const { rows, again } = L.reportRows({ meet: { r1: { no: 2, same: 8 }, r2: { no: 9, same: 1 } }, cut: { r1: { younger: 6, older: 4 } } }, stops);
    assert.deepEqual(rows.map((r) => [r.id, r.first, r.second]), [['meet', { hit: 2, of: 10 }, { hit: 9, of: 10 }], ['cut', { hit: 6, of: 10 }, null]]);
    assert.equal(again.id, 'cut');
    assert.equal(L.reportRows({ meet: { r1: { no: 5 } } }, stops).again, null, 'nothing to look at when everyone read it');
    assert.deepEqual(L.reportRows({}, stops), { rows: [], again: null });
});
test('events carry counts of the class only', () => {
    const r = L.moves.show(L.moves.ask(start(), 0, 1), { no: 5 }, false);
    assert.deepEqual(L.endMeta(r, 24), { itemId: 'the-dig', stopsAnswered: 1, count: 24, rounds: 0 });
    const src = ['live-board', 'live-seat', 'live-watch'].map((f) => read(`public/js/${f}.js`)).join('\n');
    const sent = [...src.matchAll(/track\('(\w+)', (\{[^}]*\}|endMeta\([^)]*\))/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual([...new Set(sent.map((x) => x[0]))].sort(), ['live_end', 'live_own_pace', 'live_start']);
    sent.forEach(([, meta]) => assert.doesNotMatch(meta, /uid|name|code|pick/i));
    assert.doesNotMatch(read('public/js/live-seat.js'), /Telemetry/, 'a student sends nothing about a live class');
});
test('addresses: only a lesson the kit knows, and the code stays after the #', () => {
    assert.equal(L.liveUrl('the-dig', 'ABC234'), '/simulations/the-dig/#live=ABC234');
    assert.equal(L.liveUrl('nope', 'ABC234'), null); assert.equal(L.liveUrl('constructor', 'ABC234'), null); assert.equal(L.liveUrl('the-dig', '"><x'), null);
    assert.equal(L.teachUrl('the-dig'), '/simulations/the-dig/#teach');
    assert.deepEqual(L.readHash('#live=abc234'), { as: 'student', code: 'ABC234' }); assert.deepEqual(L.readHash('#teach'), { as: 'teacher', code: '' }); assert.equal(L.readHash('#live'), null);
});
test('the kit, the registry and The Dig name the same live lessons, stops, choices and answers', () => {
    const live = registry.modules.filter((m) => m.classFormat === 'live');
    assert.deepEqual(Object.keys(L.LIVE_LESSONS).sort(), live.map((m) => m.id).sort());
    live.forEach((m) => assert.deepEqual(L.LIVE_LESSONS[m.id], { name: m.name, url: m.url }));
    const cases = [...page.matchAll(/\{id:'(\w+)',title:'((?:[^'\\]|\\.)*)'(?:,challenge:1)?[\s\S]*?opts:\[(.*?)\]\],/g)].map(([, id, title, o]) => {
        const ops = [...o.matchAll(/\['(\w+)','(?:[^'\\]|\\.)*'(,1)?/g)];
        return { id, title: title.replace(/\\'/g, "'"), choices: ops.map((x) => x[1]), answer: ops.find((x) => x[2])[1] };
    });
    assert.deepEqual(live.find((m) => m.id === 'the-dig').liveStops.map(({ id, title, choices, answer }) => ({ id, title, choices, answer })), cases);
});
test('Privacy & Security (AA-189): its four stops are Cases 2 to 5, as the registry has them', () => {
    const lab = read('public/jsh/digital-decisions-lab/privacy-security/index.html'), row = registry.modules.find((m) => m.id === 'privacy-security');
    const src = lab.slice(lab.indexOf('        STOPS = ['), lab.indexOf('        return STOPS;'));
    const stops = [...src.matchAll(/\.\.\.at\('(\w+)'\)[\s\S]*?opts: \[(\[.*?\])\],\n/g)].map(([, id, o]) => {
        const ops = [...o.matchAll(/\['(\w+)', (?:'\w+'|\w+\((?:'\w+'(?:, )?)+\))(, 1)?\]/g)];
        return { id, choices: ops.map((x) => x[1]), answer: ops.filter((x) => x[2]).map((x) => x[1]).join() };
    });
    assert.deepEqual(row.liveStops.map(({ id, choices, answer }) => ({ id, choices, answer })), stops);
    const titles = new Function(`return ${/CASE_TITLES = (\[[^\]]*\])/.exec(lab)[1]}`)();
    const at = new Function(`return ${/LIVE_CASE = (\{[^}]*\})/.exec(lab)[1]}`)();
    assert.deepEqual(Object.values(at), [1, 2, 3, 4]); assert.deepEqual(row.liveStops.map((s) => s.title), Object.values(at).map((i) => titles[i]));
    // Every stop is one of the skills the lab already teaches, and nothing calls a vote anonymous.
    row.liveStops.forEach((s) => assert.ok(JSON.stringify({ ...row, liveStops: 0 }).includes(s.skill), s.skill));
    assert.doesNotMatch(lab + read('public/jsh/shared/lab-live.js') + read('public/js/live-board.js') + read('public/js/live-seat.js').replace('anonymousSessionOnly', ''), /anonymous (?:vote|answer|poll)|votes? (?:is|are) anonymous/i);
    assert.doesNotMatch(read('public/jsh/shared/lab-live.js'), /<input|<textarea|contenteditable|prompt\(/);
});
test('Real World Ready (AA-205): four stops in each lab, Cases 2 to 5, as the registry has them', () => {
    const adapter = read('public/jsh/real-world-ready-lab/rwr-live.js');
    assert.match(adapter, /STOP_IDS = \['c2', 'c3', 'c4', 'c5'\], ALONE = 5;/);
    for (const id of ['reading-the-room', 'conflict-has-a-winner', 'money-as-a-skill']) {
        const lab = read(`public/jsh/real-world-ready-lab/${id}/index.html`), row = registry.modules.find((m) => m.id === id);
        const own = (name) => JSON.parse(new RegExp(`const ${name} = (.*);\\n`).exec(lab)[1]);
        const titles = own('CASE_TITLES'), dealt = own('DEALT'), best = own('BEST');
        assert.deepEqual(row.liveStops.map(({ id: q, title, choices, answer }) => ({ q, title, choices, answer })), ['c2', 'c3', 'c4', 'c5'].map((q, i) => ({ q, title: titles[i + 1], choices: dealt[q], answer: best[q] })));
        row.liveStops.forEach((s, i) => assert.ok(row.items[String(i + 1)].skills.includes(s.skill), `${id} ${s.skill}`));
        assert.doesNotMatch(lab + adapter, /anonymous (?:vote|answer|poll)|votes? (?:is|are) anonymous/i);
    }
    // 988 is each student's own screen: the board never has Case 6's reply. Nothing takes typed text.
    assert.doesNotMatch(adapter, /c6\.extra|<input|<textarea|contenteditable|prompt\(/);
});
test('the switch is per lesson: on the live site a lesson that is off shows only to a tester who asked', () => {
    const cfg = (host, search = '') => { const w = { location: { hostname: host, search, href: '', pathname: '/' }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }; w.window = w; new Function('window', 'location', 'sessionStorage', 'localStorage', 'document', 'URLSearchParams', read('public/js/site-config.js'))(w, w.location, w.sessionStorage, w.localStorage, { documentElement: { dataset: {}, classList: { add() {} } }, addEventListener() {} }, URLSearchParams); return w.AG_CONFIG; };
    const src = /PRODUCTION_TEACH_LIVE = (\{[^}]*\})/.exec(read('public/js/site-config.js'))[1], on = new Function(`return ${src}`)();
    assert.deepEqual(Object.keys(on).sort(), Object.keys(L.LIVE_LESSONS).sort(), 'every live lesson has its own switch');
    const live = cfg('allgoodacademy.com'), some = { uid: 'x', email: 'teacher@school.org', displayName: 'A Teacher' };
    for (const id of Object.keys(on)) { assert.equal(!!live.teachLiveFor(some, id), on[id]); assert.equal(!!cfg('127.0.0.1').teachLiveFor(some, id), true); assert.equal(!!cfg('allgoodacademy.com', '?live=preview').teachLiveFor(some, id), on[id]); }
    assert.equal(!!live.teachLiveFor(some, 'no-such-lesson'), false);
});
test('nothing in the kit takes typed text: the only input is a hand count', () => {
    const src = ['live-board', 'live-seat'].map((f) => read(`public/js/${f}.js`)).join('\n');
    assert.doesNotMatch(src, /<textarea|contenteditable|type="text"|prompt\(/);
    assert.deepEqual([...new Set([...src.matchAll(/<input type="(\w+)"/g)].map((m) => m[1]))].sort(), ['number', 'radio']);
});

// ---- MISSION CONTROL (AA-217) ------------------------------------------------------------------------
test('the track: where the class is, what it did, and never a skipped vote shown as done', () => {
    const say = (rec, view) => L.trackOf(rec, view).map((s) => `${s.label}${s.state === 'on' ? '*' : s.state === 'did' ? '+' : ''}`).join(' ');
    let r = start(); assert.equal(say(r), 'Join* 1 2 Solo Debrief');
    r = L.moves.film(r); assert.equal(say(r), 'Join* 1 2 Solo Debrief');
    r = L.moves.ask(r, 0, 1); assert.equal(say(r), 'Join+ Vote 1* 2 Solo Debrief');
    r = L.moves.show(L.moves.close(r), { no: 5 }, false); r = L.moves.rock(r); assert.equal(say(r), 'Join+ Vote 1* 2 Solo Debrief');
    assert.equal(say(L.moves.before(r, 1)), 'Join+ 1+ Vote 2* Solo Debrief', 'something to tap first is part of its vote');
    const own = L.moves.own(r); assert.equal(say(own), 'Join+ 1+ 2 Solo* Debrief', 'vote 2 never happened');
    assert.equal(say(own, 'debrief'), 'Join+ 1+ 2 Solo+ Debrief*'); assert.equal(say(L.moves.end(own)), 'Join+ 1+ 2 Solo+ Debrief*');
});
test('the board ends on the vote that moved most, and says nothing when none went up', () => {
    const row = (title, a, b) => ({ title, first: { hit: a, of: 10 }, second: b == null ? null : { hit: b, of: 10 } });
    assert.equal(L.bestMove([row('x', 2, 4), row('y', 1, 9), row('z', 3)]).title, 'y');
    assert.equal(L.bestMove([row('x', 5, 5), row('y', 6, 2), row('z', 3)]), null); assert.equal(L.bestMove([]), null);
});
test('the private view: whether, never what; it adds up what it has seen and guesses nothing', () => {
    const v = (uid, stop, round, voted = true, pace = '', run = 'run12345') => ({ uid, run, stop, round, voted, pace });
    const kids = [{ uid: 'a', name: 'Ace' }, { uid: 'b', name: 'Bee' }, { uid: 'c', name: 'Cleo' }], rows = (w, r) => Object.fromEntries(L.whoRows(w, r, kids).map((x) => [x.name, x]));
    let r = L.moves.ask(start(), 0, 1), w = L.whoSees(L.newWho(), r, [v('a', 'meet', 1), v('b', '', 0, false), v('zz', 'meet', 1, true, '', 'an-old-run')]);
    let t = rows(w, r);
    assert.deepEqual([t.Ace.votes, t.Ace.waiting], [['yes', ''], false]); assert.deepEqual([t.Bee.here, t.Bee.votes, t.Bee.waiting], [true, ['', ''], true], 'still open: nobody has missed it yet');
    assert.deepEqual([t.Cleo.here, t.Cleo.waiting], [false, false], 'not on a device: not waited for');
    assert.ok(!w.here.has('zz'), 'a ballot from an earlier class counts for nothing');
    r = L.moves.show(L.moves.close(r), { no: 1 }, false); w = L.whoSees(w, r, [v('a', 'meet', 1), v('b', '', 0, false)]);
    assert.deepEqual(rows(w, r).Bee.votes, ['missed', '']);
    // The second vote waits for everyone again; then a new vote is written over the old one.
    r = L.moves.ask(r, 0, 2); w = L.whoSees(w, r, [v('a', 'meet', 1), v('b', 'meet', 2)]); t = rows(w, r);
    assert.deepEqual([t.Ace.waiting, t.Ace.votes[0], t.Bee.waiting, t.Bee.votes[0]], [true, 'yes', false, 'yes']);
    r = L.moves.show(L.moves.close(r), { no: 2 }, false); r = L.moves.ask(L.moves.rock(r), 1, 1); w = L.whoSees(w, r, [v('a', 'cut', 1)]);
    assert.deepEqual(rows(w, r).Ace.votes, ['yes', 'yes'], 'the first vote is remembered after its ballot is gone');
    // Alone, and after End class, when every ballot is deleted.
    r = L.moves.own(r); w = L.whoSees(w, r, [v('a', 'cut', 1, true, 'done'), v('b', 'meet', 2, true, 'mesa')]); t = rows(w, r);
    assert.deepEqual([t.Ace.alone, t.Ace.waiting, t.Bee.alone, t.Bee.waiting, t.Cleo.alone], ['Finished', false, 'Last part', true, '']);
    t = rows(w, L.moves.end(r)); assert.deepEqual([t.Ace.alone, t.Bee.alone, t.Bee.waiting], ['Finished', 'Not finished', false]);
    // Opened late: the votes it never saw are not known, so nobody is said to have missed one.
    const late = L.whoSees(L.newWho(), { ...r, phase: 'vote', stop: 1, stopId: 'cut', round: 1 }, [v('a', 'cut', 1)]);
    assert.deepEqual(rows(late, { ...r, phase: 'vote', stop: 1, stopId: 'cut', round: 1 }).Ace.votes, ['', 'yes']);
    // Hands: no names for that vote.
    const h = L.moves.show(L.moves.ask(start(), 0, 1), { no: 9 }, true); assert.equal(rows(L.whoSees(L.newWho(), h, [v('a', '', 0, false)]), h).Ace.votes[0], 'hands');
    assert.deepEqual([...L.whoSees(w, { ...start(), run: 'another-run' }, []).here], [], 'a new class starts empty');
});
test('the private view reads a pick once, as yes or no, writes nothing, and puts no name in an event', () => {
    const src = read('public/mission-control/live-view.js'), code = src.replace(/^\s*\/\/.*$/gm, '');
    assert.equal((code.match(/\.pick\b/g) || []).length, 1); assert.match(code, /voted: !!b\.pick/);
    assert.doesNotMatch(code, /setDoc|updateDoc|addDoc|writeBatch|deleteDoc|localStorage|sessionStorage|Telemetry|gtag|console\.(log|info)/);
    assert.doesNotMatch(read('public/js/live-board.js'), /nickname|displayName|classroom_members/, 'the board never reads a student\'s name');
});
test('every live lesson has its takeaway, and the board\'s end has no report', () => {
    const at = { 'talking-through-conflict': 'public/simulations/talking-through-conflict/play.js', 'the-dig': 'public/simulations/the-dig/index.html', 'la-habana': 'public/espanol/la-habana/live.js', 'espanol-n1-u1': 'public/espanol/nivel-1/js/live.js', 'la-selva': 'public/espanol/la-selva/live.js', 'el-mundial': 'public/espanol/el-mundial/live.js', 'el-viaje': 'public/espanol/el-viaje/live.js', 'math-with-jodi': 'public/jsh/math-with-jodi/js/live.js', 'the-figure-it-out-fair': 'public/simulations/the-figure-it-out-fair/live.js', 'what-did-you-just-tell-it': 'public/simulations/what-did-you-just-tell-it/index.html', 'privacy-security': 'public/jsh/digital-decisions-lab/privacy-security/index.html', ...Object.fromEntries(['reading-the-room', 'conflict-has-a-winner', 'money-as-a-skill'].map((x) => [x, `public/jsh/real-world-ready-lab/${x}/index.html`])) };
    assert.deepEqual(Object.keys(at).sort(), Object.keys(L.LIVE_LESSONS).sort()); for (const [id, p] of Object.entries(at)) assert.match(read(p), /takeaway:\s*\{\s*head:/, id);
});
test('Mission Control\'s switch: off on the live site, on for staging and a tester who asked', () => {
    const cfg = (host, search = '') => { const store = {}, w = { location: { hostname: host, search, href: '', pathname: '/' }, sessionStorage: { getItem: (k) => store[k] || null, setItem(k, v) { store[k] = v; }, removeItem() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }; w.window = w; new Function('window', 'location', 'sessionStorage', 'localStorage', 'document', 'URLSearchParams', read('public/js/site-config.js'))(w, w.location, w.sessionStorage, w.localStorage, { documentElement: { dataset: {}, classList: { add() {} } }, addEventListener() {} }, URLSearchParams); return w.AG_CONFIG; };
    const on = /PRODUCTION_MISSION_CONTROL = (true|false);/.exec(read('public/js/site-config.js'))[1] === 'true', some = { uid: 'x', email: 'teacher@school.org' }, uat = { uid: 'y', email: 'uat-test-2026@example.com' };
    assert.equal(!!cfg('allgoodacademy.com').missionControlFor(some), on); assert.equal(!!cfg('allgoodacademy.com', '?live=preview').missionControlFor(some), on, 'asking is not enough');
    assert.equal(!!cfg('allgoodacademy.com').missionControlFor(uat), on); assert.equal(!!cfg('allgoodacademy.com', '?live=preview').missionControlFor(uat), true); assert.equal(!!cfg('127.0.0.1').missionControlFor(some), true);
});
test('off the screen together (AA-268): after the last vote, no ballot, and everyone goes on from there', () => {
    const rec = { ...L.moves.together({ stop: 3, stops: ['cassandra', 'victoria', 'daniela', 'ana'], order: { ana: [] }, stopId: 'ana', phase: 'rock', round: 1 }) }; assert.deepEqual([rec.phase, rec.round], ['film', L.TOGETHER]);
    assert.ok(L.isTogether(rec)); assert.ok(!L.isTogether({ phase: 'film', round: 0 })); assert.ok(!L.isTogether({ phase: 'film', round: 3 })); assert.ok(!L.isTogether({ phase: 'vote', round: 1, stopId: 'ana' }));
    assert.match(read('firestore.rules'), /phase == 'vote'/, 'a ballot needs an open vote');
});
