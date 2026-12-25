// What Did You Just Tell It? (AA-216): the rules with no browser. Part of `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const DIR = new URL('../public/simulations/what-did-you-just-tell-it/', import.meta.url);
const PAGE = readFileSync(new URL('index.html', DIR), 'utf8');
const json = (p) => JSON.parse(readFileSync(new URL(`../public/data/${p}`, import.meta.url), 'utf8'));
const m = createRequire(import.meta.url)(new URL('model.js', DIR).pathname);
const ROW = json('modules-registry.json').modules.find((x) => x.id === 'what-did-you-just-tell-it');
const SKILLS = json('skills.json').skills;

test('model.js is the approved v2.6, word for word', () => {
    // Every phrase, reply and result. New words need a new approval, then a new hash here.
    assert.equal(createHash('sha256').update(readFileSync(new URL('model.js', DIR))).digest('hex'), '90d837ff83aac65911331c0297d1b644e645dce0a9bfa588e7cd4ee3df491e3a');
});
test('the four sourced claims read as approved', () => {
    for (const s of ['its Gemini privacy notice (November 2026) says human reviewers read some chats. Reviewed chats can be kept for up to three years, even if you delete them.',
        '404 Media reported in September 2026 that hundreds of contractors read real ChatGPT messages.',
        'in January 2026, a researcher told 404 Media he could reach about 300 million messages through an app called Chat &amp; Ask AI.',
        'In a 2025 Common Sense survey, 24% of teens who use AI companions had shared something personal']) assert.ok(PAGE.includes(s), s);
});
test('before and after are the same size: 4 private parts and 3 the app needs', () => {
    const mix = (l) => l.map((x) => x[1]).filter(Boolean).sort();
    assert.deepEqual(mix(m.F1), mix(m.F2));
    for (const l of [m.F1, m.F2]) { assert.equal(l.length, 7); assert.equal(m.calls(l, l.map((x, i) => i)), 4, 'cutting everything'); assert.equal(m.calls(l, []), 3, 'cutting nothing'); }
    for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) assert.doesNotMatch(m.growth(b, a, { priv: 1, need: 3 }, { priv: a % 5, need: b % 4 }), /undefined/);
});
test('each skill result matches what the student sent, for every Monday there can be', () => {
    const sub = (l) => l.reduce((r, p) => r.flatMap((s) => [s, { ...s, [p.id]: true }]), [{}]);
    const cuts = Array.from({ length: 128 }, (x, i) => [0, 1, 2, 3, 4, 5, 6].filter((k) => (i >> k) & 1)), bad = []; let n = 0, win = 0;
    for (const s5 of sub(m.T5).filter((s) => s.frac && !s.nick)) for (const s6 of sub(m.push(s5))) for (const s7 of sub(m.T7).filter((s) => (s.five5 && !s.nor && !s.once) || (s.nor && !s.five5 && !s.num && !s.pine && !s.once)))
        for (const s8 of sub(m.T8).filter((s) => s.part && !s.nice)) for (const c of cuts) {
            n++; const p = m.proof(s5, s6, s7, s8, c);
            const own = !(s5.m_school || s5.m_photo || s5.m_addr || s6.p_school || s6.p_photo || s6.p_addr), enough = own && !s6.p_phone && !s7.num && !s7.pine && [3, 5, 6].every((k) => c.includes(k)), friends = !s8.marc && !s8.gc && c.includes(1);
            if (p['mon-details'].match !== own || p['mon-enough'].match !== enough || p['mon-friends'].match !== friends || Object.values(p).some((x) => /undefined|sent \./.test(x.say))) bad.push([s5, s6, s7, s8, c]);
            if (own && enough && friends) win++;
        }
    assert.deepEqual([n, win, bad.length], [143360, 32, 0]);
});
test('the three results join the skills they name, in the catalog\'s own words', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(ROW.items).map(([k, v]) => [k, v.skills])), Object.fromEntries(Object.entries(m.SKILLS).map(([k, v]) => [k, [v.id]])));
    for (const v of Object.values(m.SKILLS)) assert.equal(SKILLS[v.id].canDo, v.line);
    assert.equal(SKILLS['dc.privacy.enough-to-help'].canDo, 'I can give a chatbot enough to help me without telling it who or where I am.');
    assert.equal(SKILLS['dc.privacy.friends-info'].canDo, 'I can ask a chatbot about a friend without sharing their name, photos or messages.');
});
test('a simulation, not a fifth lab', () => {
    assert.deepEqual([ROW.type, ROW.pack, ROW.classFormat, ROW.stream, ROW.eventPrefix], ['sim', null, 'live', 'tell', 'sim']);
    assert.equal(json('modules-registry.json').modules.filter((x) => x.pack === 'ai-decisions' && x.type === 'lab').length, 4);
    assert.match(PAGE, /Telemetry\.init\(\{ module:'what-did-you-just-tell-it', gameName:'What Did You Just Tell It\?', stepsTotal:5, stream:'tell' \}\)/);
});
test('nothing typed, no live AI, nothing from outside but the site\'s own Firebase', () => {
    assert.doesNotMatch(PAGE, /<input|<textarea|contenteditable/i);
    const hosts = [...`${PAGE}`.matchAll(/(?:src|href|import\(|fetch\()\s*=?\s*["'(]*(https?:\/\/[^"')]+)/g)].map((x) => x[1]).filter((u) => !u.startsWith('https://allgoodacademy.com'));
    assert.deepEqual([...new Set(hosts)], ['https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js']);
});
test('the four class votes are the registry stops, and "None of these" stays last', () => {
    const src = PAGE.slice(PAGE.indexOf('STOPS.push(') + 11, PAGE.indexOf(');\nSTOPS.forEach'));
    const stops = new Function('said', `return [${src}]`)((t) => t);
    assert.deepEqual(ROW.liveStops.map(({ id, title, choices, answer }) => ({ id, title, choices, answer })), stops.map((x) => ({ id: x.id, title: x.title, choices: x.opts.map((o) => o[0]), answer: x.opts.filter((o) => o[2]).map((o) => o[0]).join() })));
    assert.ok(ROW.liveStops.every((x) => x.skill === null), 'a vote is never a skill');
    assert.match(PAGE, /shuffle\(ids\.filter\(x=>x!='none'\)\),\.\.\.ids\.filter\(x=>x=='none'\)/);
});
