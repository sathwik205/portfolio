// Plays a path-traced sequence from scroll. In-between positions are warped along the
// measured motion of the two neighbouring frames, so movement is continuous.
import { COLOR, context, program, texture, bitmap, queueUpload, clamp } from './gl.js';
const FRAG = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 uRes;uniform float uDpr,uT,uFlowK,uHi;uniform vec4 uRect,uTile;uniform sampler2D uA,uB,uFlow,uH;
${COLOR}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;vec2 uv=(px-uRect.xy)/uRect.zw;vec3 c=PAGE;
  if(uv.x>0.&&uv.y>0.&&uv.x<1.&&uv.y<1.){
    vec2 fl=vec2(0.);if(uFlowK>0.)fl=(texture(uFlow,uTile.xy+clamp(uv,vec2(.006),vec2(.994))*uTile.zw).rg*255.-128.)/127.*.08*uFlowK;
    vec3 a=texture(uA,uv-fl*uT).rgb,b=texture(uB,uv+fl*(1.-uT)).rgb;c=mix(a,b,uT);
    if(uHi>0.)c=mix(c,texture(uH,uv).rgb,uHi);
    vec2 e=min(uv,1.-uv)/vec2(.05,.07);float f=clamp(min(e.x,e.y),0.,1.);c=mix(PAGE,c,f*f*(3.-2.*f));
  }
  o=vec4(dither(c,gl_FragCoord.xy),1.);
}`;
export class SeqScene {
  constructor(canvas, meta) {
    this.canvas = canvas; this.meta = meta; this.gl = context(canvas); if (!this.gl) return;
    this.pg = program(this.gl, FRAG); this.gl.bindVertexArray(this.gl.createVertexArray());
    this.frames = new Array(meta.n); this.flow = null; this.hi = {}; this.pos = 0;
  }
  // coarse to fine, so any scroll position has a nearby frame early
  order() { const n = this.meta.n, out = [0, n - 1], seen = new Set(out); for (const st of [8, 4, 2, 1]) for (let i = 0; i < n; i += st) if (!seen.has(i)) { seen.add(i); out.push(i); } return out; }
  async load(parallel = 4) {
    if (this.loading) return; this.loading = true; const { gl, meta } = this, list = this.order();
    bitmap(meta.dir + 'flow.png').then((b) => queueUpload(() => (this.flow = texture(gl, b))));
    const work = async () => { while (list.length) { const i = list.shift(); try { const b = await bitmap(`${meta.dir}${String(i).padStart(2, '0')}.webp`); await queueUpload(() => { this.frames[i] = texture(gl, b); b.close?.(); this.dirty = true; }); } catch { /* the nearest frame stands in */ } } };
    await Promise.all(Array.from({ length: parallel }, work));
    for (const i of meta.hi || []) { try { const b = await bitmap(`${meta.dir}hi${i}.webp`); await queueUpload(() => { this.hi[i] = texture(gl, b, { mip: true }); this.dirty = true; }); } catch { /* optional */ } }
  }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); this.dirty = true; }
  near(i) { if (this.frames[i]) return i; for (let d = 1; d < this.meta.n; d++) { if (this.frames[i - d]) return i - d; if (this.frames[i + d]) return i + d; } return -1; }
  draw(p, rect) {
    const { gl, pg, meta } = this, u = pg.u, N = meta.n - 1, x = clamp(p) * N; let i = Math.min(N - 1, Math.floor(x)), t = x - i;
    const A = this.near(i), B = this.near(i + 1); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (A < 0) { gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const exact = A === i && B === i + 1 && this.flow; if (A === B) t = 0;
    let H = null, hk = 0; for (const j of meta.hi || []) { const k = 1 - Math.min(1, Math.abs(x - j) / 0.35); if (this.hi[j] && k > hk) { hk = k; H = this.hi[j]; } }
    gl.useProgram(pg.p); gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height); gl.uniform1f(u.uDpr, this.dpr); gl.uniform4f(u.uRect, ...rect);
    gl.uniform1f(u.uT, t); gl.uniform1f(u.uFlowK, exact ? 1 : 0); gl.uniform4f(u.uTile, ...meta.tiles[i]); gl.uniform1f(u.uHi, hk * hk * (3 - 2 * hk));
    [[u.uA, this.frames[A]], [u.uB, this.frames[B]], [u.uFlow, this.flow || this.frames[A]], [u.uH, H || this.frames[A]]].forEach(([l, tex], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(l, k); });
    gl.drawArrays(gl.TRIANGLES, 0, 3); this.dirty = false;
  }
}
