// The loupe. Its glass, metal and shadows are path-traced frames split into
// S (light the object sends to the camera) and T (how much of the page shows through),
// while the lettering under it is live: every pixel of glass is ray-traced through the
// same two lenses the object was modelled with.
import { VERT, COLOR, context, program, texture, bitmap, queueUpload, clamp, mix, smooth, smoother } from './gl.js';

const FRAG = `#version 300 es
precision highp float;precision highp int;
out vec4 o;
uniform vec2 uRes;uniform float uDpr,uK;uniform vec2 uC,uF0;
uniform vec3 uCam;uniform float uPitch,uEx;
uniform vec3 uRA,uRB;uniform float uT,uFlowK;uniform vec4 uTile;
uniform sampler2D uSA,uSB,uTA,uTB,uFlow,uName,uStmt;
uniform vec4 uNameR,uStmtR;uniform vec2 uFeed,uStmtO;uniform float uBlurN,uBlurS,uInk,uGain,uPxW;uniform vec2 uNameT,uStmtT;
${COLOR}
const float R1=1.62,R2=5.,R3=-9.,R4=-9.;
// sphere caps: x centre height, y |radius|, z aperture, w sign
bool cap(inout vec3 p,inout vec3 d,float cz,float R,float ap,float conv,float n1,float n2){
  vec3 q=p-vec3(0.,0.,cz);float b=dot(q,d),c=dot(q,q)-R*R,h=b*b-c;if(h<0.)return false;h=sqrt(h);
  float t=conv>0.?-b-h:-b+h;vec3 x=p+d*t;if(dot(x.xy,x.xy)>ap*ap)return false;
  vec3 n=(x-vec3(0.,0.,cz))/R;if(dot(n,d)>0.)n=-n;vec3 r=refract(d,n,n1/n2);if(dot(r,r)<.5)return false;p=x;d=r;return true;}
bool lensHit(vec3 p,vec3 d,float z,float r){float t=(z-p.z)/d.z;vec2 q=(p+d*t).xy;return dot(q,q)<r*r;}
vec2 page(vec3 p,vec3 d,float n,out float ok){
  ok=1.;
  float z1=.63+2.75*uEx,z2=.265+.55*uEx;
  float s1=R1-sqrt(R1*R1-1.16*1.16),s2=R2-sqrt(R2*R2-1.16*1.16),s3=9.-sqrt(81.-1.08*1.08);
  vec3 a=p,b=d;
  if(cap(a,b,z1+.03+s1-R1,R1,1.16,1.,1.,n)){ if(cap(a,b,z1-.03-s2+R2,R2,1.17,-1.,n,1.)){p=a;d=b;}else ok=0.; }
  a=p;b=d;
  if(ok>.5&&lensHit(p,d,z2+.1,1.08)){ if(cap(a,b,z2+.1-s3+9.,9.,1.09,-1.,1.,n)&&cap(a,b,z2-.1+s3-9.,9.,1.09,1.,n,1.)){p=a;d=b;}else ok=0.; }
  return p.xy-d.xy*(p.z/d.z);}
float cov1(sampler2D t,vec2 uv,vec2 size,float lod){vec2 e=step(vec2(0.),uv)*step(uv,vec2(1.));return textureLod(t,uv,lod).r*e.x*e.y;}
const vec2 disc[12]=vec2[](vec2(.21,.09),vec2(-.27,.29),vec2(.03,-.50),vec2(.38,.46),vec2(-.64,-.10),vec2(.60,-.33),vec2(-.12,.72),vec2(-.45,-.62),vec2(.80,.24),vec2(.30,-.85),vec2(-.80,.50),vec2(.36,.90));
float cov(sampler2D t,vec4 r,vec2 size,vec2 q,float blur,float px){
  vec2 uv=(q-r.xy)/r.zw;uv.y=1.-uv.y;
  float ppu=size.x/r.z; // texels per page unit
  float lod=max(0.,log2(px*ppu));
  if(blur<px*.7)return cov1(t,uv,size,lod);
  float s=0.;float L=max(lod,log2(blur*ppu*.55));vec2 k=blur/r.zw;
  for(int i=0;i<12;i++)s+=cov1(t,uv+disc[i]*k,size,L);
  return s/12.;}
float ink(vec2 q,float px){
  q+=uFeed;return max(cov(uName,uNameR,uNameT,q,uBlurN,px),uBlurS>5.?0.:cov(uStmt,uStmtR,uStmtT,q-uStmtO,uBlurS,px));}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;
  vec2 f=vec2(px.x-uC.x,uC.y-px.y)/uK+uF0;
  float s=sin(uPitch),c=cos(uPitch);
  vec3 d=normalize(vec3(f.x,s+f.y*c,-c+f.y*s));
  vec3 R=mix(uRA,uRB,uT);vec2 uv=(f-R.xy)/(2.*R.z)+.5;uv.y=1.-uv.y;
  vec3 S=vec3(0.);float T=1.;bool in_=all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)));
  if(in_){
    vec2 fl=vec2(0.);
    if(uFlowK>0.){vec2 g=uTile.xy+(clamp(uv,vec2(.004),vec2(.996)))*uTile.zw;fl=(texture(uFlow,g).rg*255.-128.)/127.*.08*uFlowK;}
    vec2 ua=uv-fl*uT,ub=uv+fl*(1.-uT);
    vec3 a=texture(uSA,ua).rgb,b=texture(uSB,ub).rgb;S=mix(a*a,b*b,uT)*4.*uGain;
    float ta=texture(uTA,ua).g,tb=texture(uTB,ub).g;T=mix(ta*ta,tb*tb,uT)*1.3;
  }
  vec2 q0=uCam.xy-d.xy*(uCam.z/d.z);
  float dist=-uCam.z/d.z;float w=uPxW*dist;
  vec3 cv;
  // which pixels look through glass
  bool glass=false;
  if(in_){float z1=.63+2.75*uEx;float t=(z1+.03-uCam.z)/d.z;vec2 q=(uCam+d*t).xy;float hh=dot(q,q);
    vec3 a=uCam,b=d;float s1=R1-sqrt(R1*R1-1.16*1.16);glass=hh<1.16*1.16||cap(a,b,z1+.03+s1-R1,R1,1.16,1.,1.,1.5);
    if(!glass)glass=lensHit(uCam,d,.365+.55*uEx,1.08);}
  if(glass&&T>.02){
    float k1,k2,k3;vec2 g=page(uCam,d,1.520,k2),r=page(uCam,d,1.5165,k1),b=page(uCam,d,1.5240,k3);
    vec2 e=max(abs(dFdx(g)),abs(dFdy(g)));float pw=clamp(max(e.x,e.y),w*.4,w*5.);
    cv=vec3(ink(r,pw)*k1,ink(g,pw)*k2,ink(b,pw)*k3);
  }else cv=vec3(ink(q0,w));
  vec3 P=lin(PAGE);
  vec3 col=S+T*mix(P,vec3(.0095,.0095,.0105),cv*uInk);
  o=vec4(dither(srgb(tone(col)),gl_FragCoord.xy),1.);
}`;

