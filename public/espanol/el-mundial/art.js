/* El Mundial V2: drawn art. The people (built like Jodi), the hostel and the night train, the two-frame replays the
   VAR shows, and a picture for every dotted word. The Moscow and stadium pictures are William's own photos (June 2018).
   Fills are Brand Locker tokens, plus skin tones and one light blue for the Argentina fans. */
(function () {
  const T = { night:'#0F1923', ncard:'#1C2E3A', pdeep:'#425562', tdeep:'#2D6473', teal:'#357889', twash:'#E3EDEF',
    cream:'#FBF6EE', creamb:'#E8DFCE', desk:'#E3C195', wood:'#8B5A2B', orange:'#CF4616', odeep:'#B23A0F', hover:'#EB8D69',
    amber:'#C97D1A', gwash:'#F7ECD6', berry:'#9B3B5A', plum:'#5B4B8A', sage:'#2E7D52', leaf:'#6FA96B', pine:'#2E5A4C',
    lake:'#BCD5DF', hair:'#D8DFE1', faint:'#8A9AA0', ink:'#17272C', gold:'#C79B4E', pendant:'#3E86AE', copper:'#E59677',
    deer:'#8A4B2A', shadow:'#4A3520', blush:'#E08A6E', iris:'#3E9AD9', pupil:'#23303A', lash:'#3A2A22', mouth:'#A65A4A',
    hblack:'#2B2320', hbrown:'#4A3520', hblond:'#C2A574', hblondL:'#A9884F', white:'#FFFFFF' };
  const CAST = {
    yo:    { skin:'#F2C9A0', shade:'#D9A67C', hair:T.hbrown, hairL:T.wood, top:T.pdeep, topS:T.ink, style:'short', eye:T.hbrown },
    facu:  { skin:'#E8BC93', shade:'#C99368', hair:T.hbrown, hairL:T.wood, top:'#8FC4E6', topS:T.pendant, style:'curls', eye:T.hbrown },
    lucia: { skin:'#E3B088', shade:'#C08A60', hair:T.hblack, hairL:T.hbrown, top:T.plum, topS:T.ink, style:'long', eye:T.hbrown },
    rosa:  { skin:'#B97E55', shade:'#9A6340', hair:T.hblack, hairL:T.hbrown, top:T.white, topS:T.faint, style:'pony', eye:T.hbrown },
    mateo: { skin:'#B97E55', shade:'#9A6340', hair:T.hblack, hairL:T.hbrown, top:T.gold, topS:T.wood, style:'short', eye:T.hbrown },
    olga:  { skin:'#F4D3B4', shade:'#DBAE88', hair:T.hblond, hairL:T.hblondL, top:T.tdeep, topS:T.night, style:'bun', eye:T.pendant },
    gris:  { skin:'#C3CCCF', shade:'#A5B0B4', hair:T.faint, hairL:T.pdeep, top:T.faint, topS:T.pdeep, style:'short', eye:T.pdeep },
    gris2: { skin:'#C3CCCF', shade:'#A5B0B4', hair:T.faint, hairL:T.pdeep, top:'#A5B0B4', topS:T.pdeep, style:'long', eye:T.pdeep }
  };
  function eyes(c, mood) {
    if (mood === 'sick' || mood === 'sour') return `<path d="M160 160 Q172 156 184 160" fill="none" stroke="${T.lash}" stroke-width="4" stroke-linecap="round"/><path d="M216 160 Q228 156 240 160" fill="none" stroke="${T.lash}" stroke-width="4" stroke-linecap="round"/>`;
    if (mood === 'laugh' || mood === 'yawn' || mood === 'sleep')
      return `<path d="M160 158 Q172 150 184 158" fill="none" stroke="${T.lash}" stroke-width="4" stroke-linecap="round"/><path d="M216 158 Q228 150 240 158" fill="none" stroke="${T.lash}" stroke-width="4" stroke-linecap="round"/>`;
    const one = (cx) => `<path d="M${cx-14} 158 Q${cx} 146 ${cx+14} 158 Q${cx} 166 ${cx-14} 158 Z" fill="#fff"/><circle cx="${cx}" cy="157" r="6.5" fill="${c.eye}"/><circle cx="${cx}" cy="157" r="3.2" fill="${T.pupil}"/><circle cx="${cx+2}" cy="155" r="1.6" fill="#fff"/><path d="M${cx-15} 157 Q${cx} 144 ${cx+15} 157" fill="none" stroke="${T.lash}" stroke-width="3" stroke-linecap="round"/>`;
    return one(172) + one(228);
  }
  function brows(c, mood) {
    if (mood === 'mean') return `<path d="M158 130 L188 142" fill="none" stroke="${c.hairL}" stroke-width="6" stroke-linecap="round"/><path d="M242 130 L212 142" fill="none" stroke="${c.hairL}" stroke-width="6" stroke-linecap="round"/>`;
    const y = mood === 'surprised' ? 128 : 137, L = mood === 'sad' || mood === 'sick' || mood === 'sour' ? 'M160 136 Q172 132 186 138' : `M160 ${y} Q173 ${y-6} 187 ${y-1}`,
      R = mood === 'sad' || mood === 'sick' || mood === 'sour' ? 'M214 138 Q228 132 240 136' : `M213 ${y-1} Q227 ${y-6} 240 ${y}`;
    return `<path d="${L}" fill="none" stroke="${c.hairL}" stroke-width="5" stroke-linecap="round"/><path d="${R}" fill="none" stroke="${c.hairL}" stroke-width="5" stroke-linecap="round"/>`;
  }
  function mouthFor(mood) {
    switch (mood) {
      case 'laugh': return `<path d="M178 190 Q200 214 222 190 Z" fill="${T.mouth}"/><path d="M184 192 Q200 198 216 192" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`;
      case 'flat': return `<path d="M186 196 L214 196" fill="none" stroke="${T.mouth}" stroke-width="4.5" stroke-linecap="round"/>`;
      case 'sad': return `<path d="M184 201 Q200 191 216 201" fill="none" stroke="${T.mouth}" stroke-width="4.5" stroke-linecap="round"/>`;
      case 'surprised': return `<ellipse cx="200" cy="198" rx="9" ry="11" fill="${T.mouth}"/>`;
      case 'yawn': return `<ellipse cx="200" cy="200" rx="13" ry="17" fill="${T.mouth}"/>`;
      case 'talk': return `<path d="M184 193 Q200 207 216 193 Q200 199 184 193 Z" fill="${T.mouth}"/>`;
      case 'mean': return `<path d="M184 196 Q204 204 220 190" fill="none" stroke="${T.mouth}" stroke-width="4.5" stroke-linecap="round"/>`;
      case 'sour': return `<path d="M186 200 Q193 192 200 200 Q207 208 214 200" fill="none" stroke="${T.mouth}" stroke-width="5" stroke-linecap="round"/>`;
      case 'sick': return `<path d="M188 198 Q200 194 212 198" fill="none" stroke="${T.mouth}" stroke-width="4" stroke-linecap="round"/>`;
      case 'sleep': return `<path d="M190 197 Q200 201 210 197" fill="none" stroke="${T.mouth}" stroke-width="4" stroke-linecap="round"/>`;
      default: return `<path d="M182 192 Q200 206 218 192" fill="none" stroke="${T.mouth}" stroke-width="4.5" stroke-linecap="round"/>`;
    }
  }
  function hairBack(c) {
    if (c.style === 'pony') return `<ellipse cx="200" cy="150" rx="74" ry="82" fill="${c.hairL}" opacity=".55"/><path d="M262 118 Q312 150 296 236 Q286 266 268 250 Q284 196 252 150 Z" fill="${c.hair}"/>`;
    if (c.style === 'long') return `<path d="M132 150 Q128 70 200 64 Q272 70 268 150 L280 262 Q240 280 200 262 Q160 280 120 262 Z" fill="${c.hair}"/>`;
    if (c.style === 'curls') return [[150,110,30],[178,86,30],[210,80,32],[242,92,30],[262,120,28],[140,140,24],[266,150,22]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.hair}"/>`).join('');
    if (c.style === 'bun') return `<ellipse cx="200" cy="146" rx="72" ry="80" fill="${c.hairL}"/><circle cx="200" cy="62" r="30" fill="${c.hair}"/>`;
    return '';
  }
  function hairFront(c) {
    if (c.style === 'pony') return `<path d="M137 150 Q132 72 200 64 Q268 72 263 150 Q256 118 232 124 Q214 112 196 120 Q170 112 150 128 Q140 136 137 150 Z" fill="${c.hair}"/><path d="M170 74 Q196 70 222 78" fill="none" stroke="${T.wood}" stroke-width="4" stroke-linecap="round"/>`;
    if (c.style === 'curls') return [[160,104,22],[186,92,22],[214,90,22],[240,104,22],[148,128,16],[254,128,16]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.hair}"/>`).join('') + `<path d="M170 100 Q184 92 196 98" fill="none" stroke="${c.hairL}" stroke-width="2.5" stroke-linecap="round" opacity=".6"/><path d="M214 96 Q228 92 240 102" fill="none" stroke="${c.hairL}" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>`;
    if (c.style === 'long') return `<path d="M137 156 Q132 70 200 64 Q268 70 263 156 Q258 110 214 98 Q170 100 137 156 Z" fill="${c.hair}"/>`;
    if (c.style === 'short') return `<path d="M138 146 Q134 74 200 68 Q266 74 262 146 Q258 112 236 108 Q200 96 164 108 Q142 112 138 146 Z" fill="${c.hair}"/>`;
    if (c.style === 'bun') return `<path d="M137 148 Q134 74 200 66 Q266 74 263 148 Q256 118 232 124 Q200 108 168 124 Q144 118 137 148 Z" fill="${c.hair}"/>`;
    return '';
  }
  function extras(who, c, o) {
    let s = '';
    if (who === 'yo') s += `<path d="M128 74 Q130 8 200 4 Q270 8 272 74 Z" fill="${T.pendant}"/><path d="M200 5 V60 M200 5 Q160 24 158 60 M200 5 Q240 24 242 60" fill="none" stroke="${T.tdeep}" stroke-width="4"/><path d="M118 118 Q104 66 132 40 Q150 52 150 112 Z M282 118 Q296 66 268 40 Q250 52 250 112 Z" fill="${T.odeep}"/><path d="M122 122 Q116 58 150 52 Q200 40 250 52 Q284 58 278 122 Q200 98 122 122 Z" fill="${T.orange}"/><path d="M122 122 Q200 98 278 122" fill="none" stroke="${T.odeep}" stroke-width="6" stroke-linecap="round"/><path d="M118 118 Q98 132 104 196 Q124 214 140 192 Q132 150 146 112 Z M282 118 Q302 132 296 196 Q276 214 260 192 Q268 150 254 112 Z" fill="${T.orange}"/><path d="M112 140 l4 12 M124 156 l3 12 M114 176 l5 11 M288 140 l-4 12 M276 156 l-3 12 M286 176 l-5 11" stroke="${T.hover}" stroke-width="4" stroke-linecap="round"/>${[[146,74],[164,92],[180,66],[198,86],[216,64],[232,90],[252,72],[138,98],[262,98]].map(([x,y])=>`<path d="M${x} ${y} l3 11" stroke="${T.hover}" stroke-width="4" stroke-linecap="round"/>`).join('')}<path d="M182 212 Q200 222 218 212 Q212 226 200 226 Q188 226 182 212 Z" fill="${c.hair}" opacity=".55"/>`;
    if (who === 'olga') s += `<path d="M138 116 Q144 62 200 60 Q256 62 262 116 Q200 96 138 116 Z" fill="${T.night}"/><path d="M134 118 Q200 92 266 118 Q200 112 134 118 Z" fill="${T.ink}"/><circle cx="200" cy="82" r="8" fill="${T.gold}"/>`;
    return s;
  }
  function body(who, c, o) {
    let s = `<path d="M182 196 L218 196 L220 246 L180 246 Z" fill="${c.shade}"/><path d="M182 196 L218 196 L218 208 Q200 216 182 208 Z" fill="${c.shade}" opacity=".55"/>`;
    s += `<path d="M64 400 C64 296 126 238 200 238 C274 238 336 296 336 400 Z" fill="${c.top}"/><path d="M200 238 C274 238 336 296 336 400 L318 400 C318 306 266 250 200 250 Z" fill="${c.topS}" opacity=".28"/>`;
    s += `<path d="M178 240 Q200 262 222 240" fill="none" stroke="${c.shade}" stroke-width="5" stroke-linecap="round" opacity=".6"/>`;
    if (who === 'facu') s += `<g clip-path="url(#sf${o.k || ''})"><clipPath id="sf${o.k || ''}"><path d="M64 400 C64 296 126 238 200 238 C274 238 336 296 336 400 Z"/></clipPath><path d="M112 230 V400 M168 230 V400 M232 230 V400 M288 230 V400" stroke="${T.white}" stroke-width="26"/></g>`;
    if (who === 'rosa') s += `<path d="M112 262 L150 244 L318 340 L334 384 Z" fill="${T.orange}"/>`;
    if (who === 'olga') s += `<path d="M160 246 L200 300 L240 246" fill="none" stroke="${T.cream}" stroke-width="12" stroke-linejoin="round"/><path d="M190 292 L210 292 L216 360 L200 380 L184 360 Z" fill="${T.orange}"/>`;
    if (who === 'lucia') s += `<path d="M150 252 Q200 296 250 252" fill="none" stroke="${T.gold}" stroke-width="6"/>`;
    if (o.bag) s += `<path d="M120 270 L286 400" stroke="${T.tdeep}" stroke-width="16" stroke-linecap="round"/><path d="M280 260 Q316 270 322 300 L322 400 L250 400 Z" fill="${T.tdeep}" opacity=".9"/>`;
    if (o.phone) s += `<g><rect x="178" y="300" width="46" height="78" rx="8" fill="${T.ink}"/><rect x="183" y="306" width="36" height="62" rx="4" fill="${T.lake}"/><circle cx="201" cy="337" r="10" fill="none" stroke="${T.tdeep}" stroke-width="3" stroke-dasharray="40 30"/><ellipse cx="190" cy="372" rx="22" ry="15" fill="${c.skin}"/><ellipse cx="216" cy="364" rx="10" ry="14" fill="${c.skin}"/></g>`;
    return s;
  }
  function person(who, o) {
    o = o || {}; const c = CAST[who], m = o.mood || 'smile', id = 'sh' + who + (o.k || '');
    return `<svg viewBox="${o.vb || '0 0 400 400'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><filter id="${id}" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="0" dy="7" stdDeviation="9" flood-color="${T.shadow}" flood-opacity=".15"/></filter></defs><g filter="url(#${id})">${hairBack(c)}${body(who, c, o)}<ellipse cx="140" cy="162" rx="8" ry="12" fill="${c.shade}" opacity=".6"/><ellipse cx="260" cy="162" rx="8" ry="12" fill="${c.shade}" opacity=".6"/><ellipse cx="200" cy="154" rx="62" ry="70" fill="${c.skin}"/>${hairFront(c)}<circle cx="154" cy="182" r="10" fill="${T.blush}" opacity=".22"/><circle cx="246" cy="182" r="10" fill="${T.blush}" opacity=".22"/>${brows(c, m)}${eyes(c, m)}<path d="M200 166 Q194 180 200 184" fill="none" stroke="${c.shade}" stroke-width="3.5" stroke-linecap="round"/>${mouthFor(m)}${extras(who, c, o)}</g></svg>`;
  }
  const head = (who, mood, k) => person(who, { mood, vb: '96 30 208 230', k });


  /* ---------- pictures (320 x 240) ---------- */
  const W = (inner, bg) => `<svg viewBox="0 0 320 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="320" height="240" fill="${bg || T.gwash}"/>${inner}</svg>`;
  const nest = (svg, x, y, w, h) => svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  const IMG = '/assets/espanol/el-mundial-v2/';
  const cloud = (x, y, s, o) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-60 20 q-30 0 -28 -24 q4 -22 28 -18 q10 -30 42 -24 q22 -18 42 6 q30 -4 32 22 q22 4 18 24 q-4 16 -26 14 z" fill="${T.white}" opacity="${o || 1}"/>`;
  const note = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${T.plum}"><ellipse cx="0" cy="30" rx="10" ry="7"/><rect x="7" y="-8" width="5" height="38"/><path d="M7 -8 q18 4 18 20 q-6 -10 -18 -10 z"/></g>`;
  const arrow = (d, c) => `<path d="${d}" fill="none" stroke="${c || T.orange}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const grass = y => `<rect y="${y}" width="320" height="${240-y}" fill="${T.leaf}"/>`;
  /* a person's head and shoulders at x, y, w wide */
  let N = 0;
  const who = (k, mood, x, y, w, o) => nest(person(k, { mood, k: 'n' + (++N), ...(o || {}) }), x, y, w, w);
  const txt = (t, x, y, s, f, a) => `<text x="${x}" y="${y}" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="${s}" text-anchor="${a || 'middle'}" fill="${f || T.ink}">${t}</text>`;
  const ticket = (x, y, s, r) => `<g transform="translate(${x} ${y}) rotate(${r || 0}) scale(${s})"><path d="M-38 -20 H38 V-7 A7 7 0 0 0 38 7 V20 H-38 V7 A7 7 0 0 0 -38 -7 Z" fill="${T.gold}" stroke="${T.wood}" stroke-width="3"/><path d="M14 -18 V18" stroke="${T.wood}" stroke-width="3" stroke-dasharray="4 5"/><path d="M-26 -7 H4 M-26 6 H-6" stroke="${T.wood}" stroke-width="4" stroke-linecap="round"/></g>`;
  const ball = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r / 40})"><circle r="40" fill="${T.white}" stroke="${T.ink}" stroke-width="4"/><path d="M0 -15 L14 -5 L9 12 L-9 12 L-14 -5 Z" fill="${T.ink}"/><path d="M0 -15 V-38 M14 -5 L36 -13 M9 12 L23 32 M-9 12 L-23 32 M-14 -5 L-36 -13" stroke="${T.ink}" stroke-width="4"/></g>`;
  const thought = (x, y, w, h, inner) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${T.white}" stroke="${T.hair}" stroke-width="3"/>${inner}`;
  const pack = (x, y, s, open) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-20 -52 Q-20 -76 0 -76 Q20 -76 20 -52" fill="none" stroke="${T.night}" stroke-width="8"/><rect x="-46" y="-58" width="92" height="116" rx="26" fill="${T.berry}"/><rect x="-30" y="4" width="60" height="40" rx="9" fill="${T.plum}"/>${open ? '' : `<path d="M-36 -20 H36" stroke="${T.night}" stroke-width="5"/>`}</g>`;
  const bulbUp = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="24" fill="${T.gold}"/><rect x="-11" y="22" width="22" height="16" rx="4" fill="${T.pdeep}"/><path d="M0 -36 V-50 M-28 -26 L-38 -36 M28 -26 L38 -36" stroke="${T.gold}" stroke-width="6" stroke-linecap="round"/></g>`;
  const cardsP = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[[-24, -16, 'A', T.orange], [0, 0, '7', T.ink], [24, 16, 'K', T.orange]].map(([dx, a, l, f]) => `<g transform="translate(${dx} ${Math.abs(dx) / 4}) rotate(${a})"><rect x="-22" y="-32" width="44" height="64" rx="6" fill="${T.white}" stroke="${T.faint}" stroke-width="2.5"/>${txt(l, 0, 11, 32, f)}</g>`).join('')}</g>`;
  const mateP = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M14 -40 L44 -92" stroke="${T.faint}" stroke-width="8" stroke-linecap="round"/><path d="M-44 -30 Q-60 46 0 50 Q60 46 44 -30 Z" fill="${T.wood}"/><ellipse cy="-32" rx="45" ry="13" fill="${T.leaf}" stroke="${T.hair}" stroke-width="6"/></g>`;
  const crowd = (y, rows, w) => { let s = ''; for (let r = 0; r < rows; r++) for (let i = 0; i <= w / 22; i++) { const n = (i * 7 + r * 5) % 9; s += `<circle cx="${i * 22 + (r % 2) * 11}" cy="${y + r * 17}" r="9" fill="${n < 4 ? T.orange : n < 8 ? T.white : T.ink}"/>`; } return s; };

  /* ---------- what each sentence says, in two frames (each 300 x 270): before, and at that moment ----------
     The VAR replays these. The hat is William's. People in gray are strangers. */
  const PLACE = {
    calle: `<rect width="300" height="270" fill="${T.lake}"/><rect y="0" width="70" height="230" fill="${T.creamb}"/><rect x="230" width="70" height="230" fill="${T.creamb}"/>${[20, 80, 140].map(y => `<rect x="18" y="${y}" width="32" height="36" fill="${T.tdeep}" opacity=".5"/><rect x="250" y="${y}" width="32" height="36" fill="${T.tdeep}" opacity=".5"/>`).join('')}`,
    escuela: `<rect width="300" height="270" fill="${T.creamb}"/><rect x="52" y="18" width="196" height="92" rx="6" fill="${T.pine}" stroke="${T.wood}" stroke-width="8"/>${txt('A B C', 150, 46, 24, T.white)}`,
    hostal: `<rect width="300" height="270" fill="${T.gwash}"/><rect x="12" y="40" width="76" height="230" fill="none" stroke="${T.wood}" stroke-width="10"/><rect x="12" y="92" width="76" height="16" fill="${T.teal}"/><rect x="12" y="186" width="76" height="16" fill="${T.teal}"/><path d="M110 22 H290 M110 22" stroke="${T.wood}" stroke-width="3"/>${[124, 164, 204, 244].map((x, i) => `<path d="M${x} 22 h30 v22 h-30 z" fill="${i % 2 ? T.white : '#8FC4E6'}"/>`).join('')}`,
    anden: `<rect width="300" height="270" fill="${T.lake}"/><rect y="200" width="300" height="70" fill="${T.faint}"/><rect x="190" y="40" width="130" height="150" rx="10" fill="${T.berry}"/><rect x="206" y="62" width="70" height="50" rx="6" fill="${T.gwash}"/><path d="M0 206 H300" stroke="${T.gold}" stroke-width="7"/>`,
    tren: `<rect width="300" height="270" fill="${T.desk}"/><rect x="84" y="20" width="132" height="86" rx="12" fill="${T.night}"/><circle cx="184" cy="46" r="11" fill="${T.cream}"/><path d="M0 60 L70 46 V66 L0 84 Z M300 60 L230 46 V66 L300 84 Z" fill="${T.berry}"/><path d="M0 196 L70 170 V196 L0 226 Z M300 196 L230 170 V196 L300 226 Z" fill="${T.berry}"/>`,
    estadio: `<rect width="300" height="270" fill="${T.lake}"/>${crowd(70, 6, 300)}<rect y="176" width="300" height="94" fill="${T.sage}"/><path d="M0 184 H300" stroke="${T.white}" stroke-width="5"/>`,
    casa: `<rect width="300" height="270" fill="${T.twash}"/><rect x="196" y="24" width="82" height="78" fill="${T.lake}" stroke="${T.wood}" stroke-width="8"/><path d="M237 24 V102 M196 63 H278" stroke="${T.wood}" stroke-width="5"/>`,
    noche: `<rect width="300" height="270" fill="${T.ncard}"/><circle cx="250" cy="42" r="22" fill="${T.cream}"/><circle cx="60" cy="40" r="3" fill="${T.cream}"/><circle cx="150" cy="24" r="3" fill="${T.cream}"/><circle cx="106" cy="64" r="2.5" fill="${T.cream}"/>`
  };
  const q = (x, y) => `<circle cx="${x}" cy="${y - 18}" r="25" fill="${T.white}" stroke="${T.orange}" stroke-width="4"/>` + txt('?', x, y - 3, 42, T.orange);
  const says = (t, c) => `<rect x="92" y="48" width="118" height="44" rx="20" fill="${T.white}" stroke="${c}" stroke-width="4"/><path d="M112 90 L98 112 L132 91" fill="${T.white}" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>` + txt(t, 151, 80, 28, c);
  const FR = {
    conoci: [() => PLACE.calle + who('yo', 'flat', -26, 108, 176) + who('gris', 'flat', 150, 108, 176) + `<path d="M150 90 V270" stroke="${T.ink}" stroke-width="5" stroke-dasharray="10 12"/>` + q(238, 100),
      () => PLACE.hostal + who('yo', 'laugh', -14, 100, 184) + who('facu', 'laugh', 130, 100, 184) + `<path d="M116 246 L184 246" stroke="#F2C9A0" stroke-width="22" stroke-linecap="round"/><path d="M152 246 L186 246" stroke="#E8BC93" stroke-width="22" stroke-linecap="round"/>` + says('¡Hola!', T.odeep)],
    conocia: [() => PLACE.escuela + who('yo', 'laugh', -14, 100, 184) + who('facu', 'laugh', 130, 100, 184) + says('¡Facu!', T.tdeep),
      () => PLACE.hostal + who('yo', 'laugh', -14, 100, 184) + who('facu', 'laugh', 130, 100, 184) + says('¡Facu!', T.tdeep)],
    tuvo: [() => PLACE.anden + who('mateo', 'flat', 34, 76, 208) + ticket(228, 214, 1.1, -10) + `<circle cx="228" cy="214" r="42" fill="none" stroke="${T.orange}" stroke-width="8"/><path d="M198 184 L258 244" stroke="${T.orange}" stroke-width="8"/>`,
      () => PLACE.tren + who('mateo', 'surprised', -30, 76, 208) + `<path d="M310 196 L236 196" stroke="${T.faint}" stroke-width="34" stroke-linecap="round"/><circle cx="232" cy="196" r="17" fill="#C3CCCF"/>` + ticket(196, 190, 1, -8) + arrow('M250 128 L166 128 M186 108 L164 128 L186 148')],
    tenia: [() => PLACE.anden + who('mateo', 'smile', -30, 76, 208) + ticket(222, 128, .95, -78) + ticket(240, 126, .95, -100) + pack(230, 206, .9, 1),
      () => PLACE.tren + who('mateo', 'smile', -30, 76, 208) + ticket(222, 128, .95, -78) + ticket(240, 126, .95, -100) + pack(230, 206, .9, 1)],
    supe: [() => PLACE.casa + who('yo', 'flat', -10, 86, 196) + thought(214, 62, 60, 42, txt('?', 214, 84, 62, T.orange)) + `<circle cx="172" cy="116" r="8" fill="${T.white}"/>`,
      () => PLACE.estadio + who('yo', 'surprised', -10, 86, 196) + thought(212, 74, 72, 46, txt('36', 212, 86, 44, T.odeep) + txt('años', 212, 108, 20, T.odeep)) + bulbUp(244, 178, 1) + `<circle cx="164" cy="130" r="8" fill="${T.white}"/>`],
    sabia: [() => PLACE.casa + who('yo', 'smile', -10, 86, 196) + thought(212, 64, 72, 46, txt('36', 212, 76, 44, T.tdeep) + txt('años', 212, 98, 20, T.tdeep)) + `<circle cx="166" cy="120" r="8" fill="${T.white}"/>`,
      () => PLACE.estadio + who('yo', 'smile', -10, 86, 196) + thought(212, 74, 72, 46, txt('36', 212, 86, 44, T.tdeep) + txt('años', 212, 108, 20, T.tdeep)) + `<circle cx="164" cy="130" r="8" fill="${T.white}"/>`],
    noconoci: [() => PLACE.estadio + who('gris', 'flat', -44, 116, 150) + who('gris2', 'flat', 194, 116, 150) + who('yo', 'smile', 64, 98, 172) + q(32, 108) + q(268, 108),
      () => PLACE.noche + who('gris', 'flat', -44, 116, 150) + who('gris2', 'flat', 194, 116, 150) + who('yo', 'sad', 64, 98, 172) + q(32, 108) + q(268, 108)],
    noconocia: [() => PLACE.anden + who('gris', 'flat', -44, 116, 150) + who('gris2', 'flat', 194, 116, 150) + who('yo', 'flat', 64, 98, 172) + q(32, 108) + q(268, 108),
      () => PLACE.estadio + who('rosa', 'laugh', -44, 110, 166) + who('mateo', 'laugh', 182, 122, 150) + who('yo', 'laugh', 64, 98, 172)]
  };
  function heart(x, y, s) { return `<path transform="translate(${x} ${y}) scale(${s})" d="M0 26 Q-38 -4 -24 -24 Q-10 -36 0 -16 Q10 -36 24 -24 Q38 -4 0 26 Z" fill="${T.orange}"/>`; }
  const WHEN = { conoci: 'hostal', conocia: 'hostal', tuvo: 'tren', tenia: 'tren', supe: 'estadio', sabia: 'estadio', noconoci: 'hoy', noconocia: 'hoy' };
  const TENSE = k => /^(conoci|tuvo|supe|noconoci)$/.test(k) ? 'pret' : 'imp';
  const frame = (k, i, x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w * .9}" viewBox="0 0 300 270">${FR[k][i]()}</svg>`;
  /* the line of time: a dot = it happened right then; a bar = it was already so */
  const line = (k, x, y, w, at, s) => `<path d="M${x} ${y} H${x + w} M${x + w - 10 * s} ${y - 9 * s} L${x + w} ${y} L${x + w - 10 * s} ${y + 9 * s}" fill="none" stroke="${T.faint}" stroke-width="${4 * s}" stroke-linecap="round" stroke-linejoin="round"/>${TENSE(k) === 'pret' ? '' : `<rect x="${x}" y="${y - 8 * s}" width="${k === 'noconocia' ? at - x : at - x + w * .16}" height="${16 * s}" rx="${8 * s}" fill="${T.teal}"/>`}<path d="M${at} ${y - 15 * s} V${y + 15 * s}" stroke="${T.ink}" stroke-width="${3.5 * s}" stroke-linecap="round"/>${TENSE(k) === 'pret' ? `<circle cx="${at}" cy="${y}" r="${12 * s}" fill="${T.orange}" stroke="${T.white}" stroke-width="${3 * s}"/>` : ''}`;
  const two = (k, tl) => (tl ? W : inner => W(inner, T.cream).replace('0 0 320 240', '0 18 320 170'))(`${frame(k, 0, 4, tl ? 26 : 46, 154)}${frame(k, 1, 162, tl ? 26 : 46, 154)}${txt('antes', 81, tl ? 20 : 38, 17, T.pdeep)}${txt(WHEN[k], 239, tl ? 20 : 38, 17, T.pdeep)}${tl ? line(k, 12, 196, 296, 239, 1.35) : ''}`, T.cream);
  /* the full-size replay behind the captions. The right side stays clear for the person who answers. */
  const replay = k => { const c = TENSE(k) === 'pret' ? T.orange : T.teal; return `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="1280" height="720" fill="${T.ncard}"/><path d="M0 0 H1280 V720 H0 Z M640 0 V720 M640 360 m-130 0 a130 130 0 1 0 260 0 a130 130 0 1 0 -260 0" fill="none" stroke="${T.white}" stroke-width="5" opacity=".07"/><g transform="translate(40 76)"><rect width="196" height="40" rx="8" fill="${c}"/><path d="M36 11 L20 20 L36 29 Z M52 11 L36 20 L52 29 Z" fill="${T.white}"/><text x="64" y="28" font-family="Atkinson Hyperlegible Next,sans-serif" font-weight="800" font-size="20" fill="${T.white}">REPETICIÓN</text></g><rect x="36" y="128" width="396" height="352" rx="12" fill="${T.cream}"/><rect x="452" y="128" width="396" height="352" rx="12" fill="${T.cream}"/>${txt('antes', 234, 154, 24, T.pdeep)}${txt(WHEN[k] === 'hoy' ? 'hoy' : (WHEN[k] === 'hostal' ? 'en el hostal' : WHEN[k] === 'tren' ? 'en el tren' : 'en el estadio'), 650, 154, 24, T.pdeep)}${frame(k, 0, 48, 162, 344).replace('width="344"', 'width="372"').replace(/height="309.6"/, 'height="306"').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}${frame(k, 1, 464, 162, 344).replace('width="344"', 'width="372"').replace(/height="309.6"/, 'height="306"').replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" ')}<rect x="36" y="492" width="812" height="56" rx="12" fill="${T.cream}"/>${line(k, 60, 520, 764, 650, 1.6)}</svg>`; };

  const PICS = {};
  for (const k in FR) PICS[k] = () => two(k, 1);
  PICS.w_conoci = () => two('conoci'); PICS.w_tenia = () => two('tenia'); PICS.w_supe = () => two('supe'); PICS.w_nadie = () => two('noconocia');

  /* ---------- the drawn places (1280 x 720) ---------- */
  const SC = inner => `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  const bunk = (x, y, w, c) => `<rect x="${x}" y="${y}" width="${w}" height="22" rx="4" fill="${T.wood}"/><rect x="${x + 6}" y="${y - 30}" width="${w - 12}" height="32" rx="10" fill="${c}"/><rect x="${x + 14}" y="${y - 50}" width="78" height="30" rx="12" fill="${T.cream}"/>`;
  const SCENES = {
    hostal: () => SC(`<rect width="1280" height="720" fill="${T.desk}"/><rect width="1280" height="560" fill="${T.gwash}"/><rect y="548" width="1280" height="16" fill="${T.wood}" opacity=".6"/>
      <rect x="500" y="110" width="280" height="220" rx="8" fill="${T.ncard}" stroke="${T.wood}" stroke-width="14"/><path d="M640 110 V330 M500 220 H780" stroke="${T.wood}" stroke-width="8"/><circle cx="716" cy="164" r="20" fill="${T.cream}"/><path d="M508 322 V290 H540 V270 H566 V300 H600 V322 Z M680 322 V280 H706 V262 L718 240 L730 262 V322 Z" fill="${T.night}"/>
      <path d="M0 40 Q320 96 640 48 T1280 40" fill="none" stroke="${T.wood}" stroke-width="4"/>${[...Array(16)].map((_, i) => `<path d="M${20 + i * 80} ${54 + Math.sin(i * .78) * 14} h46 l-23 44 z" fill="${i % 2 ? '#8FC4E6' : T.white}" stroke="${T.hair}" stroke-width="1.5"/>`).join('')}
      ${[70, 910].map(x => `<path d="M${x} 150 V620 M${x + 300} 150 V620" stroke="${T.wood}" stroke-width="16" stroke-linecap="round"/>${bunk(x, 300, 300, T.teal)}${bunk(x, 520, 300, x > 500 ? T.plum : T.berry)}<path d="M${x + 250} 330 V520 M${x + 284} 330 V520 M${x + 250} 370 H${x + 284} M${x + 250} 420 H${x + 284} M${x + 250} 470 H${x + 284}" stroke="${T.wood}" stroke-width="7"/>`).join('')}
      <rect x="470" y="470" width="340" height="22" rx="6" fill="${T.wood}"/><path d="M500 492 V640 M780 492 V640" stroke="${T.wood}" stroke-width="16"/>${mateP(590, 420, 1)}${ball(710, 432, 38)}`),
    trenfuera: () => SC(`<rect width="1280" height="720" fill="${T.ncard}"/><circle cx="1090" cy="120" r="44" fill="${T.cream}"/>${[...Array(26)].map((_, i) => `<circle cx="${(i * 197) % 1270}" cy="${24 + (i * 83) % 190}" r="${1.6 + i % 3}" fill="${T.cream}" opacity=".7"/>`).join('')}<path d="M0 420 L60 330 L110 400 L170 300 L240 410 L310 320 L370 410 L450 310 L520 410 L600 320 L680 410 L760 300 L830 410 L910 320 L980 410 L1060 310 L1130 400 L1200 320 L1280 420 V560 H0 Z" fill="${T.pine}" opacity=".7"/><rect y="540" width="1280" height="180" fill="${T.night}"/>
      ${[-560, 90, 740].map(x => `<rect x="${x}" y="290" width="630" height="240" rx="22" fill="${T.berry}"/><rect x="${x}" y="290" width="630" height="42" rx="20" fill="${T.plum}"/><rect x="${x}" y="456" width="630" height="14" fill="${T.creamb}"/>${[0, 1, 2, 3].map(i => `<rect x="${x + 40 + i * 122}" y="356" width="88" height="74" rx="10" fill="${T.gold}"/><rect x="${x + 48 + i * 122}" y="364" width="72" height="58" rx="6" fill="${T.gwash}"/>`).join('')}<rect x="${x + 536}" y="350" width="64" height="172" rx="6" fill="${T.plum}"/>${[90, 160, 470, 540].map(w => `<circle cx="${x + w}" cy="540" r="28" fill="${T.ink}"/><circle cx="${x + w}" cy="540" r="11" fill="${T.faint}"/>`).join('')}`).join('')}<path d="M0 572 H1280" stroke="${T.faint}" stroke-width="8"/>`),
    tren: () => SC(`<rect width="1280" height="720" fill="${T.desk}"/><rect width="1280" height="60" fill="${T.wood}"/><rect y="600" width="1280" height="120" fill="${T.shadow}"/>
      <rect x="440" y="100" width="400" height="230" rx="22" fill="${T.night}" stroke="${T.creamb}" stroke-width="14"/><circle cx="740" cy="160" r="26" fill="${T.cream}"/><path d="M448 322 L500 250 L540 300 L590 230 L650 306 L700 250 L760 310 L800 262 L832 322 Z" fill="${T.pine}"/><path d="M440 92 Q470 210 446 338 L410 338 V92 Z M840 92 Q810 210 834 338 L870 338 V92 Z" fill="${T.berry}"/>
      <rect x="520" y="400" width="240" height="20" rx="6" fill="${T.wood}"/><rect x="630" y="420" width="20" height="180" fill="${T.wood}"/><g transform="translate(580 362)"><path d="M-18 -8 H18 L15 38 H-15 Z" fill="${T.gold}"/><path d="M-21 10 H21 L18 40 H-18 Z" fill="none" stroke="${T.faint}" stroke-width="6"/><path d="M20 14 Q40 16 34 32 Q30 38 18 36" fill="none" stroke="${T.faint}" stroke-width="6"/></g>${cardsP(690, 372, .8)}
      <path d="M0 210 L380 160 V196 L0 256 Z M1280 210 L900 160 V196 L1280 256 Z" fill="${T.berry}"/><path d="M0 256 L380 196 V212 L0 280 Z M1280 256 L900 196 V212 L1280 280 Z" fill="${T.wood}"/><path d="M0 500 L380 420 V466 L0 566 Z M1280 500 L900 420 V466 L1280 566 Z" fill="${T.berry}"/><path d="M0 566 L380 466 V488 L0 600 Z M1280 566 L900 466 V488 L1280 600 Z" fill="${T.wood}"/><path d="M40 196 L190 176 V202 L40 226 Z M1240 196 L1090 176 V202 L1240 226 Z" fill="${T.cream}"/><path d="M392 60 V600 M888 60 V600" stroke="${T.wood}" stroke-width="18"/>${pack(300, 390, .95)}`)
  };
  for (const k in FR) SCENES['r_' + k] = () => replay(k);

  /* ---------- a picture for every dotted word ---------- */
  const GL = {
    'Mundial': () => W(`<circle cx="160" cy="120" r="92" fill="${T.lake}"/><path d="M96 80 Q130 40 168 60 Q160 92 128 100 Q112 130 96 112 Z M186 96 Q232 84 240 124 Q226 170 192 172 Q176 130 186 96 Z M118 152 Q148 150 146 180 Q132 196 116 178 Z" fill="${T.leaf}"/>${ball(236, 178, 42)}`, T.gwash),
    'Plaza Roja': () => W(`<image href="${IMG}torre.jpg" x="-53" width="427" height="240"/>`),
    'cúpula': () => W(`<path d="M160 20 V52" stroke="${T.gold}" stroke-width="7" stroke-linecap="round"/><path d="M160 46 Q172 74 214 100 Q254 146 204 184 H116 Q66 146 106 100 Q148 74 160 46 Z" fill="${T.sage}"/><path d="M160 46 Q128 110 142 184 M160 46 Q206 110 178 184 M150 74 Q84 130 110 176 M170 74 Q240 130 214 176" fill="none" stroke="${T.cream}" stroke-width="9"/><rect x="112" y="182" width="96" height="60" fill="${T.berry}"/>`, T.lake),
    'gorro': () => W(who('yo', 'smile', 26, 6, 268), T.twash),
    'hostal': () => W(`<rect x="50" y="60" width="220" height="190" fill="${T.creamb}"/><path d="M34 66 L160 14 L286 66 Z" fill="${T.berry}"/><rect x="134" y="160" width="52" height="80" fill="${T.wood}"/>${[74, 206].map(x => `<rect x="${x}" y="98" width="44" height="44" fill="${T.lake}"/>`).join('')}${[74, 206].map(x => `<rect x="${x}" y="172" width="44" height="44" fill="${T.lake}"/>`).join('')}<rect x="118" y="72" width="84" height="34" rx="6" fill="${T.orange}"/><path d="M130 98 V84 M130 92 H172 V98 M136 88 h12" stroke="${T.white}" stroke-width="6" fill="none"/>`, T.lake),
    'hinchas': () => W(`${who('facu', 'laugh', -18, 66, 170)}${who('facu', 'laugh', 168, 66, 170)}${who('lucia', 'laugh', 74, 40, 176)}<path d="M10 40 L58 24 V64 Z M310 40 L262 24 V64 Z" fill="#8FC4E6"/>`, T.twash),
    'mate': () => W(mateP(156, 146, 1.4), T.gwash),
    'hermana': () => W(`${who('facu', 'smile', -8, 62, 180)}${who('lucia', 'smile', 142, 56, 186)}${arrow('M282 24 L252 66 M250 40 L250 68 L278 62')}`, T.cream),
    'tren nocturno': () => W(`<g transform="scale(.36) translate(-120 -110)">${SCENES.trenfuera().replace(/<\/?svg[^>]*>/g, '')}</g>`, T.ncard),
    'literas': () => W(`<path d="M50 30 V220 M270 30 V220" stroke="${T.wood}" stroke-width="13" stroke-linecap="round"/>${bunk(50, 104, 220, T.teal)}${bunk(50, 194, 220, T.berry)}<path d="M220 118 V194 M250 118 V194 M220 138 H250 M220 164 H250" stroke="${T.wood}" stroke-width="6"/>`, T.gwash),
    'partido': () => W(`<rect y="60" width="320" height="180" fill="${T.sage}"/><path d="M160 60 V240 M160 150 m-34 0 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0" fill="none" stroke="${T.white}" stroke-width="5"/>${txt('0 : 0', 160, 44, 38, T.odeep)}${[[60, 130, T.orange], [96, 190, T.orange], [244, 120, T.white], [262, 196, T.white]].map(([x, y, f]) => `<circle cx="${x}" cy="${y - 28}" r="11" fill="#B97E55"/><path d="M${x - 14} ${y + 14} V${y - 8} Q${x} ${y - 24} ${x + 14} ${y - 8} V${y + 14} Z" fill="${f}"/>`).join('')}${ball(160, 160, 15)}`, T.gwash),
    'Jugamos a las cartas': () => W(cardsP(160, 116, 2.2), T.sage),
    'revisora': () => W(`${who('olga', 'smile', -8, 10, 234)}${ticket(250, 150, 1.3, -14)}`, T.twash),
    'intérprete': () => W(`<rect x="8" y="14" width="96" height="42" rx="18" fill="${T.white}"/>${txt('Hello', 56, 44, 25, T.tdeep)}<rect x="216" y="14" width="96" height="42" rx="18" fill="${T.white}"/>${txt('Hola', 264, 44, 25, T.odeep)}${who('olga', 'talk', -26, 96, 150)}${who('rosa', 'talk', 196, 96, 150)}${who('yo', 'laugh', 82, 70, 156)}`, T.lake),
    'boletos': () => W(`${ticket(140, 90, 2.1, -12)}${ticket(180, 160, 2.1, 6)}`, T.twash),
    'mochila': () => W(pack(160, 136, 1.55), T.gwash),
    'estadio': () => W(`<image href="${IMG}estadio.jpg" x="-53" width="427" height="240"/>`),
    'bandera': () => W(`<path d="M70 20 V230" stroke="${T.wood}" stroke-width="12" stroke-linecap="round"/><path d="M76 34 H270 V160 H76 Z" fill="${T.white}"/><path d="M76 34 H140 V160 H76 Z M206 34 H270 V160 H206 Z" fill="${T.orange}"/>`, T.lake),
    'lloraba': () => W(`${who('rosa', 'sad', 32, 4, 256)}<path d="M138 122 q-9 17 0 23 q9 -6 0 -23 M182 122 q-9 17 0 23 q9 -6 0 -23 M134 150 q-7 14 0 19 q7 -5 0 -19" fill="${T.pendant}"/>`, T.twash),
    'llamó': () => W(`<rect x="110" y="24" width="100" height="192" rx="18" fill="${T.ink}"/><rect x="120" y="42" width="80" height="154" rx="6" fill="${T.lake}"/>${nest(head('facu', 'smile', 'll'), 124, 52, 72, 82)}<circle cx="140" cy="168" r="14" fill="${T.orange}"/><circle cx="180" cy="168" r="14" fill="${T.sage}"/><path d="M84 80 Q62 120 84 160 M56 60 Q24 120 56 180 M236 80 Q258 120 236 160 M264 60 Q296 120 264 180" fill="none" stroke="${T.teal}" stroke-width="9" stroke-linecap="round"/>`, T.gwash),
    'descanso': () => W(`<circle cx="106" cy="120" r="74" fill="${T.white}" stroke="${T.ink}" stroke-width="9"/><path d="M106 46 A74 74 0 0 1 106 194 Z" fill="${T.gold}"/><path d="M106 120 V66" stroke="${T.ink}" stroke-width="8" stroke-linecap="round"/><rect x="214" y="70" width="24" height="100" rx="6" fill="${T.tdeep}"/><rect x="254" y="70" width="24" height="100" rx="6" fill="${T.tdeep}"/>`, T.twash),
    'árbitro': () => W(`<path d="M84 240 Q88 146 150 140 Q212 146 216 240 Z" fill="${T.ink}"/><path d="M196 172 L252 116" stroke="${T.ink}" stroke-width="28" stroke-linecap="round"/><circle cx="258" cy="108" r="15" fill="#E8BC93"/><rect x="246" y="36" width="44" height="62" rx="5" fill="${T.gold}" transform="rotate(8 268 67)"/><circle cx="150" cy="94" r="38" fill="#E8BC93"/><path d="M112 88 Q112 50 150 50 Q188 50 188 88 Q150 70 112 88 Z" fill="${T.hbrown}"/><circle cx="138" cy="96" r="4" fill="${T.ink}"/><circle cx="164" cy="96" r="4" fill="${T.ink}"/><path d="M150 112 h34" stroke="${T.faint}" stroke-width="11" stroke-linecap="round"/><path d="M124 150 L150 180 L176 150" fill="none" stroke="${T.white}" stroke-width="7"/>`, T.leaf),
    'Penal': () => W(`<rect y="110" width="320" height="130" fill="${T.sage}"/><path d="M60 116 V28 H260 V116" fill="none" stroke="${T.white}" stroke-width="10"/><path d="M80 34 V112 M110 34 V112 M140 34 V112 M170 34 V112 M200 34 V112 M230 34 V112 M64 56 H256 M64 84 H256" stroke="${T.white}" stroke-width="2" opacity=".7"/><circle cx="160" cy="64" r="11" fill="#E8BC93"/><path d="M144 112 V82 L118 62 M176 112 V82 L202 62 M146 82 H174 V112 H146 Z" stroke="${T.gold}" stroke-width="9" fill="${T.gold}" stroke-linecap="round"/>${ball(160, 190, 24)}<path d="M40 226 L70 150 M280 226 L250 150" stroke="${T.white}" stroke-width="5"/>`, T.lake),
    'pelota': () => W(ball(160, 120, 82), T.leaf),
    'arco': () => W(`${grass(196)}<path d="M50 200 V50 H270 V200" fill="none" stroke="${T.white}" stroke-width="15" stroke-linejoin="round"/>${[80, 110, 140, 170, 200, 230].map(x => `<path d="M${x} 58 V196" stroke="${T.white}" stroke-width="3"/>`).join('')}${[84, 114, 144, 174].map(y => `<path d="M58 ${y} H262" stroke="${T.white}" stroke-width="3"/>`).join('')}`, T.pendant),
    'familia': () => W(`${who('rosa', 'laugh', -14, 40, 190)}${who('mateo', 'laugh', 130, 70, 170)}${heart(262, 58, 1.3)}`, T.gwash),
    'gané': () => W(`<path d="M104 34 H216 V84 Q216 142 160 146 Q104 142 104 84 Z" fill="${T.gold}"/><path d="M104 50 H70 Q66 100 110 108 M216 50 H250 Q254 100 210 108" fill="none" stroke="${T.gold}" stroke-width="12"/><rect x="148" y="142" width="24" height="42" fill="${T.gold}"/><rect x="112" y="182" width="96" height="26" rx="5" fill="${T.wood}"/><path d="M160 58 l9 19 21 3 -15 15 4 21 -19 -10 -19 10 4 -21 -15 -15 21 -3 z" fill="${T.white}"/>`, T.twash)
  };
  window.ART = { T, person, head, PICS, SCENES, GL };
})();
