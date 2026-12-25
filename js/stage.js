/* THE STAGE
 * One fixed WebGL canvas draws the coloured grounds, the halftone edges between them,
 * and 16,384 dots. A second, plain canvas ("ink") is for thin lines and labels.
 *
 * Scenes (js/scenes.js) only say where every dot should be. When the reader reaches
 * another section, the stage flies the same dots from one drawing to the next.
 */
(() => {
  "use strict";
  const N = 128 * 128;
  const PALETTE = {
    rani: "#dc0a5e",
    turmeric: "#ffbd14",
    leaf: "#00523b",
    sky: "#bfe6f2",
    night: "#210c2c",
    kumkum: "#d8231c",
    flour: "#ffffff",
    neel: "#2a1fc4",
    ink: "#210c2c",
  };
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const RGB = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, rgb(v)]));
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  const GROUND_VERTEX = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const GROUND_FRAGMENT = `
    precision highp float;
    uniform float height, dpr, scroll, zone;
    uniform float edge[12];
    uniform vec3 tint[13];
    void main(){
      vec2 px = vec2(gl_FragCoord.x, height - gl_FragCoord.y) / dpr;
      vec3 here = tint[0], next = tint[0];
      float gap = 1e6;
      for (int i = 0; i < 12; i++) {
        if (px.y >= edge[i]) { here = tint[i + 1]; next = here; gap = 1e6; }
        else if (edge[i] - px.y < gap) { gap = edge[i] - px.y; next = tint[i + 1]; }
      }
      float t = 1. - gap / zone;
      if (t > 0.) {
        // A diagonal lattice of dots, fixed to the page, swelling towards the edge.
        vec2 q = vec2(px.x, px.y + scroll) / 26.;
        q = mat2(.7071, -.7071, .7071, .7071) * q;
        float d = length(fract(q) - .5);
        float r = t * t * .74;
        here = mix(here, next, smoothstep(.03, -.03, d - r));
      }
      gl_FragColor = vec4(here, 1.);
    }`;
  const DOT_VERTEX = `
    attribute vec3 at; attribute vec4 tone;
    uniform vec2 view; uniform float dpr;
    varying vec4 c; varying float s;
    void main(){
      gl_Position = vec4(at.x / view.x * 2. - 1., 1. - at.y / view.y * 2., 0., 1.);
      s = at.z * dpr;
      gl_PointSize = s < .05 ? 0. : s + 1.5;
      if (s < .05) gl_Position = vec4(2., 2., 0., 1.);
      c = tone;
    }`;
  const DOT_FRAGMENT = `
    precision mediump float; varying vec4 c; varying float s;
    void main(){
      float d = length(gl_PointCoord - .5) * (s + 1.5);
      float a = clamp(s * .5 - d + .5, 0., 1.) * min(1., s);
      gl_FragColor = vec4(c.rgb * a, a);
    }`;

  function start() {
    const canvas = document.getElementById("dots");
    const inkCanvas = document.getElementById("ink");
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return null;
    const ink = inkCanvas.getContext("2d");

    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, text);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      return p;
    };
    let ground, dots, quad, places, tones, at;
    function build() {
      ground = program(GROUND_VERTEX, GROUND_FRAGMENT);
      dots = program(DOT_VERTEX, DOT_FRAGMENT);
      at = {
        p: gl.getAttribLocation(ground, "p"),
        at: gl.getAttribLocation(dots, "at"),
        tone: gl.getAttribLocation(dots, "tone"),
      };
      for (const n of ["height", "dpr", "scroll", "zone", "edge", "tint"])
        at["g_" + n] = gl.getUniformLocation(ground, n);
      for (const n of ["view", "dpr"]) at["d_" + n] = gl.getUniformLocation(dots, n);
      quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      places = gl.createBuffer();
      tones = gl.createBuffer();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    build();

    // ---- Dot state. "goal" is written by the current scene, in its own coordinates.
    const goal = {
      x: new Float32Array(N),
      y: new Float32Array(N),
      s: new Float32Array(N),
      c: new Float32Array(N * 3),
    };
    const from = { x: new Float32Array(N), y: new Float32Array(N), s: new Float32Array(N) };
    const cur = { x: new Float32Array(N), y: new Float32Array(N), s: new Float32Array(N), c: new Float32Array(N * 3) };
    const place = new Float32Array(N * 3);
    const tone = new Uint8Array(N * 4).fill(255);
    const luck = new Float32Array(N); // one random number per dot, reused everywhere
    const luck2 = new Float32Array(N);
    const random = window.Kolam.seeded(205);
    for (let i = 0; i < N; i++) [luck[i], luck2[i]] = [random(), random()];

    const pointer = { x: -1e4, y: -1e4, inside: false, touch: false, push: 0 };
    addEventListener("pointermove", (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.inside = true;
      pointer.touch = e.pointerType !== "mouse";
    }, { passive: true });
    document.addEventListener("pointerleave", () => (pointer.inside = false));
    addEventListener("pointerup", (e) => {
      if (e.pointerType !== "mouse") pointer.inside = false;
    });

    const stage = {
      N, PALETTE, RGB, goal, luck, luck2, pointer, ink, clamp, smooth,
      still: false, // true while motion is paused or reduced
      width: 0, height: 0, now: 0, scenes: [], active: null,
      /** Restart the flight from wherever the dots are now. */
      refly(duration) {
        const o = stage.offset;
        for (let i = 0; i < N; i++) {
          from.x[i] = cur.x[i] - o.x;
          from.y[i] = cur.y[i] - o.y;
          from.s[i] = cur.s[i];
        }
        flight = { at: stage.now, time: duration || 1500 };
      },
      offset: { x: 0, y: 0 },
    };

    let dpr = 1;
    let bands = [];
    let flight = { at: 0, time: 1 };
    let quality = 1;
    let slow = 0;
    function resize() {
      stage.width = document.documentElement.clientWidth;
      stage.height = innerHeight;
      dpr = Math.min(devicePixelRatio || 1, 2) * quality;
      for (const c of [canvas, inkCanvas]) {
        c.width = Math.round(stage.width * dpr);
        c.height = Math.round(stage.height * dpr);
        c.style.width = stage.width + "px";
        c.style.height = stage.height + "px";
      }
      bands = [...document.querySelectorAll("[data-ground]")];
      for (const s of stage.scenes) s.ready = false;
    }

    function pick() {
      const line = stage.height * 0.58;
      let found = stage.scenes[0];
      for (const s of stage.scenes) {
        const r = s.section.getBoundingClientRect();
        if (r.top <= line) found = s;
      }
      return found;
    }

    function enter(scene) {
      const first = !stage.active;
      if (stage.active?.leave) stage.active.leave();
      stage.active = scene;
      if (!scene.ready) prepare(scene);
      const r = scene.stage.getBoundingClientRect();
      stage.offset = { x: r.left, y: r.top };
      if (scene.enter) scene.enter(first);
      if (first) {
        flight = { at: stage.now, time: 900 };
        scene.frame(0, 0);
        from.x.set(goal.x);
        from.y.set(goal.y);
        cur.c.set(goal.c);
      } else stage.refly(1700);
      document.documentElement.dataset.scene = scene.section.dataset.scene;
    }
    function prepare(scene) {
      const r = scene.stage.getBoundingClientRect();
      scene.w = r.width;
      scene.h = r.height;
      scene.ready = true;
      scene.layout();
    }
    stage.prepare = prepare;

    let last = 0;
    function frame(time) {
      requestAnimationFrame(frame);
      const dt = Math.min(50, time - last || 16);
      last = time;
      stage.now = time;
      if (document.hidden) return;

      // Lower the resolution, never the number of dots, on slow machines.
      slow = dt > 30 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 50 && quality > 0.5 && !window.KEEP_QUALITY) {
        quality -= 0.25;
        slow = 0;
        resize();
      }

      const scene = pick();
      if (scene !== stage.active) enter(scene);
      if (!scene.ready) {
        prepare(scene);
        if (stage.settle) flight.time = 1;
      }
      const box = scene.stage.getBoundingClientRect();
      if (Math.abs(box.width - scene.w) > 4 || Math.abs(box.height - scene.h) > 4)
        prepare(scene); // words beside the drawing changed its room
      stage.offset.x = box.left;
      stage.offset.y = box.top;
      const track = scene.track?.getBoundingClientRect();
      const progress = track
        ? clamp(-track.top / Math.max(1, track.height - stage.height))
        : 0;

      ink.setTransform(dpr, 0, 0, dpr, 0, 0);
      ink.clearRect(0, 0, stage.width, stage.height);
      ink.translate(box.left, box.top);
      const px = pointer.x - box.left;
      const py = pointer.y - box.top;
      scene.progress = progress;
      scene.frame(time, stage.still ? 0 : dt, progress, px, py);

      move(scene, time, dt, px, py);
      paint();
    }

    function move(scene, time, dt, px, py) {
      const { x: ox, y: oy } = stage.offset;
      const still = stage.still;
      const flown = still ? 2 : (time - flight.at) / flight.time;
      const flying = flown < 1.02;
      const tint = still ? 1 : 1 - Math.pow(0.88, dt / 16.7);
      const push = scene.push && pointer.inside && !still ? scene.push : 0;
      const near = push * push;
      const { x: gx, y: gy, s: gs, c: gc } = goal;
      for (let i = 0; i < N; i++) {
        let x = gx[i];
        let y = gy[i];
        let s = gs[i];
        if (flying) {
          const e = smooth(clamp(flown * 1.45 - luck[i] * 0.45));
          const dx = x - from.x[i];
          const dy = y - from.y[i];
          const swing = Math.sin(e * Math.PI) * (luck2[i] - 0.5) * 0.45;
          x = from.x[i] + dx * e - dy * swing;
          y = from.y[i] + dy * e + dx * swing;
          s = from.s[i] + (s - from.s[i]) * e;
        }
        if (push) {
          const dx = x - px;
          const dy = y - py;
          const d = dx * dx + dy * dy;
          if (d < near && d > 0.01) {
            const l = Math.sqrt(d);
            const k = 1 - l / push;
            x += (dx / l) * k * k * push * 0.55;
            y += (dy / l) * k * k * push * 0.55;
          }
        }
        cur.x[i] = x + ox;
        cur.y[i] = y + oy;
        cur.s[i] = s;
        const j = i * 3;
        place[j] = cur.x[i];
        place[j + 1] = cur.y[i];
        place[j + 2] = s;
        for (let k = 0; k < 3; k++) {
          cur.c[j + k] += (gc[j + k] - cur.c[j + k]) * tint;
          tone[i * 4 + k] = cur.c[j + k];
        }
      }
    }

    const edges = new Float32Array(12);
    const tints = new Float32Array(39);
    function paint() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      const put = (i, name) => {
        for (let k = 0; k < 3; k++) tints[i * 3 + k] = RGB[name][k] / 255;
      };
      const last = bands[bands.length - 1].dataset.ground;
      // Only the colour fields near the screen matter, so any number of sections works.
      const tops = bands.map((b) => b.getBoundingClientRect().top);
      let first = 0;
      while (first < bands.length - 1 && tops[first + 1] < -1) first++;
      put(0, bands[first].dataset.ground);
      for (let i = 0; i < 12; i++) {
        const b = bands[first + 1 + i];
        edges[i] = b ? tops[first + 1 + i] : 1e5;
        put(i + 1, b ? b.dataset.ground : last);
      }
      gl.useProgram(ground);
      gl.uniform1f(at.g_height, canvas.height);
      gl.uniform1f(at.g_dpr, dpr);
      gl.uniform1f(at.g_scroll, scrollY % 9192.388);
      gl.uniform1f(at.g_zone, Math.min(300, stage.height * 0.34));
      gl.uniform1fv(at.g_edge, edges);
      gl.uniform3fv(at.g_tint, tints);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(at.p);
      gl.vertexAttribPointer(at.p, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(dots);
      gl.uniform2f(at.d_view, stage.width, stage.height);
      gl.uniform1f(at.d_dpr, dpr);
      gl.bindBuffer(gl.ARRAY_BUFFER, places);
      gl.bufferData(gl.ARRAY_BUFFER, place, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(at.at);
      gl.vertexAttribPointer(at.at, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, tones);
      gl.bufferData(gl.ARRAY_BUFFER, tone, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(at.tone);
      gl.vertexAttribPointer(at.tone, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      gl.drawArrays(gl.POINTS, 0, N);
    }

    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", build);
    stage.resize = resize;
    stage.run = () => {
      resize();
      let width = innerWidth;
      let height = innerHeight;
      addEventListener("resize", () => {
        // Phones fire this when the address bar hides; only a real change re-lays out.
        if (innerWidth === width && Math.abs(innerHeight - height) < 120) return;
        width = innerWidth;
        height = innerHeight;
        resize();
      });
      requestAnimationFrame(frame);
    };
    return stage;
  }
  window.startStage = start;
})();
