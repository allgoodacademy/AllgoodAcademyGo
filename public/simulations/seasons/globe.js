/* A real Earth: the continents, lit from wherever the Sun is, with its axis always pointing the same way in space. */
(function(){
"use strict";
const land=window.LAND_ROWS.map(r=>{const a=new Uint8Array(360);let x=0,on=0;r.split(" ").forEach(n=>{if(on)a.fill(1,x,x+ +n);x+= +n;on=1-on;});return a;});
const D=Math.PI/180,TIP=20*D,ce=Math.cos(TIP),se=Math.sin(TIP),FACE=-146*D; // the camera sits 20 degrees above the orbit, and this side of Earth faces it
const cache={};
const G=window.Globe={ce,se};
// Earth's own directions for a tilt: axis, the facing meridian, and east of it
function frame(t){const a=[Math.sin(t),Math.cos(t),0],v=[0,se,ce],k=v[0]*a[0]+v[1]*a[1]+v[2]*a[2];let m=v.map((x,i)=>x-k*a[i]);const l=Math.hypot(...m);m=m.map(x=>x/l);
  return{a,m,e:[a[1]*m[2]-a[2]*m[1],a[2]*m[0]-a[0]*m[2],a[0]*m[1]-a[1]*m[0]]};}
G.frame=frame;
const toScreen=n=>({x:n[0],y:-(n[1]*ce-n[2]*se),near:n[1]*se+n[2]*ce});
G.at=(tilt,lat,lon)=>{const f=frame(tilt*D),q=lon-FACE,c=Math.cos(lat),n=[0,1,2].map(i=>Math.sin(lat)*f.a[i]+c*(Math.cos(q)*f.m[i]+Math.sin(q)*f.e[i]));return Object.assign(toScreen(n),{n});};
G.sunDir=lam=>[Math.sin(lam),0,Math.cos(lam)];
/* Earth is worked out pixel by pixel, so it has to be quick on a slow school laptop. An Earth that hasn't turned is drawn from
   the last picture. While it is being moved it is worked out no bigger than SOFT across its radius and scaled up, and it is
   sharp again as soon as it stops. What doesn't change with the tilt or the day is worked out once for each size. */
const SOFT=56,LAT=new Uint8Array(2049);for(let i=0;i<=2048;i++)LAT[i]=Math.min(179,Math.max(0,Math.floor(90-Math.asin(i/1024-1)/D)));
const LAND=new Uint8Array(180*360);land.forEach((r,j)=>{for(let i=0;i<360;i++)LAND[j*360+i]=r[i]?(j<14||j>=156?2:1):0;});
// the angle of a point, in degrees, to about a quarter of one: the map's squares are one degree
function turn(y,x){const a=Math.abs(x),b=Math.abs(y),m=Math.max(a,b)||1,r=Math.min(a,b)/m;let q=r*(45+15.66*(1-r));if(b>a)q=90-q;if(x<0)q=180-q;return y<0?-q:q;}
function sized(n){const w=2*n+2,o={cv:document.createElement("canvas"),w};o.cv.width=o.cv.height=w;o.cx=o.cv.getContext("2d");o.im=o.cx.createImageData(w,w);
  const at=[],p=[],A=[];for(let j=0;j<w;j++)for(let i=0;i<w;i++){const u=(i-n-.5)/n,v=-(j-n-.5)/n,q=u*u+v*v;if(q>1.02)continue;const z=Math.sqrt(Math.max(0,1-q));at.push((j*w+i)*4);p.push(u,v*ce+z*se,-v*se+z*ce);A.push(255*Math.max(0,Math.min(1,(1-Math.sqrt(q))*n+.5)));}
  o.at=Int32Array.from(at);o.p=Float32Array.from(p);const d=o.im.data;at.forEach((k,i)=>{d[k+3]=A[i];});return o;}
const SEA=[46,120,186],GROUND=[120,168,92],ICE=[238,244,248],KIND=[SEA,GROUND,ICE],FACED=FACE/D;
function paint(o,tilt,lam){const{a,m,e}=frame(tilt*D),s=G.sunDir(lam),d=o.im.data,at=o.at,p=o.p;
  for(let i=0,j=0;i<at.length;i++,j+=3){const X=p[j],Y=p[j+1],Z=p[j+2],k=at[i],sl=X*a[0]+Y*a[1]+Z*a[2],lon=turn(X*e[0]+Y*e[1]+Z*e[2],X*m[0]+Y*m[1]+Z*m[2])+FACED+540;
    const base=KIND[LAND[LAT[Math.max(0,Math.min(2048,(sl+1)*1024|0))]*360+(lon|0)%360]],li=X*s[0]+Z*s[2],b=Math.max(0,Math.min(1,li*7+.5)),L=.2+b*(.55+.36*Math.max(0,li));
    d[k]=base[0]*L;d[k+1]=base[1]*L;d[k+2]=base[2]*L+(1-b)*16;}
  o.cx.putImageData(o.im,0,0);o.tilt=tilt;o.lam=lam;}
G.draw=(c,x,y,r,tilt,lam,dpr,alpha,moving)=>{
  const full=Math.max(8,Math.round(r*dpr)),n=moving?Math.min(SOFT,full):full,key=n+(alpha?"g":""),o=cache[key]||(cache[key]=sized(n));
  if(o.tilt!==tilt||o.lam!==lam)paint(o,tilt,lam);
  const k=full/n/dpr,h=o.w/2*k;c.save();c.globalAlpha=alpha||1;c.imageSmoothingQuality="high";c.drawImage(o.cv,x-h,y-h,2*h,2*h);c.restore();
};
// the circle a city rides around once a day: bright where it's daytime, dim where it's night
G.ring=(c,x,y,r,tilt,lam,lat,color,lw)=>{const s=G.sunDir(lam),P=[new Path2D(),new Path2D()];let last=null,was=-1;
  for(let q=0;q<=180;q++){const p=G.at(tilt,lat*D,q*2*D),day=p.n[0]*s[0]+p.n[1]*s[1]+p.n[2]*s[2]>-.0145?1:0;if(last&&p.near>0&&last.near>0){if(was!==day)P[day].moveTo(x+last.x*r,y+last.y*r);P[day].lineTo(x+p.x*r,y+p.y*r);was=day;}else was=-1;last=p;}
  c.save();c.strokeStyle=color;c.lineCap="butt";c.lineJoin="round";[.38,1].forEach((a,i)=>{c.globalAlpha=a;c.lineWidth=i?lw:lw*.6;c.stroke(P[i]);});c.restore();};
G.axis=(c,x,y,r,tilt,color,lw)=>{const p=toScreen(frame(tilt*D).a),k=1.42;c.save();c.strokeStyle=color;c.lineWidth=lw;c.lineCap="round";c.beginPath();c.moveTo(x+p.x*r*.98,y+p.y*r*.98);c.lineTo(x+p.x*r*k,y+p.y*r*k);c.moveTo(x-p.x*r*1.0,y-p.y*r*1.0);c.lineTo(x-p.x*r*k,y-p.y*r*k);c.stroke();c.restore();};
})();
