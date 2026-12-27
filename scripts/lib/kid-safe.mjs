// THE KID-SAFE LINE CHECK (AA-227): what `npm run check:kid-safe` and tests/kid-safe.test.mjs use. A line passes the build only if
// it would pass in a room full of 12-year-olds, or a person cleared that exact line (scripts/kid-safe-allow.json).
//   STOP   any hit fails the build, unless that exact line is on the allow list with its reason.
//   LOOK   words that are usually fine and sometimes are not: printed for a person to read, never a failure.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const STOP = String.raw`undress\w*|get(ting)? dressed|naked|nude\w*|strip(s|ped|ping)? (down|off)|sex\w*|horny|boobs?|breasts?|penis|vagina|genital\w*|condoms?|porn\w*|orgasm\w*|virgin\w*|hook(ing|ed)? up|get(s|ting)? some|make out|making out|turn(s|ed)? (me|you|him|her|them) on|go(es|ing)? all the way(?! (around|across|up|down|to))|booty|boner|69ing|damn|hell|crap|shit\w*|fuck\w*|bitch\w*|ass|asses|pissed|stupid|dumb|idiot\w*|moron\w*|retard\w*|loser|shut up|drunk|booze|beer|vodka|weed|cocaine|meth|vap(e|es|ing)|suicid\w*|kill (yourself|myself|himself|herself)|hang (yourself|himself|herself)|murder\w*|rape\w*|molest\w*`;
const LOOK = String.raw`wrap it|size matters|bigger one|big one|the length|how long is it|on top of (him|her|me|you)|balls?|nuts|wood|hard(er)?|stiff|bang(s|ed|ing)?|screw(s|ed)?|beds?|touch(es|ed|ing)?|come(s)? inside|in and out|goes in|pull(s|ed)? out|bare|hot|tease\w*|spank\w*|kiss\w*|lick\w*|suck\w*|blow(s|ing)?|fat|ugly|skinny|crazy|insane|guns?|shoot\w*|knife|knives|blood\w*|dead|die[sd]?|kill\w*`;
// \b in JavaScript knows only a to z, so an accented letter would end a word ("así" is not "as"): these edges know every letter.
const word = (x) => new RegExp(String.raw`(?<![\p{L}\p{N}_])(${x})(?![\p{L}\p{N}_])`, 'iu');
export const stop = word(STOP), look = word(LOOK);

