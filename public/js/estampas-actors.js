/* Estampas: the actors, their scenes and their named actions (AA-115, ES1, 2026-12-18).
 *
 * ONE file of drawings for every Estampas nivel and place. Ported from the reviewed prototype
 * (estampas-heredia-prototype-v2.2.html, William, 2026-12-18): the SVG for each animal, the
 * backgrounds, the scenes (ART), the picture cards the checks and forks show (CARD), the hint
 * pictures (GL: picture first, English on a second tap) and the actions a line can fire at a
 * moment of its clip (makeActions: crow, peck, walk, chew, milk, ...).
 *
 * A nivel's data file names everything by key: a scene's `art`, a line's `noun` (the actor id
 * that glows) and `acts` ([fraction of the clip, action]), an item's option ids (CARD keys,
 * `key:arg` for a count or a color), a hint word (GL). scripts/check-modules.js loads this file
 * in Node and fails a level file that names a key this file does not draw. A new place or nivel
 * is a new JSON file; this file grows only when a new animal (or scene) arrives.
 *
 * Plain strings only: no DOM until makeActions(root, later) is called by the player, so the same
 * file renders the card art in Node (scripts/build-estampas.js).
 */
(function (global) {
'use strict';
const RED='#D7262B',YEL='#F6D24A',BLU='#2F6DB5',GRN='#3E8A4E',CAFE='#9C7A55';
const LIGHT={[CAFE]:'#C9A982',[BLU]:'#9DB9E6',[GRN]:'#93CDA1',[RED]:'#EF9396'};
const I=id=>id?`id="${id}"`:'';

const gallo=(id='')=>`<g ${I(id)}>
<path d="M-30 -30 C-80 -95 -88 -10 -40 -2Z" fill="#1F4A3A"/><path d="M-28 -26 C-60 -72 -56 -8 -32 0Z" fill="#2E6B4F"/>
<path d="M-6 20 L-9 46 M8 20 L11 46" stroke="#E3A33B" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="0" cy="0" rx="34" ry="26" fill="#B5462C"/><path d="M-18 -6 C0 -14 18 -4 14 12 C2 16 -14 12 -18 -6Z" fill="#8E3420"/>
<g class="head"><path d="M12 -14 C18 -40 28 -50 36 -48 L42 -30 C36 -20 28 -10 22 -2Z" fill="#D08A2E"/>
<circle cx="36" cy="-50" r="12" fill="#C9552F"/><path d="M27 -60 q3 -11 7 -2 q3 -11 7 -1 q4 -9 7 2Z" fill="#D7262B"/>
<path d="M46 -53 L59 -49 L46 -46Z" fill="#E3A33B"/><path class="beakl" d="M46 -46 L57 -45 L46 -42Z" fill="#C98A28"/>
<ellipse cx="44" cy="-37" rx="3.5" ry="6.5" fill="#D7262B"/><circle cx="39" cy="-53" r="2.3" fill="#23303A"/></g></g>`;

const gallina=(id='',cls='hen')=>`<g ${I(id)} class="${cls}"><g class="bob">
<path d="M-26 -6 C-44 -30 -40 0 -24 6Z" fill="#C9A86A"/>
<path d="M-4 16 L-6 34 M6 16 L8 34" stroke="#E3A33B" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="0" cy="0" rx="27" ry="20" fill="#EBD9B4"/><path d="M-14 -4 C0 -10 14 -2 10 10 C0 13 -12 10 -14 -4Z" fill="#D6BF91"/>
<path d="M12 -10 C16 -28 22 -34 28 -33 L32 -20 C28 -12 22 -6 18 0Z" fill="#EBD9B4"/>
<circle cx="28" cy="-34" r="9" fill="#EBD9B4"/><path d="M23 -42 q3 -6 6 -1 q3 -5 5 1Z" fill="#D7262B"/>
<path d="M36 -36 L45 -33 L36 -30Z" fill="#E3A33B"/><ellipse cx="34" cy="-26" rx="2.5" ry="4" fill="#D7262B"/>
<circle cx="30" cy="-37" r="1.9" fill="#23303A"/></g></g>`;

const caballo=(id='',gait='')=>`<g ${I(id)} class="${gait}">
<path d="M-66 -10 C-96 0 -96 42 -80 54 C-78 32 -72 12 -60 2Z" fill="#2B1D14"/>
<rect class="leg b" x="-56" y="14" width="11" height="52" rx="4" fill="#5E3A20"/><rect class="leg a" x="34" y="14" width="11" height="52" rx="4" fill="#5E3A20"/>
<ellipse cx="0" cy="0" rx="70" ry="30" fill="#7A4E2D"/>
<rect class="leg a" x="-40" y="16" width="11" height="52" rx="4" fill="#7A4E2D"/><rect class="leg b" x="48" y="16" width="11" height="52" rx="4" fill="#7A4E2D"/>
<path d="M44 -14 L74 -62 L94 -56 L102 -42 L82 -36 L66 -4Z" fill="#7A4E2D"/><path d="M50 -18 L72 -64 L65 -66 L42 -24Z" fill="#2B1D14"/>
<ellipse cx="99" cy="-44" rx="9" ry="7" fill="#5E3A20"/><path d="M76 -60 L80 -74 L84 -60Z" fill="#5E3A20"/><circle cx="84" cy="-52" r="2.4" fill="#1A1410"/>
<path d="M-6 -22 L4 22" stroke="#2F4A63" stroke-width="10" stroke-linecap="round"/>
<rect x="-15" y="-74" width="26" height="54" rx="11" fill="#E8E1D3"/><path d="M6 -58 L40 -34" stroke="#E8E1D3" stroke-width="8" stroke-linecap="round"/>
<circle cx="-1" cy="-87" r="12" fill="#B9825A"/><path d="M-14 -90 Q-1 -108 12 -90Z" fill="#357889"/><rect x="4" y="-93" width="15" height="4" rx="2" fill="#2C6373"/></g>`;

const vaca=(id='',cls='')=>`<g ${I(id)} class="${cls}">
<path d="M-68 -14 C-84 0 -80 30 -76 44" stroke="#E9E4DA" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="-76" cy="46" r="5" fill="#23303A"/>
<rect x="-54" y="16" width="13" height="48" rx="5" fill="#E9E4DA"/><rect x="34" y="16" width="13" height="48" rx="5" fill="#E9E4DA"/>
<ellipse cx="0" cy="0" rx="70" ry="34" fill="#F4F1EA" stroke="#D9D4CA" stroke-width="1.5"/>
<path d="M-40 -28 C-20 -36 -6 -20 -18 -6 C-30 6 -50 -6 -40 -28Z" fill="#23303A"/><path d="M14 4 C30 -6 46 6 38 22 C26 30 8 20 14 4Z" fill="#23303A"/>
<ellipse cx="-6" cy="30" rx="14" ry="8" fill="#E6A9A0"/>
<rect x="-38" y="18" width="13" height="48" rx="5" fill="#F4F1EA"/><rect x="50" y="18" width="13" height="48" rx="5" fill="#F4F1EA"/>
<rect x="-38" y="60" width="13" height="7" rx="3" fill="#23303A"/><rect x="50" y="60" width="13" height="7" rx="3" fill="#23303A"/>
<g class="cowhead"><path d="M58 -22 L92 -32 L110 -8 L102 14 L70 6Z" fill="#F4F1EA"/><path d="M74 -28 L92 -32 L98 -18 L80 -14Z" fill="#23303A"/>
<path d="M82 -30 q-6 -12 4 -18 M96 -28 q4 -12 -4 -18" stroke="#EFE2CE" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M72 -24 L58 -36 L66 -18Z" fill="#E9E4DA"/><circle cx="92" cy="-16" r="2.6" fill="#23303A"/>
<g class="jaw"><ellipse cx="104" cy="8" rx="13" ry="9" fill="#E6A9A0"/><circle cx="100" cy="6" r="1.6" fill="#8E5048"/><circle cx="108" cy="6" r="1.6" fill="#8E5048"/></g>
<circle cx="76" cy="16" r="6" fill="#C79B4E"/></g></g>`;

const carro=(id='')=>`<g ${I(id)}><path d="M0 0 L0 -28 Q4 -40 22 -42 L44 -64 L112 -64 L132 -42 L150 -40 Q160 -38 160 -24 L160 0Z" fill="#7FB3C9"/>
<path d="M50 -58 L80 -58 L80 -44 L36 -44Z M86 -58 L108 -58 L122 -44 L86 -44Z" fill="#DDEFF4"/>
<rect class="brake" x="-2" y="-30" width="7" height="12" rx="2" fill="#8A2A20"/>
<circle cx="34" cy="0" r="14" fill="#23303A"/><circle cx="34" cy="0" r="5" fill="#B8BFC4"/><circle cx="126" cy="0" r="14" fill="#23303A"/><circle cx="126" cy="0" r="5" fill="#B8BFC4"/></g>`;

const buey=(id='',body='#8A5A3A',dark='#6E4529')=>`<g ${I(id)}>
<path d="M-70 -12 C-86 4 -84 30 -82 42" stroke="${dark}" stroke-width="5" fill="none" stroke-linecap="round"/>
<rect class="leg b" x="-56" y="16" width="14" height="50" rx="5" fill="${dark}"/><rect class="leg a" x="36" y="16" width="14" height="50" rx="5" fill="${dark}"/>
<ellipse cx="0" cy="0" rx="72" ry="34" fill="${body}"/><path d="M26 -30 C38 -54 62 -50 66 -24Z" fill="${dark}"/>
<rect class="leg a" x="-40" y="18" width="14" height="50" rx="5" fill="${body}"/><rect class="leg b" x="52" y="18" width="14" height="50" rx="5" fill="${body}"/>
<path d="M58 -18 L96 -24 L110 4 L98 18 L66 8Z" fill="${dark}"/><ellipse cx="106" cy="10" rx="11" ry="8" fill="#4E3020"/>
<path d="M84 -22 q-12 -24 10 -34 M98 -22 q14 -20 -4 -34" stroke="#EFE2CE" stroke-width="6" fill="none" stroke-linecap="round"/>
<circle cx="94" cy="-8" r="2.6" fill="#1A1410"/><path d="M72 -20 L58 -30 L66 -12Z" fill="${dark}"/></g>`;

const yunta=(id='')=>`<g ${I(id)}><g transform="translate(-24 -14) scale(.94)">${buey('','#7A4E30','#5E3A22')}</g>${buey()}<rect x="58" y="-46" width="52" height="11" rx="5" fill="#B0773A" transform="rotate(-8 84 -40)"/></g>`;

const wedges=r=>Array.from({length:9},(_,i)=>{const a0=i*40*Math.PI/180,a1=(i+1)*40*Math.PI/180,c=['r','y','b'][i%3];
  return `<path class="seg seg-${c}" d="M0 0 L${(r*Math.cos(a0)).toFixed(1)} ${(r*Math.sin(a0)).toFixed(1)} A${r} ${r} 0 0 1 ${(r*Math.cos(a1)).toFixed(1)} ${(r*Math.sin(a1)).toFixed(1)}Z" fill="${{r:RED,y:YEL,b:BLU}[c]}"/>`}).join('');
const rueda=(r,id='')=>`<g ${I(id)}><g class="rueda"><circle r="${r+5}" fill="#3A2A22"/>${wedges(r)}<circle r="${r*.24}" fill="#FBF6EE"/><circle r="${r*.1}" fill="#3A2A22"/>
${Array.from({length:9},(_,i)=>{const a=(i*40+20)*Math.PI/180;return `<circle cx="${(r*.68*Math.cos(a)).toFixed(1)}" cy="${(r*.68*Math.sin(a)).toFixed(1)}" r="${(r*.07).toFixed(1)}" fill="#FBF6EE"/>`}).join('')}</g></g>`;
const carreta=(id='')=>`<g ${I(id)}><path d="M-84 -96 L84 -96 L72 -18 L-72 -18Z" fill="#C2412B"/><rect x="-90" y="-104" width="180" height="10" rx="4" fill="#8B3A22"/>
${[-56,-20,16,52].map(x=>`<path d="M${x} -74 l8 -10 l8 10 l-8 10Z" fill="#F6D24A"/>`).join('')}${[-38,0,34].map(x=>`<circle cx="${x}" cy="-48" r="6" fill="#FBF6EE"/>`).join('')}
<g transform="translate(0 6)">${rueda(46)}</g></g>`;
const rig=()=>`<g>${carreta('carreta')}<line x1="70" y1="-30" x2="250" y2="-40" stroke="#6B4A2E" stroke-width="7" stroke-linecap="round"/><g transform="translate(300 8)">${yunta('bueyes')}</g></g>`;

const garza=(id='')=>`<g ${I(id)}><path d="M-4 18 L-6 60 M6 18 L8 60" stroke="#4A4A42" stroke-width="3" stroke-linecap="round"/>
<path d="M-26 0 L-42 10 L-24 8Z" fill="#EFEBE3"/><ellipse cx="0" cy="0" rx="26" ry="18" fill="#FFFFFF" stroke="#D9D4CA" stroke-width="1.5"/>
<path class="wing" d="M-20 -4 C-4 -14 16 -6 14 8 C0 12 -14 10 -20 -4Z" fill="#EFEBE3" stroke="#D9D4CA" stroke-width="1"/>
<path d="M16 -8 C30 -20 14 -34 26 -46" stroke="#D9D4CA" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M16 -8 C30 -20 14 -34 26 -46" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round"/>
<circle cx="28" cy="-48" r="8.5" fill="#FFFFFF" stroke="#D9D4CA" stroke-width="1.2"/><path d="M22 -55 q6 -6 12 0" fill="#E8C48A"/>
<path d="M34 -50 L54 -46 L34 -44Z" fill="#E3A33B"/><circle cx="30" cy="-50" r="2" fill="#23303A"/></g>`;

const yigu=(id='',c=CAFE)=>`<g ${I(id)}><path d="M-22 -2 L-50 8 L-46 17 L-18 9Z" fill="${c}" opacity=".85"/>
<path d="M-4 14 L-6 26 M6 14 L7 26" stroke="#8C7A5A" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="0" cy="0" rx="25" ry="16" fill="${c}"/><ellipse cx="7" cy="6" rx="14" ry="9" fill="${LIGHT[c]||'#C9A982'}"/>
<path d="M-14 -6 C0 -12 12 -6 8 4 C-2 6 -12 4 -14 -6Z" fill="#000" opacity=".12"/>
<g class="head"><circle cx="20" cy="-12" r="11" fill="${c}"/><path d="M30 -14 L43 -11 L30 -8Z" fill="#B9A24A"/><circle cx="23" cy="-14" r="3.8" fill="#C9B060"/><circle cx="23" cy="-14" r="2.4" fill="#23303A"/></g></g>`;

const cerdo=(id='')=>`<g ${I(id)}><g class="wig"><path d="M-52 -8 q-14 -6 -8 -16 q8 -6 6 6" stroke="#D98587" stroke-width="3" fill="none" stroke-linecap="round"/>
<rect x="-40" y="16" width="13" height="22" rx="5" fill="#E59A9B"/><rect x="24" y="16" width="13" height="22" rx="5" fill="#E59A9B"/>
<ellipse cx="0" cy="0" rx="54" ry="30" fill="#EFA7A8"/><path d="M-30 -18 C-10 -26 14 -22 20 -10 C0 -6 -20 -8 -30 -18Z" fill="#F6C1C1"/>
<rect x="-26" y="18" width="13" height="22" rx="5" fill="#EFA7A8"/><rect x="38" y="18" width="13" height="22" rx="5" fill="#EFA7A8"/>
<circle cx="48" cy="-8" r="22" fill="#EFA7A8"/><path d="M38 -26 L44 -42 L52 -26Z" fill="#E59A9B"/>
<ellipse cx="68" cy="-2" rx="11" ry="9" fill="#E58C8E"/><circle cx="65" cy="-3" r="2" fill="#9C4E50"/><circle cx="71" cy="-3" r="2" fill="#9C4E50"/><circle cx="52" cy="-14" r="2.6" fill="#23303A"/></g></g>`;

const pavo=(id='')=>`<g ${I(id)}><g class="fan">${Array.from({length:7},(_,i)=>{const a=(-160+i*23.3)*Math.PI/180,x=Math.cos(a)*44-14,y=Math.sin(a)*44-18;
  return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="13" ry="30" transform="rotate(${(-70+i*23.3).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#6B4630" stroke="#E8D2A8" stroke-width="4"/>`}).join('')}</g>
