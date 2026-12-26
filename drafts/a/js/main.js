import Lenis from './lenis.mjs';
import {Stage,key,clamp,mix,ss} from './engine.js';
const $=(q,r=document)=>r.querySelector(q),$$=(q,r=document)=>[...r.querySelectorAll(q)],root=document.documentElement;
const small=matchMedia('(max-width:760px)').matches, calm=matchMedia('(prefers-reduced-motion:reduce)').matches, Q=new URLSearchParams(location.search);
const secs=$$('.s').map(el=>({el,h:+el.dataset.h,shot:el.dataset.shot,id:el.id,y:0}));
let vh=1; { let y=0; for(const s of secs){ s.el.style.height=s.h*100+(small?'svh':'vh'); s.y=y; y+=s.h; } }
const by=Object.fromEntries(secs.map(s=>[s.id,s]));

// ---- text blocks: each is on between two points of its section
const blocks=$$('.b').map(el=>{ const s=secs.find(s=>s.el.contains(el)); const w=el.dataset.on.split(',').map(Number); const ls=$$('.l',el); return {el,s,w,ls:ls.length?ls:[el.matches('.note,.also')?el:el.firstElementChild],o:-1}; });
const levels=$$('.levels li'), name=$('.name'), who=$('.who'), shade=$('.shade');
let P=0,NY=0;
function text(t){
  for(const b of blocks){ const p=P-b.s.y,[a,c,d,e]=b.w; const n=b.ls.length,out=1-ss(d,e,p); let any=0;
    for(let i=0;i<n;i++){ const k=(c-a)*.16*i, q=clamp((p-a-k)/(c-a)), inn=1-Math.pow(1-q,3); const o=inn*out*(b.t0?clamp((t-b.t0)/1.2):1); any=Math.max(any,o); if(Math.abs(o-(b.ls[i]._o??-1))>.0012||(o===0&&b.ls[i]._o!==0)){ b.ls[i]._o=o; b.ls[i].style.opacity=o.toFixed(3); b.ls[i].style.transform=`translate3d(0,${((1-inn)*34-(1-out)*22).toFixed(2)}px,0)`; } }
    const on=any>.002; if(on!==b.v){ b.v=on; b.el.classList.toggle('on',on); } }
}
blocks[0].t0=1.3;

// ---- the five views, each a function of its own scroll position
const veil=(p,L)=>Math.max(1-ss(-.42,.16,p),ss(L-.62,L-.40,p));   // cloud closes over the cut at the start and end of every section
let mx=0,my=0,sx=0,sy=0,intro=0,T=0;
const V={
  summit(p){ const io=1-Math.pow(1-intro,2.6); const L=by.work.y;
    return {el:Q.has('el')?+Q.get('el'):mix(-6.5,key([[0,-.9],[.9,1.5],[2.1,6.5]],p),io), expo:key([[0,1.32],[2.1,1.05]],p),
      T:[sx*60,key([[0,0],[2.5,-300]],p)-sy*18,key([[0,0],[2.5,760]],p)-(1-io)*300], pitch:key([[0,0],[2.5,.045]],p), zoom:.92,
      haze:[52000,3500], mist:[760,130,.00022,260], sea:[key([[0,745],[2.4,1010]],p),420,80,.004], cirrus:[.55,T*.0006,.1,0], veil:ss(L-.62,L-.40,p), veilC:[.62,.50,.45]}; },
  haze(p){ const x=key([[.42,0],[.72,1]],p)+key([[.86,0],[1.16,1]],p)+key([[1.30,0],[1.60,1]],p); const s=(a)=>{const i=Math.min(2,Math.floor(x));return typeof a[0]==='number'?mix(a[i],a[i+1],x-i):a[0].map((_,k)=>mix(a[i][k],a[i+1][k],x-i));};
    return {el:17,skyOn:1,x,expo:s([1.0,.95,.86,.74]),T:[sx*22,key([[-.4,60],[2.3,-70]],p)-sy*8,key([[-.4,-120],[2.3,260]],p)],zoom:.9,
      haze:[Math.exp(s([10.35,9.15,8.05,6.95])),600],hazeC:s([[.47,.58,.70],[.58,.61,.62],[.58,.53,.44],[.42,.355,.27]]),hazeG:s([[.80,.80,.76],[.86,.80,.68],[.76,.65,.48],[.50,.41,.29]]),mist:[330,95,s([.00050,.0008,.0013,.0022]),160],mistC:s([[.60,.68,.76],[.64,.66,.66],[.60,.55,.46],[.43,.365,.28]]),
      cirrus:[.5*(1-x/3),T*.0008,.3,0],veil:veil(p,by.air.h),veilC:p<1?[.70,.76,.72]:[.50,.46,.40]}; },
  meadow(p){ return {el:key([[-.4,3.2],[1.7,24]],p),skyOn:1,expo:1.02,T:[sx*7,key([[-.4,20],[1.8,-26]],p)-sy*3,key([[-.4,-34],[1.8,62]],p)],zoom:key([[-.4,.94],[1.8,.86]],p),haze:[26000,300],mist:[key([[-.2,34],[1.0,-14]],p),9,.0052,24],mscale:.05,mistC:[.60,.63,.68],veil:veil(p,by.groups.h),veilC:[.62,.62,.62],warm:0}; },
  lake(p){ return {el:key([[-.4,6],[1.0,11],[1.9,26]],p),skyOn:1,expo:1.0,lake:420,T:[sx*9,key([[-.4,-6],[2.2,10]],p)-sy*2,key([[-.4,-60],[2.2,140]],p)],zoom:.9,haze:[30000,900],mist:[424,16,key([[-.3,.0042],[1.5,.0004]],p),16],mscale:.35,cirrus:[.6,T*.0006,.6,0],veil:1-ss(-.42,.16,p),veilC:[.66,.67,.68],rip:key([[0,.8],[1.6,.5]],p),
      drop:[18857-117*.86,8018+117*.5,T,key([[.05,0],[.35,3.0],[.95,3.0],[1.35,0]],p)]}; }
};
function run(st,shots){
  let shot=null; root.classList.add('ready');
  return ()=>{ const s=secs.findLast(s=>P>=s.y-.30)||secs[0]; const name=s.shot, sh=shots[name], first=secs.find(x=>x.shot===name); const v=(V[name]||V.summit)(P-first.y);
    const top=name==='summit'; if(top!==st.top){ st.top=top; st.s.c.style.display=top?'':'none'; }
    if(!sh||!sh.ready) return v; if(name==='leaf') st.leaf(sh,v); else { if(top) st.sky(sh,v); st.world(sh,v); } return v; };
}
export {small,calm,secs,by};

