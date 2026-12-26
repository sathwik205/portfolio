import {VS,NOISE,SKY,SEA,WORLD} from './glsl.js';
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const mixv=(a,b,t)=>typeof a==='number'?mix(a,b,t):a.map((v,i)=>mix(v,b[i],t));
// smooth keyframes: [[position,value],...]
export function key(k,x){ if(x<=k[0][0])return k[0][1]; for(let i=1;i<k.length;i++) if(x<k[i][0]) return mixv(k[i-1][1],k[i][1],ss(k[i-1][0],k[i][0],x)); return k[k.length-1][1]; }
// the light at each sun height (degrees): sun, sky fill, zenith, horizon, glow around the sun, haze
const L=[
 [-6,{sun:[1.6,.42,.26],amb:[.030,.046,.078],T:[.006,.012,.032],H:[.050,.066,.115],G:[.10,.055,.055],Z:[.030,.043,.080],SL:[0,0,0],SS:[.030,.046,.085],B:[.030,.022,.024,.30]}],
 [-2,{sun:[2.4,.62,.34],amb:[.052,.077,.128],T:[.016,.030,.072],H:[.140,.158,.205],G:[.42,.20,.155],Z:[.082,.100,.165],SL:[.02,.01,.01],SS:[.062,.088,.150],B:[.17,.105,.092,.25]}],
 [1,{sun:[3.2,1.02,.50],amb:[.076,.106,.166],T:[.030,.056,.125],H:[.285,.270,.290],G:[.82,.42,.27],Z:[.170,.178,.250],SL:[.16,.07,.05],SS:[.105,.138,.220],B:[.27,.168,.128,.19]}],
 [4,{sun:[3.9,1.72,.86],amb:[.108,.144,.215],T:[.058,.100,.200],H:[.500,.430,.430],G:[1.0,.56,.34],Z:[.300,.290,.345],SL:[1.0,.52,.32],SS:[.170,.205,.300],B:[.22,.14,.10,.13]}],
 [9,{sun:[4.2,2.55,1.58],amb:[.155,.205,.315],T:[.092,.160,.300],H:[.640,.575,.540],G:[.95,.62,.42],Z:[.430,.430,.480],SL:[1.8,1.2,.84],SS:[.270,.310,.400],B:[.08,.05,.035,.08]}],
 [20,{sun:[4.1,3.35,2.65],amb:[.205,.265,.375],T:[.115,.225,.430],H:[.600,.680,.750],G:[.60,.50,.40],Z:[.460,.540,.630],SL:[2.3,1.95,1.6],SS:[.380,.450,.560],B:[0,0,0,.05]}],
 [34,{sun:[4.0,3.6,3.1],amb:[.225,.290,.400],T:[.105,.235,.470],H:[.540,.680,.800],G:[.40,.36,.30],Z:[.440,.560,.680],SL:[2.5,2.3,2.0],SS:[.44,.53,.65],B:[0,0,0,.05]}]];
export function light(el){ let i=1; while(i<L.length-1&&el>L[i][0])i++; const a=L[i-1],b=L[i],t=clamp((el-a[0])/(b[0]-a[0])),o={}; for(const k in a[1])o[k]=mixv(a[1][k],b[1][k],t); return o; }

const mul=(m,v)=>[0,1,2].map(i=>m[i]*v[0]+m[3+i]*v[1]+m[6+i]*v[2]);  // column major
const mm=(a,b)=>{const o=new Array(9);for(let c=0;c<3;c++){const v=mul(a,[b[c*3],b[c*3+1],b[c*3+2]]);o[c*3]=v[0];o[c*3+1]=v[1];o[c*3+2]=v[2];}return o};

