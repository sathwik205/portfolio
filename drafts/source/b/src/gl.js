// Small WebGL2 helpers shared by every scene.
export const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
export const COLOR = `
const vec3 PAGE=vec3(232.,232.,230.)/255.;
vec3 lin(vec3 v){return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v));}
vec3 srgb(vec3 x){x=clamp(x,0.,1.);return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));}
vec3 tone(vec3 x){const float k=.80;return mix(x,k+(1.-k)*(1.-exp(-(max(x,k)-k)/(1.-k))),step(k,x));}
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 dither(vec3 c,vec2 p){float n=hash(p)+hash(p+17.3)-1.;return c+n*.55/255.;}
`;
export function context(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (gl) gl.clearColor(232 / 255, 232 / 255, 230 / 255, 1);
  return gl;
}
export function program(gl, frag, vert = VERT) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i);
    const name = a.name.replace('[0]', '');
    u[name] = gl.getUniformLocation(p, a.name);
  }
  return { p, u };
}
export function texture(gl, source, { mip = false, red = false, nearest = false, raw = null } = {}) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const [i, f] = red ? [gl.R8, gl.RED] : [gl.RGBA8, gl.RGBA];
  if (raw) gl.texImage2D(gl.TEXTURE_2D, 0, i, raw.w, raw.h, 0, f, gl.UNSIGNED_BYTE, raw.data);
  else gl.texImage2D(gl.TEXTURE_2D, 0, i, f, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
const opts = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
export async function bitmap(url, crop) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  const b = await r.blob();
  return crop ? createImageBitmap(b, ...crop, opts) : createImageBitmap(b, opts);
}
// one upload per animation frame, so decoding never causes a long frame
const uploads = [];
export function queueUpload(fn) { return new Promise((res) => uploads.push(() => res(fn()))); }
export function pumpUploads(ms = 5) {
  const t = performance.now();
  while (uploads.length && performance.now() - t < ms) uploads.shift()();
}
export const damp = (v, target, k, dt) => v + (target - v) * (1 - Math.exp(-k * dt));
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smoother = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
