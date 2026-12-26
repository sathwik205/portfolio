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

  /* ---------- the screen and the light ---------- */
  const canvas = $("#film");
  const view = { w: 1, h: 1, asp: 1, dpr: 1, vh: 1, tall: false, small: false };
  let quality = 1;
  const aim = { x: 0, y: 0 }, lamp = { x: 0, y: 0 }; // where the visitor points, and where the light has got to
  const touch = matchMedia("(hover: none)").matches;
  if (!still && !touch) {
    addEventListener("pointermove", (e) => { aim.x = (e.clientX / view.w) * 2 - 1; aim.y = 1 - (e.clientY / view.h) * 2; }, { passive: true });
    doc.addEventListener("pointerleave", () => { aim.x = 0; aim.y = 0; });
  }

  /* ---------- drawing tools; all of this can be rebuilt if the browser drops the context ---------- */
  let X = null, gl = null, vol = null, P = null, cache = {}, ready = {}, mode = "", used = null;
  const base = { uTime: 0, uSeed: 0, uGain: 1, uRes: [1, 1] };
  function build() {
    X = window.GLX && !flags.has("nogl") ? window.GLX(canvas) : null;
    gl = X && X.gl; cache = {}; ready = {}; mode = "";
    if (!X) return false;
    vol = X.target();
    P = {};
    for (const [k, src] of Object.entries({ volume: "VOLUME", wall: "WALL", face: "FACE", leaf: "LEAF", air: "AIR", stones: "STONES", panel: "PANEL", white: "WHITE" })) P[k] = X.program(GLSL.VERT, GLSL[src]);
    return true;
  }
  const T = (name, opt = {}) => { const k = name + JSON.stringify(opt); if (used) used.add(k); return (cache[k] = cache[k] || X.texture("assets/scenes/" + name, opt)); };
  const big = (name) => (view.small ? name + "-s.webp" : name + ".webp");
  const flat = { mips: false }, tiled = { repeat: true };

  async function room(kind) {
    const k = window.ROOMS[kind];
    const [tMask, tBloom, tDiff, tGloss, tSunI, tWall, tFloor, tRough, tPerson, tNoise] = await Promise.all([
      T(kind + "-m.webp", flat), T(kind + "-b.webp", flat), T(kind + "-d.webp", flat), T(kind + "-g.webp", flat), T(kind + "-s.webp", flat),
      T(big("wall"), tiled), T(big("floor"), tiled), T(big("rough"), tiled), T("person.webp", flat), T("noise.webp", tiled),
    ]);
    // the outline itself, as line segments: the edges stay sharp at any size
    const edges = [], rows = [];
    for (const [round, ...loops] of k.poly) {
      const from = edges.length / 4; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const l of loops) for (let i = 0; i < l.length; i += 2) {
        const j = (i + 2) % l.length; edges.push(l[i], l[i + 1], l[j], l[j + 1]);
        x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); y0 = Math.min(y0, l[i + 1]); y1 = Math.max(y1, l[i + 1]);
      }
      rows.push(x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3, from, edges.length / 4 - from, round, 0);
    }
    const w = Math.max(edges.length, rows.length) / 4, list = new Float32Array(w * 8);
    list.set(edges, 0); list.set(rows, w * 4);
    const key = "poly-" + kind; if (used) used.add(key);
    const tPoly = await (cache[key] = cache[key] || Promise.resolve(X.numbers(list, w, 2)));
    return { k, u: { tMask, tBloom, tDiff, tGloss, tSunI, tWall, tFloor, tRough, tPerson, tNoise, tPoly, tVol: vol, uGroups: k.poly.length, uBox: k.box, uBBox: k.bbox, uBMax: k.bmax, uT: k.T, uRef: k.pos, uRTan: k.tan, uRShift: k.shift, uGTop: k.gtop, uSMax: k.smax, uN: k.n, uGrid: k.grid, uTile: k.tile, uR: 0.7, uPhase: 0.58, uVig: 0.42, uDirect: 6, uWhite: 0, uBloom: 0.05 } };
  }
  function drawRoom(r, o) {
    const u = Object.assign({}, base, r.u, o);
    u.uSteps = view.small ? 18 : 28; u.uTaps = view.small ? 2 : 4;
    u.uL = [mix(r.k.lx[0], r.k.lx[1], u.uLu), o.ly, r.k.lz];
    const div = view.small ? 2.4 : 2.2;
    vol.size(Math.max(8, Math.round(canvas.width / div)), Math.max(8, Math.round(canvas.height / div)));
    u.uVolPx = [1.4 / vol.w, 1.4 / vol.h];
    gl.disable(gl.BLEND);
    P.volume.use(Object.assign({}, u, { uGain: 1 }), vol);
    gl.enable(gl.BLEND);
    P.wall.use(u);
  }
  // horizontal field that keeps the whole name in frame, and never looks past the baked picture
  const field = (k) => (view.tall ? Math.min(k.tan[0], k.tan[1] * 0.985 * view.asp) : Math.min(k.tan[0], k.tan[1] * view.asp));

  /* ---------- the scenes. t: how far the part has been scrolled, in screens. p: the part of the page ---------- */
  const film = {
    opening: {
      len: 1.6, rest: 0,
      load: () => room(view.tall ? "tall" : "wide"),
      draw(r, t, gain, p, now) {
        const e = step(0, 1.25, t), k = r.k, tall = view.tall;
        const i = still ? 1 : ease((now - born) / 2.3), g = still ? 1 : step(0, 1500, (now - born) * 1000);
        const cam = tall ? [mix(k.pos[0], 0.4, e), mix(k.pos[1], 2.6, e), mix(k.pos[2], 17, e)] : [mix(k.pos[0], 7.6, e), mix(k.pos[1], 2.3, e), mix(k.pos[2], 15.5, e)];
        const tx = field(k);
        drawRoom(r, {
          uGain: gain * g, uCam: cam, uTan: [tx, tx / view.asp],
          uShift: [mix(k.shift[0], tall ? 0.02 : 0.12, e), mix(k.shift[1] + (tall ? -0.02 : 0), tall ? 0.30 : 0.16, e)],
          uLu: mix(-0.3, tall ? 0.5 : 0.44, i) + lamp.x * (tall ? 0.2 : 0.24) + e * 0.16,
          ly: (tall ? 21 : 17.2) + lamp.y * 2.6 - e * (tall ? 7 : 4.2) - lamp.x * lamp.x * 1.2,
          uSun: 4.1 * i, uSky: 0.42 * i, uBounce: 2.8, uFog: 0.0092 - 0.0022 * e, uShade: tall ? [0, -1 - 0.8 * step(0, 0.2, t), 0.88 * (1 - step(0.42, 1.1, t))] : [-0.42, -0.86 - 0.3 * step(0, 0.25, t), 0.88 * (1 - step(0.42, 1.1, t))],
          uMan: tall ? [1.55, 0, 1, 1] : [11.62, 0, 1, 1],
        });
      },
    },

    face: {
      len: 1.6, rest: 0.45,
      load: async () => { const [tFace, tMatte, tWall, tNoise] = await Promise.all([T("face.webp"), T("face-m.webp"), T(big("wall"), tiled), T("noise.webp", tiled)]); return { tFace, tMatte, tWall, tNoise }; },
      draw(r, t, gain, p) {
        // the light comes in from the side as a thin edge, then stays on his face
        const a = view.asp, tall = view.tall, fx = tall ? 0 : Math.min(0.56 * a, a - 0.62), squat = clamp((a - 0.462) / 0.03), run = still ? 1 : step(-0.60, 0.06, t), off = still ? 0 : step(0.70, 1.45, t);
        if (!still) say(p, mix(-a * 1.3, a * 1.5, step(-0.52, 0.34, t)));
        P.face.use(Object.assign({}, base, r, {
          uGain: gain, uAsp: a, uFade: tall ? 0.20 : 0.47, uFit: tall ? [fx, mix(0.29, 0.345, squat) + t * 0.03, mix(1.26, 1.12, squat)] : [fx, -0.10 + t * 0.03, 2.0 - t * 0.05],
          uKey: [mix(-1.9, -0.62, run) + lamp.x * 0.55 * run + off * 1.6, 0.42 + lamp.y * 0.30, mix(0.10, 0.66, run) - off * 0.45], uSun: 1.3 * (0.55 + 0.45 * run), uSky: 0.42, uBack: 0.40 * run,
        }));
      },
    },

    leaf: {
      len: 2.7, rest: 1.8,
      load: async () => { const [tVein, tRelief, tMarks, tRing] = await Promise.all([T(big("leaf-v")), T("leaf-h.webp"), T("leaf-m.webp", { rgb: true }), T("leaf-r.webp", { rgb: true })]); return { tVein, tRelief, tMarks, tRing, uTexel: 1 / tVein.w }; },
      // eye x y z, aim x y, up x y, lamp x y z, focus, aperture, field
      wide: path([
        [-0.6, [0.44, -0.22, 1.02, 0.47, -0.035, 0.30, 1, 0.27, 0.0, -0.12, 1.03, 0.002, 0.36]],
        [0.12, [0.47, -0.18, 0.93, 0.475, -0.03, 0.26, 1, 0.50, 0.03, -0.15, 0.95, 0.002, 0.36]],
        [0.72, [0.155, -0.035, 0.13, 0.325, 0.012, 1, 0.12, 0.33, 0.02, -0.085, 0.20, 0.0085, 0.40]],
        [1.22, [0.42, -0.018, 0.13, 0.58, 0.016, 1, 0.06, 0.58, 0.015, -0.08, 0.20, 0.0085, 0.40]],
        [1.60, [0.575, 0.070, 0.160, 0.665, 0.106, 1, 0.26, 0.690, 0.062, -0.055, 0.180, 0.0055, 0.40]],
        [2.7, [0.595, 0.082, 0.146, 0.668, 0.112, 1, 0.34, 0.700, 0.070, -0.055, 0.165, 0.0055, 0.40]],
      ]),
      tall: path([
        [-0.6, [0.40, -0.10, 1.02, 0.42, 0.0, 1, 0.22, 0.27, 0.0, -0.12, 1.03, 0.002, 0.60]],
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
          uFocus: k[10], uAp: k[11], uTan: [k[12] * view.asp, k[12]], uSun: still ? 2.2 : 3.7, uSky: 0.75, uBend: 0.5,
          uShade: still ? [-0.9, 0.5, 0.96] : view.tall ? [0, -1 - 0.7 * step(0.2, 0.6, t), 0.86] : t < 0.41 ? [0, -1.5, 0.84 * (1 - step(0.26, 0.41, t))] : t < 1.25 ? [0.75, -0.62, 0.76 * step(0.41, 0.64, t) * (1 - step(1.10, 1.25, t))] : [-0.72, -0.66, 0.90 * step(1.25, 1.46, t)],
        }));
      },
    },

    air: {
      len: 1.8, rest: 0.9,
      load: async () => { const kind = view.tall ? "airT" : "air"; const [tDiff, tWall, tFloor, tPerson, tNoise] = await Promise.all([T(kind + "-d.webp", flat), T(big("wall"), tiled), T(big("floor"), tiled), T("person.webp", flat), T("noise.webp", tiled)]); return { k: window.ROOMS[kind], u: { tDiff, tWall, tFloor, tPerson, tNoise } }; },
      draw(r, t, gain, p, now, dt) {
        const k = r.k, m = p.mem, lv = still ? 3 : t < 0.06 ? 0 : t < 0.28 ? 1 : t < 0.50 ? 2 : 3;
        const F = [0.24, 0.088, 0.03, 0.0065][lv], S = [1, 0.6, 0.25, 0][lv], q = still || t < -0.55 || !m.fog ? 1 : 1 - Math.exp(-1.7 * dt);
        m.fog = Math.exp(mix(Math.log(m.fog || F), Math.log(F), q)); m.smog = mix(m.smog || S, S, q);
        if (lv !== m.seen) { m.seen = lv; $$(".levels span", p.el).forEach((s, i) => s.classList.toggle("on", i === lv)); }
        const tall = view.tall, tx = tall ? Math.min(k.tan[0], 0.84 * view.asp) : field(k), a = [0.5 + lamp.x * 0.07, -1, 0.1 + lamp.y * 0.05];
        P.air.use(Object.assign({}, base, r.u, {
          uGain: gain, uCam: [k.pos[0] + lamp.x * 0.25, k.pos[1] - (tall ? 1 : 0), k.pos[2] - t * 0.9], uRef: k.pos, uRoom: k.room, uDir: a, uTan: [tx, tx / view.asp], uShift: tall ? [k.shift[0], k.shift[1] - 0.095] : [k.shift[0], k.shift[1] + 0.13 * clamp(view.asp - 1.55, 0, 0.5)], uRTan: k.tan, uRShift: k.shift,
          uHole: k.hole, uDMax: k.max, uFog: m.fog, uSmog: m.smog, uSun: 4.6, uSky: 5.2, uMan: k.man, uSteps: view.small ? 10 : 14,
        }));
      },
    },

    stones: {
      len: 1.9, rest: 1.1,
      load: async () => {
        const [tStones, tSoft, tWall, tFloor] = await Promise.all([T("stones.png", { rgb: true, mips: false, near: true }), T("stones.png", { rgb: true }), T(big("wall"), tiled), T(big("floor"), tiled)]);
        return { tStones, tSoft, tWall, tFloor };
      },
      // eye, aim, light direction, sun, sky, field
      wide: path([
        [-0.6, [0, 86, 4, 0, 0, 1, -0.5, 2.6, -0.4, 0.75, 1.0, 0.36]],
        [0.02, [-3, 74, 22, -2, 0, 1, -0.8, 1.3, -0.4, 1.2, 0.72, 0.36]],
        [0.55, [-37, 46, 60, -17, 0, 0, -1, 0.40, -0.30, 2.5, 0.44, 0.36]],
        [1.7, [-51, 30, 58, -17, 2, 0, -1, 0.32, -0.38, 2.8, 0.42, 0.34]],
      ]),
      tall: path([
        [-0.6, [-3, 112, 0, -1, 0, 0, -0.5, 2.6, -0.4, 0.75, 1.0, 0.40]],
        [0.02, [-24, 106, 0, -4, 0, 0, -0.5, 1.3, -0.8, 1.2, 0.72, 0.40]],
        [0.55, [-66, 74, 0, -14, 0, 0, -0.30, 0.42, -1, 2.3, 0.40, 0.40]],
        [1.7, [-72, 64, 0, -14, 0, 0, -0.36, 0.33, -1, 2.5, 0.38, 0.40]],
      ]),
      draw(r, t, gain) {
        const k = (view.tall ? this.tall : this.wide)(t), l = [k[6] + lamp.x * 0.30, k[7] + lamp.y * 0.05, k[8] - lamp.y * 0.22], n = Math.hypot(...l), ty = k[11] * (view.tall ? 1 : Math.max(1, 1.5 / view.asp)), low = step(0.3, 0.6, t);
        P.stones.use(Object.assign({}, base, r, {
          uGain: gain, uEye: [k[0], k[1], k[2]], uAim: [k[3], k[4], k[5]], uUp3: view.tall ? [1 - 0.8 * low, low * 0.8, 0] : [0, low, low - 1.001], uTan: [ty * view.asp, ty], uShift: [0, view.tall ? -0.055 * low : 0.10 * clamp(1.6 - view.asp) * low],
          uLight: l.map((v) => v / n), uSun: k[9], uSky: k[10], uFront: step(0.2, 0.86, t) * 1.06, uH: 14, uSoft: 0.05, uMist: low, uTaps: canvas.width / view.w > 1.2 ? 1 : 2,
          uShade: view.tall ? [0, -1, 0.9] : [mix(-0.62, -0.8, low), mix(-0.78, 0.6, low), mix(0.93, 0.7, low)],
        }));
      },
    },

    heart: {
      len: 1.6, rest: 0.2,
      load: () => room(view.tall ? "heartT" : "heart"),
      draw(r, t, gain, p) {
        // when daylight is the next thing on the page, the slit floods until the wall is gone
        const k = r.k, tx = field(k), e = step(-0.6, 1.1, t), d = p.opens ? p.next.local : -9, open = step(-0.94, -0.36, d), white = step(-0.90, -0.42, d);
        drawRoom(r, {
          uGain: gain, uCam: [mix(k.pos[0] - 1.5, k.pos[0] + 1.2, e), k.pos[1], mix(k.pos[2], k.pos[2] - 4, e)], uTan: [tx, tx / view.asp], uShift: k.shift,
          uLu: mix(0.12, 0.70, step(-0.5, 0.75, t)) + lamp.x * 0.14, ly: 15.5 + lamp.y * 2.4, uSun: 6.2 + open * 8, uSky: 0.55 + open * 2, uBounce: 4 + open * 6, uFog: 0.0115, uBloom: 0.10 + open * 0.8,
          uMan: [0, 0, 0, 0], uWhite: white * 7, uVig: 0.3, uShade: view.tall ? [0, -1.8, 0.94 * (1 - open)] : [-0.8, 0.5, 0.55],
        });
      },
    },

    // for any other project: bare concrete, one slab of light crossing it, room for words
    wall: {
      len: 1.6, rest: 0.4,
      load: async () => { const [tWall, tFloor, tRough, tNoise] = await Promise.all([T(big("wall"), tiled), T(big("floor"), tiled), T(big("rough"), tiled), T("noise.webp", tiled)]); return { tWall, tFloor, tRough, tNoise }; },
      draw(r, t, gain, p) {
        const tall = view.tall, turn = p.n % 2 ? -1 : 1, ty = tall ? 0.52 : 0.40, run = step(-0.6, 1.3, t);
        P.panel.use(Object.assign({}, base, r, {
          uGain: gain, uTan: [ty * view.asp, ty], uShift: [0, tall ? 0.16 : 0.10], uCam: [mix(-0.5, 0.5, run) * turn + lamp.x * 0.15, 2.5, tall ? 11 : 10.5], uPlace: [(p.n * 0.377) % 1, 0.12 + (p.n * 0.25) % 1], uSide: tall ? 0 : 1,
          uSlab: [tall ? mix(-3.4, 2.0, run) : mix(7.6, 2.5, run) + lamp.x * 0.5, (0.42 + lamp.y * 0.06) * turn, tall ? 0.85 : 1.25, 0.10], uSun: 4.6, uSky: 0.20,
          uDir: [-0.80 * turn, 0.42 + lamp.y * 0.08, 0.34],
        }));
      },
    },

    // daylight: pale wall behind the words, then the floor and one person
    white: {
      len: 1, rest: 0,
      load: async () => { const [tPerson, tWall, tNoise] = await Promise.all([T("person.webp", flat), T(big("wall"), tiled), T("noise.webp", tiled)]); return { tPerson, tWall, tNoise }; },
      draw(r, t, gain, p, now) {
        t = p.local;
        const tall = view.tall, ty = 0.44, D = 24, open = p.prev && p.prev.opens && !still;
        const away = p.foot === null ? -4 : Math.min(0, (window.scrollY - p.foot) / view.vh); // screens left until the end of the part with the figure
        P.white.use(Object.assign({}, base, r, {
          uGain: gain, uTan: [ty * view.asp, ty], uShift: [0, tall ? -0.20 : -0.12], uCam: [0, 2.7 - away * 2 * ty * D, 17], uBack: 17 - D,
          uL: [0.62 + lamp.x * 0.06, 0.34 + lamp.y * 0.04, 0.42], uMan: tall ? [1.1, 0, 0, 1] : [Math.min(6.6, 4.5 * view.asp), 0, 0, 1],
          uEdge: open ? [9, -9, step(-0.61, -0.30, t)] : [p.first ? 9 : 1 + 2 * t, p.last ? -9 : 1 - 2 * (p.len - t), 1], uDrift: (still ? 0 : now * 0.006) + lamp.x * 0.05,
        }));
      },
    },
  };

  /* ---------- the page: any scenes, in any order, any number of times ---------- */
  const parts = [];
  for (const el of $$("[data-scene]")) {
    const type = film[el.dataset.scene] ? el.dataset.scene : "wall", prev = parts[parts.length - 1];
    if (type === "white" && prev && prev.type === "white" && prev.els[prev.els.length - 1].nextElementSibling === el) { prev.els.push(el); continue; } // daylight carries on
    parts.push({
      type, el, els: [el], n: parts.filter((p) => p.type === type).length, top: 0, len: 1, foot: null, local: -9, t: -9, mem: {}, prev, next: null,
      beats: $$("[data-beat]", el).map((b) => { const [a, z] = b.dataset.beat.split(",").map(Number); return { el: b, a, z, state: "" }; }),
      words: $$(".speech", el).flatMap((s) => s.textContent.trim().split(/\s+/).map((w, i, all) => {
        const q = document.createElement("span"); q.textContent = w; if (i === 0) s.textContent = "";
        s.append(q, i < all.length - 1 ? " " : ""); return { el: q, x: 0, o: -1 };
      })),
    });
  }
  parts.forEach((p, i) => {
    p.next = parts[i + 1] || null; p.last = i === parts.length - 1;
    p.opens = p.type === "heart" && !still && !!p.next && p.next.type === "white" && p.el.nextElementSibling === p.next.el;
  });
  function measure() {
    const w = canvas.clientWidth || doc.clientWidth, h = canvas.clientHeight || window.innerHeight;
    view.w = w; view.h = h; view.asp = w / h; view.vh = window.innerHeight;
    view.tall = view.asp < 1.1; view.small = Math.min(w, h) < 700;
    view.dpr = Math.min(window.devicePixelRatio || 1, view.small ? 1.5 : 1.75);
    const pw = Math.round(w * view.dpr * quality), ph = Math.round(h * view.dpr * quality);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    fit(w);
    const y = window.scrollY;
    floor = doc.scrollHeight - view.vh * 1.12;
    for (const p of parts) {
      const a = p.els[0].getBoundingClientRect(), z = p.els[p.els.length - 1].getBoundingClientRect(), f = p.els.find((e) => e.hasAttribute("data-figure"));
      p.top = a.top + y; p.len = (z.bottom - a.top) / view.vh; p.first = p === parts[0] && p.top < view.vh * 0.3;
      p.foot = f ? f.getBoundingClientRect().bottom + y - view.vh : null;
      for (const q of p.words) { const r = q.el.getBoundingClientRect(); q.x = ((r.left + r.width / 2) / w * 2 - 1) * view.asp; }
    }
  }
  // big words always fit their line, whatever they say
  function fit(w) {
    for (const group of [...$$(".giant").map((e) => [e]), ...$$(".levels").map((e) => [...e.children])]) {
      let k = 1;
      for (const e of group) {
        e.style.fontSize = "";
        const box = document.createRange(); box.selectNodeContents(e);
        const side = (e.closest("[data-beat]") || e).getBoundingClientRect().left;
        k = Math.min(k, (w - 2 * Math.max(side, 16)) / Math.max(1, box.getBoundingClientRect().width));
      }
      if (k < 1) for (const e of group) e.style.fontSize = (parseFloat(getComputedStyle(e).fontSize) * k * 0.995).toFixed(1) + "px";
    }
  }
  // the words come up as the light passes them
  function say(p, beam) {
    for (const q of p.words) { const o = Math.round((0.56 + 0.44 * step(q.x - 0.35, q.x + 0.25, beam)) * 100) / 100; if (o !== q.o) { q.o = o; q.el.style.opacity = o; } }
  }
  // how strongly a part is lit: one goes down while the next comes up
  function weight(p) {
    const end = p.len - 1, t = p.local;
    if (p.type === "white") return 1;
    return (p.first ? 1 : step(-0.60, -0.12, t)) * (p.opens ? 1 - step(end + 0.39, end + 0.70, t) : 1 - step(end + 0.22, end + 0.72, t));
  }

  /* ---------- loading: what is on screen first, then its neighbours, nearest first ---------- */
  let born = 0;
  const warm = [];
  async function loadAll() {
    const now = view.tall + "-" + view.small;
    if (mode === now || !X) return;
    mode = now;
    const mine = X, want = (used = new Set()), seen = new Set();
    const order = [...parts];
    while (order.length) { // what the visitor is looking at now goes first, wherever they have jumped to
      const at = window.scrollY / view.vh, far = (p) => Math.max(0, p.top / view.vh - at, at - p.top / view.vh - p.len + 1);
      const p = order.splice(order.reduce((b, q, i) => (far(q) < far(order[b]) ? i : b), 0), 1)[0];
      if (seen.has(p.type)) continue;
      seen.add(p.type);
      const tag = now;
      try {
        if (!ready[p.type] || ready[p.type].tag !== tag) { const data = await film[p.type].load(); if (mine !== X || mode !== now) return; ready[p.type] = { tag, data }; }
      } catch (e) { if (mine !== X) return; if (!born) return fail(e); console.error(e); continue; }
      if (!born) { born = performance.now() / 1000 + 0.05; doc.classList.add("lit"); }
      if (seen.size > 1) { // compile and upload before it is needed
        await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 60)));
        warm.push(p);
      }
    }
    for (const k in cache) if (!want.has(k)) { const c = cache[k]; delete cache[k]; c.then((t) => mine.free(t), () => {}); } // pictures for the other screen shape
  }
  // nothing can be drawn: show the stills
  function fail(e) {
    console.warn("Drawing is not available, showing stills instead.", (e && e.message) || "");
    X = gl = null; doc.classList.add("no-gl"); measure();
  }

  /* ---------- one loop ---------- */
  let lenis = null, away = false, drift = 0, lastY = window.scrollY, floor = 1e9, last = 0, slow = 0, seen = 0, frame = 0;
  const HEAD = 0.045; // the header's own place on the screen
  function paint(now, dt) {
    const y = window.scrollY;
    let white = false;
    for (const p of parts) {
      const end = p.len - 1, ref = film[p.type].len - 1;
      p.local = (y - p.top) / view.vh;
      p.t = p.local <= 0 || end <= 0 || ref <= 0 ? p.local : p.local < end ? p.local * ref / end : p.local - end + ref; // same story, whatever length the part is given
      if (!still) for (const b of p.beats) {
        const s = p.t < b.a ? "" : p.t > b.z ? "past" : "on";
        if (s !== b.state) { b.state = s; b.el.classList.toggle("on", s === "on"); b.el.classList.toggle("past", s === "past"); }
      }
      if (p.type === "white" && p.local > (!gl ? -HEAD : p.prev && p.prev.opens ? -0.755 : -0.11) && p.local < p.len - HEAD) white = true;
    }
    doc.classList.toggle("on-white", white);
    drift += (y - lastY - drift) * (1 - Math.exp(-9 * dt)); lastY = y;
    if (!still) { if (!white || drift < -0.6 || y > floor) away = false; else if (drift > 0.6) away = true; doc.classList.toggle("bar-away", away); }
    doc.classList.toggle("moved", !parts.length || parts[0].type !== "opening" || parts[0].t > 0.42);
    if (!gl || gl.isContextLost()) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0.028, 0.026, 0.024, 1);
    gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    base.uTime = now; base.uSeed = still ? 0.37 : (frame++ % 61) * 0.137 + 0.11; base.uRes = [canvas.width, canvas.height];
    for (const day of [false, true]) { // daylight goes over the rest, everything else adds up
      gl.blendFunc(gl.ONE, day ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
      for (const p of parts) {
        if ((p.type === "white") !== day || !ready[p.type]) continue;
        const s = film[p.type], w = p.local > -1 && p.local < p.len ? weight(p) : 0, up = warm[0] === p;
        if (w <= 0.004 && !up) continue;
        try {
          if (w > 0.004) s.draw(ready[p.type].data, still ? s.rest : p.t, w, p, now, dt);
          else s.draw(ready[p.type].data, s.rest, 0, p, now, dt); // drawn once at nothing, so it is ready later
        } catch (e) {
          if (!parts[1] || p === parts[0]) return fail(e);
          console.error(e); ready[p.type] = null; // one scene fails: its words stay, on black
        }
        if (up) warm.shift();
        if (day && ready[p.type]) doc.classList.add("day"); // until now the white part had a plain background
      }
    }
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
    if (!flags.has("hq") && gl && born && now - born > 3 && !document.hidden) {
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
  // lines that draw themselves once, when they are first reached
  function lines() {
    const all = $$(".kit > div, .ledger li, [data-line]");
    if (still || !window.IntersectionObserver) return all.forEach((e) => e.classList.add("drawn"));
    const io = new IntersectionObserver((list) => list.forEach((i) => { if (i.isIntersecting) { i.target.classList.add("drawn"); io.unobserve(i.target); } }), { rootMargin: "0px 0px -8% 0px" });
    all.forEach((e) => io.observe(e));
  }
  function start() {
    if (!build()) { still = true; doc.classList.add("no-gl", "still"); }
    parts.forEach((p) => { if (still) p.opens = false; });
    doc.classList.add("js");
    measure(); lines();
    if (!still && window.Lenis) {
      lenis = window.lenis = new window.Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.95, syncTouch: false });
      links((el) => lenis.scrollTo(el.id === "top" ? 0 : el, { duration: 1.8, easing: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2) }));
    } else links((el) => el.scrollIntoView());
    const calm = () => { if (still) paint(3, 0.016); };
    const go = () => loadAll().then(() => { doc.classList.add("ready"); calm(); });
    go();
    // the browser may take the drawing context away and give it back later
    let gone = 0;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); X = gl = null; mode = ""; doc.classList.remove("day"); clearTimeout(gone); gone = setTimeout(() => doc.classList.add("no-gl"), 400); });
    canvas.addEventListener("webglcontextrestored", () => { clearTimeout(gone); warm.length = 0; if (build()) { measure(); go().then(() => doc.classList.remove("no-gl")); } });
    let width = innerWidth, height = innerHeight, timer = 0;
    addEventListener("resize", () => {
      if (touch && innerWidth === width && Math.abs(innerHeight - height) < 140) return; // browser bars sliding away
      width = innerWidth; height = innerHeight;
      clearTimeout(timer);
      timer = setTimeout(() => { measure(); go(); calm(); }, 60);
    });
    document.fonts && document.fonts.ready.then(measure);
    if (still) {
      let queued = false;
      const redraw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; paint(3, 0.016); }); };
      addEventListener("scroll", redraw, { passive: true });
      const wait = setInterval(() => { redraw(); if (doc.classList.contains("ready") || !X) clearInterval(wait); }, 250);
    } else requestAnimationFrame(loop);
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start); else start();
})();
