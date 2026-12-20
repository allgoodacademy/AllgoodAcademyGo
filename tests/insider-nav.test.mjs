// INSIDER NAV CHECK. Every Insider page must have a way in: a side-nav section, a sub-tab, or
// a drill-down named here on purpose. The How I build articles' stats (#/blog) kept working
// after AA-73 / AA-99 but lost their only link; this check would have caught that.
// It reads public/insider/index.html's own SECTIONS / TAB_OF / SECTION_OF / TITLES.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/insider/index.html', import.meta.url), 'utf8');

function slice(from, to) {
    const a = html.indexOf(from), b = html.indexOf(to, a);
    assert.ok(a >= 0 && b > a, `index.html no longer has "${from}" … "${to}"`);
    return html.slice(a, b);
}
const nav = new Function(`${slice('const TITLES = {', '\n')}\n${slice('const SECTIONS = [', 'const tabHref')}\nreturn { TITLES, SECTIONS, TAB_OF, SECTION_OF };`)();
const ALIAS = new Function(`${slice('const ALIAS = {', '\n')}\nreturn ALIAS;`)();
const sideNav = new Set([...html.matchAll(/<a href="#\/([a-z]+)" data-section="([a-z]+)" class="nav-link/g)].map((m) => ALIAS[m[1]] || m[1]));
const tabs = new Set(nav.SECTIONS.flatMap((s) => s.tabs.map(([r]) => r)));

// Pages reached only from a link on another page (drill-downs), or old hashes kept so
// bookmarks still open. A new page goes here only if that is really how it is reached.
const DRILL_DOWNS = {
    module: 'Learning row → drill-down',
    learning: 'old page, linked from the drill-down',
    courses: 'old list hash → Learning', games: 'old list hash → Learning',
    simulations: 'old list hash → Learning', espanol: 'old list hash → Learning',
    takethebait: 'Games drill-down', classrooms: 'People → one class',
    sources: "Growth's Where visits come from", teachers: 'People → Teachers link',
    teacher: 'People / Teachers / New users / a class → one teacher (#/teachers/<uid>, TP1)',
    student: 'People / a class / a module / the Inbox → one student (#/students/<uid>, PP1)',
    demand: 'People → Teachers → "Teacher demand →" (#/teachers/demand, FS2, AA-135)',
};

test('every Insider page has a way in', () => {
    for (const page of Object.keys(nav.TITLES)) {
        const way = sideNav.has(page) || tabs.has(page) || page in nav.TAB_OF || page in DRILL_DOWNS;
        assert.ok(way, `#/${page} has no side-nav link, sub-tab or listed drill-down`);
    }
});

test('Growth has Growth, Happy path, Channels, TPT and Blog tabs; Blog and Happy path highlight Growth', () => {
    const growth = nav.SECTIONS.find((s) => s.key === 'growth');
    assert.deepEqual(growth.tabs.map(([r]) => r), ['growth', 'path', 'channels', 'tpt', 'blog']);
    assert.equal(nav.SECTION_OF.blog, 'growth');
    assert.equal(nav.SECTION_OF.path, 'growth', 'MH1 (AA-138): #/path is under Growth');
    assert.ok(!('blog' in nav.TAB_OF), '#/blog is its own tab, not a drill-down under Growth');
    assert.ok(!('blog' in DRILL_DOWNS));
});

test('the open sub-tab carries aria-current="page"', () => {
    assert.match(html, /aria-selected="\$\{r === on\}"\$\{r === on \? ' aria-current="page"' : ''\}/);
});

// BL1 (AA-103): an article's detail view opens and closes by keyboard. The opener is a real
// <button> (Enter and Space), the panel takes focus on its heading, Escape and the Close
// button close it, and focus goes back to the button that opened it. scripts/uat/bl1-blog.mjs
// presses the keys in a browser.
test('Blog: the article detail view opens and closes by keyboard', () => {
    const render = slice('function renderBlog() {', 'function fmtDay(');
    assert.match(render, /<button type="button" class="pill pill-quiet mt-3" data-blog-open="\$\{attr\(a\.slug\)\}" aria-haspopup="dialog">/, 'each article has a Details <button>');
    const open = slice('function openBlogPanel(', 'function bindBlog(');
    assert.match(open, /drawer\.setAttribute\('role', 'dialog'\); drawer\.setAttribute\('aria-modal', 'true'\); drawer\.setAttribute\('aria-labelledby', 'blog-panel-h'\)/);
    assert.match(open, /<button type="button" id="drawer-close"[^>]*>Close<\/button>/);
    assert.match(open, /if \(focus\) \$\('blog-panel-h'\)\.focus\(\)/, 'focus moves into the panel');
    assert.match(slice('function bindBlog(', '\n        }'), /lastOpener = b; openBlogPanel\(b\.dataset\.blogOpen, true\)/);
    assert.match(html, /if \(page === 'blog'\) bindBlog\(\);/);
    assert.match(html, /e\.key === 'Escape'[^\n]*closeDrawer\(\)/, 'Escape closes the drawer');
    const close = slice('function closeDrawer() {', "$('drawer-backdrop').onclick = closeDrawer;");
    assert.match(close, /blogView\.open = null/);
    assert.match(close, /else if \(wasBlog\) \{[^\n]*data-blog-open[^\n]*b\.focus\(\)/, 'focus returns to the opener');
});

// FS2 (AA-135): Teacher demand is reached from the Teachers view's header, and its hash is a
// page, never a teacher's uid.
test('Teacher demand: linked from People → Teachers, and #/teachers/demand is a page of its own', async () => {
    assert.ok(html.includes('<a class="pill pill-quiet" id="link-teacher-demand" href="#/teachers/demand">Teacher demand →</a>'), 'the Teachers view links to it');
    const { isTeacherPage, isTeacherFilter } = await import('../public/insider/teacher-profile.js');
    assert.equal(isTeacherPage('demand'), true);
    assert.equal(isTeacherFilter('demand'), false);
    assert.equal(isTeacherPage('tp1_teacher'), false, 'a uid is still a teacher profile');
    assert.match(html, /if \(page === 'teachers' && isTeacherPage\(arg\)\) \{ page = arg; arg = undefined; \}\n\s+if \(page === 'teachers' && arg && !isTeacherFilter\(arg\)\) page = 'teacher';/, 'the page check comes before the uid check');
    assert.equal(nav.SECTION_OF.demand, 'people');
});