export const plain = (x) => String(x).replace(/<(br|\/p|\/li|\/div|\/h\d|\/button)\b[^>]*>/gi, ' / ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&rsquo;|&#39;|&apos;|’/g, "'").replace(/&amp;/g, '&').replace(/&quot;|&ldquo;|&rdquo;|[“”]/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// Every quoted string in a script, with comments and regular expressions passed over. A template's ${...} is read as code of its own.
export function strings(src) {
    const out = []; let i = 0, prev = '';
    const code = (end) => {
        for (; i < src.length;) {
            const c = src[i];
            if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
            if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? src.length : j + 2; continue; }
            if (c === '/' && (/[(,=:[!&|?{};+\-*%~^<>\n]/.test(prev) || !prev || /\b(return|typeof|case|of|in)$/.test(src.slice(Math.max(0, i - 10), i).trimEnd()))) { i++; for (let set = false; i < src.length && src[i] !== '\n'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; else if (src[i] === '/' && !set) { i++; break; } } prev = 'x'; continue; }
            if (c === "'" || c === '"') { i++; let s = ''; while (i < src.length && src[i] !== c && src[i] !== '\n') s += esc(); i++; out.push(s); prev = 'x'; continue; }
            if (c === '`') { i++; tpl(); prev = 'x'; continue; }
            if (end && c === '{') { i++; code(true); prev = '}'; continue; }
            if (end && c === '}') { i++; return; }
            if (!/\s/.test(c)) prev = c; i++;
        }
    };
    const esc = () => { if (src[i] !== '\\') return src[i++]; const n = src[i + 1]; i += 2; if (n === 'u') { const m = /^(\{[0-9a-f]+\}|[0-9a-f]{4})/i.exec(src.slice(i, i + 9)); if (m) { i += m[0].length; return String.fromCodePoint(parseInt(m[0].replace(/[{}]/g, ''), 16)); } } return n === 'n' || n === '\n' ? ' ' : n || ''; };
    const tpl = () => { let s = ''; while (i < src.length && src[i] !== '`') { if (src[i] === '$' && src[i + 1] === '{') { i += 2; const keep = prev; prev = ''; code(true); prev = keep; s += '#'; } else s += esc(); } i++; out.push(s); };
    code(false); return out;
}
// What a page shows: its text, the attributes that are read out or seen, and the strings of its own scripts.
export function pageLines(html) {
    const out = [], js = [];
    const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style\b[\s\S]*?<\/style>/gi, '').replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, a, s) => { if (/json/i.test(a)) { try { out.push(...values(JSON.parse(s))); } catch { /* not JSON after all */ } } else js.push(s); return ' '; });
    for (const m of body.matchAll(/\s(?:alt|title|placeholder|aria-label|aria-description|content|value|data-say|data-[a-z-]*(?:text|label|title|hint))\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) out.push(m[1] ?? m[2]);
    out.push(...body.split(/<\/?(?:p|li|div|h\d|td|th|tr|button|a|label|option|section|figcaption|summary|dt|dd|title|blockquote|header|footer|main|ul|ol|table|br|body|head|nav|article)\b[^>]*>/i));
    for (const s of js) out.push(...strings(s)); return out;
}
export const values = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(values) : []);
export const linesOf = (file, text) => (/\.html?$/.test(file) ? pageLines(text) : /\.json$/.test(file) ? values(JSON.parse(text)) : strings(text)).map(plain).filter((l) => /\p{L}{2}/u.test(l));

// Every line Math with Jodi can show: the lessons as written, and every kind of question at all three versions, many times over,
// with its explanation, its choices and its replies to a wrong answer.
export function mathLines({ each = 60, seed = 12 } = {}) {
    const { G, MODS, LEVELS, s } = require('./math-with-jodi.js'), out = new Set(); G.seed(seed);
    const add = (x) => { const t = plain(s(x)); if (/\p{L}{2}/u.test(t)) out.add(t); };
    for (const v of values([LEVELS, MODS.map((m) => ({ ...m, beats: m.beats, teach: m.teach, explain: m.explain, listen: m.listen, words: m.words }))])) add(v);
    for (const k of G.skills) for (const t of [1, 2, 3]) for (let i = 0; i < each; i++) {
        const it = G.make(k, t); add(it.q); add(it.how); for (const o of it.input.opts || []) { add(o.v); if (o.why) add(o.why); }
        if (it.miss && typeof it.ans === 'number') for (let d = -20; d < 30; d++) { let r; try { r = it.miss(it.ans + d); } catch { r = ''; } if (r) add(r); }
    }
    return [...out];
}

// `sources` is [[where, [line, ...]], ...]. An allowed line is matched whole, so a changed line is read again.
export function scan(sources, allow = []) {
    const ok = new Map(allow.map((a) => [a.line, a])), used = new Set(), stops = [], looks = [], seen = new Set();
    for (const [where, lines] of sources) for (const line of lines) {
        const s = stop.exec(line);
        if (s) { if (ok.has(line)) used.add(line); else if (!seen.has(`${where}|${line}`)) { seen.add(`${where}|${line}`); stops.push({ where, word: s[0], line }); } }
        const l = look.exec(line), kind = `${where}|${line.replace(/[\d.,/]+/g, '#')}`; if (l && !seen.has(kind)) { seen.add(kind); looks.push({ where, word: l[0], line }); }
    }
    return { stops, looks, stale: allow.filter((a) => !used.has(a.line)) };
}
