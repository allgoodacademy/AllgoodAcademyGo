// THE TOP OF THE PAGE (AA-264, OA3), read from the page's source: what is wrong with a page's two rows, in words.
// tests/page-top.test.mjs holds every page to it; tests/nav-walk.test.mjs checks the same rules on screen.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { BEGIN, END, FOOTER_BEGIN, FOOTER_END } = require('../../nav/nav.js');
const { ROW_BEGIN, ROW_END } = require('../../nav/lesson-bar.js');

const count = (s, x) => s.split(x).length - 1;
const without = (s, a, b) => { let i; while ((i = s.indexOf(a)) !== -1) { const j = s.indexOf(b, i); if (j === -1) break; s = s.slice(0, i) + s.slice(j + b.length); } return s; };
const noComments = (s) => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');

/** The page with everything the generators wrote taken out: only what someone typed for this page. */
export const ownPart = (html) => noComments(without(without(without(html, BEGIN, END), FOOTER_BEGIN, FOOTER_END), ROW_BEGIN, ROW_END));

/** CSS that reaches the site menu. The menu's own rules live in nav/app-bar.js and nowhere else. */
const PUTS_AWAY = /^(html\.lk-seated|body\.presentar) \.ab-bar(\.ab-bar)?$/;   // a live seat and Presentar; Present mode's own rule is in the menu
export function menuCss(css) {
    const out = [];
    for (const [, selectors, body] of noComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const s of selectors.split(',').map((x) => x.trim())) {
        if (!/\.ab-(bar|brand|tabs?|me|pill|av|menu|panel|home|more|lesson)\b|\[class[*^~]?=["']?ab-/.test(s)) continue;
        if (PUTS_AWAY.test(s) && /display:\s*none/.test(body)) continue;
        out.push(`its CSS changes the site menu (${s})`);
    }
    return out;
}

/** Every problem with one page's top. `page` is its nav/nav.js line; `ownRow`: it is in OWN_ROW, from before the shared row. */
export function topProblems(page, html, { ownRow = false, menu = false } = {}) {
    const bad = [], own = ownPart(html);
    const menus = count(html.slice(html.indexOf(BEGIN), html.indexOf(END)), 'class="ab-bar');
    if (count(html, BEGIN) !== 1 || menus !== 1) bad.push('it has no site menu (npm run build:nav)');
    if (/class="[^"]*\b(ab-bar|site-nav|nav-shell)\b/.test(own) || /<nav[^>]*aria-label="(Main|Site)[^"]*"/i.test(own)) bad.push('it has a second site menu');
    // The page's own top: every <header>, and whatever comes first in the body.
    const body = own.slice(own.indexOf('<body')).replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
    const tops = [...body.matchAll(/<header\b[\s\S]*?<\/header>/g)].map((m) => m[0]);
    if (page.activity) tops.push(body.slice(0, 900));
    for (const t of tops) {
        // A named button's own picture isn't a logo: La Habana's light bulb opens a fact card (AA-267).
        if (/<img[^>]+\/assets\/brand\//.test(t.replace(/<button\b[^>]*aria-label="(?!Home|Allgood|My dashboard)[^"]*"[\s\S]*?<\/button>/g, ''))) bad.push('its own row has a second logo');
        if (/href="(https:\/\/www\.allgoodacademy\.com)?\/(dashboard\/)?"|aria-label="(Home|My dashboard)"|title="Home"/.test(t)) bad.push('its own row has a second Home link');
    }
    for (const [, css] of own.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) bad.push(...menuCss(css));
    if (page.activity && !menu) {
        const shared = count(html, ROW_BEGIN) === 1 && !!page.row;
        if (!shared && !ownRow) bad.push("its row 2 isn't the shared one (nav/lesson-bar.js)");
        if (shared && ownRow) bad.push('it has the shared row now: take it out of OWN_ROW');
        if (shared && html.slice(html.indexOf(END) + END.length, html.indexOf(ROW_BEGIN)).replace(/<!--[\s\S]*?-->/g, '').trim()) bad.push('something sits between the site menu and row 2');
    }
    return [...new Set(bad)];
}

/** White words on this color, as a WCAG contrast ratio. */
export function onWhite(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