class GL{
  constructor(canvas,alpha){ const g=this.g=canvas.getContext('webgl2',{alpha,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'}); if(!g)throw 0; this.c=canvas; this.p={}; this.vao=g.createVertexArray(); g.bindVertexArray(this.vao); }
  prog(name,fs){ const g=this.g,p=g.createProgram(); for(const[t,s]of[[g.VERTEX_SHADER,VS],[g.FRAGMENT_SHADER,fs]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);p['s'+t]=h;g.attachShader(p,h);} g.linkProgram(p); this.p[name]={p,u:{},fs:p['s'+g.FRAGMENT_SHADER]}; }
  use(name){ const g=this.g,o=this.p[name]; if(!o.ok){ if(!g.getProgramParameter(o.p,g.LINK_STATUS)) console.error(name,g.getShaderInfoLog(o.fs)||g.getProgramInfoLog(o.p)); const n=g.getProgramParameter(o.p,g.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){const a=g.getActiveUniform(o.p,i);o.u[a.name]={l:g.getUniformLocation(o.p,a.name),t:a.type};} let s=0; g.useProgram(o.p); for(const k in o.u)if(o.u[k].t===g.SAMPLER_2D){o.u[k].unit=s;g.uniform1i(o.u[k].l,s++);} o.ok=1; } g.useProgram(o.p); this.cur=o; }
  set(v){ const g=this.g,u=this.cur.u; for(const k in v){const a=u[k],x=v[k]; if(!a||x==null)continue; switch(a.t){case g.FLOAT:g.uniform1f(a.l,x);break;case g.INT:g.uniform1i(a.l,x);break;case g.FLOAT_VEC2:g.uniform2fv(a.l,x);break;case g.FLOAT_VEC3:g.uniform3fv(a.l,x);break;case g.FLOAT_VEC4:g.uniform4fv(a.l,x);break;case g.FLOAT_MAT3:g.uniformMatrix3fv(a.l,false,x);break;case g.SAMPLER_2D:g.activeTexture(g.TEXTURE0+a.unit);g.bindTexture(g.TEXTURE_2D,x);break;}} }
  draw(){ this.g.drawArrays(this.g.TRIANGLES,0,3); }
  tex(src,{mip=true,gray=false,wrap=false}={}){ const g=this.g,t=g.createTexture(); g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D,t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); g.pixelStorei(g.UNPACK_ALIGNMENT,1);
    g.texImage2D(g.TEXTURE_2D,0,gray?g.R8:g.RGBA8,gray?g.RED:g.RGBA,g.UNSIGNED_BYTE,src); const w=wrap?g.REPEAT:g.CLAMP_TO_EDGE; g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,w); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,w); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mip?g.LINEAR_MIPMAP_LINEAR:g.LINEAR); if(mip)g.generateMipmap(g.TEXTURE_2D); return t; }
  target(w,h,t){ const g=this.g; t=t||{f:g.createFramebuffer(),t:g.createTexture()}; g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D,t.t); g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null); for(const[a,b]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,a,b); g.bindFramebuffer(g.FRAMEBUFFER,t.f); g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t.t,0); g.bindFramebuffer(g.FRAMEBUFFER,null); t.w=w;t.h=h; return t; }
  noise(){ const g=this.g,n=512; this.prog('noise',NOISE); const t=this.target(n,n); g.bindFramebuffer(g.FRAMEBUFFER,t.f); g.viewport(0,0,n,n); this.use('noise'); this.draw(); g.bindFramebuffer(g.FRAMEBUFFER,null); g.bindTexture(g.TEXTURE_2D,t.t); g.generateMipmap(g.TEXTURE_2D); for(const[a,b]of[[g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR],[g.TEXTURE_WRAP_S,g.REPEAT],[g.TEXTURE_WRAP_T,g.REPEAT]])g.texParameteri(g.TEXTURE_2D,a,b); return t.t; }
}
export async function bitmap(url){ const r=await fetch(url); if(!r.ok)throw new Error(url); return createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none',imageOrientation:'flipY'}); }

export class Stage{
  constructor(world,sky,small){ this.small=small; this.w=new GL(world,true); this.s=new GL(sky,false); const w=this.w; w.prog('world',WORLD); w.prog('sea',SEA); this.s.prog('sky',SKY); this.tN=w.noise(); this.sN=this.s.noise(); this.shots={}; this.time=0; this.size(); }
  size(){ const W=innerWidth,H=this.small?Math.max(innerHeight,document.documentElement.clientHeight):innerHeight,d=Math.min(devicePixelRatio||1,this.small?1.5:1.75)*(this.q||1); this.W=W;this.H=H;
    const w=Math.round(W*d),h=Math.round(H*d); if(this.w.c.width!==w||this.w.c.height!==h){ this.w.c.width=w;this.w.c.height=h; this.s.c.width=w>>1;this.s.c.height=h>>1; this.rt=this.w.target(w>>1,h>>1,this.rt); } }
  async load(name,meta,base){ const s=this.shots[name]={m:meta}; const [a,b,d]=await Promise.all(['-a.webp','-s.jpg','-d.jpg'].map(e=>bitmap(base+name+e))); s.bm=[a,b,d]; return s; }
  upload(s){ if(!s||!s.bm)return false; const [a,b,d]=s.bm; const i=s.n=(s.n||0); if(i===0)s.tA=this.w.tex(a); else if(i===1)s.tS=this.w.tex(b,{gray:true}); else {s.tD=this.w.tex(d,{gray:true,mip:false}); s.bm.forEach(x=>x.close&&x.close()); s.bm=null; s.ready=true;} s.n++; return true; }
  // v: everything the shot needs this frame
  view(s,v){ const m=s.m,out=this.W/this.H,src=m.w/m.h,z=v.zoom||.92; let ty=m.th*z,tx=ty*out; if(out>src){tx=m.th*src*z;ty=tx/out;}
    const yaw=v.yaw||0,pi=(v.pitch||0),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pi),sp=Math.sin(pi);
    const rot=mm([cy,0,-sy,0,1,0,sy,0,cy],[1,0,0,0,cp,-sp,0,sp,cp]); const base=[...m.r,...m.u,...m.f]; const az=(m.saz)*Math.PI/180,e=Math.max(v.el,-2)*Math.PI/180;
    const sd=[Math.sin(az)*Math.cos(e),Math.sin(e),Math.cos(az)*Math.cos(e)];
    return {tn:[tx,ty],ts:[m.th*src,m.th],rot,base,cam:mm(base,rot),T:v.T||[0,0,0],pos:m.c,near:m.near,yR:[m.y0,m.y1],sunD:sd,scl:[m.sA,m.sS,m.sB]}; }
  // screen position (0..1) of a world point
  where(s,v,w){ const u=this.view(s,v),b=u.base,d=[0,1,2].map(i=>w[i]-s.m.c[i]-(b[i]*u.T[0]+b[3+i]*u.T[1]+b[6+i]*u.T[2])); const c=u.cam,x=c[0]*d[0]+c[1]*d[1]+c[2]*d[2],y=c[3]*d[0]+c[4]*d[1]+c[5]*d[2],z=c[6]*d[0]+c[7]*d[1]+c[8]*d[2]; return [.5+.5*x/z/u.tn[0],.5-.5*y/z/u.tn[1]]; }
  common(v,l){ return {time:this.time,expo:v.expo||1,skyT:l.T,skyH:l.H,glow:l.G,belt:l.B,cirrus:v.cirrus||[0,0,0,0],hazeC:v.hazeC||l.Z,hazeG:v.hazeG||l.H.map((x,i)=>x+l.G[i]*.45),hazeL:v.haze||[42000,2500],mist:v.mist||[0,1,0,0],mistC:v.mistC||l.Z,amb:l.amb,sunC:l.sun,el:v.el,warm:v.warm??.16,mscale:v.mscale||1,lake:v.lake??-1e4,rip:v.rip??1,watC:v.watC||[.03,.06,.055],drop:v.drop||[0,0,0,0]}; }
  sky(s,v){ const g=this.s,l=light(v.el),u=this.view(s,v); g.g.viewport(0,0,g.c.width,g.c.height); g.use('sky'); g.set({...this.common(v,l),...u,tN:this.sN}); g.draw(); }
  world(s,v){ const w=this.w,g=w.g,l=light(v.el),u=this.view(s,v),c=this.common(v,l); const sea=v.sea&&v.sea[3]>0; const tx={tA:s.tA,tS:s.tS,tD:s.tD,tN:this.tN};
    if(sea){ g.bindFramebuffer(g.FRAMEBUFFER,this.rt.f); g.viewport(0,0,this.rt.w,this.rt.h); w.use('sea'); w.set({...c,...u,...tx,steps:12,sea:[v.sea[0],v.sea[1],v.sea[2],0],seaD:v.sea[3],seaL:l.SL,seaS:l.SS}); w.draw(); g.bindFramebuffer(g.FRAMEBUFFER,null); }
    g.viewport(0,0,w.c.width,w.c.height); w.use('world'); const lod=Math.max(0,Math.log2(s.m.h*(u.tn[1]/u.ts[1])/w.c.height)-.35);
    w.set({...c,...u,...tx,tC:this.rt.t,steps:this.small?14:22,lod,seaOn:sea?1:0,skyOn:v.skyOn?1:0,veil:v.veil||0,veilC:v.veilC||l.Z,res:[w.c.width,w.c.height],sway:v.sway||[0,0]}); w.draw(); }
}
