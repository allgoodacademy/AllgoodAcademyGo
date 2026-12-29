/* What students thought. One mechanic for the whole site; each course brings its own words.
   OPINA.thumbs: one screen as an activity ends. One tap answers it and moves on; it can be skipped, and it is asked once.
   OPINA.stars: 1 to 5 at the end of a unit, then one optional question whose choices depend on the star.
   Taps only: nothing here can be typed. */
(() => {
  const hand = (down) => `<svg viewBox="0 0 24 24" aria-hidden="true"${down ? ' style="transform:rotate(180deg)"' : ''}><path fill="currentColor" d="M2 10.500h4.200V21H2zM8 20.200V10.600l4.300-8.100c1.500.1 2.500 1.200 2.300 2.800l-.7 3.700h5.600c1.500 0 2.500 1.300 2.200 2.700l-1.600 7.300c-.3 1.200-1.200 2-2.400 2H10.300c-.9 0-1.600-.3-2.300-.8z"/></svg>`;
  const FIX = [['hard', 'Too hard'], ['easy', 'Too easy'], ['long', 'Too long'], ['confused', 'I got confused'], ['boring', 'It got boring'], ['broken', 'Something didn’t work']];
  const BEST = [['videos', 'The videos'], ['stories', 'The stories'], ['games', 'The games'], ['talking', 'Talking out loud'], ['practice', 'The practice']];
  const set = (n) => (n === 5 ? ['best', 'What was the best part?', BEST] : n === 4 ? ['fix', 'What would make it a 5?', FIX] : ['fix', 'What got in the way?', FIX]);

  /* o: { title, pic, q:[big, small], up:[big, small], down:[big, small], skip:[big, small], pick(1 | 0 | null) }. The first tap is the answer. */
  function thumbs(o) {
    const el = document.createElement('section');
    el.className = 'opi'; el.setAttribute('aria-label', o.q[1]);
    const w = (x) => `${x[0]}<small lang="en">${x[1]}</small>`;
    el.innerHTML = `<div class="opi-t"><span class="ci">${o.pic}<i class="ck" aria-hidden="true">✓</i></span><b>${o.title}</b></div><h1 tabindex="-1">${o.q[0]}</h1><p lang="en">${o.q[1]}</p><div class="opi-b"><button type="button" data-v="1">${hand(false)}<span>${w(o.up)}</span></button><button type="button" data-v="0">${hand(true)}<span>${w(o.down)}</span></button></div><button type="button" class="opi-x">${w(o.skip)}</button>`;
    let done = false;
    el.querySelectorAll('button').forEach((b) => { b.onclick = () => {
      if (done) return; done = true;
      el.classList.add('did'); b.classList.add('yes');
      el.querySelectorAll('button').forEach((x) => { x.disabled = x !== b; });   // answered: the others are off, and look it
      o.pick(b.dataset.v ? +b.dataset.v : null);
    }; });
    requestAnimationFrame(() => { const h = el.querySelector('h1'); if (h.isConnected) h.focus({ preventScroll: true }); });
    return el;
  }

  /* o: { q:[big, small], value:{ n, why:[] }, save({ n, kind, why }) } */
  function stars(o) {
    const el = document.createElement('section'); let { n = 0, why = [] } = o.value || {};
    el.className = 'ops'; el.lang = 'en'; el.setAttribute('data-ag-rating', '');   // the save card waits for it (/js/save-offer.js)
    el.setAttribute('aria-label', o.q[1]);
    el.innerHTML = `<h3 lang="es">${o.q[0]}</h3><p class="oq">${o.q[1]}</p><div class="os" role="group" aria-label="1 to 5 stars">${[1, 2, 3, 4, 5].map((k) => `<button type="button" data-n="${k}" aria-label="${k} star${k > 1 ? 's' : ''}">★</button>`).join('')}</div><div class="ow" aria-live="polite"></div><p class="od" role="status"></p>`;
    const W = el.querySelector('.ow');
    const paint = () => {
      el.querySelectorAll('[data-n]').forEach((b) => { b.classList.toggle('f', +b.dataset.n <= n); b.setAttribute('aria-pressed', +b.dataset.n === n); });
      if (!n) { W.innerHTML = ''; return; }
      const [, q, L] = set(n);
      W.innerHTML = `<p><b>${q}</b> Pick one or two, or skip it.</p><div>${L.map(([k, t]) => `<button type="button" data-w="${k}" aria-pressed="${why.includes(k)}">${t}</button>`).join('')}</div>`;
      W.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => {
        const k = b.dataset.w;
        why = why.includes(k) ? why.filter((x) => x !== k) : [...why, k].slice(-2);   // a third pick takes the place of the first
        W.querySelectorAll('[data-w]').forEach((x) => x.setAttribute('aria-pressed', why.includes(x.dataset.w)));
        done();
      }; });
    };
    const done = () => { el.querySelector('.od').textContent = 'Thanks!'; o.save({ n, kind: set(n)[0], why }); };
    el.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => {
      const was = n; n = +b.dataset.n;
      if (was && set(was)[1] !== set(n)[1]) why = [];   // a new question starts with nothing picked
      paint(); done();
    }; });
    paint();
    return el;
  }
  window.OPINA = { thumbs, stars };
})();