<g class="bodyp"><path d="M-4 22 L-6 44 M8 22 L10 44" stroke="#C98A5A" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="0" cy="0" rx="32" ry="27" fill="#4E3424"/><path d="M-16 -8 C2 -14 20 -4 14 12 C2 16 -12 12 -16 -8Z" fill="#3B271B"/>
<path d="M20 -10 C28 -30 30 -38 34 -46" stroke="#8FB7D9" stroke-width="9" fill="none" stroke-linecap="round"/>
<circle cx="35" cy="-50" r="9" fill="#9CC3E2"/><path d="M38 -44 q4 10 -2 18" stroke="#D7262B" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M43 -52 L51 -49 L43 -46Z" fill="#E3C58A"/><circle cx="37" cy="-53" r="2" fill="#23303A"/></g></g>`;

const pollito=(id='')=>`<g ${I(id)}><g class="hop"><path d="M-3 13 L-4 22 M4 13 L5 22" stroke="#E3A33B" stroke-width="3" stroke-linecap="round"/>
<circle cx="0" cy="0" r="16" fill="#F6D24A"/><circle cx="12" cy="-14" r="10" fill="#F6D24A"/><path d="M-10 -2 C-2 -8 6 -4 4 4 C-2 6 -8 4 -10 -2Z" fill="#E9BF2E"/>
<path d="M21 -16 L28 -14 L21 -11Z" fill="#E3A33B"/><circle cx="15" cy="-17" r="2" fill="#23303A"/></g></g>`;

