// Run with: node tests/run.cjs   (no installation needed)
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const Kolam = require("../js/kolam.js");
const LeafNet = require("../js/net.js");
const here = (p) => path.join(__dirname, "..", p);
const load = (file, name) => {
  const window = {};
  new Function("window", fs.readFileSync(here(file), "utf8"))(window);
  return window[name];
};
const grid = (w, h, skip = () => false) => {
  const cells = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if (!skip(i, j)) cells.push({ i, j, x: i * 10, y: j * 10, hx: 5, hy: 5 });
  return new Kolam(cells);
};
const set = (k, state) => {
  k.gates.forEach((g) => (g.state = state));
  return k.trace();
};
const greatest = (a, b) => (b ? greatest(b, a % b) : a);

const tests = {
  "closed gates give every dot its own loop"() {
    assert.equal(set(grid(6, 5), Kolam.WALL), 30);
  },
  "all-crossing w x h grid has gcd(w, h) loops, as in the maths of mirror curves"() {
    for (const [w, h] of [[3, 4], [4, 6], [5, 5], [6, 9], [7, 1]])
      assert.equal(set(grid(w, h), Kolam.CROSS), greatest(w, h), `${w}x${h}`);
  },
  "solve always reaches one line on a connected grid with a hole in it"() {
    for (let seed = 0; seed < 25; seed++) {
      const k = grid(12, 8, (i, j) => i > 2 && i < 8 && j > 2 && j < 6);
      const states = k.solve(k.pattern(seed, 5.5, 3.5));
      k.gates.forEach((g, i) => (g.state = states[i]));
      assert.equal(k.trace(), 1, `seed ${seed}`);
    }
  },
  "the same name always gives the same kolam, in one line"() {
    for (const name of ["Ada", "Sathwik", "ß", "a much longer visitor name", "李"]) {
      const a = Kolam.fromText(name, 100);
      assert.deepEqual(a.target, Kolam.fromText(name, 100).target);
      a.gates.forEach((g, i) => (g.state = a.target[i]));
      assert.equal(a.trace(), 1, name);
    }
  },
  "arcs meet end to end, so the drawn line has no gaps"() {
    const k = Kolam.fromText("gap check", 100);
    k.gates.forEach((g, i) => (g.state = k.target[i]));
    k.shape(1);
    const ends = (a) => [k.point(a, 0), k.point(a, 1)];
    for (const g of k.gates)
      for (const [p, q] of k.links(g)) {
        const gap = Math.min(
          ...ends(p).flatMap((e) => ends(q).map((f) => Math.hypot(e[0] - f[0], e[1] - f[1]))),
        );
        assert.ok(gap < 1e-3, `gap of ${gap}`);
      }
  },
  "the leaf network matches the Keras reference scores"() {
    const pack = load("live-data/corn-model.js", "LIVE_CORN");
    const net = new LeafNet(pack);
    for (const check of pack.checks) {
      const scores = net.run(new Float32Array(128 * 128 * 3).fill(check.fill));
      scores.forEach((s, i) => assert.ok(Math.abs(s - check.scores[i]) < 1e-3));
    }
  },
  "data.js is importable by the editor and every link is usable"() {
    const text = fs.readFileSync(here("data.js"), "utf8");
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const data = JSON.parse(json);
    for (const p of data.projects) assert.ok(p.id && p.title && p.tech.length, p.title);
    assert.ok(!/YOUR_/.test(json), "placeholder link left in data.js");
  },
  "every file the pages ask for exists"() {
    for (const page of ["index.html", "editor.html"]) {
      const html = fs.readFileSync(here(page), "utf8");
      for (const [, ref] of html.matchAll(/(?:src|href)="([^"#:?]+)"/g))
        assert.ok(fs.existsSync(here(ref)), `${page} -> ${ref}`);
    }
  },
};

let failed = 0;
for (const [name, run] of Object.entries(tests)) {
  try {
    run();
    console.log("ok    " + name);
  } catch (error) {
    failed++;
    console.log("FAIL  " + name + "\n      " + error.message);
  }
}
process.exit(failed ? 1 : 0);
