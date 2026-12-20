// ONE SKILL BADGE (AA-141, SB1, design "Skill badges v1.0", approved by William 2026-12-19). The
// one shape every surface draws: My badges (/dashboard/mybadges.js) and the finish card
// (/js/skill-finish.js). Styles: /assets/css/skill-badge.css. Rules: /js/skill-badges-core.js.
//
// An inline SVG (viewBox 0 0 120 140) with the area's icon as an <img alt=""> over its inner
// circle. The badge is decorative: the skill's name is always written next to it, and the state
// is always in words ("Badge earned", "On its way · 1 of 2 lessons", "Not yet"), so nothing depends on color.
// Ribbons only ever on Earned, so the three states also differ in shape.
//
//   Earned      ribbons (area color + shade), ring r50 (area color), one-shade half (shade, .45),
//               cream inner circle r36, icon at 40% of the badge width
//   On its way  no ribbons; a track r46 (stroke 9) and a half arc on top in the area color,
//               rotated -90°, round caps; cream inner; the icon full
//   Not yet     no ribbons; a dashed ring r47 (stroke 3, dash 7 6); grey inner; the icon greyed
// Track and grey colors switch for the night theme through the .sb-night class (skill-badge.css).
import { areaOf } from '/js/skill-badges-core.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* badgeHTML(skillId, state, { size }): state 'earned' | 'on-its-way' | 'not-yet'; size in px
   (the badge's width; its height is 140/120 of that). */
export function badgeHTML(skillId, state, { size = 96, extraClass = '' } = {}) {
    const a = areaOf(skillId) || { color: '#357889', shade: '#2D6473', icon: 'aa-icon-badge.svg' };
    let shape;
    if (state === 'earned') {
        shape = `<path d="M40 82 L28 134 L42 126 L50 138 L60 96 Z" fill="${a.color}"/>`
            + `<path d="M80 82 L92 134 L78 126 L70 138 L60 96 Z" fill="${a.shade}"/>`
            + `<circle cx="60" cy="56" r="50" fill="${a.color}"/>`
            + `<path d="M60 6 A50 50 0 0 1 60 106 Z" fill="${a.shade}" opacity=".45"/>`
            + '<circle class="sb-in" cx="60" cy="56" r="36"/>';
    } else if (state === 'on-its-way') {
        shape = '<circle class="sb-track" cx="60" cy="56" r="46" fill="none" stroke-width="9"/>'
            + `<circle cx="60" cy="56" r="46" fill="none" stroke="${a.color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="144 289" transform="rotate(-90 60 56)"/>`
            + '<circle class="sb-in" cx="60" cy="56" r="36"/>';
    } else {
        shape = '<circle class="sb-dash" cx="60" cy="56" r="47" fill="none" stroke-width="3" stroke-dasharray="7 6"/>'
            + '<circle class="sb-in-off" cx="60" cy="56" r="36"/>';
    }
    return `<span class="sb-badge sb-${state}${extraClass ? ` ${extraClass}` : ''}" style="--sb-w:${size}px" aria-hidden="true">`
        + `<svg viewBox="0 0 120 140" width="${size}" height="${Math.round(size * 140 / 120)}" focusable="false">${shape}</svg>`
        + `<img class="sb-icon" src="/assets/icons/${esc(a.icon)}" alt="" width="${Math.round(size * 0.4)}" height="${Math.round(size * 0.4)}" decoding="async"></span>`;
}

/* The status line, in the words the rules allow (never "mastered", never a score). */
export function statusLine(b, dateText = '') {
    if (b.state === 'earned') return `Badge earned${dateText ? ` · ${dateText}` : ''}`;
    if (b.state === 'on-its-way') return `On its way · ${b.have} of 2 lessons`;
    return 'Not yet';
}
