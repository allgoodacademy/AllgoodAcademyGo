// THE DASHBOARD'S OWN ADDRESSES (AA-264, OA3). Labs, Games and Simulations each have one page: the
// dashboard, open on that tab, at the address the tab has always had. scripts/build-hubs.js writes the
// three pages from /dashboard/index.html and this table; showcase.js uses it to open the right tab and
// to keep the address and the page title right as someone moves between tabs.
//
// Everything else on the dashboard is / with a hash (/#espanol, /#class, /#profile), and /#labs,
// /#games and /#sims still open their tabs.
export const HOME_TITLE = 'Allgood Academy: free lessons, games, simulations and Spanish stories';
export const HUBS = {
    labs: {
        path: '/jsh/',
        title: "Jodi's Schoolhouse Labs · Allgood Academy",
        description: 'Free interactive Lab Packs with Jodi: Digital Decisions, Real World Ready, Room to Think and AI Decisions. Short labs, real consequences, no student logins.',
    },
    games: {
        path: '/educational-games/',
        title: 'Games & Challenges — Allgood Academy',
        description: 'Free games and Challenges from Allgood Academy that teach by doing, not by telling. Any device, and no account required to start.',
    },
    sims: {
        path: '/simulations/',
        title: 'Simulations · Allgood Academy',
        description: 'Free classroom simulations from Allgood Academy. Students predict, test, and explain. Built to project for the whole class or play solo. No sign-in.',
    },
};
// `base` is where the site starts: '/', or a folder when a whole copy of the site is served from one.
export const addressOf = (view, base = '/') => (view === 'home' ? base : HUBS[view] ? base + HUBS[view].path.slice(1) : `${base}#${view}`);
export function viewAt(pathname, base = '/') {
    const p = `/${pathname.slice(base.length)}`.replace(/index\.html$/, '').replace(/([^/])$/, '$1/');
    return Object.keys(HUBS).find((v) => HUBS[v].path === p) || 'home';
}