const bubble=(id,txt,x,y,w)=>`<g transform="translate(${x} ${y})"><g ${I(id)} class="pop"><rect x="0" y="0" width="${w}" height="46" rx="23" fill="#FBF6EE" stroke="#1E2A33" stroke-width="2"/><text x="${w/2}" y="31" text-anchor="middle" font-family="Gelasio,Georgia,serif" font-weight="700" font-size="24" fill="#1E2A33">${txt}</text></g></g>`;
const reveal=(top,big,x,y)=>`<g transform="translate(${x} ${y})"><g id="reveal" class="pop"><rect width="250" height="112" rx="18" fill="#FBF6EE" stroke="#1E2A33" stroke-width="2"/><text x="125" y="36" text-anchor="middle" font-family="Verdana,sans-serif" font-size="17" fill="#357889" font-weight="700">${top}</text><text x="125" y="84" text-anchor="middle" font-family="Gelasio,Georgia,serif" font-size="38" font-weight="700" fill="#1E2A33">${big}</text></g></g>`;
const rain=()=>`<rect id="nube" class="dim" width="800" height="450" fill="#33424D"/><g id="lluvia" class="pop rain">${Array.from({length:46},(_,i)=>{const x=(i*53)%800,y=(i*97)%420;return `<line x1="${x}" y1="${y}" x2="${x-6}" y2="${y+22}" stroke="#BFD3E0" stroke-width="2.5" stroke-linecap="round" style="animation-delay:${(i%7)*.08}s"/>`}).join('')}</g>`;
const notes=(x,y)=>`<g transform="translate(${x} ${y})"><g id="notas" class="pop"><text font-size="40" fill="#1E2A33" font-family="Georgia,serif">♪</text><text x="30" y="-20" font-size="34" fill="#357889" font-family="Georgia,serif">♫</text></g></g>`;

