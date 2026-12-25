/* SCENES
 * Each scene writes a goal position, size and colour for every dot. The stage does
 * the flying and drawing. Coordinates start at the top left of the scene's own box.
 *
 *   layout()  measure and prepare (first use, and after a resize)
 *   enter()   the reader has arrived
 *   frame(time, dt, progress, px, py)   px, py: the pointer inside the box
 */
window.makeScenes = (stage) => {
  "use strict";
  const { N, RGB, goal, luck, luck2, ink, pointer, clamp, smooth } = stage;
  const Kolam = window.Kolam;
  const h = window.h;
  const $ = (s, from = document) => from.querySelector(s);
  const TAU = Math.PI * 2;
  const GOLD = Math.PI * (3 - Math.sqrt(5));
  const mix = (a, b, t) => a + (b - a) * t;
  const paint = (i, c) => {
    goal.c[i * 3] = c[0];
    goal.c[i * 3 + 1] = c[1];
    goal.c[i * 3 + 2] = c[2];
  };
  const font = (size, weight = 600) => `${weight} ${size}px "Anek Latin", sans-serif`;

  function loadData(file, name) {
    if (window[name]) return Promise.resolve(window[name]);
    return (loadData[name] ??= new Promise((done, fail) => {
      const tag = document.createElement("script");
      tag.src = file;
      tag.onload = () => done(window[name]);
      tag.onerror = fail;
      document.head.append(tag);
    }));
  }
  const unpack = (text, Type) => new Type(window.LeafNet.decode(text));

  /** Scroll progress to "which step, and how far into the next one". */
  function flow(section, progress, count) {
    const f = Math.min(progress * count, count - 0.0001);
    const step = Math.floor(f);
    const ease = step === count - 1 ? 0 : smooth(clamp((f - step - 0.5) / 0.5));
    const shown = ease > 0.55 ? step + 1 : step;
    if (section.dataset.step !== String(shown)) {
      section.dataset.step = shown;
      section
        .querySelectorAll(".steps li")
        .forEach((li, i) => li.classList.toggle("on", i === shown));
    }
    return stage.still ? shown : step + ease;
  }
  const stepper = (label, values, start, onPick) => {
    const buttons = values.map((v) =>
      h("button", { type: "button", "aria-pressed": String(v === start), onclick: () => pick(v) }, String(v)),
    );
    const pick = (v) => {
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(values[i] === v)));
      onPick(v);
    };
    return h("div.picker", { role: "group", "aria-label": label }, h("span", null, label), buttons);
  };

  // ================================================================ KOLAM LINES
  // The line itself is made of dots, like rice flour let through the fingers.
  class Flour {
    constructor(kolam, { dot, line, dotColor, colors }) {
      Object.assign(this, { kolam, dot, line, dotColor, colors });
      this.count = dot ? kolam.nodes.length : 0;
      const lengths = kolam.lengths();
      const total = lengths.reduce((a, b) => a + b, 0) || 1;
      this.arc = new Int32Array(N);
      this.t = new Float32Array(N);
      const free = N - this.count;
      let i = this.count;
      let sum = 0;
      for (let a = 0; a < kolam.arcCount; a++) {
        sum += lengths[a];
        const end = this.count + Math.round((sum / total) * free);
        const n = end - i;
        for (let k = 0; k < n; k++, i++) {
          this.arc[i] = a;
          this.t[i] = (k + luck[i]) / n;
        }
      }
      for (; i < N; i++) this.arc[i] = kolam.arcCount - 1;
      this.tone = new Array(kolam.arcCount).fill(-1);
      this.recolour();
    }
    /** The longest loop is colour 0. The others keep a colour of their own. */
    recolour() {
      const { loop } = this.kolam;
      const many = this.colors.length - 1;
      const first = new Map();
      for (let a = 0; a < loop.length; a++)
        if (!first.has(loop[a])) first.set(loop[a], a >> 2);
      for (let a = 0; a < loop.length; a++)
        this.tone[a] = loop[a] === 0 ? 0 : 1 + ((first.get(loop[a]) * 7 + loop[a]) % many);
    }
    place(ox = 0, oy = 0) {
      const { kolam, line } = this;
      kolam.nodes.forEach((n, i) => {
        if (i >= this.count) return;
        goal.x[i] = n.x + ox;
        goal.y[i] = n.y + oy;
      });
      const c = kolam.curves;
      const spread = line * 0.3;
      for (let i = this.count; i < N; i++) {
        const o = this.arc[i] * 8;
        const t = this.t[i];
        const m = 1 - t;
        const a = m * m * m;
        const b = 3 * m * m * t;
        const d = 3 * m * t * t;
        const e = t * t * t;
        goal.x[i] = a * c[o] + b * c[o + 2] + d * c[o + 4] + e * c[o + 6] + ox + (luck[i] - 0.5) * spread;
        goal.y[i] = a * c[o + 1] + b * c[o + 3] + d * c[o + 5] + e * c[o + 7] + oy + (luck2[i] - 0.5) * spread;
      }
    }
    tint() {
      for (let i = 0; i < this.count; i++) paint(i, this.dotColor);
      for (let i = this.count; i < N; i++) paint(i, this.colors[this.tone[this.arc[i]]]);
    }
    size(ripple = -1, cx = 0, cy = 0) {
      const { line, dot } = this;
      for (let i = 0; i < N; i++) {
        let s = i < this.count ? dot : line * (0.72 + luck2[i] * 0.42);
        if (ripple >= 0) {
          const d = (Math.hypot(goal.x[i] - cx, goal.y[i] - cy) - ripple) / 60;
          if (d > -2 && d < 2) s *= 1 + Math.exp(-d * d * 2) * 0.55;
        }
        goal.s[i] = s;
      }
    }
  }
  const LOOPS = [RGB.flour, RGB.turmeric, [255, 158, 196], [120, 226, 218], [255, 122, 48], [190, 160, 255]];

  // ================================================================ HERO
  const hero = {
    section: $("#home"),
    stage: $("#home"),
    push: 90,
    layout() {
      const w = this.w;
      const height = Math.min(this.h, this.h - parseFloat(getComputedStyle(this.section).paddingBottom) + 24);
      const box = this.section.getBoundingClientRect();
      const space = w < 700 ? 38 : clamp(w / 21, 50, 92);
      this.section.classList.add("measure"); // the headline as it will be, not mid-stretch
      const top = $("#top-bar").offsetHeight + (w < 700 ? 2 : 6);
      const holes = [
        ...this.section.querySelectorAll(".line > span, .hero-side p, .hero-side .button, #hero-play"),
      ]
        .filter((e) => e.offsetWidth)
        .map((e) => {
          const r = e.getBoundingClientRect();
          const big = e.parentElement.classList.contains("line");
          const pad = big ? 0 : 6;
          return [r.left - box.left - pad, r.top - box.top - pad, r.right - box.left + pad, r.bottom - box.top + pad];
        });
      this.section.classList.remove("measure");
      const cols = Math.floor((w - 12) / space);
      const rows = Math.floor((height - top - 8) / space);
      const x0 = (w - (cols - 1) * space) / 2;
      const y0 = top + (height - top - 8 - (rows - 1) * space) / 2;
      const r = space * 0.42;
      let cells = [];
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const x = x0 + i * space;
          const y = y0 + j * space;
          const hit = holes.some(([l, t, rr, b]) => {
            const dx = x - clamp(x, l, rr);
            const dy = y - clamp(y, t, b);
            return dx * dx + dy * dy < r * r;
          });
          if (!hit) cells.push({ i, j, x, y, hx: space / 2, hy: space / 2 });
        }
      cells = largestIsland(cells);
      const k = (this.kolam = new Kolam(cells));
      const goalStates = k.solve(k.pattern(23, (cols - 1) / 2, (rows - 1) / 2, 0.76));
      // Pretend it is finished while the flour is shared out, so the line is even.
      k.gates.forEach((g, i) => (g.state = goalStates[i]));
      k.shape(1);
      k.trace();
      this.flour = new Flour(k, {
        dot: space * 0.17,
        line: Math.max(2.6, space * 0.072),
        dotColor: RGB.turmeric,
        colors: LOOPS,
      });
      this.space = space;
      this.cx = w * 0.72;
      this.cy = height * 0.3;
      if (this.played || stage.still) {
        this.queue = [];
        this.played = true;
      } else {
        k.gates.forEach((g) => (g.state = 0));
        k.shape(1);
        k.trace();
        this.flour.recolour();
        const far = Math.hypot(w, height) * 0.75;
        this.queue = k.gates
          .map((g, i) => ({
            i,
            state: goalStates[i],
            at: 700 + (Math.hypot(g.x - this.cx, g.y - this.cy) / far) * 2300 + luck[i] * 260,
          }))
          .sort((a, b) => a.at - b.at);
      }
      this.moving = true;
      this.began = 0;
      this.count(true);
    },
    count(quiet) {
      const k = this.kolam;
      const dots = k.nodes.length;
      const label = $("#loop-count");
      if (quiet) label.removeAttribute("role");
      else label.setAttribute("role", "status");
      label.textContent =
        k.loops === 1 ? `${dots} dots, one line` : `${dots} dots, ${k.loops} lines`;
      const cut = k.loops > 1 && !this.queue.length;
      $("#reconnect").hidden = !cut;
      $("#loop-hint").hidden = cut;
    },
    act() {
      this.kolam.trace();
      this.flour.recolour();
      this.flour.tint();
      this.moving = true;
    },
    frame(time, dt, progress, px, py) {
      const k = this.kolam;
      const first = !this.began;
      this.began ||= time || stage.now;
      const age = time - this.began;
      let flips = 0;
      while (this.queue.length && this.queue[0].at < age) {
        const q = this.queue.shift();
        k.gates[q.i].state = q.state;
        flips++;
      }
      if (flips) {
        this.act();
        this.count(true);
        if (!this.queue.length) this.played = true;
      }
      if (this.moving || first) {
        this.moving = k.shape(stage.still ? 1 : 1 - Math.pow(0.87, (dt || 16) / 16.7));
        this.flour.place();
        if (first) this.flour.tint();
      }
      const beat = stage.still ? -1 : ((time % 6000) / 6000) * Math.hypot(this.w, this.h) * 1.1;
      this.flour.size(beat, this.cx, this.cy);

      // Ring around the gate that a click would change.
      const near = pointer.inside && !pointer.touch ? k.nearestGate(px, py) : null;
      this.hot = near && near.distance < this.space * 0.55 ? near.index : -1;
      this.section.style.cursor = this.hot >= 0 && !pointer.busy ? "pointer" : "";
      if (this.hot >= 0) {
        const g = k.gates[this.hot];
        ink.strokeStyle = "#fff";
        ink.lineWidth = 2;
        ink.beginPath();
        ink.arc(g.x, g.y, this.space * 0.27, 0, TAU);
        ink.stroke();
      }
    },
  };
  function largestIsland(cells) {
    const at = new Map(cells.map((c) => [c.i + "," + c.j, c]));
    let best = [];
    while (at.size) {
      const [key, seed] = at.entries().next().value;
      at.delete(key);
      const island = [seed];
      for (const c of island)
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = c.i + di + "," + (c.j + dj);
          if (at.has(n)) {
            island.push(at.get(n));
            at.delete(n);
          }
        }
      if (island.length > best.length) best = island;
    }
    return best;
  }
  hero.section.addEventListener("click", (e) => {
    if (e.target.closest("a, button") || !hero.kolam || hero.queue.length) return;
    const box = hero.section.getBoundingClientRect();
    const near = hero.kolam.nearestGate(e.clientX - box.left, e.clientY - box.top);
    if (near.distance > hero.space * 0.7) return;
    const gate = hero.kolam.gates[near.index];
    gate.state = (gate.state + 1) % 3;
    hero.act();
    hero.count();
  });
  if (matchMedia("(pointer: coarse)").matches)
    $("#loop-hint").textContent = "Tap between two dots to cut the line.";
  $("#reconnect").addEventListener("click", () => {
    const k = hero.kolam;
    const states = k.solve();
    k.gates.forEach((g, i) => (g.state = states[i]));
    hero.act();
    hero.count();
  });

  // ================================================================ PORTRAIT
  const portrait = {
    section: $("#about"),
    stage: $("#about .portrait"),
    push: 80,
    layout() {
      const image = $("[data-portrait]");
      if (!this.cells) {
        for (let i = 0; i < N; i++) goal.s[i] = 0;
        if (image.complete && image.naturalWidth) this.read(image);
        else image.addEventListener("load", () => this.read(image), { once: true });
      }
    },
    /** Turn the picture into halftone cells: skip the backdrop, keep the person. */
    read(image) {
      const S = 384;
      const c = document.createElement("canvas");
      c.width = c.height = S;
      const g = c.getContext("2d", { willReadFrequently: true });
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      g.fillStyle = "#fff";
      g.fillRect(0, 0, S, S);
      g.drawImage(image, 0, 0, side, side, 0, 0, S, S);
      let px;
      try {
        px = g.getImageData(0, 0, S, S).data;
      } catch {
        this.failed = true; // Opened straight from a folder: show the picture instead.
        image.closest(".portrait").classList.add("plain");
        return;
      }
      const light = (i) => Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
      const back = new Uint8Array(S * S);
      const queue = [];
      for (let i = 0; i < S; i++) queue.push(i, i * S, i * S + S - 1);
      while (queue.length) {
        const i = queue.pop();
        if (back[i] || light(i) < 238) continue;
        back[i] = 1;
        const x = i % S;
        if (x) queue.push(i - 1);
        if (x < S - 1) queue.push(i + 1);
        if (i >= S) queue.push(i - S);
        if (i < S * (S - 1)) queue.push(i + S);
      }
      this.cells = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) {
        const X = (i % 128) * 3;
        const Y = Math.floor(i / 128) * 3;
        let r = 0;
        let gg = 0;
        let b = 0;
        let out = 0;
        for (let k = 0; k < 9; k++) {
          const q = (Y + ((k / 3) | 0)) * S + X + (k % 3);
          r += px[q * 4] / 9;
          gg += px[q * 4 + 1] / 9;
          b += px[q * 4 + 2] / 9;
          out += back[q] / 9;
        }
        this.cells.set([r, gg, b, 1 - out], i * 4);
      }
    },
    frame(time) {
      if (!this.cells) return void goal.s.fill(0);
      const cell = this.w / 128;
      for (let i = 0; i < N; i++) {
        const col = i % 128;
        const row = (i / 128) | 0;
        goal.x[i] = (col + 0.5) * cell;
        goal.y[i] = (row + 0.5) * cell;
        const o = i * 4;
        const r = this.cells[o];
        const g = this.cells[o + 1];
        const b = this.cells[o + 2];
        const solid = this.cells[o + 3];
        const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
        const warm = (r - b) / 255;
        const breathe = stage.still ? 0 : Math.sin(time / 900 + col * 0.16 + row * 0.11) * 0.06;
        // Three inks, like a screen print: dark, warm and white.
        let size;
        if (lum < 0.42) {
          paint(i, RGB.ink);
          size = 0.75 + (0.42 - lum) * 1.7;
        } else if (warm > 0.14) {
          paint(i, lum < 0.62 ? RGB.kumkum : [240, 98, 34]);
          size = 0.98 - (lum - 0.42) * 1.35;
        } else {
          const shade = lum < 0.86;
          paint(i, shade ? RGB.ink : RGB.flour);
          size = shade ? 0.25 + (0.86 - lum) * 1.3 : 0.98;
        }
        goal.s[i] = solid > 0.4 ? cell * (Math.min(size, 1.2) + breathe) : 0;
      }
    },
  };

  // ================================================================ FLORAVISION
  // The leaf really is sent through the trained network, and every layer is shown.
  // No verdict is shown on purpose: the published models are not reliable enough yet.
  function leafScene(section) {
    const drawing = document.createElement("canvas");
    drawing.width = drawing.height = 128;
    drawing.className = "small-leaf";
    const g = drawing.getContext("2d", { willReadFrequently: true });
    let net = null;
    let input = new Float32Array(N * 3);
    let maps = null;
    let brush = "rust";
    let dirty = true;
    let ran = 0;
    const places = [];

    function cleanLeaf() {
      const random = Kolam.seeded(11);
      g.fillStyle = "#8d8790";
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = `rgba(${random() < 0.5 ? "255,255,255" : "40,30,50"},.07)`;
        g.fillRect(random() * 128, random() * 128, 2, 2);
      }
      const edge = (y, side) => 64 + side * (47 - Math.pow(Math.abs(y - 58) / 74, 2.4) * 15) + Math.sin(y / 11 + side) * 1.6;
      g.beginPath();
      for (let y = -2; y <= 130; y += 2) g.lineTo(edge(y, -1), y);
      for (let y = 130; y >= -2; y -= 2) g.lineTo(edge(y, 1), y);
      g.closePath();
      g.save();
      g.clip();
      const fill = g.createLinearGradient(10, 0, 118, 0);
      fill.addColorStop(0, "#4d7a3a");
      fill.addColorStop(0.46, "#6fa24f");
      fill.addColorStop(0.54, "#64984a");
      fill.addColorStop(1, "#3f6b35");
      g.fillStyle = fill;
      g.fillRect(0, 0, 128, 128);
      for (let x = 14; x < 116; x += 3.4) {
        g.strokeStyle = random() < 0.5 ? "rgba(190,220,140,.28)" : "rgba(20,50,20,.22)";
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(64 + (x - 64) * 0.94, -2);
        g.quadraticCurveTo(64 + (x - 64) * 1.1, 60, 64 + (x - 64) * 0.86, 130);
        g.stroke();
      }
      g.strokeStyle = "#cfe0a4";
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(64, -2);
      g.lineTo(64, 130);
      g.stroke();
      g.restore();
      dirty = true;
    }
    function spot(x, y) {
      if (brush === "rust") {
        for (let k = 0; k < 5; k++) {
          const a = Math.random() * TAU;
          const r = Math.sqrt(Math.random()) * 7;
          g.fillStyle = Math.random() < 0.6 ? "#8f3d12" : "#c4691f";
          g.beginPath();
          g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, 1, 1.7, 0, 0, TAU);
          g.fill();
        }
      } else {
        g.fillStyle = "rgba(196,172,124,.85)";
        g.beginPath();
        g.ellipse(x, y, 3.6, 12, 0.04, 0, TAU);
        g.fill();
        g.strokeStyle = "rgba(110,80,40,.6)";
        g.lineWidth = 0.8;
        g.stroke();
      }
      dirty = true;
    }

    function run() {
      const px = g.getImageData(0, 0, 128, 128).data;
      for (let i = 0; i < N; i++)
        for (let k = 0; k < 3; k++) input[i * 3 + k] = px[i * 4 + k] / 255;
      dirty = false;
      if (!net) return;
      net.run(input);
      if (!maps) maps = net.blocks.map(chooseFilters);
      maps.forEach((chosen, k) => {
        // Every dot looks up one number: its filter's response at its cell.
        const b = net.blocks[k];
        const half = b.size / 2;
        const side = 128 / half;
        const peak = new Float32Array(chosen.length).fill(1e-4);
        chosen.forEach((ch, m) => {
          for (let y = 1; y < half - 1; y++)
            for (let x = 1; x < half - 1; x++)
              peak[m] = Math.max(peak[m], b.out[(y * half + x) * b.to + ch]);
        });
        const heat = (scene.heat[k] ||= new Float32Array(N));
        for (let i = 0; i < N; i++) {
          const x = i % 128;
          const y = (i / 128) | 0;
          const m = ((y % side) * side + (x % side)) % chosen.length;
          const cell = ((y / side) | 0) * half + ((x / side) | 0);
          heat[i] = Math.min(1, b.out[cell * b.to + chosen[m]] / peak[m]);
        }
      });
    }
    /** Prefer filters that draw a picture. Borders are skipped: padding makes them flare. */
    function chooseFilters(b) {
      const half = b.size / 2;
      const want = Math.min(b.to, (128 / half) ** 2);
      const all = Array.from({ length: b.to }, (_, ch) => {
        let sum = 0;
        let square = 0;
        let top = 1e-6;
        let n = 0;
        for (let y = 1; y < half - 1; y++)
          for (let x = 1; x < half - 1; x++) {
            const v = b.out[(y * half + x) * b.to + ch];
            sum += v;
            square += v * v;
            top = Math.max(top, v);
            n++;
          }
        const mean = sum / n;
        const contrast = Math.sqrt(Math.max(0, square / n - mean * mean)) / top;
        const lit = mean / top;
        return { ch, v: top < 1e-4 ? 0 : contrast * (0.25 + Math.min(lit, 0.6)) + lit * 0.05 };
      });
      const best = all.sort((p, q) => q.v - p.v).slice(0, want).map((p) => p.ch);
      // Scatter them, so the busy filters appear like lit windows and not in a block.
      const random = Kolam.seeded(5);
      for (let i = best.length - 1; i > 0; i--) {
        const j = (random() * (i + 1)) | 0;
        [best[i], best[j]] = [best[j], best[i]];
      }
      return best;
    }
    const scene = {
      section,
      stage: $(".demo-stage", section),
      track: $(".demo", section),
      heat: [],
      layout() {
        this.side = Math.min(this.w, this.h);
        this.x0 = (this.w - this.side) / 2;
        this.y0 = (this.h - this.side) / 2;
        const { side: q, x0, y0 } = this;
        for (let k = 0; k <= 4; k++) {
          const tiles = 1 << k;
          const gap = k ? q * [0, 0.03, 0.022, 0.013, 0.0078][k] : 0;
          const cell = (q - gap * (tiles - 1)) / 128;
          const p = (places[k] = { x: new Float32Array(N), y: new Float32Array(N), cell });
          const tile = (cell * 128) / tiles + gap;
          for (let i = 0; i < N; i++) {
            const x = i % 128;
            const y = (i / 128) | 0;
            p.x[i] = x0 + (x % tiles) * tile + (((x / tiles) | 0) + 0.5) * cell;
            p.y[i] = y0 + (y % tiles) * tile + (((y / tiles) | 0) + 0.5) * cell;
          }
        }
        if (net) run();
      },
      frame(time) {
        if (dirty && time - ran > 90) {
          ran = time;
          run();
        }
        const f = (this.f = flow(section, this.progress, 5));
        const a = Math.floor(f);
        const b = Math.min(4, a + 1);
        const part = f - a;
        for (let i = 0; i < N; i++) {
          const e = part ? smooth(clamp(part * 1.5 - luck[i] * 0.5)) : 0;
          const A = places[a];
          const B = places[b];
          goal.x[i] = mix(A.x[i], B.x[i], e);
          goal.y[i] = mix(A.y[i], B.y[i], e);
          const k = e > 0.5 ? b : a;
          if (k === 0) {
            goal.s[i] = A.cell * 1.12;
            for (let c = 0; c < 3; c++) goal.c[i * 3 + c] = input[i * 3 + c] * 255;
          } else {
            const heat = this.heat[k - 1] ? this.heat[k - 1][i] : 0.3;
            goal.s[i] = places[k].cell * (0.18 + Math.sqrt(heat) * 0.98);
            for (let c = 0; c < 3; c++)
              goal.c[i * 3 + c] = mix(RGB.flour[c], RGB.turmeric[c], heat * heat);
          }
        }
        const paintable = f < 0.3;
        this.stage.classList.toggle("paintable", paintable);
        if (paintable && pointer.inside && !pointer.touch) {
          const x = pointer.x - stage.offset.x;
          const y = pointer.y - stage.offset.y;
          if (x > this.x0 && y > this.y0 && x < this.x0 + this.side && y < this.y0 + this.side) {
            ink.strokeStyle = "#fff";
            ink.lineWidth = 2;
            ink.beginPath();
            if (brush === "rust") ink.arc(x, y, (this.side / 128) * 7, 0, TAU);
            else ink.ellipse(x, y, (this.side / 128) * 4, (this.side / 128) * 12, 0, 0, TAU);
            ink.stroke();
          }
        }
      },
    };
    cleanLeaf();

    // Paint on the big leaf, or on the small copy that stays beside the layers.
    let down = null;
    const brushAt = (e) => {
      const r = down.getBoundingClientRect();
      const big = down === scene.stage;
      if (big && (!scene.side || scene.f > 0.3)) return;
      const side = big ? scene.side : r.width;
      const x = ((e.clientX - r.left - (big ? scene.x0 : 0)) / side) * 128;
      const y = ((e.clientY - r.top - (big ? scene.y0 : 0)) / side) * 128;
      if (x > 0 && y > 0 && x < 128 && y < 128) spot(x, y);
    };
    for (const surface of [scene.stage, drawing]) {
      surface.addEventListener("pointerdown", (e) => {
        down = surface;
        brushAt(e);
      });
      surface.addEventListener("pointermove", (e) => down === surface && brushAt(e));
    }
    addEventListener("pointerup", () => (down = null));
    addEventListener("pointercancel", () => (down = null));

    // Controls
    const brushes = [["rust", "Paint rust"], ["blight", "Paint blight"]].map(([key, name]) =>
      h("button", {
        type: "button",
        "aria-pressed": String(key === brush),
        onclick() {
          brush = key;
          brushes.forEach((b) => b.setAttribute("aria-pressed", String(b === this)));
        },
      }, name),
    );
    const file = h("input.sr", { type: "file", accept: "image/*", id: "leaf-photo" });
    file.addEventListener("change", async () => {
      if (!file.files[0]) return;
      try {
        const image = await createImageBitmap(file.files[0]);
        const side = Math.min(image.width, image.height);
        g.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 128, 128);
        dirty = true;
      } catch {
        window.toast("That picture could not be opened. Try a JPG or PNG.");
      }
      file.value = "";
    });
    $("#controls-leaf").append(
      drawing,
      h("div.picker", { role: "group", "aria-label": "Paint" }, brushes),
      h(
        "p.actions",
        null,
        h("button.button.small.quiet", { type: "button", onclick: cleanLeaf }, "Clean leaf"),
        h("label.button.small.quiet", { for: "leaf-photo" }, "Use my own photo"),
        file,
      ),
    );
    scene.load = () =>
      loadData("live-data/corn-model.js", "LIVE_CORN").then((pack) => {
        net = new window.LeafNet(pack);
        dirty = true;
      });
    return scene;
  }

  // ================================================================ AIR QUALITY
  function airScene(section) {
    const READINGS = 5000;
    const GRID = N - READINGS;
    const MOST = 25;
    const tones = [[0, 122, 92], [245, 160, 0], [226, 62, 20], [128, 12, 92]];
    const pale = tones.map((c) => c.map((v, i) => mix(RGB.sky[i], v, 0.42)));
    let data = null;
    let zx, zy, x01, y01, level;
    let near = null;
    let votes = null;
    let done = 0;
    let k = 7;
    let readout;

    const ask = (qx, qy, most, out) => {
      // Nearest readings by Manhattan distance on scaled values, as in the project.
      const dist = ask.dist;
      let have = 0;
      for (let i = 0; i < READINGS; i++) {
        const d = Math.abs(zx[i] - qx) + Math.abs(zy[i] - qy);
        if (have === most && d >= dist[most - 1]) continue;
        let j = have < most ? have++ : most - 1;
        while (j > 0 && dist[j - 1] > d) {
          dist[j] = dist[j - 1];
          out[j] = out[j - 1];
          j--;
        }
        dist[j] = d;
        out[j] = i;
      }
    };
    ask.dist = new Float32Array(MOST);
    const winner = (list, offset, qx, qy) => {
      const w = [0, 0, 0, 0];
      const n = [0, 0, 0, 0];
      for (let j = 0; j < k; j++) {
        const i = list[offset + j];
        w[level[i]] += 1 / (Math.abs(zx[i] - qx) + Math.abs(zy[i] - qy) + 1e-3);
        n[level[i]]++;
      }
      const c = w.indexOf(Math.max(...w));
      return [c, n[c]];
    };
    const scale = (v, axis) => (axis.range[0] + v * (axis.range[1] - axis.range[0]) - axis.mean) / axis.sd;

    const scene = {
      section,
      stage: $(".demo-stage", section),
      track: $(".demo", section),
      layout() {
        const small = this.w < 560;
        this.box = { l: small ? 26 : 44, t: 12, r: this.w - 10, b: this.h - (small ? 30 : 42) };
        const { l, t, r, b } = this.box;
        this.cols = Math.round(Math.sqrt((GRID * (r - l)) / (b - t)));
        this.rows = Math.floor(GRID / this.cols);
        near = new Uint16Array(GRID * MOST);
        votes = new Uint8Array(GRID);
        done = 0;
      },
      revote() {
        for (let i = 0; i < done; i++) this.settle(i);
      },
      settle(i) {
        const [u, v] = this.cellAt(i);
        votes[i] = winner(near, i * MOST, scale(u, data.x), scale(v, data.y))[0];
      },
      cellAt(i) {
        return [((i % this.cols) + 0.5) / this.cols, 1 - (((i / this.cols) | 0) + 0.5) / this.rows];
      },
      frame(time, dt, progress, px, py) {
        const f = flow(section, progress, 3);
        const { l, t, r, b } = this.box;
        const W = r - l;
        const H = b - t;
        const settled = smooth(clamp(f));
        const asked = smooth(clamp(f - 1));
        if (data && done < GRID) {
          // A few milliseconds of work per frame, so slow machines stay responsive.
          const until = performance.now() + (stage.still ? 1e4 : Math.min(24, dt * 0.45));
          const list = new Array(MOST);
          for (; done < GRID && performance.now() < until; done++) {
            const i = done;
            const [u, v] = this.cellAt(i);
            ask(scale(u, data.x), scale(v, data.y), MOST, list);
            for (let j = 0; j < MOST; j++) near[i * MOST + j] = list[j];
            this.settle(i);
          }
        }
        const left = -stage.offset.x;
        const wide = (this.w + 10 - left) / 1.2;
        for (let i = 0; i < N; i++) {
          // Haze: slow layers of dust drifting across the whole window.
          const depth = 0.3 + luck2[i] * 0.7;
          const hx = left + ((luck[i] * wide * 1.2 + (time * 0.014 + i * 0.37) * depth) % (wide * 1.2)) + 4;
          const hy = this.h * (0.02 + 0.96 * ((i * 0.61803) % 1)) + Math.sin(time / 2300 + luck[i] * 40) * 16;
          if (i < READINGS) {
            const e = smooth(clamp(settled * 1.5 - luck[i] * 0.5));
            goal.x[i] = mix(hx, data ? l + x01[i] * W : hx, e);
            goal.y[i] = mix(hy, data ? b - y01[i] * H : hy, e);
            goal.s[i] = mix(2.5 + depth * 4, W < 500 ? 3.6 : 5, e);
            paint(i, data && e > 0.5 ? tones[level[i]] : RGB.ink);
          } else {
            const j = i - READINGS;
            const inGrid = j < this.cols * this.rows;
            const [u, v] = this.cellAt(j);
            const e = clamp(asked * 1.5 - luck[i] * 0.5);
            if (settled < 1 || !inGrid) {
              goal.x[i] = hx;
              goal.y[i] = hy;
              goal.s[i] = (1.5 + depth * 3) * (1 - smooth(clamp(settled * 1.4)));
              paint(i, [110, 150, 170]);
            } else {
              goal.x[i] = l + u * W;
              goal.y[i] = b - v * H;
              goal.s[i] = j < done ? (W / this.cols) * 0.72 * e : 0;
              paint(i, pale[votes[j]]);
            }
          }
        }
        if (!data) return;
        if (settled > 0.5) this.axes((settled - 0.5) * 2);
        if (asked > 0.6) this.query(time, px, py);
      },
      axes(alpha) {
        const { l, t, r, b } = this.box;
        ink.globalAlpha = alpha;
        ink.strokeStyle = ink.fillStyle = "#210c2c";
        ink.lineWidth = 2;
        ink.beginPath();
        ink.moveTo(l - 6, t);
        ink.lineTo(l - 6, b + 6);
        ink.lineTo(r, b + 6);
        ink.stroke();
        ink.font = font(this.w < 560 ? 13 : 15);
        ink.textBaseline = "top";
        ink.textAlign = "left";
        ink.fillText(data.x.label, l, b + 14);
        ink.textAlign = "right";
        ink.fillText(`${data.x.range[1].toFixed(1)} ${data.x.unit}`, r, b + 14);
        ink.save();
        ink.translate(l - 14, b);
        ink.rotate(-Math.PI / 2);
        ink.textBaseline = "alphabetic";
        ink.textAlign = "left";
        ink.fillText(data.y.label, 0, 0);
        ink.textAlign = "right";
        ink.fillText(`${data.y.range[1].toFixed(0)} ${data.y.unit}`, b - t, 0);
        ink.restore();
        ink.globalAlpha = 1;
      },
      query(time, px, py) {
        const { l, t, r, b } = this.box;
        const inside = pointer.inside && px > l && px < r && py > t && py < b;
        const drift = stage.still ? 4000 : time;
        const x = inside ? px : mix(l, r, 0.42 + Math.sin(drift / 3100) * 0.3);
        const y = inside ? py : mix(t, b, 0.5 + Math.sin(drift / 2300) * 0.36);
        const u = (x - l) / (r - l);
        const v = (b - y) / (b - t);
        const list = [];
        const qx = scale(u, data.x);
        const qy = scale(v, data.y);
        ask(qx, qy, k, list);
        const [c, count] = winner(list, 0, qx, qy);
        const color = `rgb(${tones[c]})`;
        ink.lineWidth = 2;
        for (const i of list) {
          const X = l + x01[i] * (r - l);
          const Y = b - y01[i] * (b - t);
          ink.strokeStyle = "#210c2c";
          ink.beginPath();
          ink.moveTo(x, y);
          ink.lineTo(X, Y);
          ink.stroke();
          ink.fillStyle = `rgb(${tones[level[i]]})`;
          ink.beginPath();
          ink.arc(X, Y, 7, 0, TAU);
          ink.fill();
          ink.stroke();
        }
        ink.fillStyle = "#fff";
        ink.beginPath();
        ink.arc(x, y, 13, 0, TAU);
        ink.fill();
        ink.stroke();
        ink.fillStyle = color;
        ink.beginPath();
        ink.arc(x, y, 7, 0, TAU);
        ink.fill();
        const name = data.classes[c];
        ink.font = font(20, 700);
        const width = ink.measureText(name).width + 26;
        const flip = x + width + 26 > this.w;
        const bx = flip ? x - width - 22 : x + 22;
        ink.fillStyle = "#210c2c";
        ink.beginPath();
        ink.roundRect(bx, y - 19, width, 38, 19);
        ink.fill();
        ink.fillStyle = "#fff";
        ink.textAlign = "left";
        ink.textBaseline = "middle";
        ink.fillText(name, bx + 13, y + 2);
        const co = data.x.range[0] + u * (data.x.range[1] - data.x.range[0]);
        const km = data.y.range[0] + v * (data.y.range[1] - data.y.range[0]);
        const text = `${co.toFixed(1)} ppm of carbon monoxide, ${km.toFixed(0)} km from industry: ${count} of ${k} neighbours say ${name.toLowerCase()}.`;
        if (readout.textContent !== text) readout.textContent = text;
      },
    };
    readout = h("p.readout", null, "Scroll on, then move across the chart.");
    $("#controls-city").append(
      stepper("Neighbours", [1, 3, 7, 15, 25], k, (v) => {
        k = v;
        scene.revote();
      }),
      readout,
      h(
        "ul.legend",
        null,
        ["Good", "Moderate", "Poor", "Hazardous"].map((name, i) =>
          h("li", null, h("i", { style: `background:rgb(${tones[i]})` }), name),
        ),
      ),
    );
    scene.load = () =>
      loadData("live-data/air.js", "LIVE_AIR").then((pack) => {
        const read = (text) => Float32Array.from(unpack(text, Uint16Array), (v) => v / 65535);
        x01 = read(pack.px);
        y01 = read(pack.py);
        level = unpack(pack.c, Uint8Array);
        zx = x01.map((v) => scale(v, pack.x));
        zy = y01.map((v) => scale(v, pack.y));
        data = pack;
        done = 0;
      });
    return scene;
  }

  // ================================================================ CUSTOMERS
  function customerScene(section) {
    const tones = [RGB.turmeric, [255, 74, 140], [72, 210, 200], [255, 255, 255], [255, 112, 40], [150, 130, 255]];
    let data = null;
    let z = null; // three scaled columns
    let flat = null; // positions along the two strongest directions
    let k = 4;
    let centres = null;
    let group = new Uint8Array(N);
    let ticked = 0;
    let rounds = 0;
    let calm = false;
    const list = h("ul.personas", null);
    const status = h("p.readout", null, "");

    function pca() {
      const cov = [0, 1, 2].map((a) => [0, 1, 2].map((b) => {
        let s = 0;
        for (let i = 0; i < N; i++) s += z[a][i] * z[b][i];
        return s / N;
      }));
      const axes = [];
      for (let n = 0; n < 2; n++) {
        let v = [1, 0.7, 0.4];
        for (let it = 0; it < 200; it++) {
          let u = cov.map((row) => row.reduce((s, c, j) => s + c * v[j], 0));
          for (const a of axes) {
            const d = u.reduce((s, c, j) => s + c * a[j], 0);
            u = u.map((c, j) => c - d * a[j]);
          }
          const l = Math.hypot(...u);
          v = u.map((c) => c / l);
        }
        axes.push(v);
      }
      flat = axes.map((a) => {
        const out = new Float32Array(N);
        for (let i = 0; i < N; i++) out[i] = z[0][i] * a[0] + z[1][i] * a[1] + z[2][i] * a[2];
        return out;
      });
      flat.axes = axes;
    }
    function seed() {
      // k-means++ start: each new centre prefers customers far from the others.
      const random = Kolam.seeded((performance.now() * 10) | 0);
      centres = [];
      const gap = new Float32Array(N).fill(1e9);
      let next = (random() * N) | 0;
      for (let c = 0; c < k; c++) {
        const p = [z[0][next], z[1][next], z[2][next]];
        centres.push(p);
        let sum = 0;
        for (let i = 0; i < N; i++) {
          const d = (z[0][i] - p[0]) ** 2 + (z[1][i] - p[1]) ** 2 + (z[2][i] - p[2]) ** 2;
          if (d < gap[i]) gap[i] = d;
          sum += gap[i];
        }
        let r = random() * sum;
        for (next = 0; next < N - 1 && (r -= gap[next]) > 0; next++);
      }
      rounds = 0;
      calm = false;
      assign();
    }
    function assign() {
      const sums = centres.map(() => [0, 0, 0, 0]);
      let changed = 0;
      for (let i = 0; i < N; i++) {
        let best = 0;
        let low = 1e9;
        for (let c = 0; c < centres.length; c++) {
          const p = centres[c];
          const d = (z[0][i] - p[0]) ** 2 + (z[1][i] - p[1]) ** 2 + (z[2][i] - p[2]) ** 2;
          if (d < low) [low, best] = [d, c];
        }
        if (group[i] !== best) changed++;
        group[i] = best;
        const s = sums[best];
        s[0] += z[0][i];
        s[1] += z[1][i];
        s[2] += z[2][i];
        s[3]++;
      }
      return { sums, changed };
    }
    function round() {
      const { sums } = assign();
      let shift = 0;
      centres = centres.map((p, c) => {
        const s = sums[c];
        if (!s[3]) return p;
        const q = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
        shift += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
        return q;
      });
      rounds++;
      if (shift < 0.004 || rounds > 80) {
        calm = true;
        assign();
      }
      describe(sums);
    }
    function describe(sums) {
      status.textContent = calm
        ? `Settled after ${rounds} rounds.`
        : `Round ${rounds}: moving the centres…`;
      const taken = new Set();
      const people = centres.map((p, c) => {
        const [r, f, m] = p;
        const ideas = [
          [r > 1.6, "Gone quiet"],
          [r > 0.5, "Drifting away"],
          [m > 1.1, "Big spenders"],
          [f > 0.7, "Regulars"],
          [m > 0.35, "Good spenders"],
          [f < -0.6 && m < -0.5, "Just browsing"],
          [r < -0.2, "Recent visitors"],
          [true, "In the middle"],
          [true, "Somewhere between"],
          [true, "The rest"],
        ];
        const name = ideas.find(([is, n]) => is && !taken.has(n))[1];
        taken.add(name);
        const real = p.map((v, i) => v * data.cols[i].sd + data.cols[i].mean);
        return { c, name, size: sums[c][3], real };
      });
      people.sort((a, b) => b.size - a.size);
      list.replaceChildren(
        ...people.map((p) =>
          h(
            "li",
            null,
            h("i", { style: `background:rgb(${tones[p.c]})` }),
            h("strong", null, p.name),
            h("span", null, `${Math.round((p.size / N) * 100)}%, ${p.real[1].toFixed(0)} orders, last seen ${p.real[0].toFixed(0)} days ago`),
          ),
        ),
      );
    }

    const scene = {
      section,
      stage: $(".demo-stage", section),
      track: $(".demo", section),
      layout() {},
      frame(time, dt, progress) {
        const f = flow(section, progress, 3);
        if (!data) {
          for (let i = 0; i < N; i++) {
            const r = Math.sqrt(i / N) * Math.min(this.w, this.h) * 0.4;
            goal.x[i] = this.w / 2 + Math.cos(i * GOLD) * r;
            goal.y[i] = this.h / 2 + Math.sin(i * GOLD) * r;
            goal.s[i] = 2.5;
            paint(i, RGB.flour);
          }
          return;
        }
        const flatten = smooth(clamp(f));
        const grouped = f > 1.5;
        if (grouped && !centres) seed();
        if (grouped && !calm && (stage.still || time - ticked > (rounds < 3 ? 520 : 170))) {
          ticked = time;
          do round();
          while (stage.still && !calm);
        }
        const size = Math.min(this.w, this.h * 1.25);
        const unit = size / 8.2;
        const turn = stage.still ? 0.7 : time / 5200;
        const cy = Math.cos(turn);
        const sy = Math.sin(turn);
        const cx = Math.cos(0.42);
        const sx = Math.sin(0.42);
        const mx = this.w / 2;
        const my = this.h / 2;
        for (let i = 0; i < N; i++) {
          const a = z[0][i] - 1;
          const b = z[1][i] - 0.4;
          const c = z[2][i] - 0.6;
          const X = a * cy + c * sy;
          const Z = -a * sy + c * cy;
          const Y = b * cx - Z * sx;
          const deep = b * sx + Z * cx;
          const lens = 6 / (6 + deep * 0.6);
          goal.x[i] = mix(mx + X * unit * lens, mx + (flat[0][i] - flat.side) * unit * 1.15, flatten);
          goal.y[i] = mix(my - Y * unit * lens, my + (flat[1][i] - flat.lift) * unit * 1.15, flatten);
          goal.s[i] = mix(clamp(3.1 * lens, 1.4, 5), 3.3, flatten) * (this.w < 560 ? 0.8 : 1);
          if (goal.y[i] > this.h + 6 || goal.y[i] < -6) goal.s[i] = 0; // stay clear of the words
          paint(i, grouped && centres ? tones[group[i]] : RGB.flour);
        }
        if (grouped && centres)
          centres.forEach((p, c) => {
            const at = flat.axes.map((v) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2]);
            const x = mx + (at[0] - flat.side) * unit * 1.15;
            const y = my + (at[1] - flat.lift) * unit * 1.15;
            ink.lineWidth = 3;
            ink.strokeStyle = "#210c2c";
            ink.fillStyle = `rgb(${tones[c]})`;
            ink.beginPath();
            ink.arc(x, y, 12, 0, TAU);
            ink.fill();
            ink.stroke();
            ink.strokeStyle = "#fff";
            ink.beginPath();
            ink.arc(x, y, 17, 0, TAU);
            ink.stroke();
          });
      },
    };
    $("#controls-clusters").append(
      stepper("Groups", [2, 3, 4, 5, 6], k, (v) => {
        k = v;
        centres = null;
        if (data) seed();
        ticked = 0;
      }),
      status,
      list,
    );
    scene.load = () =>
      loadData("live-data/customers.js", "LIVE_CUSTOMERS").then((pack) => {
        z = pack.cols.map((c) =>
          Float32Array.from(unpack(c.v, Uint16Array), (v) => (c.lo + (v / 65535) * (c.hi - c.lo) - c.mean) / c.sd),
        );
        pca();
        const centre = flat.map((v) => {
          const sorted = Float32Array.from(v).sort();
          return (sorted[(N * 0.004) | 0] + sorted[(N * 0.99) | 0]) / 2;
        });
        [flat.side, flat.lift] = centre;
        data = pack;
      });
    return scene;
  }

  // ================================================================ PULSE
  function pulseScene(section) {
    const COLS = 720;
    const trace = new Float32Array(COLS);
    const bump = (p, at, wide, high) => high * Math.exp(-(((p - at) / wide) ** 2));
    const beat = (p) =>
      bump(p, 0.16, 0.035, 0.13) + bump(p, 0.285, 0.012, -0.16) + bump(p, 0.32, 0.015, 1) +
      bump(p, 0.355, 0.014, -0.34) + bump(p, 0.58, 0.055, 0.26);
    let bpm = 72;
    let phase = 0;
    let head = 0;
    let taps = [];
    let kick = 0;
    for (let i = 0; i < COLS; i++) trace[i] = beat(((i / COLS) * 5) % 1);

    const big = h("strong", null, "72");
    const verdict = h("p.readout", { "aria-live": "polite" }, "A resting pulse I made up. Tap to replace it with yours.");
    const field = h("input", { type: "text", inputmode: "numeric", id: "reading", maxlength: "6", value: "72" });
    function check(raw) {
      const text = raw.trim();
      const value = Number(text);
      let message;
      let good = false;
      if (!text) message = "Nothing to check yet.";
      else if (!Number.isFinite(value)) message = `“${text}” is not a number, so it stops here.`;
      else if (value < 25 || value > 230) message = `${text} is outside what a person’s pulse can be, so it never reaches the AI.`;
      else {
        good = true;
        bpm = value;
        message = `${Math.round(value)} passes the check. In the app, Gemini would now put it into words.`;
      }
      big.textContent = good ? Math.round(value) : "–";
      verdict.textContent = message;
      verdict.classList.toggle("bad", !good);
    }
    field.addEventListener("input", () => check(field.value));
    const tap = h("button.button.tap", { type: "button" }, "Tap your pulse");
    tap.addEventListener("pointerdown", (e) => e.preventDefault());
    const onTap = (e) => {
      const now = e.timeStamp; // when it happened, even if the page was busy
      if (taps.length && now - taps[taps.length - 1] > 2600) taps = [];
      taps.push(now);
      taps = taps.slice(-9);
      phase = 0.3;
      kick = 1;
      const left = 4 - taps.length;
      tap.textContent = left > 0 ? `${left} more` : "Keep going";
      if (left <= 0) {
        const rate = Math.round((60000 * (taps.length - 1)) / (now - taps[0]));
        field.value = String(rate);
        check(field.value);
      }
    };
    tap.addEventListener("click", onTap);
    $("#controls-pulse").append(
      h("p.bpm", null, big, " beats a minute"),
      h("p.actions", null, tap),
      h("div.field", null, h("label", { for: "reading" }, "Or try to fool the check"), field),
      verdict,
    );

    return {
      section,
      stage: $(".demo-stage", section),
      track: $(".demo", section),
      layout() {},
      frame(time, dt) {
        flow(section, 0, 1);
        const steps = Math.max(0, Math.round((dt / 5200) * COLS));
        const before = phase;
        for (let s = 0; s < steps; s++) {
          phase = (phase + (bpm / 60) * (5.2 / COLS)) % 1;
          head = (head + 1) % COLS;
          trace[head] = beat(phase);
        }
        if (before < 0.32 && phase >= 0.32) kick = 1;
        kick *= Math.pow(0.9, dt / 16.7);
        const base = this.h * 0.62;
        const tall = this.h * 0.52;
        for (let i = 0; i < N; i++) {
          const at = luck[i] * COLS;
          const c = at | 0;
          const age = ((head - c + COLS) % COLS) / COLS;
          const past = trace[(c + COLS - 1) % COLS];
          const v = mix(past, trace[c], luck2[i]);
          const steep = Math.min(1, Math.abs(trace[c] - past) * 9);
          const crumb = i % 7 === 0;
          const scatter = ((i * 0.7548) % 1) - 0.5;
          goal.x[i] = (at / COLS) * this.w + scatter * 3;
          goal.y[i] =
            base - v * tall + scatter * (13 - steep * 5) +
            (crumb ? age * age * this.h * 0.55 * (0.2 + luck2[i]) : 0);
          const fade = age < 0.004 ? 1.5 : Math.pow(1 - age, 0.75);
          goal.s[i] = age > 0.965 ? 0 : (this.w < 700 ? 0.72 : 1) * (3.2 + steep * 4.6 + kick * 2.6 * (age < 0.2 ? 1 - age * 5 : 0)) * fade;
          paint(i, crumb ? [255, 196, 184] : RGB.flour);
        }
        const x = (head / COLS) * this.w;
        const y = base - trace[head] * tall;
        ink.fillStyle = "#ffbd14";
        ink.beginPath();
        ink.arc(x, y, 11 + kick * 12, 0, TAU);
        ink.fill();
      },
    };
  }

  // ================================================================ A KOLAM FROM WORDS
  function wordScene(section, area, text, colors, dotColor) {
    const scene = {
      section,
      stage: area,
      push: 70,
      text,
      layout() {
        this.draw(this.text, true);
      },
      draw(words, still) {
        this.text = words;
        const size = Math.min(this.w, this.h) * 0.96;
        const k = (this.kolam = Kolam.fromText(words, size));
        k.gates.forEach((g, i) => (g.state = k.target[i]));
        k.shape(1);
        k.trace();
        this.flour = new Flour(k, {
          dot: k.step * 0.2,
          line: Math.max(3, k.step * 0.085),
          dotColor,
          colors,
        });
        if (!still && !stage.still) {
          k.gates.forEach((g) => (g.state = 0));
          k.shape(1);
        }
        this.queue = k.gates
          .map((g, i) => ({ i, at: 300 + (Math.hypot(g.x, g.y) / size) * 1600 }))
          .sort((a, b) => a.at - b.at);
        this.began = stage.now;
        this.moving = this.fresh = true;
      },
      frame(time, dt) {
        const k = this.kolam;
        while (this.queue.length && this.queue[0].at < time - this.began) {
          const { i } = this.queue.shift();
          k.gates[i].state = k.target[i];
          this.moving = true;
        }
        if (this.moving || this.fresh) {
          this.moving = k.shape(1 - Math.pow(0.87, (dt || 16) / 16.7)) || this.queue.length > 0;
          this.flour.place(this.w / 2, this.h / 2);
          if (this.fresh) this.flour.tint();
          this.fresh = false;
        }
        const wave = stage.still ? -1 : ((time % 4200) / 4200) * this.w * 0.9;
        this.flour.size(wave, this.w / 2, this.h / 2);
      },
    };
    return scene;
  }

  // ================================================================ TOOLKIT
  const toolkit = {
    section: $("#toolkit"),
    stage: $("#skills"),
    group: -1,
    layout() {
      const box = this.stage.getBoundingClientRect();
      const cols = getComputedStyle($(".skill-row")).gridTemplateColumns.split(" ").length;
      const cells = [];
      let line = 0;
      document.querySelectorAll(".skill-row").forEach((row, g) => {
        const skills = [...row.querySelectorAll(".skill")];
        skills.forEach((s, i) => {
          const r = s.getBoundingClientRect();
          cells.push({
            i: i % cols,
            j: line + Math.floor(i / cols),
            x: r.left - box.left + r.width / 2,
            y: r.top - box.top + r.height / 2,
            hx: r.width / 2,
            hy: r.height / 2,
            g,
          });
        });
        line += Math.ceil(skills.length / cols);
      });
      const k = (this.kolam = new Kolam(cells));
      this.whole = k.solve(k.gates.map((g) => (g.vertical ? Kolam.CROSS : Kolam.CROSS)));
      k.gates.forEach((g, i) => (g.state = this.whole[i]));
      k.shape(1);
      k.trace();
      this.flour = new Flour(k, {
        dot: 0,
        line: this.w < 700 ? 4 : 6.4,
        colors: [RGB.neel, RGB.rani],
      });
      this.choose(this.group);
    },
    choose(g) {
      this.group = g;
      if (!this.kolam) return;
      const k = this.kolam;
      k.gates.forEach((gate, i) => {
        const a = k.nodes[gate.a].g === g;
        const b = k.nodes[gate.b].g === g;
        gate.state = g < 0 ? this.whole[i] : a !== b ? Kolam.WALL : Kolam.CROSS;
      });
      k.trace();
      const { tone } = this.flour;
      for (let a = 0; a < tone.length; a++) tone[a] = k.nodes[a >> 2].g === g ? 1 : 0;
      this.flour.tint();
      this.moving = true;
    },
    enter() {
      this.flour?.tint();
      this.moving = true;
    },
    frame(time, dt) {
      if (this.moving) {
        this.moving = this.kolam.shape(stage.still ? 1 : 1 - Math.pow(0.9, (dt || 16) / 16.7));
        this.flour.place();
        this.flour.tint();
      }
      const wave = stage.still ? -1 : ((time % 5000) / 5000) * this.w * 1.2;
      this.flour.size(wave, 0, 0);
      if (this.group >= 0)
        for (let i = 0; i < N; i++)
          if (!this.flour.tone[this.flour.arc[i]]) goal.s[i] *= 0.42;
    },
  };
  $("#group-text").textContent = window.SKILL_TEXT[0];
  $("#group-picker").addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    const g = Number(button.dataset.group);
    $("#group-picker").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    document.querySelectorAll(".skill-row").forEach((r, i) => r.classList.toggle("dim", g >= 0 && i !== g));
    $("#group-text").textContent = window.SKILL_TEXT[g + 1];
    toolkit.choose(g);
  });

  // ================================================================ JOURNEY
  const journey = {
    section: $("#journey"),
    stage: $("#milestones"),
    layout() {
      const box = this.stage.getBoundingClientRect();
      const small = this.w < 700;
      const cells = [...this.stage.querySelectorAll(".stop")].map((s, j) => {
        const r = s.getBoundingClientRect();
        return {
          i: 0,
          j,
          x: r.left - box.left + r.width / 2,
          y: r.top - box.top + r.height / 2,
          hx: small ? 20 : 44,
          hy: small ? 34 : 60,
        };
      });
      const k = (this.kolam = new Kolam(cells));
      k.gates.forEach((g) => (g.state = Kolam.CROSS));
      k.shape(1);
      k.trace();
      this.flour = new Flour(k, {
        dot: small ? 16 : 26,
        line: small ? 4 : 6.4,
        dotColor: RGB.turmeric,
        colors: [RGB.flour, RGB.flour],
      });
      this.flour.place();
      this.flour.tint();
      this.fresh = true;
      this.items = [...this.stage.querySelectorAll("li")];
      this.shown = -1;
    },
    enter() {
      this.fresh = true;
    },
    frame(time) {
      if (this.fresh) {
        this.flour.place();
        this.flour.tint();
        this.fresh = false;
      }
      const tip = stage.still ? 1e6 : stage.height * 0.72 - stage.offset.y;
      for (let i = 0; i < N; i++) {
        const on = clamp((tip - goal.y[i]) / 46);
        const s = i < this.flour.count ? this.flour.dot : this.flour.line * (0.72 + luck2[i] * 0.42);
        // Loose flour gathers just ahead of the finished line.
        goal.s[i] = on ? s * on : i % 5 ? 0 : clamp(1 - (goal.y[i] - tip) / 220) * 2.2;
      }
      this.kolam.nodes.forEach((n, j) => this.items[j].classList.toggle("reached", n.y < tip));
      void time;
    },
  };

  // ================================================================ CONTACT
  const contact = wordScene($("#contact"), $(".contact-stage"), window.PORTFOLIO.profile.shortName || "Sathwik", LOOPS, RGB.turmeric);
  const visitor = $("#visitor");
  let waiting;
  visitor.addEventListener("input", () => {
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      const name = visitor.value.trim() || window.PORTFOLIO.profile.shortName;
      if (name === contact.text) return;
      if (!contact.ready) return void (contact.text = name);
      contact.draw(name);
      stage.refly(1100);
      const { nodes } = contact.kolam;
      $("#name-note").textContent = visitor.value.trim()
        ? `${name}: ${nodes.length} dots, one line. Same name, same drawing, every time.`
        : "Every name draws its own kolam. Yours stays in this browser.";
    }, 220);
  });
  $("#hello").addEventListener("submit", (e) => {
    e.preventDefault();
    const { email, shortName } = window.PORTFOLIO.profile;
    const name = visitor.value.trim();
    const subject = name ? `Hello from ${name}` : "Hello";
    const body = `Hi ${shortName},\n\n\n\n${name}`;
    location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
  $("#save-kolam").addEventListener("click", () => {
    const name = contact.text;
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 1500;
    const g = c.getContext("2d");
    g.fillStyle = stage.PALETTE.rani;
    g.fillRect(0, 0, 1200, 1500);
    const k = Kolam.fromText(name, 980);
    k.gates.forEach((gate, i) => (gate.state = k.target[i]));
    k.shape(1);
    g.save();
    g.translate(600, 610);
    g.strokeStyle = "#fff";
    g.lineWidth = k.step * 0.085;
    g.lineCap = "round";
    for (let a = 0; a < k.arcCount; a++) {
      const p = k.curves.subarray(a * 8, a * 8 + 8);
      g.beginPath();
      g.moveTo(p[0], p[1]);
      g.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
      g.stroke();
    }
    g.fillStyle = stage.PALETTE.turmeric;
    for (const n of k.nodes) {
      g.beginPath();
      g.arc(n.x, n.y, k.step * 0.1, 0, TAU);
      g.fill();
    }
    g.restore();
    g.fillStyle = "#fff";
    let size = 130;
    do g.font = font((size -= 6), 800);
    while (g.measureText(name).width > 1060 && size > 24);
    g.textAlign = "left";
    g.fillText(name, 70, 1330);
    g.font = font(34, 500);
    g.fillText(`${k.nodes.length} dots, one line. Drawn at ${location.host || "Sathwik’s portfolio"}`, 72, 1412);
    c.toBlob((blob) => {
      const a = h("a", { href: URL.createObjectURL(blob), download: `kolam-${name.replace(/[^\p{L}\p{N}]+/gu, "-") || "drawing"}.png` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      window.toast("Saved. Have a look in your downloads.");
    });
  });

  // ================================================================ PUT TOGETHER
  const makers = { leaf: leafScene, city: airScene, clusters: customerScene, pulse: pulseScene };
  const projects = [...document.querySelectorAll(".project")].map((section) => {
    const make = makers[section.dataset.scene];
    if (make) return make(section);
    const scene = wordScene(section, $(".demo-stage", section), section.dataset.title, LOOPS, RGB.turmeric);
    if ("image" in section.dataset) scene.frame = () => goal.s.fill(0);
    return scene;
  });
  stage.scenes = [hero, portrait, ...projects, toolkit, journey, contact];

  // Fetch each project's data shortly before it is needed.
  const soon = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          soon.unobserve(e.target);
          projects.find((p) => p.section === e.target)?.load?.().catch(() => {
            window.toast("One of the live demos could not load. The project links still work.");
          });
        }
    },
    { rootMargin: "150% 0px" },
  );
  projects.forEach((p) => soon.observe(p.section));
};
