/* One light moves through the whole page. Everything on screen is drawn from here, in one loop. */
(function () {
  "use strict";
  const doc = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const flags = new URLSearchParams(location.search);
  if (still) doc.classList.add("still");
  if (flags.has("bare")) doc.classList.add("bare");

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const vmix = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

  // smooth path through timed poses: every pose is a flat list of numbers
  function path(keys) {
    const n = keys.length;
    const tan = keys.map((k, i) => {
      const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)];
      return k[1].map((_, j) => (i === 0 || i === n - 1 ? 0 : (b[1][j] - a[1][j]) / (b[0] - a[0])));
    });
    return (t) => {
      if (t <= keys[0][0]) return keys[0][1];
      if (t >= keys[n - 1][0]) return keys[n - 1][1];
      let i = 0;
      while (t > keys[i + 1][0]) i++;
      const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
      return a.map((v, j) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * tan[i][j] + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * h * tan[i + 1][j]);
    };
  }

  /* ---------- words that the light passes over ---------- */
  const speech = $("#speech");
  const words = speech.textContent.trim().split(/\s+/).map((w, i, all) => {
    const s = document.createElement("span");
    s.textContent = w;
    if (i === 0) speech.textContent = "";
    speech.append(s, i < all.length - 1 ? " " : "");
    return { el: s, x: 0, o: -1 };
  });

  /* ---------- page measurements, only on resize ---------- */
  const canvas = $("#film");
  const view = { w: 1, h: 1, asp: 1, dpr: 1, vh: 1, tall: false, small: false };
  const parts = $$("[data-scene]").map((el) => ({
    el, id: el.dataset.scene, top: 0, len: 1, local: -9,
    beats: $$("[data-beat]", el).map((b) => { const [a, z] = b.dataset.beat.split(",").map(Number); return { el: b, a, z, state: "" }; }),
  }));
  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  let quality = 1;
  function measure() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    view.w = w; view.h = h; view.asp = w / h; view.vh = window.innerHeight;
    view.tall = view.asp < 1.1; view.small = Math.min(w, h) < 700;
    view.dpr = Math.min(window.devicePixelRatio || 1, view.small ? 1.5 : 1.75);
    const pw = Math.round(w * view.dpr * quality), ph = Math.round(h * view.dpr * quality);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const y = window.scrollY;
    for (const p of parts) {
      const r = p.el.getBoundingClientRect();
      p.top = r.top + y; p.len = r.height / view.vh;
    }
    for (const q of words) { const r = q.el.getBoundingClientRect(); q.x = ((r.left + r.width / 2) / w * 2 - 1) * view.asp; }
  }

  /* ---------- the light: pointer, or a slow sweep on touch ---------- */
  const aim = { x: 0, y: 0 }, lamp = { x: 0, y: 0 };
  const touch = matchMedia("(hover: none)").matches;
  if (!still && !touch) {
    addEventListener("pointermove", (e) => { aim.x = (e.clientX / view.w) * 2 - 1; aim.y = 1 - (e.clientY / view.h) * 2; }, { passive: true });
    doc.addEventListener("pointerleave", () => { aim.x = 0; aim.y = 0; });
  }

  /* ---------- drawing ---------- */
  const X = window.GLX && !flags.has("nogl") ? window.GLX(canvas) : null;
  if (!X) { still = true; doc.classList.add("no-gl", "still"); }
  const base = { uTime: 0, uSeed: 0, uGain: 1, uRes: [1, 1] };
  const scenes = {};
  let vol, P;
  const cache = {};
  const T = (name, opt = {}) => (cache[name] = cache[name] || X.texture("tex/" + name, opt));
  const big = (name) => (view.small ? name + "-s.webp" : name + ".webp");

  async function room(kind) {
    const k = window.ROOMS[kind];
    const [tMask, tBloom, tDiff, tGloss, tSunI, tWall, tFloor, tRough, tPerson, tNoise] = await Promise.all([
      T(kind + "-m.webp", { mips: false }), T(kind + "-b.webp", { mips: false }), T(kind + "-d.webp", { mips: false }), T(kind + "-g.webp", { mips: false }), T(kind + "-s.webp", { mips: false }),
      T(big("wall"), { repeat: true }), T(big("floor"), { repeat: true }), T(big("rough"), { repeat: true }), T("person.webp", { mips: false }), T("noise.webp", { repeat: true }),
    ]);
    return { k, u: { tMask, tBloom, tDiff, tGloss, tSunI, tWall, tFloor, tRough, tPerson, tNoise, tVol: vol, uBox: k.box, uBBox: k.bbox, uBMax: k.bmax, uT: k.T, uRef: k.pos, uRTan: k.tan, uRShift: k.shift, uGTop: k.gtop, uSMax: k.smax, uN: k.n, uGrid: k.grid, uTile: k.tile, uR: 0.7, uPhase: 0.58, uNoisy: 1, uVig: 0.42, uDirect: 6, uOpen: 0, uWhite: 0, uBloom: 0.05, uManW: 1 } };
  }
  function drawRoom(r, o) {
    const u = Object.assign({}, base, r.u, o);
    u.uSteps = view.small ? 18 : 28;
    u.uL = [mix(r.k.lx[0], r.k.lx[1], u.uLu), o.ly, r.k.lz];
    const div = view.small ? 2.4 : 2.2;
    vol.size(Math.max(8, Math.round(canvas.width / div)), Math.max(8, Math.round(canvas.height / div)));
    u.uVolPx = [1.4 / vol.w, 1.4 / vol.h];
    gl.disable(gl.BLEND);
    P.volume.use(Object.assign({}, u, { uGain: 1 }), vol);
    gl.enable(gl.BLEND);
    P.wall.use(u);
  }
  const gl = X && X.gl;

  // horizontal field that keeps the whole name in frame, and never looks past the baked picture
  const field = (k) => (view.tall ? Math.min(k.tan[0], k.tan[1] * 0.985 * view.asp) : Math.min(k.tan[0], k.tan[1] * view.asp));

  const film = {
    opening: {
      load: () => room(view.tall ? "tall" : "wide"),
      draw(r, t, gain, now) {
        const e = step(0, 1.25, t), k = r.k, tall = view.tall;
        const i = still ? 1 : ease((now - born) / 2.3), g = still ? 1 : step(0, 1500, (now - born) * 1000);
        const cam = tall ? [mix(k.pos[0], 0.4, e), mix(k.pos[1], 2.6, e), mix(k.pos[2], 17, e)] : [mix(k.pos[0], 7.6, e), mix(k.pos[1], 2.3, e), mix(k.pos[2], 15.5, e)];
        const tx = field(k);
        drawRoom(r, {
          uGain: gain * g, uCam: cam, uTan: [tx, tx / view.asp],
          uShift: [mix(k.shift[0], tall ? 0.02 : 0.12, e), mix(k.shift[1] + (tall ? -0.02 : 0), tall ? 0.30 : 0.16, e)],
          uLu: mix(-0.3, tall ? 0.5 : 0.44, i) + lamp.x * (tall ? 0.2 : 0.24) + e * 0.16,
          ly: (tall ? 21 : 17.2) + lamp.y * 2.6 - e * (tall ? 7 : 4.2) - lamp.x * lamp.x * 1.2,
          uSun: 4.1 * i, uSky: 0.42 * i, uBounce: 2.8, uFog: 0.0092 - 0.0022 * e, uShade: tall ? [0, -1, 0.85 * (1 - e)] : [-0.42, -0.86, 0.85 * (1 - e)],
          uMan: tall ? [1.55, 0, 1, 1] : [11.62, 0, 1, 1],
        });
      },
    },

    face: {
      load: async () => { const [tFace, tMatte, tWall, tNoise] = await Promise.all([T("face.webp"), T("face-m.webp"), T(big("wall"), { repeat: true }), T("noise.webp", { repeat: true })]); return { tFace, tMatte, tWall, tNoise }; },
      draw(r, t, gain) {
        const a = view.asp, fx = view.tall ? 0.02 : Math.min(0.56 * a, a - 0.62), run = step(-0.55, 0.42, t), off = step(0.72, 1.5, t);
        const x = mix(-a * 1.1, fx + 0.02, run) + off * a * 0.55 + lamp.x * 0.16 * run;
        beam = still ? 9 : view.tall ? mix(-a * 1.2, a * 1.6, run) : x;
        P.face.use(Object.assign({}, base, r, {
          uGain: gain, uAsp: a, uFit: view.tall ? [0.02, 0.29 + t * 0.03, 1.26, 0.45] : [fx, -0.10 + t * 0.03, 2.0 - t * 0.05, 0.6],
          uBand: [x, 0.42 + lamp.y * 0.12, view.tall ? 0.24 : 0.27, 0.17], uSun: 1.25, uSky: 0.42,
        }));
      },
    },

    leaf: {
      load: async () => { const [tVein, tRelief, tMarks, tRing] = await Promise.all([T(big("leaf-v")), T("leaf-h.webp"), T("leaf-m.webp", { rgb: true }), T("leaf-r.webp")]); return { tVein, tRelief, tMarks, tRing, uTexel: 1 / tVein.w }; },
      // eye x y z, aim x y, up x y, lamp x y z, focus, aperture, field
      wide: path([
        [-0.6, [0.44, -0.22, 1.02, 0.47, -0.035, 0.30, 1, 0.12, -0.02, -0.12, 1.03, 0.002, 0.36]],
        [0.12, [0.47, -0.18, 0.93, 0.475, -0.03, 0.26, 1, 0.50, 0.03, -0.15, 0.95, 0.002, 0.36]],
        [0.72, [0.155, -0.035, 0.13, 0.325, 0.012, 1, 0.12, 0.33, 0.02, -0.085, 0.20, 0.0085, 0.40]],
        [1.22, [0.42, -0.018, 0.13, 0.58, 0.016, 1, 0.06, 0.58, 0.015, -0.08, 0.20, 0.0085, 0.40]],
        [1.60, [0.575, 0.070, 0.160, 0.665, 0.106, 1, 0.26, 0.690, 0.062, -0.055, 0.180, 0.0055, 0.40]],
        [2.7, [0.595, 0.082, 0.146, 0.668, 0.112, 1, 0.34, 0.700, 0.070, -0.055, 0.165, 0.0055, 0.40]],
      ]),
      tall: path([
        [-0.6, [0.40, -0.10, 1.02, 0.42, 0.0, 1, 0.22, 0.12, -0.02, -0.12, 1.03, 0.002, 0.60]],
        [0.12, [0.40, -0.08, 0.96, 0.41, 0.0, 1, 0.20, 0.52, 0.03, -0.15, 0.97, 0.002, 0.60]],
        [0.72, [0.155, -0.02, 0.13, 0.315, 0.006, 1, 0.10, 0.35, 0.01, -0.085, 0.20, 0.0085, 0.52]],
        [1.22, [0.42, -0.01, 0.13, 0.56, 0.010, 1, 0.06, 0.60, 0.015, -0.08, 0.20, 0.0085, 0.52]],
        [1.62, [0.585, 0.045, 0.155, 0.632, 0.066, 1, 0.20, 0.69, 0.055, -0.055, 0.170, 0.006, 0.52]],
        [2.7, [0.600, 0.050, 0.142, 0.636, 0.068, 1, 0.24, 0.70, 0.066, -0.055, 0.155, 0.006, 0.52]],
      ]),
      draw(r, t, gain) {
        const k = (view.tall ? this.tall : this.wide)(t), s = clamp(k[2] * 0.55, 0.05, 0.4);
        P.leaf.use(Object.assign({}, base, r, {
          uGain: gain, uEye: [k[0], k[1], k[2]], uAim: [k[3], k[4], 0], uUp: [k[5], k[6]],
          uLamp: [k[7] + (view.tall ? lamp.y * s * 0.5 : lamp.x * (k[5] > 0.9 ? 0 : s)) + (k[5] > 0.9 ? lamp.y * s * 0.45 : 0), k[8] + (k[5] > 0.9 || view.tall ? -lamp.x * s * 0.7 : lamp.y * s * 0.4), k[9]],
          uFocus: k[10], uAp: k[11], uTan: [k[12] * view.asp, k[12]], uSun: still ? 1.5 : 2.6, uSky: 0.75, uBend: 0.5,
          uShade: still ? [-0.9, 0.5, 0.96] : view.tall ? [0, -1, 0.80 * step(0.3, 0.7, t)] : t < 1.25 ? [0.75, -0.62, 0.72 * step(0.35, 0.65, t) * (1 - step(1.08, 1.25, t))] : [-0.72, -0.66, 0.86 * step(1.25, 1.5, t)],
        }));
      },
    },

    air: {
      load: async () => { const kind = view.tall ? "airT" : "air"; const [tDiff, tWall, tFloor, tPerson, tNoise] = await Promise.all([T(kind + "-d.webp", { mips: false }), T(big("wall"), { repeat: true }), T(big("floor"), { repeat: true }), T("person.webp", { mips: false }), T("noise.webp", { repeat: true })]); return { k: window.ROOMS[kind], u: { tDiff, tWall, tFloor, tPerson, tNoise } }; },
      fog: 0.3, smog: 1, seen: -1,
      draw(r, t, gain, now, dt) {
        const k = r.k, lv = still ? 3 : t < 0.06 ? 0 : t < 0.28 ? 1 : t < 0.50 ? 2 : 3;
        const F = [0.24, 0.088, 0.03, 0.0065][lv], S = [1, 0.6, 0.25, 0][lv], q = still || t < -0.55 ? 1 : 1 - Math.exp(-1.7 * dt);
        this.fog = Math.exp(mix(Math.log(this.fog), Math.log(F), q)); this.smog = mix(this.smog, S, q);
        if (lv !== this.seen) { this.seen = lv; $$("#levels span").forEach((s, i) => s.classList.toggle("on", i === lv)); }
        const tx = field(k), a = [0.5 + lamp.x * 0.07, -1, 0.1 + lamp.y * 0.05];
        P.air.use(Object.assign({}, base, r.u, {
          uGain: gain, uCam: [k.pos[0] + lamp.x * 0.25, k.pos[1], k.pos[2] - t * 0.9], uRef: k.pos, uRoom: k.room, uDir: a, uTan: [tx, tx / view.asp], uShift: k.shift, uRTan: k.tan, uRShift: k.shift,
          uHole: k.hole, uDMax: k.max, uFog: this.fog, uSmog: this.smog, uSun: 4.6, uSky: 5.2, uMan: k.man, uSteps: view.small ? 10 : 14,
        }));
      },
    },

    stones: {
      load: async () => {
        const [tStones, tSoft, tWall, tFloor] = await Promise.all([T("stones.png", { rgb: true, mips: false, near: true }), X.texture("tex/stones.png", { rgb: true }), T(big("wall"), { repeat: true }), T(big("floor"), { repeat: true })]);
        return { tStones, tSoft, tWall, tFloor };
      },
      // eye, aim, light direction, sun, sky
      wide: path([
        [-0.6, [0, 70, 3, 0, 0, 1, -0.5, 2.6, -0.4, 0.75, 1.0]],
        [0.02, [-2, 62, 14, -2, 0, 0, -0.8, 1.5, -0.4, 1.1, 0.75]],
        [0.55, [-13, 49, 47, -10.5, 0, -2, -1, 0.46, -0.42, 2.1, 0.42]],
        [1.7, [-14.5, 46, 53, -10.5, 0, -2.5, -1, 0.36, -0.50, 2.3, 0.40]],
      ]),
      tall: path([
        [-0.6, [-3, 96, 0, -1, 0, 0, -0.5, 2.6, -0.4, 0.75, 1.0]],
        [0.02, [-20, 92, 0, -4, 0, 0, -0.5, 1.5, -0.8, 1.1, 0.75]],
        [0.55, [-52, 78, 0, -13, 0, 0, -0.30, 0.46, -1, 1.9, 0.42]],
        [1.7, [-56, 74, 0, -13, 0, 0, -0.36, 0.38, -1, 2.1, 0.40]],
      ]),
      draw(r, t, gain) {
        const k = (view.tall ? this.tall : this.wide)(t), l = [k[6] + lamp.x * 0.30, k[7] + lamp.y * 0.05, k[8] - lamp.y * 0.22], n = Math.hypot(...l), ty = view.tall ? 0.40 : view.asp < 1.5 ? 0.36 * 1.5 / view.asp : 0.36;
        P.stones.use(Object.assign({}, base, r, {
          uGain: gain, uEye: [k[0], k[1], k[2]], uAim: [k[3], k[4], k[5]], uUp3: view.tall ? [1, 0, 0] : [0, 0, -1], uTan: [ty * view.asp, ty], uShift: [0, view.tall ? 0 : 0.10 * clamp(1.6 - view.asp) * step(0.3, 0.6, t)],
          uLight: l.map((v) => v / n), uSun: k[9], uSky: k[10], uFront: step(0.2, 0.86, t) * 1.06, uH: 5.2, uSoft: 0.05,
          uShade: view.tall ? [0, -1, 0.9] : [mix(-0.62, -0.8, step(0.3, 0.6, t)), mix(-0.78, 0.6, step(0.3, 0.6, t)), mix(0.93, 0.7, step(0.3, 0.6, t))],
        }));
      },
    },

    heart: {
      load: () => room(view.tall ? "heartT" : "heart"),
      draw(r, t, gain) {
        const k = r.k, tx = field(k), e = step(-0.6, 1.1, t), open = step(0.66, 1.24, t), white = step(0.70, 1.18, t), tall = view.tall;
        drawRoom(r, {
          uGain: gain, uCam: [mix(k.pos[0] - 1.5, k.pos[0] + 1.2, e), k.pos[1], mix(k.pos[2], k.pos[2] - 4, e)], uTan: [tx, tx / view.asp], uShift: k.shift,
          uLu: mix(0.12, 0.70, step(-0.5, 0.75, t)) + lamp.x * 0.14, ly: 15.5 + lamp.y * 2.4, uSun: 6.2 + open * 8, uSky: 0.55 + open * 2, uBounce: 4 + open * 6, uFog: 0.0115, uBloom: 0.10 + open * 0.8,
          uMan: [0, 0, 0, 0], uOpen: Math.pow(open, 2.6), uWhite: white * 7, uVig: 0.3, uShade: [-0.8, 0.5, 0.55],
        });
      },
    },

    white: {
      load: async () => ({ tPerson: await T("person.webp", { mips: false }) }),
      draw(r, t, gain) {
        const tall = view.tall, ty = 0.44;
        P.white.use(Object.assign({}, base, r, { uGain: gain, uCam: [0, 2.7, 19 - step(-0.6, 0, t) * 2.5], uTan: [ty * view.asp, ty], uShift: [0, tall ? -0.20 : -0.12], uL: [-13 + lamp.x * 6, 15 + lamp.y * 3, -20], uMan: tall ? [1.1, 0, 0, 1] : [Math.min(6.6, 4.5 * view.asp), 0, 0, 1] }));
      },
    },
  };

  // how strongly each part is lit at a given scroll position
  function weight(p) {
    const end = p.len - 1, t = p.local;
    if (p.id === "white") return step(-0.61, -0.30, t);
    const a = p.id === "opening" ? 1 : step(-0.62, -0.14, t);
    const z = p.id === "heart" ? 1 - step(end + 0.39, end + 0.70, t) : 1 - step(end + 0.28, end + 0.80, t);
    return a * z;
  }
  const rest = { opening: 0, face: 0.45, leaf: 1.8, air: 0.9, stones: 1.1, heart: 0.2, white: 0 };

  const ready = {};
  let mode = "";
  async function load(id) {
    const tag = id + (view.tall ? "T" : "") + (view.small ? "s" : "");
    if (ready[id] && ready[id].tag === tag) return;
    const data = await film[id].load();
    ready[id] = { tag, data };
  }
  let born = 0, beam = 9;
  async function loadAll() {
    const now = view.tall + "-" + view.small;
    if (mode === now) return;
    mode = now;
    const y = window.scrollY / view.vh;
    const order = parts.map((p) => p).sort((a, b) => Math.abs(a.top / view.vh - y) - Math.abs(b.top / view.vh - y));
    for (const p of order) {
      if (mode !== now) return;
      try { await load(p.id); } catch (e) { console.error(e); continue; }
      if (!born) { born = performance.now() / 1000 + 0.05; doc.classList.add("lit"); }
      if (p.id !== order[0].id) { // compile and upload before it is needed
        await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 60)));
        warm.push(p.id);
      }
    }
  }
  const warm = [];

  /* ---------- one loop ---------- */
  let lenis = null, last = 0, slow = 0, seen = 0, dirty = true, frame = 0;
  function paint(now, dt) {
    const y = window.scrollY;
    gl && gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (gl) { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.028, 0.026, 0.024, 1); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    base.uTime = now; base.uSeed = still ? 0.37 : (frame++ % 61) * 0.137 + 0.11; base.uRes = [canvas.width, canvas.height];
    beam = 9;
    for (const p of parts) {
      p.local = (y - p.top) / view.vh;
      if (!still) for (const b of p.beats) {
        const s = p.local < b.a ? "" : p.local > b.z ? "past" : "on";
        if (s !== b.state) { b.state = s; b.el.classList.toggle("on", s === "on"); b.el.classList.toggle("past", s === "past"); }
      }
      const w = p.local > -0.63 && p.local < p.len ? weight(p) : 0;
      if (gl && w > 0.004 && ready[p.id]) film[p.id].draw(ready[p.id].data, still ? rest[p.id] : p.local, w, now, dt);
      else if (gl && warm[0] === p.id) { warm.shift(); film[p.id].draw(ready[p.id].data, 0.4, 0, now, dt); }
    }
    doc.classList.toggle("on-white", byId.heart.local > 0.845);
    doc.classList.toggle("moved", byId.opening.local > 0.42);
    if (beam < 9 && !still) for (const q of words) { const o = Math.round((0.56 + 0.44 * step(q.x - 0.35, q.x + 0.25, beam)) * 100) / 100; if (o !== q.o) { q.o = o; q.el.style.opacity = o; } }
  }
  function loop(ms) {
    const now = ms / 1000, dt = clamp(now - last, 0.001, 0.1);
    last = now;
    if (lenis) lenis.raf(ms);
    const sweep = touch ? 0.62 : 0.16, k = 1 - Math.exp(-2.6 * dt);
    lamp.x += (clamp(aim.x * 0.9 + Math.sin(now * 0.31) * sweep, -1, 1) - lamp.x) * k;
    lamp.y += (clamp(aim.y * 0.8 + Math.sin(now * 0.23 + 1) * sweep * 0.7, -1, 1) - lamp.y) * k;
    paint(now, dt);
    // if the machine cannot keep up, draw fewer pixels, never fewer frames
    if (!flags.has("hq") && born && now - born > 3 && !document.hidden) {
      slow += dt; seen++;
      if (seen === 45) { if (slow / seen > 0.0215 && quality > 0.5) { quality = Math.max(0.5, quality * 0.82); measure(); } slow = 0; seen = 0; }
    }
    requestAnimationFrame(loop);
  }

  /* ---------- start ---------- */
  function links(to) {
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const el = $(a.getAttribute("href"));
      if (!el) return;
      e.preventDefault();
      to(el);
      history.replaceState(null, "", a.getAttribute("href") === "#top" ? location.pathname + location.search : a.getAttribute("href"));
      el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true });
    }));
  }
  function start() {
    measure();
    if (!still && window.Lenis) {
      lenis = window.lenis = new window.Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.95, syncTouch: false });
      links((el) => lenis.scrollTo(el.id === "top" ? 0 : el, { duration: 1.8, easing: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2) }));
    } else links((el) => el.scrollIntoView());
    if (X) {
      vol = X.target();
      P = { volume: X.program(GLSL.VERT, GLSL.VOLUME), wall: X.program(GLSL.VERT, GLSL.WALL), face: X.program(GLSL.VERT, GLSL.FACE), leaf: X.program(GLSL.VERT, GLSL.LEAF), air: X.program(GLSL.VERT, GLSL.AIR), stones: X.program(GLSL.VERT, GLSL.STONES), white: X.program(GLSL.VERT, GLSL.WHITE) };
      canvas.addEventListener("webglcontextlost", () => { doc.classList.add("no-gl"); measure(); });
      loadAll().then(() => { dirty = true; doc.classList.add("ready"); if (still) paint(3, 0.016); });
    }
    let width = innerWidth, height = innerHeight, timer = 0;
    addEventListener("resize", () => {
      if (touch && innerWidth === width && Math.abs(innerHeight - height) < 140) return; // browser bars sliding away
      width = innerWidth; height = innerHeight;
      clearTimeout(timer);
      timer = setTimeout(() => { measure(); if (X) loadAll(); if (still) paint(3, 0.016); }, 60);
    });
    document.fonts && document.fonts.ready.then(measure);
    if (still) {
      let queued = false;
      const redraw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; paint(3, 0.016); }); };
      addEventListener("scroll", redraw, { passive: true });
      const wait = setInterval(() => { redraw(); if (doc.classList.contains("ready") || !X) clearInterval(wait); }, 250);
    } else requestAnimationFrame(loop);
  }
  if (document.readyState === "complete") start(); else addEventListener("DOMContentLoaded", start);
})();
