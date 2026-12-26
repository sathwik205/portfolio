import Lenis from 'lenis';
import { LensScene, pose, project } from './lens.js';
import { SeqScene } from './seq.js';
import { damp, clamp, mix, smooth, pumpUploads } from './gl.js';
import loupe from './loupe.json';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const FONT = 'Archivo, "Helvetica Neue", Arial, sans-serif';
let vw = innerWidth, vh = innerHeight, phone = vw < 760, dpr = 1;
const pointer = { x: 0, y: 0, tx: 0, ty: 0, cx: -1, cy: -1, on: false };

let lenis = null;
if (!calm && !touch) { lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.95, anchors: true }); window.lenis = lenis; }

// ---------- sections
const sections = $$('.scene').map((el) => ({ el, name: el.dataset.scene, stage: $('.stage', el), canvas: $('canvas', el), top: 0, h: 0, q: 0, vis: false }));
const by = Object.fromEntries(sections.map((s) => [s.name, s]));
const blocks = Object.fromEntries($$('[data-block]').map((el) => [el.dataset.block, { el, v: -1 }]));
function show(name, v, dy = 26) { // eased by the caller; writes only when it changed
  const b = blocks[name]; if (!b) return; v = clamp(v); if (Math.abs(v - b.v) < 0.002 && v !== 0 && v !== 1) return; if (v === b.v) return; b.v = v;
  b.el.style.opacity = v.toFixed(3); b.el.style.transform = `translate3d(0,${((1 - v) * dy).toFixed(2)}px,0)`; b.el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
}

// ---------- the loupe: opening and statement
const lens = by.lens, L = new LensScene(lens.canvas, loupe);
const NAME = { desk: { w: 5.92, x: -4.1, y: [1.46, 0.23], lines: ['Sathwik Sai', 'Veerapuneni'] }, phone: { w: 3.42, x: -2.36, y: [1.58, 0.92, 0.26], lines: ['Sathwik', 'Sai', 'Veerapuneni'] } };
const emWidth = (text, weight, sp) => { const g = document.createElement('canvas').getContext('2d'); g.font = `${weight} 200px ${FONT}`; g.letterSpacing = `${200 * sp}px`; return g.measureText(text).width / 200; };
const STMT = ['I train small', 'models from scratch,', 'then build the apps', 'that put them to use.'];
const view = { K: 1, cx: 0, cy: 0, f0: [0, 0] }; let K0, K1, FEED;
function layoutLens() {
  if (!L.gl) return;
  const base = (85 / 36) * Math.min(vw, vh * 1.6);
  K0 = phone ? (0.72 * vw * 15.5) / 2.72 : base; K1 = phone ? (0.96 * vw * 11.9) / 2.72 : Math.min(base * 1.04, (0.85 * vh * 11.9) / 2.72);
  FEED = phone ? 5.4 : 4.7;
  const nm = phone ? NAME.phone : NAME.desk, size = nm.w / emWidth('Veerapuneni', 560, -0.035), lines = nm.lines.map((text, i) => ({ text, size, x: nm.x, y: nm.y[i] })), ppu = (K0 / 15.5) * dpr * 1.35;
  const xs = Math.min(...lines.map((l) => l.x)), top = Math.max(...lines.map((l) => l.y)), bot = Math.min(...lines.map((l) => l.y)), sz = lines[0].size;
  L.text('name', lines, [xs - 0.2, bot - sz * 0.34, nm.w + 0.4, top - bot + sz * 1.3], ppu, FONT);
  const ss = 0.172, lh = 0.196; L.text('stmt', STMT.map((text, i) => ({ text, size: ss, x: 0, y: (1.5 - i) * lh - 0.055, weight: 540 })), [-1.1, -0.72, 2.2, 1.44], (K1 / 11.9) * dpr * 1.45, FONT, -0.028, 'center');
  L.state.stmtO = [0, -FEED];
}
const intro = { t: calm ? 9 : 0, go: calm };
function drawLens(dt, now) {
  if (!L.gl || !L.ready || !intro.go) return;
  const s = L.state, q = lens.q; intro.t += dt;
  const e = 1 - Math.pow(1 - clamp(intro.t / 2.1), 4); const ip = calm ? 0 : 0.30 * (1 - e) * (intro.explode ? 1 : 0);
  const sp = clamp((q - 0.05) / 0.57); s.p = Math.max(ip, calm ? 0 : mix(sp, sp * sp * (3 - 2 * sp), 0.35));
  s.feed = -FEED * smooth(0.02, 0.64, q); s.blurN = 0.11 * Math.pow(1 - clamp(intro.t / 1.7), 2.2);
  const k = pose(s.p).k; s.blurS = q < 0.2 ? 9 : 0.012 + 0.0 + 0.2 * smooth(0.0, 0.5, k) + 0.05 * (1 - smooth(0.5, 0.62, q)); if (q > 0.6) s.blurS = 0.2 * smooth(0.0, 0.5, k);
  const idle = calm ? 0 : Math.sin(now * 0.32) * 1.05, sw = 2 + (idle + pointer.x * 0.85) * (1 - smooth(0.0, 0.045, q)) - 1.2 * (1 - e) * (intro.explode ? 0 : 1);
  s.sweep = clamp(sw, 0, 4); s.gain = 1;
  s.off[0] = pointer.x * -7 * (1 - smooth(0, 0.5, q)); s.off[1] = pointer.y * -5 * (1 - smooth(0, 0.5, q));
  const c = pose(s.p); view.K = mix(K0, K1, smooth(0, 1, s.p)) * (phone ? 1 - 0.16 * k / 0.62 : 1); view.cx = vw / 2;
  if (phone) { const o = project(c, [0, 0, 0.3]); view.f0 = [o[0], o[1]]; view.cx = mix(20 + 2.36 * K0 / 15.5, vw / 2, smooth(0, 0.6, s.p)); view.cy = vh * mix(0.5, 0.39, smooth(0, 1, s.p)); } else { view.f0 = [0, 0]; view.cy = vh * mix(0.515, 0.505, s.p); }
  L.draw(view);
  show('intro', (1 - smooth(0.03, 0.13, q)) * smooth(0.5, 1.6, intro.t));
  ['f1', 'f2', 'f3', 'f4'].forEach((n, i) => show(n, smooth(0.58 + i * 0.022, 0.7 + i * 0.022, q)));
}

