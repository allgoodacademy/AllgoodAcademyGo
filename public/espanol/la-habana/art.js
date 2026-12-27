/* La Habana V2 (AA-267): drawn art: the cast (built like Jodi), the meaning pictures that develop in
   Kate's instant camera, the two scenes we have no photo of yet (patio, cena) and the
   night crowd over the Malecón photo. Every fill is a Brand Locker token. */
(function () {
  const T = { night:'#0F1923', ncard:'#1C2E3A', pdeep:'#425562', tdeep:'#2D6473', teal:'#357889', twash:'#E3EDEF',
    cream:'#FBF6EE', creamb:'#E8DFCE', desk:'#E3C195', wood:'#8B5A2B', orange:'#CF4616', odeep:'#B23A0F', hover:'#EB8D69',
    amber:'#C97D1A', gwash:'#F7ECD6', berry:'#9B3B5A', plum:'#5B4B8A', sage:'#2E7D52', leaf:'#6FA96B', pine:'#2E5A4C',
    lake:'#BCD5DF', hair:'#D8DFE1', faint:'#8A9AA0', ink:'#17272C', gold:'#C79B4E', pendant:'#3E86AE', copper:'#E59677',
    deer:'#8A4B2A', shadow:'#4A3520', blush:'#E08A6E', iris:'#3E9AD9', pupil:'#23303A', lash:'#3A2A22', mouth:'#A65A4A',
    hblack:'#2B2320', hbrown:'#4A3520', hblond:'#C2A574', hblondL:'#A9884F', white:'#FFFFFF' };
  const CAST = {
    kate:   { skin:'#F2C9A0', shade:'#CE9A6C', hair:T.hblond, hairL:T.hblondL, top:T.hover, topS:T.odeep, style:'pony', eye:T.iris },
    caridad:{ skin:'#C68A5E', shade:'#A8704A', hair:T.hair, hairL:T.faint, top:T.plum, topS:T.ink, style:'curls', eye:T.hbrown },
    yoel:   { skin:'#8D5A3B', shade:'#6E4329', hair:T.hblack, hairL:T.ink, top:T.orange, topS:T.odeep, style:'short', eye:T.hbrown },
    lady:   { skin:'#E8B98F', shade:'#CF9A6E', hair:T.hbrown, hairL:T.hblack, top:T.berry, topS:T.ink, style:'bun', eye:T.hbrown }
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
    if (c.style === 'curls') return [[150,110,30],[178,86,30],[210,80,32],[242,92,30],[262,120,28],[140,140,24],[266,150,22]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.hair}"/>`).join('');
    if (c.style === 'bun') return `<ellipse cx="200" cy="146" rx="72" ry="80" fill="${c.hairL}"/><circle cx="200" cy="62" r="30" fill="${c.hair}"/>`;
    return '';
  }
  function hairFront(c) {
    if (c.style === 'pony') return `<path d="M137 150 Q132 72 200 64 Q268 72 263 150 Q256 118 232 124 Q214 112 196 120 Q170 112 150 128 Q140 136 137 150 Z" fill="${c.hair}"/><path d="M170 74 Q196 70 222 78" fill="none" stroke="#D3B98C" stroke-width="4" stroke-linecap="round"/><g opacity=".95"><ellipse cx="176" cy="84" rx="20" ry="11" fill="${T.hblack}"/><ellipse cx="224" cy="84" rx="20" ry="11" fill="${T.hblack}"/><path d="M196 84 L204 84" stroke="${T.hblack}" stroke-width="4"/><ellipse cx="170" cy="81" rx="6" ry="3" fill="${T.pdeep}"/></g>`;
    if (c.style === 'curls') return [[160,104,22],[186,92,22],[214,90,22],[240,104,22],[148,128,16],[254,128,16]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.hair}"/>`).join('') + `<path d="M170 100 Q184 92 196 98" fill="none" stroke="${c.hairL}" stroke-width="2.5" stroke-linecap="round" opacity=".6"/><path d="M214 96 Q228 92 240 102" fill="none" stroke="${c.hairL}" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>`;
    if (c.style === 'short') return `<path d="M138 146 Q134 74 200 68 Q266 74 262 146 Q258 112 236 108 Q200 96 164 108 Q142 112 138 146 Z" fill="${c.hair}"/>`;
    if (c.style === 'bun') return `<path d="M137 148 Q134 74 200 66 Q266 74 263 148 Q256 118 232 124 Q200 108 168 124 Q144 118 137 148 Z" fill="${c.hair}"/>`;
    return '';
  }
  function extras(who, c, o) {
    let s = '';
    if (who === 'caridad') s += `<circle cx="140" cy="182" r="7" fill="none" stroke="${T.gold}" stroke-width="3"/><circle cx="260" cy="182" r="7" fill="none" stroke="${T.gold}" stroke-width="3"/><path d="M150 198 Q156 206 164 206" fill="none" stroke="${c.shade}" stroke-width="2.5" stroke-linecap="round" opacity=".7"/><path d="M250 198 Q244 206 236 206" fill="none" stroke="${c.shade}" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`;
    return s;
  }
  function body(who, c, o) {
    let s = `<path d="M182 196 L218 196 L220 246 L180 246 Z" fill="${c.shade}"/><path d="M182 196 L218 196 L218 208 Q200 216 182 208 Z" fill="${c.shade}" opacity=".55"/>`;
    s += `<path d="M64 400 C64 296 126 238 200 238 C274 238 336 296 336 400 Z" fill="${c.top}"/><path d="M200 238 C274 238 336 296 336 400 L318 400 C318 306 266 250 200 250 Z" fill="${c.topS}" opacity=".28"/>`;
    s += `<path d="M178 240 Q200 262 222 240" fill="none" stroke="${c.shade}" stroke-width="5" stroke-linecap="round" opacity=".6"/>`;
    if (who === 'caridad') s += `<path d="M150 400 L156 286 Q200 300 244 286 L250 400 Z" fill="${T.cream}"/><path d="M156 286 L176 246 M244 286 L224 246" stroke="${T.cream}" stroke-width="10" stroke-linecap="round"/>`;
    if (who === 'yoel') s += `<path d="M118 330 Q160 300 178 268" fill="none" stroke="${T.odeep}" stroke-width="3" opacity=".4"/>`;
    if (o.bag) s += `<path d="M120 270 L286 400" stroke="${T.tdeep}" stroke-width="16" stroke-linecap="round"/><path d="M280 260 Q316 270 322 300 L322 400 L250 400 Z" fill="${T.tdeep}" opacity=".9"/>`;
    if (o.phone) s += `<g><rect x="178" y="300" width="46" height="78" rx="8" fill="${T.ink}"/><rect x="183" y="306" width="36" height="62" rx="4" fill="${T.lake}"/><circle cx="201" cy="337" r="10" fill="none" stroke="${T.tdeep}" stroke-width="3" stroke-dasharray="40 30"/><ellipse cx="190" cy="372" rx="22" ry="15" fill="${c.skin}"/><ellipse cx="216" cy="364" rx="10" ry="14" fill="${c.skin}"/></g>`;
    return s;
  }
  function person(who, o) {
    o = o || {}; const c = CAST[who], m = o.mood || 'smile', id = 'sh' + who + (o.k || '');
    return `<svg viewBox="${o.vb || '0 0 400 400'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><filter id="${id}" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="0" dy="7" stdDeviation="9" flood-color="${T.shadow}" flood-opacity=".15"/></filter></defs><g filter="url(#${id})">${hairBack(c)}${body(who, c, o)}<ellipse cx="140" cy="162" rx="8" ry="12" fill="${c.shade}" opacity=".6"/><ellipse cx="260" cy="162" rx="8" ry="12" fill="${c.shade}" opacity=".6"/><ellipse cx="200" cy="154" rx="62" ry="70" fill="${c.skin}"/>${hairFront(c)}<circle cx="154" cy="182" r="10" fill="${T.blush}" opacity=".22"/><circle cx="246" cy="182" r="10" fill="${T.blush}" opacity=".22"/>${brows(c, m)}${eyes(c, m)}<path d="M200 166 Q194 180 200 184" fill="none" stroke="${c.shade}" stroke-width="3.5" stroke-linecap="round"/>${mouthFor(m)}${extras(who, c, o)}</g></svg>`;
  }
  const head = (who, mood, k) => person(who, { mood, vb: '96 30 208 230', k });

  /* ---------- the meaning pictures (320 × 240) ---------- */
  const W = (inner, bg) => `<svg viewBox="0 0 320 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="320" height="240" fill="${bg || T.gwash}"/>${inner}</svg>`;
  const nest = (svg, x, y, w, h) => svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  const plate = (cx, cy) => `<ellipse cx="${cx}" cy="${cy+8}" rx="96" ry="30" fill="${T.shadow}" opacity=".12"/><ellipse cx="${cx}" cy="${cy}" rx="96" ry="30" fill="${T.white}"/><ellipse cx="${cx}" cy="${cy-2}" rx="76" ry="22" fill="${T.cream}"/>
    <ellipse cx="${cx-30}" cy="${cy-6}" rx="30" ry="14" fill="${T.white}"/><g fill="${T.ink}">${[[-6,-10],[2,-6],[10,-12],[16,-4],[6,-2],[-2,0],[22,-10]].map(([x,y])=>`<ellipse cx="${cx+x}" cy="${cy+y}" rx="6" ry="4"/>`).join('')}</g><path d="M${cx+30} ${cy-14} q14 -8 28 0 q6 10 -6 16 q-16 4 -24 -4 z" fill="${T.deer}"/><path d="M${cx+36} ${cy-10} l16 2 M${cx+38} ${cy-4} l14 0" stroke="${T.odeep}" stroke-width="2" stroke-linecap="round"/>`;
  const steam = (cx, cy) => [-24, 0, 24].map(d => `<path d="M${cx+d} ${cy} q-10 -16 0 -30 q10 -14 0 -30" fill="none" stroke="${T.faint}" stroke-width="5" stroke-linecap="round" opacity=".7"/>`).join('');
  const heart = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 6 C0 -2 10 -4 12 4 C14 -4 24 -2 24 6 C24 16 12 22 12 24 C12 22 0 16 0 6 Z" fill="${T.orange}"/>`;
  const crown = (cx, cy) => `<path d="M${cx-30} ${cy} L${cx-34} ${cy-34} L${cx-16} ${cy-16} L${cx} ${cy-40} L${cx+16} ${cy-16} L${cx+34} ${cy-34} L${cx+30} ${cy} Z" fill="${T.gold}"/><circle cx="${cx}" cy="${cy-14}" r="5" fill="${T.berry}"/><circle cx="${cx-18}" cy="${cy-10}" r="3.5" fill="${T.pendant}"/><circle cx="${cx+18}" cy="${cy-10}" r="3.5" fill="${T.pendant}"/>`;
  const bag = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 10 Q-40 60 0 64 Q40 60 30 10 Q16 -4 0 -2 Q-16 -4 -30 10 Z" fill="${T.desk}"/><path d="M-16 -4 L-8 -18 L8 -18 L16 -4" fill="${T.wood}"/><text x="0" y="44" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="34" text-anchor="middle" fill="${T.sage}">$</text></g>`;
  const coin = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="12" ry="6" fill="${T.gold}"/><ellipse cx="${x}" cy="${y-3}" rx="12" ry="6" fill="#D4AF6A"/>`;
  const shades = (cx, cy) => `<ellipse cx="${cx-16}" cy="${cy}" rx="14" ry="9" fill="${T.hblack}"/><ellipse cx="${cx+16}" cy="${cy}" rx="14" ry="9" fill="${T.hblack}"/><path d="M${cx-2} ${cy} L${cx+2} ${cy}" stroke="${T.hblack}" stroke-width="3"/>`;
  function dog(x, y, mood) {
    const sick = mood === 'sick';
    return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="10" rx="58" ry="48" fill="${T.deer}"/><path d="M-50 -20 Q-74 10 -58 44 Q-44 26 -38 -6 Z" fill="${T.hbrown}"/><path d="M50 -20 Q74 10 58 44 Q44 26 38 -6 Z" fill="${T.hbrown}"/><ellipse cx="0" cy="34" rx="30" ry="22" fill="${T.desk}"/><ellipse cx="0" cy="22" rx="11" ry="8" fill="${T.ink}"/>` +
      (sick ? `<path d="M-30 0 Q-20 -6 -10 0 M10 0 Q20 -6 30 0" fill="none" stroke="${T.ink}" stroke-width="4" stroke-linecap="round"/><path d="M-10 46 Q0 40 10 46" fill="none" stroke="${T.ink}" stroke-width="4" stroke-linecap="round"/>`
        : `<path d="M-34 -14 L-12 -4 M34 -14 L12 -4" stroke="${T.ink}" stroke-width="5" stroke-linecap="round"/><circle cx="-20" cy="2" r="5" fill="${T.ink}"/><circle cx="20" cy="2" r="5" fill="${T.ink}"/><path d="M-18 44 L18 44 L14 52 L-14 52 Z" fill="${T.white}"/><path d="M-18 44 Q0 36 18 44" fill="none" stroke="${T.ink}" stroke-width="4"/>`) + `</g>`;
  }
  const mango=(x,y,s,c,d)=>`<g transform="translate(${x} ${y}) rotate(-28) scale(${s})"><path d="M-58 6 C-60 -26 -24 -40 14 -34 C48 -30 66 -10 60 8 C56 20 44 22 34 28 C10 42 -54 44 -58 6 Z" fill="${c}"/><path d="M60 8 C56 20 44 22 34 28 C10 42 -40 42 -54 20 C-20 30 20 24 60 8 Z" fill="${d}" opacity=".4"/><path d="M-34 -14 Q-12 -26 12 -24" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".45"/><path d="M-57 2 l-13 -5" stroke="${T.wood}" stroke-width="7" stroke-linecap="round"/></g>`;
  const PICS = {
    mango_esta: () => W(`${nest(head('kate','sour','g1'),6,36,150,166)}${mango(228,120,1.25,T.leaf,T.pine)}<path d="M214 78 a17 17 0 0 1 28 -12 a17 17 0 0 1 22 20 a24 24 0 0 1 -50 -8 z" fill="${T.gwash}"/><path d="M168 60 l-10 -14 M182 50 l-4 -16 M156 76 l-16 -6" stroke="${T.orange}" stroke-width="5" stroke-linecap="round"/>`, T.cream),
    mango_es: () => W(`${mango(108,116,1.25,T.leaf,T.pine)}${[[T.orange,0],[T.desk,1],[T.leaf,2],[T.pendant,3]].map(([c,i])=>`<rect x="216" y="${22+i*50}" width="70" height="40" rx="8" fill="${c}"/>`).join('')}<rect x="209" y="115" width="84" height="54" rx="12" fill="none" stroke="${T.ink}" stroke-width="6"/><path d="M168 128 L200 140" stroke="${T.ink}" stroke-width="5" stroke-linecap="round"/>`, T.gwash),
    cena_lista: () => W(`<rect y="160" width="320" height="80" fill="${T.desk}"/>${plate(110,180).replace(/rx="96"/g,'rx="70"').replace(/rx="76"/g,'rx="54"')}${steam(110,140)}<rect x="200" y="40" width="90" height="90" rx="45" fill="${T.cream}"/><path d="M226 86 l14 14 l26 -30" fill="none" stroke="${T.sage}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><rect x="206" y="170" width="80" height="12" rx="6" fill="${T.wood}"/>`),
    cena_es_lista: () => W(`<rect y="170" width="320" height="70" fill="${T.desk}"/>${plate(150,186)}<path d="M100 132 L150 112 L200 132 L150 152 Z" fill="${T.ink}"/><path d="M196 132 L196 158" stroke="${T.gold}" stroke-width="4"/><circle cx="196" cy="162" r="5" fill="${T.gold}"/><circle cx="132" cy="172" r="12" fill="none" stroke="${T.ink}" stroke-width="4"/><circle cx="166" cy="172" r="12" fill="none" stroke="${T.ink}" stroke-width="4"/><path d="M144 172 L154 172" stroke="${T.ink}" stroke-width="4"/><rect x="226" y="34" width="80" height="64" rx="4" fill="${T.white}"/><text x="266" y="62" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="20" text-anchor="middle" fill="${T.tdeep}">2+2=4</text><text x="266" y="88" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="22" text-anchor="middle" fill="${T.sage}">A+</text>`, T.twash),
    senora_lista: () => W(`<rect y="196" width="320" height="44" fill="${T.desk}"/>${nest(head('lady','smile','m3'),24,46,150,166)}<path d="M50 58 L100 38 L150 58 L100 78 Z" fill="${T.ink}"/><path d="M146 58 L146 86" stroke="${T.gold}" stroke-width="4"/><circle cx="146" cy="90" r="5" fill="${T.gold}"/><rect x="198" y="158" width="96" height="18" rx="3" fill="${T.plum}"/><rect x="204" y="140" width="86" height="18" rx="3" fill="${T.teal}"/><rect x="194" y="122" width="94" height="18" rx="3" fill="${T.orange}"/><rect x="206" y="44" width="80" height="64" rx="4" fill="${T.white}"/><text x="246" y="90" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="36" text-anchor="middle" fill="${T.sage}">A+</text>`, T.twash),
    rica_esta: () => W(`<rect y="170" width="320" height="70" fill="${T.desk}"/>${plate(160,176)}${steam(150,140)}${heart(232,52,1.4)}`),
    rica_es: () => W(`<rect y="170" width="320" height="70" fill="${T.desk}"/>${plate(150,176)}${crown(122,150)}${shades(122,165)}${bag(268,104,1.05)}${coin(236,206)}${coin(258,214)}${coin(214,214)}`, T.gwash),
    lista_esta: () => W(`<rect x="196" y="20" width="96" height="200" rx="6" fill="${T.tdeep}"/><rect x="206" y="30" width="76" height="190" fill="${T.lake}"/><rect y="214" width="320" height="26" fill="${T.creamb}"/>${nest(person('kate',{mood:'smile',bag:1,vb:'40 20 320 380',k:'p1'}),20,24,170,200)}<path d="M228 120 l14 14 l26 -30" fill="none" stroke="${T.sage}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`, T.cream),
    lista_es: () => W(`<rect y="200" width="320" height="40" fill="${T.desk}"/>${nest(head('kate','smile','p2'),24,40,150,166)}<path d="M50 54 L100 34 L150 54 L100 74 Z" fill="${T.ink}"/><path d="M146 54 L146 82" stroke="${T.gold}" stroke-width="4"/><circle cx="146" cy="86" r="5" fill="${T.gold}"/><rect x="198" y="150" width="96" height="18" rx="3" fill="${T.berry}"/><rect x="204" y="132" width="86" height="18" rx="3" fill="${T.teal}"/><rect x="194" y="114" width="94" height="18" rx="3" fill="${T.amber}"/><rect x="206" y="40" width="80" height="64" rx="4" fill="${T.white}"/><text x="246" y="86" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="36" text-anchor="middle" fill="${T.sage}">A+</text>`, T.twash),
    aburrido_esta: () => W(`${nest(person('yoel',{mood:'yawn',phone:1,vb:'40 20 320 380',k:'p3'}),40,16,200,224)}<text x="262" y="84" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="40" fill="${T.faint}">…</text>`, T.lake),
    aburrido_es: () => W(`<rect x="150" y="26" width="150" height="104" rx="6" fill="${T.white}"/><rect x="170" y="90" width="20" height="28" fill="${T.teal}"/><rect x="198" y="70" width="20" height="48" fill="${T.amber}"/><rect x="226" y="52" width="20" height="66" fill="${T.orange}"/><rect x="254" y="80" width="20" height="38" fill="${T.berry}"/>${nest(head('yoel','talk','p4'),10,30,130,144)}${nest(head('kate','sleep','p5'),150,150,80,88)}${nest(head('caridad','sleep','p6'),226,150,80,88)}<text x="216" y="168" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="22" fill="${T.pdeep}">z z</text><text x="292" y="168" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="22" fill="${T.pdeep}">z z</text>`, T.gwash),
    wifi: () => W(`<rect y="180" width="320" height="60" fill="${T.leaf}"/><circle cx="74" cy="110" r="56" fill="${T.pine}"/><rect x="68" y="140" width="12" height="50" fill="${T.wood}"/><rect x="150" y="56" width="64" height="118" rx="10" fill="${T.ink}"/><rect x="157" y="66" width="50" height="96" rx="5" fill="${T.lake}"/>${[18,32,46].map((r,i)=>`<path d="M${182-r*.8} ${120-r*.5} Q182 ${120-r*1.25} ${182+r*.8} ${120-r*.5}" fill="none" stroke="${T.tdeep}" stroke-width="6" stroke-linecap="round"/>`).join('')}<circle cx="182" cy="122" r="5" fill="${T.tdeep}"/><path d="M262 200 Q236 150 262 120 Q288 150 262 200 Z" fill="${T.orange}"/><circle cx="262" cy="142" r="9" fill="${T.cream}"/>`, T.twash),
    malo_es: () => W(`<rect y="196" width="320" height="44" fill="${T.creamb}"/>${dog(160,116,'mean')}<path d="M248 70 l14 -10 M256 88 l18 -2 M64 70 l-14 -10 M58 88 l-18 -2" stroke="${T.orange}" stroke-width="5" stroke-linecap="round"/>`),
    malo_esta: () => W(`<rect x="20" y="60" width="280" height="120" rx="14" fill="${T.wood}"/><ellipse cx="150" cy="140" rx="110" ry="44" fill="${T.white}"/>${dog(150,112,'sick')}<path d="M104 66 Q150 44 196 66 L192 88 Q150 72 108 88 Z" fill="${T.white}"/><path d="M124 66 L122 78 M150 58 L150 70 M176 66 L178 78" stroke="${T.lake}" stroke-width="4" stroke-linecap="round"/><rect x="14" y="166" width="292" height="74" rx="18" fill="${T.pendant}"/><path d="M26 180 L294 180" stroke="${T.lake}" stroke-width="6"/>`, T.twash),
    senora_rica: () => W(`<rect y="196" width="320" height="44" fill="${T.leaf}"/><path d="M168 96 L240 50 L312 96 Z" fill="${T.berry}"/><rect x="178" y="96" width="124" height="100" fill="${T.cream}"/>${[[192,112],[222,112],[264,112],[192,150],[264,150]].map(([x,y])=>`<rect x="${x}" y="${y}" width="22" height="26" fill="${T.lake}"/>`).join('')}<rect x="226" y="150" width="28" height="46" fill="${T.wood}"/><rect x="180" y="96" width="8" height="100" fill="${T.creamb}"/><rect x="292" y="96" width="8" height="100" fill="${T.creamb}"/>${nest(person('lady',{mood:'smile',vb:'40 20 320 380',k:'p7'}),0,40,150,200)}${bag(150,182,.7)}`, T.twash)
  };


  /* ---------- picture hints: the drawing (or William's photo) first, English only on a second tap ---------- */
  const PH = (n, x, y, w, iw, ih) => `<svg viewBox="${x} ${y} ${w} ${w*.75}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="/assets/espanol/la-habana-v2/${n}.jpg" width="${iw}" height="${ih}"/></svg>`;
  const drops = (n, w, h) => Array.from({ length: n }, (_, i) => `<path d="M${14+(i*61)%w} ${12+(i*47)%h} l-7 24" stroke="${T.pendant}" stroke-width="5" stroke-linecap="round"/>`).join('');
  const house = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-50 0 L0 -42 L50 0 Z" fill="${T.berry}"/><rect x="-40" y="0" width="80" height="66" fill="${c||T.cream}"/><rect x="-12" y="26" width="24" height="40" fill="${T.wood}"/><rect x="-32" y="12" width="16" height="16" fill="${T.lake}"/><rect x="16" y="12" width="16" height="16" fill="${T.lake}"/></g>`;
  const note = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${T.plum}"><ellipse cx="0" cy="30" rx="10" ry="7"/><rect x="7" y="-8" width="5" height="38"/><path d="M7 -8 q18 4 18 20 q-6 -10 -18 -10 z"/></g>`;
  const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="10" width="10" height="40" fill="${T.wood}"/><circle r="26" fill="${T.pine}"/><circle cx="-8" cy="-8" r="14" fill="${T.leaf}" opacity=".6"/></g>`;
  const wf = (x, y, c) => [12, 22, 32].map(r => `<path d="M${x-r*.8} ${y-r*.5} Q${x} ${y-r*1.25} ${x+r*.8} ${y-r*.5}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`).join('') + `<circle cx="${x}" cy="${y}" r="4.5" fill="${c}"/>`;
  const GL = {
    'simpática': () => W(`${nest(head('kate','laugh','h1'),14,36,150,166)}${nest(head('caridad','laugh','h2'),156,36,150,166)}${heart(148,20,1.1)}`, T.cream),
    'viejo': () => PH('b_calle', 110, 220, 350, 840, 504),
    'precioso': () => W(`${nest(head('kate','surprised','h3'),10,40,150,166)}${heart(180,40,2.6)}${heart(246,110,1.7)}${heart(184,140,1.3)}`, T.gwash),
    'rosada': () => W(house(160,110,1.7,T.hover), T.twash),
    'tranquila': () => W(`<rect y="140" width="320" height="100" fill="${T.leaf}"/><path d="M120 240 L150 140 L170 140 L200 240 Z" fill="${T.creamb}"/>${house(62,96,.9)}${house(258,96,.9)}<circle cx="160" cy="52" r="24" fill="${T.desk}"/>`, T.lake),
    'al lado del': () => W(`<rect y="186" width="320" height="54" fill="${T.creamb}"/>${house(98,96,1.35)}<g transform="translate(236 168)"><path d="M-56 10 Q-54 -10 -34 -12 L-20 -34 L20 -34 L36 -12 Q56 -10 58 10 Z" fill="${T.sage}"/><circle cx="-30" cy="12" r="13" fill="${T.ink}"/><circle cx="32" cy="12" r="13" fill="${T.ink}"/><path d="M-14 -28 L14 -28 L24 -12 L-22 -12 Z" fill="${T.lake}"/></g><path d="M170 40 L236 40 M224 28 L238 40 L224 52" fill="none" stroke="${T.orange}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`, T.twash),
    'casa particular': () => W(`<rect y="200" width="320" height="40" fill="${T.creamb}"/>${house(130,104,1.6)}${nest(head('caridad','smile','h4'),206,60,104,116)}<g transform="translate(244 200)"><rect x="-34" y="-16" width="68" height="34" rx="5" fill="${T.pendant}"/><path d="M-20 -2 L20 -2 M-20 8 L20 8" stroke="${T.white}" stroke-width="5" stroke-linecap="round"/></g>`, T.twash),
    'lloviendo': () => W(`<path d="M70 96 q-6 -44 42 -44 q18 -36 60 -20 q40 -8 48 28 q38 0 32 36 z" fill="${T.pdeep}"/>${Array.from({length:12},(_,i)=>`<path d="M${84+(i%6)*28} ${120+(i>5?52:0)} l-10 34" stroke="${T.pendant}" stroke-width="7" stroke-linecap="round"/>`).join('')}`, T.twash),
    'mojado': () => W(`<rect y="120" width="320" height="120" fill="${T.creamb}"/><ellipse cx="160" cy="186" rx="120" ry="30" fill="${T.lake}"/><ellipse cx="160" cy="186" rx="60" ry="14" fill="none" stroke="${T.pendant}" stroke-width="4"/><ellipse cx="160" cy="186" rx="30" ry="7" fill="none" stroke="${T.pendant}" stroke-width="4"/>${drops(10,300,90)}`, T.twash),
    'Están en su casa': () => W(`<rect x="184" y="30" width="110" height="190" fill="${T.wood}"/><rect x="194" y="40" width="90" height="180" fill="${T.gwash}"/><rect y="214" width="320" height="26" fill="${T.creamb}"/>${nest(person('caridad',{mood:'laugh',vb:'40 20 320 380',k:'h5'}),14,30,170,196)}${heart(222,96,1.5)}`, T.cream),
    'lejos': () => W(`<circle cx="60" cy="168" r="16" fill="${T.orange}"/><circle cx="264" cy="60" r="10" fill="${T.orange}"/><path d="M78 156 Q130 60 246 60" fill="none" stroke="${T.tdeep}" stroke-width="6" stroke-dasharray="4 14" stroke-linecap="round"/>${house(60,120,.5)}<path d="M150 84 l34 -12 l-8 12 l8 14 z" fill="${T.tdeep}"/>`, T.lake),
    'cocina': () => W(`<rect y="186" width="320" height="54" fill="${T.wood}"/>${nest(head('caridad','smile','h6'),14,38,140,156)}<rect x="168" y="126" width="116" height="62" rx="10" fill="${T.pdeep}"/><rect x="158" y="118" width="136" height="14" rx="7" fill="${T.ink}"/>${steam(226,112)}<path d="M150 170 L200 122" stroke="${T.desk}" stroke-width="9" stroke-linecap="round"/>`, T.gwash),
    'frijoles negros': () => W(`<path d="M50 110 L270 110 Q262 204 160 204 Q58 204 50 110 Z" fill="${T.orange}"/><ellipse cx="160" cy="110" rx="110" ry="30" fill="${T.white}"/>${Array.from({length:22},(_,i)=>`<ellipse cx="${80+(i*37)%162}" cy="${98+(i*13)%26}" rx="12" ry="8" fill="${T.ink}"/>`).join('')}`, T.gwash),
    'Huele': () => W(`${nest(head('kate','sleep','h7'),6,40,150,166)}${plate(238,176).replace(/rx="96"/g,'rx="66"').replace(/rx="76"/g,'rx="50"')}<path d="M226 140 Q200 100 146 128 M244 136 Q216 78 150 108" fill="none" stroke="${T.faint}" stroke-width="6" stroke-linecap="round"/>`, T.cream),
    'llamarla': () => W(`${nest(head('caridad','talk','h8'),4,50,140,156)}${[0,1,2].map(i=>`<path d="M${150+i*20} ${104-i*10} Q${162+i*22} ${130} ${150+i*20} ${156+i*10}" fill="none" stroke="${T.orange}" stroke-width="7" stroke-linecap="round"/>`).join('')}${nest(head('kate','surprised','h9'),222,70,92,102)}`, T.cream),
    'Pruebo': () => W(`<rect y="196" width="320" height="44" fill="${T.desk}"/>${nest(head('lady','surprised','h10'),20,30,160,178)}<path d="M136 172 L236 150" stroke="${T.faint}" stroke-width="8" stroke-linecap="round"/><ellipse cx="128" cy="174" rx="17" ry="10" fill="${T.faint}"/><ellipse cx="128" cy="170" rx="12" ry="7" fill="${T.desk}"/>`, T.gwash),
    'dulce': () => W(`${mango(96,118,1.2,T.amber,T.odeep)}<g transform="translate(232 120)"><path d="M-34 0 L34 0 L26 66 L-26 66 Z" fill="${T.lake}"/><rect x="-28" y="8" width="24" height="24" rx="3" fill="${T.white}" transform="rotate(-8)"/><rect x="2" y="12" width="24" height="24" rx="3" fill="${T.white}" transform="rotate(10)"/><rect x="-14" y="-18" width="24" height="24" rx="3" fill="${T.white}"/></g>${heart(150,30,1.2)}`, T.gwash),
    'sobrino': () => W(`${nest(head('caridad','smile','h11'),10,12,110,122)}${nest(head('lady','smile','h12'),200,12,110,122)}${nest(head('yoel','smile','h13'),200,130,100,108)}<path d="M118 70 L204 70 M254 124 L254 140" stroke="${T.ink}" stroke-width="5" stroke-linecap="round"/><path d="M110 118 Q140 186 194 188 M180 176 L196 188 L182 202" fill="none" stroke="${T.orange}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`, T.cream),
    'primo': () => W(`${nest(head('caridad','smile','h14'),10,8,96,106)}${nest(head('lady','smile','h15'),214,8,96,106)}${nest(head('yoel','smile','h16'),10,128,100,110)}${nest(head('kate','smile','h17'),210,128,100,110)}<path d="M104 58 L216 58 M58 112 L58 134 M262 112 L262 134" stroke="${T.ink}" stroke-width="5" stroke-linecap="round"/><path d="M116 184 L204 184 M192 172 L206 184 L192 196 M128 172 L114 184 L128 196" fill="none" stroke="${T.orange}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`, T.cream),
    'algunos': () => W(`<rect y="176" width="320" height="64" fill="${T.leaf}"/>${[50,122,194,266].map((x,i)=>tree(x,140,1)+(i%2?wf(x,72,T.orange):'')).join('')}`, T.twash),
    'tarjeta': () => W(`<g transform="rotate(-6 160 120)"><rect x="50" y="56" width="220" height="130" rx="14" fill="${T.pendant}"/>${wf(96,118,T.white)}<rect x="138" y="92" width="110" height="26" rx="5" fill="${T.creamb}"/><path d="M148 105 L238 105" stroke="${T.pdeep}" stroke-width="6" stroke-dasharray="12 8"/><rect x="70" y="146" width="178" height="14" rx="7" fill="${T.lake}"/></g>`, T.cream),
    'muro': () => PH('b_malecon', 0, 268, 280, 840, 483),
    'mar': () => PH('b_malecon', 480, 250, 300, 840, 483),
    'anaranjado': () => PH('atardecer', 420, 60, 480, 1600, 900),
    'bailan': () => W(`<rect y="206" width="320" height="34" fill="${T.creamb}"/>${[[112,1,T.orange,T.hblack],[204,-1,T.berry,T.hblond]].map(([x,d,c,h])=>`<g transform="translate(${x} 120) scale(${d} 1)"><circle cx="0" cy="-52" r="20" fill="${h}"/><circle cx="4" cy="-48" r="16" fill="#C68A5E"/><path d="M-20 -26 Q0 -36 20 -24 L16 30 L-16 30 Z" fill="${c}"/><path d="M16 -20 L46 -44" stroke="${c}" stroke-width="12" stroke-linecap="round"/><path d="M-16 -18 L-40 8" stroke="${c}" stroke-width="12" stroke-linecap="round"/><path d="M-8 30 L-26 86 M8 30 L34 62 L22 88" fill="none" stroke="${T.ncard}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}${note(36,50,1.3)}${note(272,44,1.3)}`, T.gwash),
    'Qué le pasa': () => W(`${nest(head('yoel','sad','h18'),84,44,160,178)}<text x="40" y="110" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="92" fill="${T.orange}">?</text><text x="244" y="96" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="70" fill="${T.orange}">?</text>`, T.cream),
    'último': () => W(`<rect x="50" y="34" width="220" height="176" rx="12" fill="${T.white}"/><path d="M50 46 q0 -12 12 -12 h196 q12 0 12 12 v24 h-220 z" fill="${T.orange}"/>${Array.from({length:7},(_,i)=>{const x=82+(i%4)*52,y=104+(i>3?58:0);return i<6?`<path d="M${x-13} ${y-13} L${x+13} ${y+13} M${x+13} ${y-13} L${x-13} ${y+13}" stroke="${T.faint}" stroke-width="6" stroke-linecap="round"/>`:`<circle cx="${x}" cy="${y}" r="19" fill="${T.orange}"/>`}).join('')}`, T.twash),
    'se ve': () => W(`<path d="M20 120 Q80 60 140 120 Q80 180 20 120 Z" fill="${T.white}"/><circle cx="80" cy="120" r="26" fill="${T.pendant}"/><circle cx="80" cy="120" r="12" fill="${T.ink}"/><path d="M152 120 L188 120 M176 108 L190 120 L176 132" fill="none" stroke="${T.orange}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>${[[200,50,26],[230,76,24],[258,36,26],[288,84,22]].map(([x,h,w],i)=>`<rect x="${x}" y="${90+h*.5}" width="${w}" height="${100-h*.5}" fill="${[T.hover,T.cream,T.teal,T.desk][i]}"/>`).join('')}`, T.lake)
  };

  /* ---------- drawn scenes (no photo of these yet) ---------- */
  function patio() {
    let s = `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
    s += `<rect width="1280" height="720" fill="${T.pdeep}"/>`;
    s += `<rect y="0" width="1280" height="150" fill="${T.lake}" opacity=".55"/>`;
    // upper floor + balcony
    s += `<rect x="0" y="120" width="1280" height="150" fill="${T.gwash}"/><rect x="0" y="246" width="1280" height="14" fill="${T.creamb}"/>`;
    for (let x = 30; x < 1280; x += 34) s += `<rect x="${x}" y="200" width="8" height="46" fill="${T.wood}"/>`;
    s += `<rect x="0" y="196" width="1280" height="8" fill="${T.wood}"/>`;
    for (let x = 90; x < 1280; x += 220) s += `<rect x="${x}" y="134" width="60" height="62" rx="4" fill="${T.teal}"/><rect x="${x+28}" y="134" width="4" height="62" fill="${T.tdeep}"/>`;
    // arcade
    s += `<rect x="0" y="260" width="1280" height="300" fill="${T.cream}"/>`;
    for (let i = 0; i < 5; i++) { const x = 40 + i * 250; s += `<path d="M${x} 560 L${x} 380 Q${x} 300 ${x+95} 300 Q${x+190} 300 ${x+190} 380 L${x+190} 560 Z" fill="${T.ncard}"/><path d="M${x+20} 560 L${x+20} 400 Q${x+20} 330 ${x+95} 330 Q${x+170} 330 ${x+170} 400 L${x+170} 560 Z" fill="${T.tdeep}" opacity=".45"/>`; }
    for (let i = 0; i < 6; i++) { const x = 18 + i * 250; s += `<rect x="${x}" y="300" width="22" height="260" fill="${T.creamb}"/><rect x="${x-6}" y="290" width="34" height="14" fill="${T.desk}"/>`; }
    // floor
    s += `<path d="M0 560 L1280 560 L1280 720 L0 720 Z" fill="${T.twash}"/>`;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 20; c++) if ((r + c) % 2) { const y0 = 560 + r * 32, h = 32, x0 = c * 64 - r * 6; s += `<rect x="${x0}" y="${y0}" width="64" height="${h}" fill="${T.hair}"/>`; }
    s += `<ellipse cx="640" cy="640" rx="260" ry="34" fill="${T.lake}" opacity=".9"/><ellipse cx="420" cy="690" rx="120" ry="14" fill="${T.lake}" opacity=".8"/><ellipse cx="900" cy="676" rx="150" ry="16" fill="${T.lake}" opacity=".8"/>`;
    // plants
    const pot = (x) => `<path d="M${x-40} 600 L${x+40} 600 L${x+30} 680 L${x-30} 680 Z" fill="${T.odeep}"/>${[[-30,-60,36],[10,-90,40],[30,-50,32],[-10,-40,30]].map(([dx,dy,r])=>`<circle cx="${x+dx}" cy="${600+dy}" r="${r}" fill="${dx%20?T.pine:T.leaf}"/>`).join('')}`;
    s += pot(110) + pot(1170);
    // rain (still)
    for (let i = 0; i < 70; i++) { const x = 200 + (i * 137) % 880, y = 20 + (i * 71) % 600; s += `<path d="M${x} ${y} l-6 26" stroke="${T.lake}" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>`; }
    return s + `</svg>`;
  }
  function cena() {
    let s = `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
    s += `<rect width="1280" height="720" fill="${T.gwash}"/><rect y="0" width="1280" height="40" fill="${T.desk}"/><rect y="470" width="1280" height="250" fill="${T.desk}" opacity=".6"/>`;
    s += `<rect x="520" y="110" width="250" height="250" rx="6" fill="${T.ncard}"/><rect x="536" y="126" width="218" height="218" fill="${T.night}"/><circle cx="700" cy="180" r="22" fill="${T.cream}"/><rect x="643" y="126" width="6" height="218" fill="${T.ncard}"/><rect x="470" y="110" width="50" height="250" fill="${T.teal}"/><rect x="770" y="110" width="50" height="250" fill="${T.teal}"/>`;
    for (let y = 126; y < 350; y += 22) s += `<rect x="476" y="${y}" width="38" height="8" fill="${T.tdeep}"/><rect x="776" y="${y}" width="38" height="8" fill="${T.tdeep}"/>`;
    s += `<path d="M640 0 L640 60" stroke="${T.ink}" stroke-width="4"/><path d="M600 60 L680 60 L660 96 L620 96 Z" fill="${T.amber}"/><circle cx="640" cy="104" r="120" fill="${T.amber}" opacity=".12"/>`;
    s += `<rect x="70" y="160" width="150" height="110" fill="${T.cream}" stroke="${T.wood}" stroke-width="10"/><path d="M90 250 L130 200 L160 230 L180 210 L200 250 Z" fill="${T.leaf}"/>`;
    return s + `</svg>`;
  }
  function cenaFg() {
    let s = `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
    s += `<path d="M-20 560 L1300 560 L1300 720 L-20 720 Z" fill="${T.wood}"/><path d="M-20 548 L1300 548 L1300 580 L-20 580 Z" fill="${T.cream}"/><path d="M-20 580 L1300 580 L1300 600 L-20 600 Z" fill="${T.creamb}"/>`;
    s += nest(PICS.rica_esta().replace(/<rect width="320" height="240"[^>]*\/>/, '').replace(/<rect y="170"[^>]*\/>/, '').replace(/<path transform="translate\(232[^>]*\/>/, ''), 470, 440, 340, 255);
    s += `<path d="M260 520 L330 520 L320 570 L270 570 Z" fill="${T.lake}" opacity=".85"/><path d="M950 520 L1020 520 L1010 570 L960 570 Z" fill="${T.lake}" opacity=".85"/>`;
    s += `<ellipse cx="1130" cy="560" rx="80" ry="20" fill="${T.ink}"/><path d="M1060 500 L1200 500 L1190 560 L1070 560 Z" fill="${T.pdeep}"/>`;
    return s + `</svg>`;
  }
  function noche() {
    let s = `<svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
    s += `<circle cx="1080" cy="90" r="34" fill="${T.cream}"/><circle cx="1080" cy="90" r="70" fill="${T.cream}" opacity=".07"/>`;
    s += `<rect x="0" y="372" width="1280" height="22" fill="${T.pdeep}"/>`;
    for (let i = 0; i < 6; i++) { const x = 90 + i * 220; s += `<rect x="${x}" y="250" width="6" height="130" fill="${T.ink}"/><path d="M${x-14} 252 L${x+20} 252" stroke="${T.ink}" stroke-width="5" stroke-linecap="round"/><circle cx="${x+3}" cy="258" r="7" fill="${T.desk}"/><circle cx="${x+3}" cy="262" r="26" fill="${T.desk}" opacity=".12"/>`; }
    for (let i = 0; i < 30; i++) { const x = 20 + i * 43 + ((i * 37) % 17), h = 78 + ((i * 53) % 26), y = 392; s += `<g fill="${T.ink}"><circle cx="${x}" cy="${y-h}" r="11"/><path d="M${x-14} ${y} L${x-12} ${y-h+18} Q${x} ${y-h+9} ${x+12} ${y-h+18} L${x+14} ${y} Z"/></g>`; if (i % 3 === 0) s += `<rect x="${x-5}" y="${y-h+26}" width="9" height="14" rx="2" fill="${T.lake}"/><circle cx="${x}" cy="${y-h+32}" r="18" fill="${T.lake}" opacity=".16"/>`; }
    return s + `</svg>`;
  }
  window.ART = { T, person, head, PICS, GL, scenes: { patio, cena, cenaFg, noche } };
})();