/* ===================== ART: backgrounds ===================== */
const hills=(a='#6F9A84',b='#5E8F6B')=>`<path d="M0 260 C120 190 220 200 330 235 C450 160 560 170 800 230 L800 450 L0 450Z" fill="${a}"/><path d="M0 300 C160 260 300 280 420 300 C560 270 680 280 800 290 L800 450 L0 450Z" fill="${b}"/>`;
const fence=y=>`<g stroke="#8B6A46" stroke-width="8" stroke-linecap="round">${[40,140,240,340,440,540,640,740].map(x=>`<line x1="${x}" y1="${y}" x2="${x}" y2="${y+70}"/>`).join('')}</g><g stroke="#A5825A" stroke-width="3">${[y+18,y+44].map(v=>`<line x1="0" y1="${v}" x2="800" y2="${v}"/>`).join('')}</g>`;
const casa=(x,y)=>`<g transform="translate(${x} ${y})"><rect x="0" y="0" width="230" height="120" fill="#6FB7B0"/><rect x="0" y="0" width="230" height="10" fill="#5AA19A"/>
<path d="M-18 4 L115 -50 L248 4Z" fill="#B8BFC4"/>${[0,1,2,3,4,5,6,7].map(i=>`<line x1="${-6+i*31}" y1="0" x2="115" y2="-48" stroke="#9AA3A9" stroke-width="2"/>`).join('')}
<rect x="30" y="38" width="50" height="40" fill="#FBF6EE"/><line x1="55" y1="38" x2="55" y2="78" stroke="#6FB7B0" stroke-width="3"/>
<rect x="140" y="40" width="44" height="80" fill="#B0773A"/><circle cx="176" cy="82" r="3" fill="#EFE2CE"/></g>`;
const tree=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-12" y="0" width="24" height="200" fill="#6B4A2E"/><path d="M10 70 L110 50" stroke="#6B4A2E" stroke-width="12" stroke-linecap="round"/><circle cx="0" cy="-10" r="95" fill="#2F6B3E"/><circle cx="-60" cy="30" r="55" fill="#2A5F37"/><circle cx="60" cy="10" r="60" fill="#357A46"/></g>`;
const pasture=()=>`<rect width="800" height="450" fill="#DDEBE6"/><path d="M0 230 L180 110 L300 170 L430 70 L600 160 L800 100 L800 450 L0 450Z" fill="#6F9A84"/>
<ellipse cx="300" cy="150" rx="160" ry="22" fill="#fff" opacity=".7"/><path d="M0 300 C200 220 420 240 800 200 L800 450 L0 450Z" fill="#7FB26A"/><path d="M0 360 C240 320 520 330 800 310 L800 450 L0 450Z" fill="#5E9A4F"/>`;
const yard=()=>`<rect width="800" height="450" fill="#CFE6E8"/>${hills('#8FB39A','#7FA889')}<rect y="330" width="800" height="120" fill="#9CB86A"/>`;
const svg=(label,inner)=>`<svg viewBox="0 0 800 450" role="img" aria-label="${label}">${inner}</svg>`;

