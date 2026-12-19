// WATCH + ANSWER: THE PURE PART (AA-129, WA1, 2026-12-19). No DOM, no Firebase: the same file
// runs in the browser (window.WatchCore, loaded by every Watch + Answer page) and in Node
// (require: scripts/check-modules.js, tests/watch-core.test.mjs, tests/video-walk.test.mjs).
//
// What lives here, because more than one reader needs it to agree:
//   - validateWatch(json, { exists })  the watch.json schema 1 rules (docs/videos.md). check-modules
//                                      fails the build on any problem it returns.
//   - MODES / resolveMode()            the four ways a video runs and how an assignment picks one.
//   - gateTime()                       how far an Answer-to-finish scrubber may go.
//   - isFinished()                     the finish rule per mode.
//   - quartilesCrossed()               which video_progress marks a new watched point passes.
//   - optionOrder()                    the order a stop's options are drawn in (shuffle: true only).
//   - classBarsVisible()               class answer bars need at least 5 answers in the class.
//   - parseVtt() / fmtTime()           captions and the transcript; "3:07".
//
// The format is the contract (decision 6): a future engine reads the same watch.json, so change
// the rules here and in docs/videos.md together.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.WatchCore = api;
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const SCHEMA = 1;
    // How a video runs. 'choose' is what an unassigned student gets (and "Students choose"):
    // the start card offers Just watch or Watch + think. The student's pick becomes the play mode.
    //   assignment modes (stored with an assignment): answer | watch | choose
    //   play modes (what video_start reports):         answer | watch | think   (+ present, teacher)
    const ASSIGN_MODES = ['answer', 'watch', 'choose'];
    const DEFAULT_ASSIGN_MODE = 'answer';
    const MIN_CLASS_ANSWERS = 5;
    const FINISH_PCT = 95;
    const QUARTILES = [25, 50, 75, 95];
    const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;

    /** The assignment mode for one video, from the assignment's own map entry (or none). */
    function resolveMode(assigned, raw) {
        if (!assigned) return 'choose';
        return ASSIGN_MODES.includes(raw) ? raw : DEFAULT_ASSIGN_MODE;
    }

    /** Every problem with a watch.json, as plain sentences ([] when it is fine).
     *  `exists(relPath)` says whether a media file beside it exists (omit to skip that check). */
    function validateWatch(w, { exists, id } = {}) {
        const p = [];
        if (!w || typeof w !== 'object') return ['is not a JSON object'];
        if (w.schema !== SCHEMA) p.push(`schema must be ${SCHEMA} (got ${JSON.stringify(w.schema)})`);
        if (id && w.id !== id) p.push(`id must be "${id}" (got ${JSON.stringify(w.id)})`);
        if (typeof w.title !== 'string' || !w.title.trim()) p.push('needs a title');
        const dur = w.duration;
        if (!(typeof dur === 'number' && dur > 0)) p.push(`duration must be a number of seconds above 0 (got ${JSON.stringify(dur)})`);
        const media = w.media || {};
        if (typeof media.mp4 !== 'string' || !media.mp4) p.push('media.mp4 is missing');
        if (typeof media.poster !== 'string' || !media.poster) p.push('media.poster is missing');
        const caps = Array.isArray(media.captions) ? media.captions : [];
        if (!caps.length) p.push('media.captions needs at least one track (captions are not burned in)');
        caps.forEach((c, k) => { if (!c || typeof c.src !== 'string' || !c.lang) p.push(`media.captions[${k}] needs lang and src`); });
        if (exists) {
            for (const f of [media.mp4, media.poster, ...caps.map((c) => c && c.src)].filter((x) => typeof x === 'string' && x)) {
                if (!exists(f)) p.push(`media file ${f} does not exist beside watch.json`);
            }
        }
        const chapters = Array.isArray(w.chapters) ? w.chapters : [];
        chapters.forEach((c, k) => {
            if (!c || typeof c.t !== 'number' || c.t < 0 || (dur > 0 && c.t >= dur)) p.push(`chapters[${k}] t must fall inside the duration`);
            if (!c || typeof c.label !== 'string' || !c.label) p.push(`chapters[${k}] needs a label`);
        });
        const stops = Array.isArray(w.stops) ? w.stops : null;
        if (!stops) { p.push('stops must be a list (it can be empty)'); return p; }
        const ids = new Set();
        let last = -1;
        stops.forEach((s, k) => {
            const at = `stops[${k}]${s && s.id ? ` (${s.id})` : ''}`;
            if (!s || typeof s !== 'object') { p.push(`${at} is not an object`); return; }
            if (typeof s.id !== 'string' || !ID.test(s.id)) p.push(`${at} id must be lowercase letters, digits and dashes`);
            else if (ids.has(s.id)) p.push(`${at} id is used twice`);
            ids.add(s.id);
            if (typeof s.t !== 'number' || !(s.t > 0) || (dur > 0 && s.t > dur)) p.push(`${at} t (${s.t}) must fall inside the duration (0 to ${dur})`);
            else if (s.t <= last) p.push(`${at} must come after the stop before it`);
            if (typeof s.t === 'number') last = s.t;
            if (s.kind !== 'check' && s.kind !== 'reflection') p.push(`${at} kind must be "check" or "reflection"`);
            if (typeof s.prompt !== 'string' || !s.prompt.trim()) p.push(`${at} needs a prompt`);
            const opts = Array.isArray(s.options) ? s.options : [];
            if (opts.length < 2) p.push(`${at} needs at least two options (every stop is tap-to-choose)`);
            const oids = new Set();
            opts.forEach((o, j) => {
                if (!o || typeof o.id !== 'string' || !ID.test(o.id)) p.push(`${at} options[${j}] id must be lowercase letters, digits and dashes`);
                else if (oids.has(o.id)) p.push(`${at} option id "${o.id}" is used twice`);
                if (o && o.id) oids.add(o.id);
                if (!o || typeof o.text !== 'string' || !o.text.trim()) p.push(`${at} options[${j}] needs text`);
            });
            if (opts.length > 12) p.push(`${at} has more than 12 options (the class tally holds 12)`);
            if (!(Number.isInteger(s.choose) && s.choose >= 1)) p.push(`${at} choose must be a whole number, 1 or more`);
            else if (s.choose > opts.length) p.push(`${at} choose (${s.choose}) is more than its ${opts.length} options`);
            if (typeof s.shuffle !== 'boolean') p.push(`${at} shuffle must be true or false`);
            if (s.kind === 'check') {
                const ans = Array.isArray(s.answer) ? s.answer : null;
                if (!ans || !ans.length) p.push(`${at} is a check and needs an answer (one or more option ids)`);
                else {
                    ans.forEach((a) => { if (!oids.has(a)) p.push(`${at} answer "${a}" is not one of its option ids`); });
                    if (Number.isInteger(s.choose) && ans.length !== s.choose) p.push(`${at} answer has ${ans.length} ids but choose is ${s.choose}`);
                }
                if (typeof s.why !== 'string' || !s.why.trim()) p.push(`${at} is a check and needs a why`);
            } else {
                if ('answer' in s) p.push(`${at} is a reflection: only check stops have answer`);
                if ('why' in s) p.push(`${at} is a reflection: only check stops have why`);
            }
            if (s.talk != null && typeof s.talk !== 'string') p.push(`${at} talk must be text`);
            for (const k2 of Object.keys(s)) {
                if (!['id', 't', 'kind', 'label', 'prompt', 'choose', 'shuffle', 'options', 'answer', 'why', 'talk'].includes(k2)) p.push(`${at} has an unknown field "${k2}"`);
            }
        });
        return p;
    }

    /** Is this stop answered right? Only checks have a right answer; null for a reflection. */
    function isCorrect(stop, choices) {
        if (!stop || stop.kind !== 'check' || !Array.isArray(stop.answer)) return null;
        const a = new Set(stop.answer);
        const c = new Set(choices || []);
        return a.size === c.size && [...a].every((x) => c.has(x));
    }

    /** How far the scrubber may go in Answer to finish: the first unanswered stop's time, or
     *  the end. `answered` is a map stopId -> choices (a skip never counts here). */
    function gateTime(stops, answered, duration) {
        const s = (stops || []).find((x) => !(answered && Array.isArray(answered[x.id])));
        return s ? s.t : duration;
    }

    /** The stop playback crosses between prevT and curT (moving forward), if it is unresolved. */
    function stopCrossed(stops, resolved, prevT, curT) {
        if (!(curT > prevT)) return null;
        return (stops || []).find((s) => !(resolved && resolved[s.id]) && s.t > prevT && s.t <= curT) || null;
    }

    /** The finish rule. playMode: watch | think | answer. watchedPct: furthest point reached by
     *  playing (seeking does not count), 0-100. `resolved` maps stopId -> 'answered' | 'skipped'.
     *  `at` is the playhead in seconds (think mode needs no unresolved stop still ahead of it). */
    function isFinished({ playMode, watchedPct, stops = [], resolved = {}, at = 0 }) {
        if (!(watchedPct >= FINISH_PCT)) return false;
        if (playMode === 'watch') return true;
        if (playMode === 'answer') return stops.every((s) => resolved[s.id] === 'answered');
        if (playMode === 'think') return stops.every((s) => resolved[s.id] || s.t < at - 0.5);
        return false;
    }

    /** The video_progress marks (25, 50, 75, 95) that a watched point passes and that were not sent yet. */
    function quartilesCrossed(watchedPct, sent) {
        return QUARTILES.filter((q) => watchedPct >= q && !(sent && sent.has ? sent.has(q) : (sent || []).includes(q)));
    }

    // A small seeded random (mulberry32), so one student's order is stable within a visit and a
    // test can fix it. Math.random() is the default seed.
    function rng(seed) {
        let a = (seed >>> 0) || 1;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    /** The option ids in the order to draw them: as written, unless the stop says shuffle: true. */
    function optionOrder(stop, seed) {
        const ids = (stop.options || []).map((o) => o.id);
        if (!stop.shuffle) return ids;
        const r = rng(seed == null ? Math.floor(Math.random() * 2 ** 31) : seed);
        for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            [ids[i], ids[j]] = [ids[j], ids[i]];
        }
        return ids;
    }

    /** Class bars show only once the class has at least 5 answers to the stop. */
    const classBarsVisible = (n) => Number(n) >= MIN_CLASS_ANSWERS;

    /** One bar per option, in the order given: { id, text, n, pct }. pct is of the answers (n). */
    function bars(stop, counts, n, order) {
        const total = Number(n) || 0;
        const ids = order || (stop.options || []).map((o) => o.id);
        return ids.map((id) => {
            const o = (stop.options || []).find((x) => x.id === id) || { id, text: id };
            const c = Number((counts || {})[id]) || 0;
            return { id, text: o.text, n: c, pct: total ? Math.round((c / total) * 100) : 0 };
        });
    }

    /** "3:07" (or "1:02:03" past an hour). */
    function fmtTime(sec) {
        const s = Math.max(0, Math.floor(Number(sec) || 0));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const ss = String(s % 60).padStart(2, '0');
        return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
    }
    /** "3 minutes 7 seconds", for aria-valuetext. */
    function sayTime(sec) {
        const s = Math.max(0, Math.floor(Number(sec) || 0));
        const m = Math.floor(s / 60);
        const r = s % 60;
        const parts = [];
        if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`);
        if (r || !m) parts.push(`${r} second${r === 1 ? '' : 's'}`);
        return parts.join(' ');
    }

    /** A WebVTT file as [{ start, end, text }] (cue settings and tags dropped). */
    function parseVtt(text) {
        const out = [];
        const blocks = String(text || '').replace(/\r/g, '').split(/\n{2,}/);
        const ts = (x) => {
            const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(x.trim());
            if (!m) return null;
            return (Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
        };
        for (const b of blocks) {
            const lines = b.split('\n').filter((l) => l.trim() !== '');
            const k = lines.findIndex((l) => l.includes('-->'));
            if (k < 0) continue;
            const [a, z] = lines[k].split('-->');
            const start = ts(a);
            const end = ts((z || '').trim().split(/\s+/)[0] || '');
            if (start == null || end == null) continue;
            const body = lines.slice(k + 1).join('\n').replace(/<[^>]+>/g, '').trim();
            if (body) out.push({ start, end, text: body });
        }
        return out;
    }

    return {
        SCHEMA, ASSIGN_MODES, DEFAULT_ASSIGN_MODE, MIN_CLASS_ANSWERS, FINISH_PCT, QUARTILES,
        resolveMode, validateWatch, isCorrect, gateTime, stopCrossed, isFinished, quartilesCrossed,
        optionOrder, classBarsVisible, bars, fmtTime, sayTime, parseVtt,
    };
}));
