/* A small WebGL2 layer: programs, textures, targets. */
window.GLX = function (canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!gl) return null;
  const half = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const maxAniso = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  function program(vs, fs) {
    const p = gl.createProgram();
    const a = shader(gl.VERTEX_SHADER, vs);
    const b = shader(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a);
    gl.attachShader(p, b);
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    let ready = false;
    const u = {};
    const units = {};
    return {
      check() {
        if (ready) return true;
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(b) || gl.getShaderInfoLog(a) || gl.getProgramInfoLog(p));
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        let unit = 0;
        gl.useProgram(p);
        for (let i = 0; i < n; i++) {
          const f = gl.getActiveUniform(p, i);
          const at = gl.getUniformLocation(p, f.name);
          u[f.name] = { at, type: f.type };
          if (f.type === gl.SAMPLER_2D) {
            units[f.name] = unit;
            gl.uniform1i(at, unit++);
          }
        }
        ready = true;
        return true;
      },
      use(values, target) {
        this.check();
        gl.useProgram(p);
        for (const k in u) {
          const v = values[k];
          if (v === undefined || v === null) continue;
          const { at, type } = u[k];
          if (type === gl.SAMPLER_2D) {
            gl.activeTexture(gl.TEXTURE0 + units[k]);
            gl.bindTexture(gl.TEXTURE_2D, v.tex);
          } else if (type === gl.FLOAT) gl.uniform1f(at, v);
          else if (type === gl.INT) gl.uniform1i(at, v);
          else if (type === gl.FLOAT_VEC2) gl.uniform2f(at, v[0], v[1]);
          else if (type === gl.FLOAT_VEC3) gl.uniform3f(at, v[0], v[1], v[2]);
          else if (type === gl.FLOAT_VEC4) gl.uniform4f(at, v[0], v[1], v[2], v[3]);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
        gl.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }
  const held = new Map(); // texture -> bytes, so memory can be counted and given back
  async function texture(url, { mips = true, repeat = false, rgb = false, near = false } = {}) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + " " + r.status);
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (rgb) gl.texImage2D(gl.TEXTURE_2D, 0, rgb === 4 ? gl.RGBA8 : gl.RGB8, rgb === 4 ? gl.RGBA : gl.RGB, gl.UNSIGNED_BYTE, bmp);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bmp);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (repeat && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    const out = { tex, w: bmp.width, h: bmp.height };
    held.set(tex, bmp.width * bmp.height * (rgb ? 4 : 1) * (mips ? 4 / 3 : 1));
    bmp.close();
    return out;
  }
  // plain numbers, four to a texel
  function numbers(list, w, h) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, list);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    held.set(tex, w * h * 16);
    return { tex, w, h };
  }
  const free = (t) => { if (t && held.delete(t.tex)) gl.deleteTexture(t.tex); };
  const bytes = () => [...held.values()].reduce((a, b) => a + b, 0);
  function target() {
    const tex = gl.createTexture();
    const fb = gl.createFramebuffer();
    const t = { tex, fb, w: 0, h: 0 };
    t.size = (w, h) => {
      if (t.w === w && t.h === h) return;
      t.w = w;
      t.h = h;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    };
    return t;
  }
  return { gl, program, texture, numbers, target, free, bytes, half: !!half };
};
