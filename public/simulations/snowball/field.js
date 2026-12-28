/* The field. A trail's width is the money, in a straight line: twice as wide is twice the dollars. */
(function(){
"use strict";
const img=src=>new Promise(r=>{const i=new Image(); i.onload=()=>r(i); i.onerror=()=>r(null); i.src=src;});
const F=window.Field={ready:null}; let snow,grass,ball;
F.ready=Promise.all(["snow","grass","ball"].map(n=>img("/assets/simulations/snowball/"+n+".jpg"))).then(a=>{[snow,grass,ball]=a;});
const wob=(x,s)=>Math.sin(x*.19+s)*.5+Math.sin(x*.47+s*2.3)*.32+Math.sin(x*1.13+s*4.1)*.22;
F.snow=(c,w,h)=>{ if(!snow){c.fillStyle="#E4ECF3";c.fillRect(0,0,w,h);return;} const k=Math.max(w/snow.width,h/snow.height,.75); c.drawImage(snow,0,0,snow.width*k,snow.height*k); };
// pts: [[x, width], ...] left to right. y is the middle line.
F.trail=(c,pts,y)=>{
  if(pts.length<2) return; const x0=pts[0][0],x1=pts[pts.length-1][0]; if(x1-x0<2) return;
  const top=[],bot=[]; let i=0;
  for(let x=x0;x<=x1;x+=2){ while(i<pts.length-2&&pts[i+1][0]<x) i++;
    const a=pts[i],b=pts[i+1],f=b[0]>a[0]?(x-a[0])/(b[0]-a[0]):0; let w=(a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,f)))/2;
    w*=Math.pow(Math.min(1,(x-x0+2)/14),.6); const j=Math.min(1.6,w*.12); top.push([x,y-w+wob(x,1)*j]); bot.push([x,y+w+wob(x,5)*j]); }
  const shape=()=>{c.beginPath(); top.forEach((p,k)=>k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); for(let k=bot.length-1;k>=0;k--) c.lineTo(bot[k][0],bot[k][1]); c.closePath();};
  const edge=(e,dy,color,lw)=>{c.beginPath(); e.forEach((p,k)=>k?c.lineTo(p[0],p[1]+dy):c.moveTo(p[0],p[1]+dy)); c.strokeStyle=color; c.lineWidth=lw; c.lineJoin="round"; c.stroke();};
  edge(bot,4,"rgba(120,150,180,.35)",4); edge(top,-1,"#fff",5); edge(bot,1,"#fff",5);
  c.save(); shape(); c.clip();
  if(grass){ c.fillStyle=c.createPattern(grass,"repeat"); } else c.fillStyle="#4F8A3A"; c.fillRect(x0-4,y-400,x1-x0+8,800);
  edge(top,3,"rgba(18,40,14,.42)",7); edge(top,8,"rgba(18,40,14,.16)",10); c.restore();
};
// dist is how far it has rolled: the snow on it slides by, so it looks like it's turning.
F.ball=(c,x,y,d,dist,alpha)=>{
  const r=Math.max(d/2,2.5); c.save(); c.globalAlpha=alpha==null?1:alpha;
  c.save(); c.translate(x+r*.6,y+r*.42); c.rotate(.38); const s=c.createRadialGradient(0,0,r*.5,0,0,r*1.25); s.addColorStop(0,"rgba(70,105,145,.5)"); s.addColorStop(.7,"rgba(70,105,145,.36)"); s.addColorStop(1,"rgba(70,105,145,0)");
  c.scale(1.12,.8); c.fillStyle=s; c.beginPath(); c.arc(0,0,r*1.25,0,7); c.fill(); c.restore();
  c.beginPath(); for(let k=0;k<=72;k++){const a=k/72*Math.PI*2, e=r*(1+(Math.sin(a*5+1)+Math.sin(a*9+2)*.8+Math.sin(a*17)*.6)*.008); c[k?"lineTo":"moveTo"](x+Math.cos(a)*e,y+Math.sin(a)*e);} c.closePath(); c.clip();
  if(ball){ const k=Math.min(1,Math.max(.22,r/110)), n=512*k, off=((dist||0)%n+n)%n; for(let ax=x-r*1.05-n+off;ax<x+r*1.05;ax+=n) for(let ay=y-r*1.05;ay<y+r*1.05;ay+=n) c.drawImage(ball,ax,ay,n+.5,n+.5); } else {c.fillStyle="#fff";c.fillRect(x-r,y-r,2*r,2*r);}
  const g=c.createRadialGradient(x-r*.38,y-r*.42,r*.1,x,y,r*1.04); g.addColorStop(0,"rgba(255,255,255,.42)"); g.addColorStop(.45,"rgba(205,220,235,.05)"); g.addColorStop(.8,"rgba(120,150,185,.34)"); g.addColorStop(1,"rgba(85,118,158,.62)");
  c.fillStyle=g; c.fillRect(x-r*1.05,y-r*1.05,2.1*r,2.1*r); c.restore();
};
})();