// ---------- layout and loop
function measure() {
  vw = root.clientWidth; const nh = innerHeight; if (!touch || Math.abs(nh - vh) > 140 || !measure.done) vh = nh; measure.done = true;
  phone = vw < 760; dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75);
  const y = scrollY; for (const s of sections) { const r = s.el.getBoundingClientRect(); s.top = r.top + y; s.h = r.height; s.w = s.stage.clientWidth; s.vh = s.stage.clientHeight; }
  if (L.gl) { L.resize(lens.w, lens.vh, dpr); vh = lens.vh; layoutLens(); }
}
let last = 0, headY = 0, headShown = true;
const head = $('#head');
function frame(ms) {
  requestAnimationFrame(frame); const now = ms / 1000, dt = Math.min(0.05, now - last || 0.016); last = now;
  if (lenis) lenis.raf(ms); pumpUploads(5);
  const y = scrollY; pointer.x = damp(pointer.x, pointer.tx, 3.2, dt); pointer.y = damp(pointer.y, pointer.ty, 3.2, dt);
  for (const s of sections) { const raw = clamp((y - s.top) / Math.max(1, s.h - s.vh)); s.q = s.init ? damp(s.q, raw, touch ? 9 : 14, dt) : raw; s.init = true; s.vis = y + innerHeight > s.top - 2 && y < s.top + s.h + 2; }
  if (lens.vis) drawLens(dt, now);
  const d = y - headY; if (Math.abs(d) > 6) { const up = d > 0 && y > vh * 0.25; if (up !== !headShown) { headShown = !up; head.classList.toggle('up', up); } headY = y; }
}

addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; pointer.tx = (e.clientX / vw) * 2 - 1; pointer.ty = (e.clientY / vh) * 2 - 1; pointer.cx = e.clientX; pointer.cy = e.clientY; pointer.on = true; }, { passive: true });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(measure, 120); });

(async () => {
  try { await Promise.race([document.fonts.load(`560 100px Archivo`), new Promise((r) => setTimeout(r, 1500))]); } catch { /* system face */ }
  measure(); requestAnimationFrame(frame);
  if (!L.gl) { root.classList.add('no-gl'); return; }
  const small = phone ? '-m' : '';
  await L.loadRest(small);
  const early = Promise.all([L.loadFlow(), ...[1, 2, 3, 4, 5, 6, 7].map((i) => L.loadFrame(i))]).then(() => true, () => false);
  intro.explode = !calm && await Promise.race([early, new Promise((r) => setTimeout(() => r(false), 1400))]);
  intro.go = true; root.classList.add('lit');
  await early; await L.loadSweep(small);
  for (let i = 8; i < loupe.frames.length - 1; i += 4) await Promise.all([0, 1, 2, 3].map((k) => i + k < loupe.frames.length - 1 && L.loadFrame(i + k)));
  await L.loadEnd();
})();