/* ===================== ART: scenes ===================== */
const ART={
amanecer:()=>svg('Amanecer en las afueras de Heredia',`<rect width="800" height="450" fill="#F3C98B"/><rect width="800" height="120" fill="#EDB679"/><circle cx="600" cy="250" r="64" fill="#F6D24A"/>${hills()}<rect y="380" width="800" height="70" fill="#6E9F5A"/>${casa(90,250)}${fence(330)}<g transform="translate(640 292)">${gallo('gallo')}</g>${bubble('qq','¡Quiquiriquí!',470,180,180)}`),
patio:(withCow)=>svg('El patio con gallinas',`${yard()}${casa(520,220)}
<g><rect x="120" y="150" width="22" height="190" fill="#6B4A2E"/><circle cx="130" cy="140" r="90" fill="#2F6B3E"/><circle cx="80" cy="170" r="55" fill="#2A5F37"/><circle cx="190" cy="165" r="60" fill="#357A46"/>${[[90,150],[150,120],[200,180],[60,200],[170,210]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="8" ry="11" fill="#F2A33A"/>`).join('')}</g>
<g id="maiz" class="pop">${[[230,400],[250,410],[330,412],[350,405],[440,402],[455,412],[300,418]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#F6D24A"/>`).join('')}</g>
<g id="hens">${[[230,370,'hen1'],[340,385,'hen2'],[450,372,'hen3']].map(([x,y,i])=>`<g transform="translate(${x} ${y})">${gallina(i,withCow?'hen show':'hen')}</g>`).join('')}</g>
${withCow?`<g transform="translate(600 360) scale(.85)">${vaca('vaca')}</g>`:''}${fence(395)}`),
calle:(uy)=>svg('La calle',`<rect width="800" height="450" fill="#D7ECEF"/>${hills('#8FB39A','#6F9F6F')}
<g transform="translate(560 200)"><rect width="170" height="95" fill="#E9A23B"/><path d="M-12 4 L85 -34 L182 4Z" fill="#B8BFC4"/><rect x="20" y="10" width="130" height="26" fill="#FBF6EE"/><text x="85" y="30" text-anchor="middle" font-family="Verdana,sans-serif" font-weight="700" font-size="16" fill="#1E2A33">PULPERÍA</text><rect x="62" y="48" width="44" height="47" fill="#8B6A46"/></g>
${[60,170,280,390,500].map(x=>`<g><rect x="${x}" y="250" width="9" height="60" fill="#8B6A46"/><circle cx="${x+4}" cy="246" r="14" fill="#3E8A4E"/></g>`).join('')}
<rect y="300" width="800" height="25" fill="#6E9F5A"/><rect y="325" width="800" height="90" fill="#9A958B"/>${[40,170,300,430,560,690].map(x=>`<rect x="${x}" y="366" width="70" height="6" rx="3" fill="#EFE2CE"/>`).join('')}<rect y="415" width="800" height="35" fill="#6E9F5A"/>
<g transform="translate(${uy?40:20} 392)">${carro('carro')}</g>
${uy?`<g transform="translate(400 345)">${vaca('vaca')}</g><g transform="translate(650 330) scale(.85)">${caballo('caballo')}</g>${bubble('muu','¡Muuu!',430,220,120)}`:`<g transform="translate(300 330)"><g id="caballo" class="mover">${caballo('','gaitwrap')}</g></g>`}`),
montana:(fin)=>svg('Las vacas en la montaña',`${pasture()}<g stroke="#8B6A46" stroke-width="5">${[60,200,340,480,620,760].map((x,i)=>`<line x1="${x}" y1="${250-i*6}" x2="${x}" y2="${290-i*6}"/>`).join('')}</g><path d="M60 262 L760 232" stroke="#EFE2CE" stroke-width="1.5"/>
<g transform="translate(620 260) scale(.5)">${vaca()}</g><g transform="translate(330 340)">${vaca('vaca',fin?'cowwalk':'')}</g>
${[[455,395],[470,400],[440,402],[485,396]].map(([x,y])=>`<path d="M${x} ${y} l-4 -14 l6 10 l2 -16 l4 16 l5 -12 l-2 16Z" fill="#3F7F3A"/>`).join('')}
<g transform="translate(306 409)"><g id="leche" class="pop"><path d="M0 -28 L44 -28 L40 0 L4 0Z" fill="#B8BFC4"/><rect class="fill" x="5" y="-24" width="34" height="22" fill="#FFFFFF"/><path d="M0 -28 L44 -28" stroke="#9AA3A9" stroke-width="4" stroke-linecap="round"/><path d="M2 -28 Q22 -52 42 -28" stroke="#9AA3A9" stroke-width="3" fill="none"/>${[12,22,32].map((x,i)=>`<circle class="drop" style="animation-delay:${i*.2}s" cx="${x}" cy="-44" r="3" fill="#FFFFFF" stroke="#D9D4CA"/>`).join('')}</g></g>`),
/* Nivel 2 */
carreta:()=>svg('Los bueyes y la carreta',`<rect width="800" height="450" fill="#D7ECEF"/>${hills('#8FB39A','#6F9F6F')}<rect y="330" width="800" height="120" fill="#B49A72"/><rect y="420" width="800" height="30" fill="#6E9F5A"/>
<g transform="translate(110 340)"><g id="yunta" class="mover2">${rig()}</g></g>${bubble('tilin','¡Tilín, tilín!',300,140,190)}`),
garza:()=>svg('La garza y la vaca',`${pasture()}<g transform="translate(380 345)">${vaca('vaca')}</g>${[[480,400],[500,405],[280,402]].map(([x,y])=>`<path d="M${x} ${y} l-4 -14 l6 10 l2 -16 l4 16 l5 -12 l-2 16Z" fill="#3F7F3A"/>`).join('')}
<g transform="translate(352 262) scale(.8)"><g id="garza" class="flyer">${garza()}</g></g>`),
yigu:()=>svg('El yigüirro en el árbol',`${yard()}${casa(500,220)}${tree(240,150)}<g transform="translate(330 178)">${yigu('yigu')}</g>${notes(370,150)}${rain()}`),
cerdo:(casaFork)=>svg('El cerdo',`${yard()}${casaFork?casa(400,210)+[[300,420],[340,408],[380,420],[420,405]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="11" ry="6" fill="#7A5638"/>`).join(''):`<ellipse id="lodo" cx="400" cy="398" rx="170" ry="36" fill="#7A5638"/><ellipse cx="350" cy="392" rx="40" ry="8" fill="#8E6A4A"/>`}
<g transform="translate(${casaFork?470:390} ${casaFork?352:368})">${cerdo('cerdo')}</g>${reveal('En Costa Rica','el chancho',520,60)}${rain()}`),
pavo:()=>svg('El pavo',`${yard()}${fence(395)}<g transform="translate(360 330) scale(1.2)">${pavo('pavo')}</g>${reveal('En Costa Rica','el chompipe',500,60)}`),
/* Nivel 3 */
rueda:(paint)=>svg('La rueda de la carreta',`<rect width="800" height="450" fill="#1F3B45"/>${Array.from({length:14},(_,i)=>`<path d="M${(i*61)%800} ${(i*113)%450} l10 -14 l10 14 l-10 14Z" fill="#F6D24A" opacity=".25"/>`).join('')}
<g transform="translate(400 225)">${rueda(170,'rueda')}</g>`),
tamano:()=>svg('Grande y pequeño',`${yard()}<g transform="translate(250 320) scale(1.3)"><g class="es-grow">${pavo('pavo')}</g></g><g transform="translate(450 392)"><g id="pollito" class="pop">${pollito()}</g></g><g transform="translate(560 350) scale(.7)"><g class="es-grow">${yunta('bueyes')}</g></g>`),
colores:()=>svg('Los colores de los animales',`${pasture()}<g transform="translate(190 350) scale(.85)">${vaca('vaca')}</g><g transform="translate(450 370)">${gallo('gallo')}</g>
<rect x="640" y="300" width="10" height="90" fill="#8B6A46"/><g transform="translate(650 288)">${yigu('yigu')}</g>
<g transform="translate(600 120)"><g id="taza" class="pop"><rect x="0" y="0" width="70" height="60" rx="10" fill="#FBF6EE" stroke="#1E2A33" stroke-width="2"/><path d="M70 14 q24 0 24 18 q0 18 -24 18" stroke="#1E2A33" stroke-width="5" fill="none"/><rect x="8" y="8" width="54" height="10" rx="4" fill="#6B4630"/><path d="M20 -8 q8 -10 0 -20 M40 -8 q8 -10 0 -20" stroke="#AEB8C0" stroke-width="3" fill="none" stroke-linecap="round"/></g></g>`),
tarde:()=>svg('La tarde en la finca',`<rect width="800" height="450" fill="#E8B07A"/><circle cx="640" cy="230" r="50" fill="#F6D24A"/>${hills('#5E7F6E','#4E7660')}<rect y="380" width="800" height="70" fill="#4E7A46"/>${tree(240,160)}<g transform="translate(330 186)">${yigu('yigu')}</g>${notes(370,160)}${rain()}`)
};

/* ===================== ART: cards ===================== */
const V=(vb,inner)=>`<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
const row=(k,dx,f)=>Array.from({length:k},(_,i)=>`<g transform="translate(${i*dx} 0)">${f()}</g>`).join('');
const CARD={
 gallo:()=>V('-70 -85 140 140',gallo()),
 gallinas:()=>V('-60 -60 240 110',row(3,60,()=>`<g transform="translate(0 10)">${gallina('','hen show')}</g>`)),
 hens:k=>V(`-40 -60 ${k*62+20} 110`,row(+k,62,()=>`<g transform="translate(0 10)">${gallina('','hen show')}</g>`)),
 caballo:()=>V('-110 -115 225 190',caballo()),
 vaca:()=>V('-95 -60 215 135',vaca()),
 vacas:k=>V(`-55 -34 ${k*118+10} 76`,row(+k,118,()=>`<g transform="scale(.55)">${vaca()}</g>`)),
 bueyes:k=>V(`-52 -40 ${k*110+14} 90`,row(+k,110,()=>`<g transform="scale(.55)">${buey()}</g>`)),
 cerdo:()=>V('-64 -46 150 90',cerdo()),
 pavo:()=>V('-75 -95 145 145',pavo()),
 garza:()=>V('-48 -62 106 126',garza()),
 pollito:()=>V('-25 -32 56 58',pollito()),
 pollitos:k=>V(`-25 -32 ${k*58} 58`,row(+k,58,()=>pollito())),
 yigu:c=>V('-55 -30 102 58',yigu('',c)),
 garzaEn:p=>({
   vaca:V('-95 -105 215 180',vaca()+`<g transform="translate(-10 -76) scale(.7)">${garza()}</g>`),
   arbol:V('-90 -130 190 230',`<rect x="-46" y="-20" width="14" height="100" fill="#6B4A2E"/><path d="M-36 0 L50 -10" stroke="#6B4A2E" stroke-width="8" stroke-linecap="round"/><circle cx="-40" cy="-60" r="50" fill="#2F6B3E"/><g transform="translate(32 -54) scale(.7)">${garza()}</g>`),
   lodo:V('-95 -75 190 125',`<ellipse cx="0" cy="32" rx="85" ry="18" fill="#7A5638"/><g transform="translate(0 -12) scale(.7)">${garza()}</g>`),
   carreta:V('-100 -150 200 215',carreta()+`<g transform="translate(0 -138) scale(.7)">${garza()}</g>`)
 })[p],
 swatch:c=>V('-60 -60 120 120',`<circle r="54" fill="#3A2A22"/><circle r="48" fill="${c}"/><circle r="12" fill="#FBF6EE"/>${Array.from({length:9},(_,i)=>{const a=(i*40+20)*Math.PI/180;return `<circle cx="${(33*Math.cos(a)).toFixed(1)}" cy="${(33*Math.sin(a)).toFixed(1)}" r="4" fill="#FBF6EE" opacity=".8"/>`}).join('')}`),
 montana:()=>V('0 0 300 180',`<rect width="300" height="180" fill="#DDEBE6"/><path d="M0 110 L90 40 L160 80 L230 30 L300 70 L300 180 L0 180Z" fill="#6F9A84"/><path d="M0 140 C100 110 200 120 300 105 L300 180 L0 180Z" fill="#7FB26A"/><g transform="translate(150 140) scale(.45)">${vaca()}</g>`),
 patio:()=>V('0 0 300 180',`<rect width="300" height="180" fill="#CFE6E8"/><rect y="120" width="300" height="60" fill="#9CB86A"/>${[60,150,240].map(x=>`<g transform="translate(${x} 130) scale(.8)">${gallina('','hen show')}</g>`).join('')}<g stroke="#8B6A46" stroke-width="5">${[20,100,180,260].map(x=>`<line x1="${x}" y1="140" x2="${x}" y2="180"/>`).join('')}</g>`),
 lodo:()=>V('0 0 300 180',`<rect width="300" height="180" fill="#CFE6E8"/><rect y="110" width="300" height="70" fill="#9CB86A"/><ellipse cx="150" cy="150" rx="110" ry="22" fill="#7A5638"/><g transform="translate(150 128) scale(.7)">${cerdo()}</g>`),
 casa:()=>V('0 0 300 180',`<rect width="300" height="180" fill="#CFE6E8"/><rect y="140" width="300" height="40" fill="#9CB86A"/><g transform="translate(35 70) scale(1)">${casa(0,0)}</g>`)
};
const card=key=>{const [k,a]=key.split(':');return a===undefined?CARD[k]():CARD[k](a)};

/* ===================== HINTS (glosses): picture first, English on a second tap ===================== */
const GV=inner=>`<svg viewBox="0 0 120 90" aria-hidden="true">${inner}</svg>`;
const IC={
 sing:()=>GV(`<g transform="translate(42 56) scale(.95)">${yigu()}</g><text class="gn" x="74" y="38" font-size="26" fill="#1E2A33">♪</text><text class="gn gn2" x="92" y="30" font-size="22" fill="#357889">♫</text>`),
 eat:()=>GV(`<path d="M28 46 q32 -30 64 0Z" fill="#E6A9A0"/><g class="gjaw"><path d="M28 46 q32 30 64 0Z" fill="#C97F78"/></g><path d="M80 52 q22 -18 30 -2 q-12 12 -30 2Z" fill="#3E8A4E"/>`),
 walk:()=>GV(`<line x1="10" y1="82" x2="110" y2="82" stroke="#B0773A" stroke-width="3"/><g class="gait" transform="translate(60 20)"><rect class="leg a" x="-14" y="0" width="11" height="54" rx="5" fill="#5E3A20"/><rect class="leg b" x="4" y="0" width="11" height="54" rx="5" fill="#7A4E2D"/></g>`),
 wait:()=>GV(`<circle cx="60" cy="45" r="32" fill="#FBF6EE" stroke="#1E2A33" stroke-width="4"/><line x1="60" y1="45" x2="74" y2="45" stroke="#1E2A33" stroke-width="4" stroke-linecap="round"/><line class="ghand" x1="60" y1="45" x2="60" y2="20" stroke="#CF4616" stroke-width="3" stroke-linecap="round"/>`),
 give:()=>GV(`<path d="M36 50 L84 50 L80 82 L40 82Z" fill="#B8BFC4"/><circle class="gdrip" cx="60" cy="20" r="6" fill="#FFFFFF" stroke="#AEB8C0"/><path d="M60 6 l0 0" /><text x="88" y="34" font-size="26" fill="#357889">↓</text>`),
 fly:()=>GV(`<g transform="translate(52 58) scale(.72)"><g class="flying">${garza()}</g></g>`),
 loc:()=>GV(`<rect x="30" y="56" width="60" height="26" rx="4" fill="#B0773A"/><circle class="gfall" cx="60" cy="44" r="12" fill="#F6D24A" stroke="#1E2A33" stroke-width="2"/>`),
 name:()=>GV(`<rect x="14" y="18" width="92" height="56" rx="10" fill="#FBF6EE" stroke="#CF4616" stroke-width="4"/><rect x="14" y="18" width="92" height="18" rx="8" fill="#CF4616"/><text x="60" y="32" text-anchor="middle" font-size="12" font-family="Verdana" font-weight="700" fill="#fff">HOLA</text><text x="60" y="60" text-anchor="middle" font-size="14" font-family="Georgia" fill="#1E2A33">me llamo…</text>`),
 rain:()=>GV(`<g class="rain">${[30,48,66,84].map((x,i)=>`<line x1="${x}" y1="52" x2="${x-4}" y2="70" stroke="#6E93AD" stroke-width="3" stroke-linecap="round" style="animation-delay:${i*.12}s"/>`).join('')}</g><ellipse cx="50" cy="36" rx="26" ry="16" fill="#8E9CA6"/><ellipse cx="74" cy="32" rx="22" ry="18" fill="#9FADB6"/>`),
 hay:()=>GV([30,60,90].map((x,i)=>`<circle class="gpop d${i+1}" cx="${x}" cy="45" r="13" fill="#F6D24A" stroke="#1E2A33" stroke-width="2"/>`).join('')),
 sw:c=>()=>GV(`<circle cx="60" cy="45" r="30" fill="${c}" stroke="#1E2A33" stroke-width="3"/>`),
 brown:()=>GV(`<circle cx="42" cy="45" r="26" fill="${CAFE}" stroke="#1E2A33" stroke-width="3"/><rect x="74" y="34" width="30" height="28" rx="6" fill="#FBF6EE" stroke="#1E2A33" stroke-width="2"/><rect x="78" y="38" width="22" height="6" rx="2" fill="#6B4630"/>`),
 big:()=>GV(`<rect x="10" y="78" width="100" height="3" fill="#B0773A"/><rect class="ggrow" x="34" y="26" width="52" height="52" rx="10" fill="#357889"/>`),
 small:()=>GV(`<rect x="10" y="78" width="100" height="3" fill="#B0773A"/><rect x="18" y="30" width="44" height="48" rx="8" fill="#AEB8C0" opacity=".5"/><rect class="gshrink" x="74" y="60" width="18" height="18" rx="4" fill="#357889"/>`),
 pig:()=>CARD.cerdo(),turkey:()=>CARD.pavo()
};
const GL={
 canta:[IC.sing,'sings'],comen:[IC.eat,'eat (they eat)'],come:[IC.eat,'eats'],camina:[IC.walk,'walks'],caminan:[IC.walk,'walk (they walk)'],
 espera:[IC.wait,'waits'],da:[IC.give,'gives'],vuela:[IC.fly,'flies'],'está en':[IC.loc,'is in / is on'],'se llama':[IC.name,'is called'],
 'va a llover':[IC.rain,"it's going to rain"],hay:[IC.hay,'there is / there are'],chancho:[IC.pig,'pig (in Costa Rica)'],chompipe:[IC.turkey,'turkey (in Costa Rica)'],
 roja:[IC.sw(RED),'red'],rojo:[IC.sw(RED),'red'],amarilla:[IC.sw(YEL),'yellow'],azul:[IC.sw(BLU),'blue'],verde:[IC.sw(GRN),'green'],
 blanca:[IC.sw('#FFFFFF'),'white'],negra:[IC.sw('#23303A'),'black'],'café':[IC.brown,'brown (in Costa Rica)'],
 grande:[IC.big,'big'],grandes:[IC.big,'big (more than one)'],'pequeño':[IC.small,'small']
};
const GLPH=['va a llover','se llama','está en','hay'];
/* ===================== ACTIONS (named, fired by a line at a fraction of its clip) ===================== */
function makeActions(root, later) {
const $ = (s) => root.querySelector('#' + s);
const document = { querySelectorAll: (s) => root.querySelectorAll(s) };
const restart=(el,c)=>{if(!el)return;el.classList.remove(c);void (el.getBBox&&el.getBBox());el.classList.add(c)};
function focusW(c){const w=$('rueda');if(!w)return;w.classList.remove('fR','fY','fB');w.classList.add(c);later(()=>w.classList.remove(c),1500)}
const ACT={
 crow:()=>{restart($('gallo'),'crow');$('qq')?.classList.add('show');later(()=>{$('gallo')?.classList.remove('crow');$('qq')?.classList.remove('show')},1700)},
 hen1:()=>$('hen1')?.classList.add('show'),hen2:()=>$('hen2')?.classList.add('show'),hen3:()=>$('hen3')?.classList.add('show'),
 peck:()=>{document.querySelectorAll('#hens .hen').forEach(h=>restart(h,'peck'));$('maiz')?.classList.add('show')},
 walk:()=>{const c=$('caballo');if(!c)return;c.classList.remove('go');c.querySelector('.gaitwrap')?.classList.add('gait');requestAnimationFrame(()=>c.classList.add('go'));later(()=>c.querySelector('.gaitwrap')?.classList.remove('gait'),3300)},
 brake:()=>$('carro')?.classList.add('wait'),
 chew:()=>{restart($('vaca'),'chew');later(()=>$('vaca')?.classList.remove('chew'),4200)},
 milk:()=>{const l=$('leche');l?.classList.add('show');later(()=>l?.classList.add('milking'),300)},
 moo:()=>{$('muu')?.classList.add('show');later(()=>$('muu')?.classList.remove('show'),1600)},
 scatter:()=>$('hens')?.classList.add('scatter'),
 cowgo:()=>$('vaca')?.classList.add('go'),
 oxwalk:()=>{const y=$('yunta');if(!y)return;$('bueyes').classList.add('gait');y.classList.add('spin');requestAnimationFrame(()=>y.classList.add('go'));later(()=>{$('bueyes')?.classList.remove('gait')},4000)},
 tilin:()=>{$('yunta')?.classList.add('spin');$('tilin')?.classList.add('show');later(()=>$('tilin')?.classList.remove('show'),2000)},
 fly:()=>{const g=$('garza');if(!g)return;g.classList.add('flying');requestAnimationFrame(()=>g.classList.add('landed'));later(()=>g.classList.remove('flying'),2400)},
 landed:()=>$('garza')?.classList.add('landed'),
 sing:()=>{restart($('yigu'),'sing');$('notas')?.classList.add('show');later(()=>$('notas')?.classList.remove('show'),2200)},
 rain:()=>{$('lluvia')?.classList.add('show');$('nube')?.classList.add('show')},
 wiggle:()=>{restart($('cerdo'),'wiggle')},
 reveal:()=>$('reveal')?.classList.add('show'),
 strut:()=>{restart($('pavo'),'strut');later(()=>$('pavo')?.classList.remove('strut'),2600)},
 wR:()=>focusW('fR'),wY:()=>focusW('fY'),wB:()=>focusW('fB'),
 big:()=>{restart($('pavo')?.closest('.es-grow')?.parentNode,'big');restart($('pavo'),'strut')},
 bigox:()=>restart($('bueyes')?.closest('.es-grow')?.parentNode,'big'),
 chick:()=>{const p=$('pollito');p?.classList.add('show');later(()=>restart(p,'hopping'),300)},
 cup:()=>$('taza')?.classList.add('show')
};
return ACT;
}

/* ===================== scenes built from other scenes ===================== */
ART.calleUy=()=>ART.calle(true);ART.montanaFin=()=>ART.montana(true);ART.patioVaca=()=>ART.patio(true);
ART.cerdoLluvia=()=>ART.cerdo(false);ART.cerdoCasa=()=>ART.cerdo(true);
const art=key=>{const [k,a]=key.split(':');const out=ART[k](a);return out};
ART.ruedaPaint=()=>ART.rueda();
/* `after`: what a scene needs once it is on the page (the fork's painted wheel). */
function afterPaint(root, key){const [k,a]=String(key).split(':');if(k==='ruedaPaint')root.querySelectorAll('#rueda .seg').forEach(s=>s.setAttribute('fill',a))}

/* Every action name makeActions() knows, for scripts/check-modules.js (no DOM needed). */
const ACTION_NAMES = Object.keys(makeActions({ querySelector: () => null, querySelectorAll: () => [] }, () => {}));

const API = { ART, CARD, GL, GLPH, art, card, makeActions, afterPaint, ACTION_NAMES, COLORS: { RED, YEL, BLU, GRN, CAFE } };
if (typeof module === 'object' && module.exports) module.exports = API;
else global.EstampasActors = API;
})(typeof window !== 'undefined' ? window : globalThis);