export const pose = (p) => {
  const e = smoother(p), k = Math.sin(Math.PI * p) ** 2 * 0.62;
  return { pitch: (34 * (1 - e) * Math.PI) / 180, tx: -(1 - e), ty: 0.62 * (1 - e), k, D: mix(15.5, 11.9, e) };
};
const camera = (q) => [q.tx, q.ty - q.D * Math.sin(q.pitch), q.D * Math.cos(q.pitch)];
export function project(q, [x, y, z]) {
  const C = camera(q), s = Math.sin(q.pitch), c = Math.cos(q.pitch);
  const d = [x - C[0], y - C[1], z - C[2]], t = d[1] * s - d[2] * c;
  return [d[0] / t, (d[1] * c + d[2] * s) / t, t];
}

export class LensScene {
  constructor(canvas, meta) {
    this.canvas = canvas; this.meta = meta; this.gl = context(canvas);
    if (!this.gl) return;
    const gl = this.gl;
    this.pg = program(gl, FRAG); this.frames = new Map(); this.sweep = []; this.ready = false;
    gl.bindVertexArray(gl.createVertexArray());
    this.blank = texture(gl, null, { raw: { w: 1, h: 1, data: new Uint8Array(4) } });
    this.name = this.stmt = this.flow = this.blank;
    this.nameR = this.stmtR = [0, 0, 1, 1]; this.nameT = this.stmtT = [1, 1];
    this.state = { p: 0, sweep: 2, feed: 0, feedX: 0, stmtO: [0, 0], blurN: 0, blurS: 9, ink: 1, gain: 1, off: [0, 0] };
  }
  async loadRest(size) {
    const { gl } = this, up = (b) => queueUpload(() => { const t = texture(gl, b); b.close?.(); return t; });
    const [t, s] = await Promise.all([bitmap(`img/rest-t${size}.webp`), bitmap(`img/rest-s2${size}.webp`)]);
    this.restT = await up(t); this.sweep[2] = await up(s); this.ready = true;
  }
  async loadSweep(size) {
    const { gl } = this;
    await Promise.all([1, 3, 0, 4].map(async (i) => { const b = await bitmap(`img/rest-s${i}${size}.webp`); this.sweep[i] = await queueUpload(() => texture(gl, b)); }));
  }
  async loadFlow() { const b = await bitmap('img/loupe-flow.png'); this.flow = await queueUpload(() => texture(this.gl, b)); }
  async loadFrame(i) {
    const n = this.meta.size, u = `img/loupe-${String(i).padStart(2, '0')}.webp`;
    const r = await fetch(u); const b = await r.blob(); const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    const [s, t] = await Promise.all([createImageBitmap(b, 0, 0, n, n, o), createImageBitmap(b, 0, n, n, n, o)]);
    this.frames.set(i, await queueUpload(() => ({ s: texture(this.gl, s), t: texture(this.gl, t) })));
  }
  async loadEnd() {
    const [s, t] = await Promise.all([bitmap('img/end-s.webp'), bitmap('img/end-t.webp')]);
    this.end = await queueUpload(() => ({ s: texture(this.gl, s), t: texture(this.gl, t) }));
  }
  /** lines: [{text,size,x,y}] in page units (baseline). rect: [x,y,w,h]. */
  text(which, lines, rect, ppu, font, spacing = -0.035, align = 'left') {
    const gl = this.gl, max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    ppu = Math.min(ppu, max / rect[2], max / rect[3]);
    const c = document.createElement('canvas'); c.width = Math.round(rect[2] * ppu); c.height = Math.round(rect[3] * ppu);
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = align;
    for (const l of lines) {
      g.font = `${l.weight || 560} ${l.size * ppu}px ${font}`; g.letterSpacing = `${l.size * ppu * spacing}px`;
      g.fillText(l.text, (l.x - rect[0]) * ppu, (rect[1] + rect[3] - l.y) * ppu);
    }
    if (this[which] !== this.blank) gl.deleteTexture(this[which]);
    this[which] = texture(gl, c, { red: true, mip: true }); this[which + 'R'] = rect; this[which + 'T'] = [c.width, c.height];
  }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); }
  nearest(i) { // closest frame that has arrived
    if (this.frames.has(i)) return i;
    for (let d = 1; d < 40; d++) { if (this.frames.has(i - d)) return i - d; if (this.frames.has(i + d)) return i + d; }
    return -1;
  }
  draw(view) {
    const { gl, pg, state: s, meta } = this, u = pg.u;
    if (!this.ready) return;
    const F = meta.frames, N = F.length - 1; let a, b, t, SA, SB, TA, TB, fk = 0, tile = [0, 0, 1, 1];
    const x = clamp(s.p) * N;
    if (x < 1e-3 || this.frames.size === 0) {
      let k = clamp(s.sweep, 0, 4), i = Math.min(3, Math.floor(k)); t = k - i;
      SA = this.sweep[i] || this.sweep[2]; SB = this.sweep[i + 1] || this.sweep[2]; TA = TB = this.restT; a = b = F[0];
      if (this.sweep[i] && this.sweep[i + 1]) { fk = 1; tile = meta.sweepTiles[i]; }
    } else {
      let i = Math.min(N - 1, Math.floor(x)); t = x - i; const A = i === 0 ? 0 : this.nearest(i), B = i + 1 === N && this.end ? N : this.nearest(i + 1);
      const get = (j) => (j === 0 ? { s: this.sweep[2], t: this.restT } : j === N && this.end ? this.end : this.frames.get(j));
      const fa = get(A), fb = get(B); SA = fa.s; TA = fa.t; SB = fb.s; TB = fb.t; a = F[A]; b = F[B];
      if (A === i && B === i + 1) { fk = 1; tile = meta.tiles[i]; } else if (A === B) t = 0;
    }
    const q = pose(clamp(s.p)), C = camera(q);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.useProgram(pg.p);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height); gl.uniform1f(u.uDpr, this.dpr); gl.uniform1f(u.uK, view.K);
    gl.uniform2f(u.uC, view.cx + s.off[0], view.cy + s.off[1]); gl.uniform2f(u.uF0, view.f0[0], view.f0[1]);
    gl.uniform3f(u.uCam, ...C); gl.uniform1f(u.uPitch, q.pitch); gl.uniform1f(u.uEx, q.k);
    gl.uniform3f(u.uRA, a.cx, a.cy, a.h); gl.uniform3f(u.uRB, b.cx, b.cy, b.h); gl.uniform1f(u.uT, t); gl.uniform1f(u.uFlowK, fk); gl.uniform4f(u.uTile, ...tile);
    gl.uniform4f(u.uNameR, ...this.nameR); gl.uniform4f(u.uStmtR, ...this.stmtR); gl.uniform2f(u.uNameT, ...this.nameT); gl.uniform2f(u.uStmtT, ...this.stmtT);
    gl.uniform2f(u.uFeed, s.feedX, s.feed); gl.uniform2f(u.uStmtO, ...s.stmtO); gl.uniform1f(u.uBlurN, s.blurN); gl.uniform1f(u.uBlurS, s.blurS); gl.uniform1f(u.uInk, s.ink); gl.uniform1f(u.uGain, s.gain);
    gl.uniform1f(u.uPxW, 1 / (view.K * this.dpr));
    [[u.uSA, SA], [u.uSB, SB], [u.uTA, TA], [u.uTB, TB], [u.uFlow, this.flow], [u.uName, this.name], [u.uStmt, this.stmt]].forEach(([l, tex], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(l, i); });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
