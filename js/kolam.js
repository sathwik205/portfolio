/* THE KOLAM ENGINE
 * A kolam is drawn by looping a line around a grid of dots.
 *
 * Every dot is wrapped by four short arcs (one per quadrant). Where two dots are
 * neighbours there is a "gate" that decides how their arcs meet:
 *   WALL   each line turns back around its own dot
 *   CROSS  the lines swap sides and cross over
 *   JOIN   the lines run past side by side
 * Following the arcs through every gate gives closed loops. Changing one gate where
 * two different loops meet always fuses them into one, which is how solve() works.
 *
 * No DOM and no drawing in this file, so it can be tested with Node.
 */
(function (root) {
  "use strict";
  const WALL = 0;
  const CROSS = 1;
  const JOIN = 2;
  // Quadrants
  const NE = 0;
  const SE = 1;
  const SW = 2;
  const NW = 3;
  // For each side (N, E, S, W): the two quadrants that touch it.
  const SIDE_ARCS = [
    [NW, NE],
    [NE, SE],
    [SW, SE],
    [NW, SW],
  ];

  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return h >>> 0;
  }

  class Kolam {
    /** cells: [{i, j, x, y, hx, hy}]. hx/hy are the half sizes used at open edges. */
    constructor(cells) {
      this.nodes = cells;
      const at = new Map(cells.map((c, n) => [c.i + "," + c.j, n]));
      this.gates = [];
      this.sideGate = new Int32Array(cells.length * 4).fill(-1);
      cells.forEach((c, n) => {
        const right = at.get(c.i + 1 + "," + c.j);
        const below = at.get(c.i + "," + (c.j + 1));
        if (right !== undefined) this.addGate(n, right, 1, 3);
        if (below !== undefined) this.addGate(n, below, 2, 0);
      });
      this.arcCount = cells.length * 4;
      this.loop = new Int32Array(this.arcCount);
      this.curves = new Float32Array(this.arcCount * 8);
      this.trace();
      this.shape(1);
    }

    addGate(a, b, sideA, sideB) {
      const A = this.nodes[a];
      const B = this.nodes[b];
      this.sideGate[a * 4 + sideA] = this.gates.length;
      this.sideGate[b * 4 + sideB] = this.gates.length;
      this.gates.push({
        a,
        b,
        vertical: sideA === 2,
        x: (A.x + B.x) / 2,
        y: (A.y + B.y) / 2,
        state: WALL,
        mix: [1, 0, 0], // animated blend between the three states
      });
    }

    /** Pairs of arc ends that meet at a gate in a given state. */
    links(gate, state = gate.state) {
      const a = gate.a * 4;
      const b = gate.b * 4;
      if (gate.vertical) {
        if (state === CROSS) return [[a + SE, b + NW], [a + SW, b + NE]];
        if (state === JOIN) return [[a + SE, b + NE], [a + SW, b + NW]];
        return [[a + SE, a + SW], [b + NE, b + NW]];
      }
      if (state === CROSS) return [[a + NE, b + SW], [a + SE, b + NW]];
      if (state === JOIN) return [[a + NE, b + NW], [a + SE, b + SW]];
      return [[a + NE, a + SE], [b + NW, b + SW]];
    }

    /** Label every arc with the loop it belongs to. Largest loop is always 0. */
    trace() {
      const parent = Int32Array.from({ length: this.arcCount }, (_, i) => i);
      const find = (i) => {
        while (parent[i] !== i) i = parent[i] = parent[parent[i]];
        return i;
      };
      const join = (a, b) => {
        parent[find(a)] = find(b);
      };
      for (let n = 0; n < this.nodes.length; n++)
        for (let s = 0; s < 4; s++)
          if (this.sideGate[n * 4 + s] < 0)
            join(n * 4 + SIDE_ARCS[s][0], n * 4 + SIDE_ARCS[s][1]);
      for (const gate of this.gates) for (const [p, q] of this.links(gate)) join(p, q);

      const sizes = new Map();
      for (let i = 0; i < this.arcCount; i++) {
        const r = find(i);
        sizes.set(r, (sizes.get(r) || 0) + 1);
      }
      const order = [...sizes].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      const rank = new Map(order.map(([r], k) => [r, k]));
      for (let i = 0; i < this.arcCount; i++) this.loop[i] = rank.get(find(i));
      this.loops = order.length;
      return this.loops;
    }

    /** True when the two lines passing through a gate belong to different loops. */
    splits(gate) {
      const [first, second] = this.links(gate);
      return this.loop[first[0]] !== this.loop[second[0]];
    }

    /** Choose gate states from a seed, mirrored left/right and up/down about (ci, cj). */
    pattern(seed, ci, cj, mood = 0.74) {
      return this.gates.map((g) => {
        const A = this.nodes[g.a];
        const u = Math.round(Math.abs(A.i + (g.vertical ? 0 : 0.5) - ci) * 2);
        const v = Math.round(Math.abs(A.j + (g.vertical ? 0.5 : 0) - cj) * 2);
        const [lo, hi] = [Math.min(u, v), Math.max(u, v)];
        const r = seeded(seed + lo * 7919 + hi * 104729)();
        return r < mood ? CROSS : r < mood + (1 - mood) * 0.72 ? JOIN : WALL;
      });
    }

    /** Work out the fewest-touch changes that leave a single unbroken line. */
    solve(states) {
      const keep = this.gates.map((g) => g.state);
      const start = states || keep;
      this.gates.forEach((g, i) => (g.state = start[i]));
      this.trace();
      let guard = this.gates.length * 2;
      while (this.loops > 1 && guard--) {
        const gate = this.gates.find((g) => this.splits(g));
        if (!gate) break; // the grid is in separate islands
        gate.state = gate.state === CROSS ? JOIN : CROSS;
        this.trace();
      }
      const solved = this.gates.map((g) => g.state);
      this.gates.forEach((g, i) => (g.state = keep[i]));
      this.trace();
      return solved;
    }

    /** Ease the drawn shape towards the gate states. Returns true while it moves. */
    shape(ease) {
      let moving = false;
      for (const g of this.gates)
        for (let s = 0; s < 3; s++) {
          const goal = g.state === s ? 1 : 0;
          const gap = goal - g.mix[s];
          if (Math.abs(gap) > 0.002) {
            g.mix[s] += gap * ease;
            moving = true;
          } else g.mix[s] = goal;
        }
      const out = new Float32Array(4);
      for (let n = 0; n < this.nodes.length; n++)
        for (let q = 0; q < 4; q++) {
          const o = (n * 4 + q) * 8;
          const vert = q === NE || q === NW ? 0 : 2;
          const horz = q === NE || q === SE ? 1 : 3;
          this.end(n, vert, horz, out);
          const [x0, y0, tx0, ty0] = out;
          this.end(n, horz, vert, out);
          const [x1, y1, tx1, ty1] = out;
          const reach = Math.hypot(x1 - x0, y1 - y0) * 0.41;
          this.curves[o] = x0;
          this.curves[o + 1] = y0;
          this.curves[o + 2] = x0 + tx0 * reach;
          this.curves[o + 3] = y0 + ty0 * reach;
          this.curves[o + 4] = x1 + tx1 * reach;
          this.curves[o + 5] = y1 + ty1 * reach;
          this.curves[o + 6] = x1;
          this.curves[o + 7] = y1;
        }
      return moving;
    }

    /** Vector from a dot to the middle of one of its sides. */
    reach(n, side) {
      const c = this.nodes[n];
      const g = this.gates[this.sideGate[n * 4 + side]];
      if (g) return side === 0 || side === 2 ? [0, g.y - c.y] : [g.x - c.x, 0];
      return [
        [0, -c.hy],
        [c.hx, 0],
        [0, c.hy],
        [-c.hx, 0],
      ][side];
    }

    /** Position and inward direction of an arc where it touches `side`. */
    end(n, side, other, out) {
      const c = this.nodes[n];
      const u = this.reach(n, side);
      const v = this.reach(n, other);
      const g = this.gates[this.sideGate[n * 4 + side]];
      const [wall, cross, join] = g ? g.mix : [1, 0, 0];
      const lu = Math.hypot(u[0], u[1]) || 1;
      const lv = Math.hypot(v[0], v[1]) || 1;
      const along = wall * 0.76 + cross + join;
      const across = join * 0.4;
      out[0] = c.x + u[0] * along + v[0] * across;
      out[1] = c.y + u[1] * along + v[1] * across;
      const inward = cross * 0.62 + join;
      const sideways = wall + cross * 0.78;
      const tx = (-u[0] / lu) * inward + (v[0] / lv) * sideways;
      const ty = (-u[1] / lu) * inward + (v[1] / lv) * sideways;
      const l = Math.hypot(tx, ty) || 1;
      out[2] = tx / l;
      out[3] = ty / l;
    }

    lengths() {
      const L = new Float32Array(this.arcCount);
      for (let a = 0; a < this.arcCount; a++) {
        let px = this.curves[a * 8];
        let py = this.curves[a * 8 + 1];
        for (let k = 1; k <= 6; k++) {
          const [x, y] = this.point(a, k / 6);
          L[a] += Math.hypot(x - px, y - py);
          px = x;
          py = y;
        }
      }
      return L;
    }

    point(arc, t) {
      const c = this.curves;
      const o = arc * 8;
      const m = 1 - t;
      const a = m * m * m;
      const b = 3 * m * m * t;
      const d = 3 * m * t * t;
      const e = t * t * t;
      return [
        a * c[o] + b * c[o + 2] + d * c[o + 4] + e * c[o + 6],
        a * c[o + 1] + b * c[o + 3] + d * c[o + 5] + e * c[o + 7],
      ];
    }

    nearestGate(x, y) {
      let best = -1;
      let gap = Infinity;
      this.gates.forEach((g, i) => {
        const d = Math.hypot(g.x - x, g.y - y);
        if (d < gap) [best, gap] = [i, d];
      });
      return { index: best, distance: gap };
    }
  }

  /** A symmetric figure for a piece of text: same words, same drawing. */
  Kolam.fromText = function (text, size) {
    const seed = hash(text.trim().toLowerCase());
    const random = seeded(seed);
    const n = 7 + 2 * Math.floor(random() * 2); // 7 or 9 dots wide
    const mid = (n - 1) / 2;
    const kind = Math.floor(random() * 3);
    const step = size / (n + 0.4);
    const cells = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const u = Math.abs(i - mid);
        const v = Math.abs(j - mid);
        const inside =
          kind === 0
            ? u + v <= mid // diamond
            : kind === 1
              ? u + v <= mid * 1.5 // octagon
              : Math.min(u, v) <= mid - 2 || u + v <= mid; // stepped cross
        if (inside)
          cells.push({
            i,
            j,
            x: (i - mid) * step,
            y: (j - mid) * step,
            hx: step / 2,
            hy: step / 2,
          });
      }
    const kolam = new Kolam(cells);
    kolam.target = kolam.solve(kolam.pattern(seed, mid, mid, 0.5 + random() * 0.3));
    kolam.step = step;
    kolam.seed = seed;
    return kolam;
  };

  Object.assign(Kolam, { WALL, CROSS, JOIN, seeded, hash });
  root.Kolam = Kolam;
  if (typeof module !== "undefined") module.exports = Kolam;
})(typeof window === "undefined" ? globalThis : window);
