// Room for the demo's "Viewing as" bar (AA-179). boot.js keeps the bar's height in --aa-bar, and
// the demo's copy of every page is laid out in what is left, as if the window were that much shorter:
//   - every vh (dvh, svh, lvh) is a share of the window less the bar (class names are left alone);
//   - a fixed box ends above the bar, whether it is pinned to the bottom, stretched or 100% tall;
//   - in a stylesheet, what sticks to the bottom of the page sticks above the bar (--aa-dock);
//     inside a box that scrolls by itself it sticks where it did.
// scripts/build-demo.mjs runs this over the pages, and puts this file's text into boot.js for the
// shared stylesheets and the styles shared scripts add, as they load: a shared file must stay the
// same in the demo as on the site (one version per file, tests/asset-versions.test.mjs).
const VH = /(?<![\w.\-])(\d*\.?\d+)([dsl]?vh)\b(?![\]\\-])/g;
const FIXED = /(position:\s*fixed)(\s*!important)?(?=\s*(?:[;}'"`]|$))/g;
const RULE = /\{([^{}]*)\}/g;
export function makeRoom(s) {
    return s
        .replace(VH, (m, n, unit) => `calc(${n}*(1${unit} - var(--aa-bar,0px)/100))`)
        .replace(FIXED, (m, pos, imp) => `${pos}${imp || ''};max-height:calc(100vh - var(--aa-bar,0px));margin-bottom:var(--aa-bar,0px)!important`);
}
export function makeRoomCss(s) {
    return makeRoom(s).replace(RULE, (m, body) => {
        if (/position:\s*sticky/.test(body)) body = body.replace(/((?:^|[;\s])bottom:\s*)([^;}]+)/, (x, k, v) => `${k}calc(${/^0\s*$/.test(v) ? '0px' : v} + var(--aa-dock,0px))`);
        const over = body.match(/(?:^|[;\s])overflow(?:-y)?:\s*(auto|scroll|visible)/);
        return over ? `{--aa-dock:${over[1] === 'visible' ? 'inherit' : '0px'};${body}}` : `{${body}}`;
    });
}