const meta=await (await fetch('js/shots.json')).json();
const sfx=small?'-m':'';
let draw=null,st=null; const shots={};
try{ st=new Stage($('#world'),$('#sky'),small); }catch(e){ root.classList.add('nogl'); }
const lenis=window.lenis=new Lenis({lerp:.095,smoothWheel:!calm,autoRaf:false,anchors:{duration:1.6,easing:x=>1-Math.pow(1-x,4)}});
function size(){ vh=secs[0].el.offsetHeight/secs[0].h; st&&st.size(); place(); }
// the name stands just behind the summit, on every screen shape
function place(){ const s=shots.summit; let y=vh*.34; if(s){ const [a,b]=st.where(s,V.summit(0),meta['summit'+sfx].peak||[0,0,0]); y=b*st.H; } NY=y-name.offsetHeight*(small?1.02:.80); }
addEventListener('resize',size); addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1}},{passive:true});
let last=performance.now(),born=last,lit=0; P=scrollY/vh;
function frame(now){ const dt=Math.min(.05,(now-last)/1000); last=now; lenis.raf(now); T=(now-born)/1000; if(st)st.time=T;
  P+=(scrollY/vh-P)*(1-Math.exp(-11*dt)); sx+=(mx-sx)*(1-Math.exp(-2*dt)); sy+=(my-sy)*(1-Math.exp(-2*dt)); if(lit) intro=clamp((now-lit)/2300);
  text(T); const no=clamp(T/1.3)*(1-ss(1.0,1.5,P)); name.style.opacity=no.toFixed(3); name.style.transform=`translate3d(0,${(NY+P*vh*.30).toFixed(2)}px,0)`; who.style.opacity=ss(.95,1.3,P).toFixed(3);
  if(draw){ const v=draw(); const x=v&&v.x!=null?v.x:-1; const p=P-by.air.y; levels.forEach((l,i)=>{ const o=x<0?0:clamp(1-Math.abs(x-i)*2.1)*ss(.12,.36,p)*(1-ss(1.94,2.06,p)); if(o!==l._o){l._o=o;l.style.opacity=o.toFixed(3);l.style.transform=`translate3d(0,${((i-x)*46).toFixed(1)}px,0)`;} }); 
    const sh=Math.max(...['work','air','groups','health'].map(k=>{const q=P-by[k].y,h=by[k].h;return ss(-.02,.3,q)*(1-ss(h-.6,h-.35,q))})); shade.style.opacity=sh.toFixed(3); }
  requestAnimationFrame(frame); }
size(); requestAnimationFrame(frame);
if(st){
  shots.summit=await st.load('summit'+sfx,meta['summit'+sfx],'img/'); while(st.upload(shots.summit)); place(); draw=run(st,shots); lit=performance.now();
  if(Q.has('el')||P>.5) lit-=9e3;
  for(const n of ['haze','meadow','lake']){ const m=meta[n+sfx]||meta[n]; if(!m) continue; shots[n]=await st.load(meta[n+sfx]?n+sfx:n,m,'img/'); while(shots[n].bm){ await new Promise(requestAnimationFrame); st.upload(shots[n]); } }
}
