// The inside of the tall pale church of the Ohio neighbourhood, freely invented:
// in at the front doors, under the balcony, and there is a course between floor
// and ridge. Axes as in js/civic.js: u from the front doors to the altar, v to the right.
import { canvas } from './campus.js';
import { kit } from './hall.js';
import { ALONG, WHITE } from './sites.js';

export const FLOOR = 0.08; // above the foot of the church
export const LANES = { slalom: 0, hoops: -3.4, bars: 3.5, passage: 9.7 };
const [W, E, HALF, LOW, RIDGE] = [-18.6, 19.4, 8.2, 3.1, 12.2]; // ends, half the width, eaves and ridge
const DOOR = 1.25; // half the width of the way in
const HEAD = 2.75;
const AISLE = 11.6;
const BALCONY = { u0: -18.4, u1: -13.9, v: 4.5, y: 3.7 };
const roofAt = (v) => RIDGE - ((RIDGE - LOW) * Math.abs(v)) / HALF;
const GLOW = ['#c9442f', '#e8a531', '#2f62b8', '#3c9a68', '#7d4bb0', '#e9d9a4', '#3aa0c4'];

// coloured panes between dark bars, lit from outside
const panes = (cols, rows, ray) =>
  canvas(512, 1024, (g) => {
    g.fillStyle = '#17120e';
    g.fillRect(0, 0, 512, 1024);
    const [w, h] = [512 / cols, 1024 / rows];
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const r = Math.hypot(i + 0.5 - cols / 2, (j + 0.5 - rows * ray) * 0.8);
        g.fillStyle = GLOW[(Math.floor(r * 1.1) + (i * 7 + j * 5) % 3) % GLOW.length];
        g.fillRect(i * w + 3, j * h + 3, w - 6, h - 6);
        g.fillStyle = `rgba(255,250,220,${((i * 13 + j * 29) % 7) / 16})`;
        g.fillRect(i * w + 3, j * h + 3, w - 6, h - 6);
      }
  });
const planks = (base, dark) =>
  canvas(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(${dark},${0.05 + ((i * 7) % 5) / 26})`;
      g.fillRect(0, i * 32, 512, 32);
      g.fillStyle = `rgba(${dark},.6)`;
      g.fillRect(0, i * 32, 512, 2);
      g.fillRect((i * 197) % 512, i * 32, 2, 32);
    }
  });

export function nave(town, g, pale, roof) {
  const { shell, stone, trim } = town;
  const { lit, box, bar, hoop, laid, stand, foot } = kit(town, g, FLOOR);
  const F = FLOOR;
  const ONE = [1, 1, 1];
  const [plaster, timber, beam, floor, white, lamp, dark, gold] = [lit('#d8cfbd', 0.36), lit('#ffffff', 0.34, planks('#a9794a', '40,20,5')), lit('#5a3a20', 0.4), lit('#ffffff', 0.36, planks('#b8895a', '60,35,12')), lit('#e9e4d8', 0.4), lit('#ffe9b8', 2.2), lit('#2b2723'), lit('#c79a3a', 0.5)];
  const [red, orange, yellow, green, violet, carpet, pew] = ['#d8352b', '#f07a1c', '#f3c622', '#2fae55', '#8a4fd1', '#8c1f26', '#7a4d29'].map((c) => lit(c));
  const [window, rose] = [lit('#ffffff', 0.95, panes(9, 26, 0.7)), lit('#ffffff', 0.95, panes(10, 14, 0.5))];
  const face = (m, a, b, c, d, uv) => shell.quad(m, g.p(...a), g.p(...b), g.p(...c), g.p(...d), ONE, uv);
  const both = (m, a, b, c, d, uv) => {
    face(m, a, b, c, d, uv);
    face(m, b, a, d, c, uv && [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]);
  };

  // ---------- the shell: as before from outside, but hollow ----------
  const w = g.wing(ALONG, W, E, -HALF, HALF, LOW, RIDGE);
  town._roof(w, g.base, roof);
  const mid = g.spot((W + E) / 2, 0);
  town._file({ wing: w, base: g.base, y0: g.base + LOW - 0.1, thick: 0.35 }, mid[0] - 21, mid[0] + 21, mid[1] - 11, mid[1] + 11);
  // east gable
  g.sheet(stone, [[E, -1.4, HALF], [E, -1.4, -HALF], [E, LOW, -HALF], [E, LOW, HALF]], pale);
  g.sheet(stone, [[E, LOW, HALF], [E, LOW, -HALF], [E, RIDGE, 0]], pale);
  both(plaster, [E - 0.3, F, -HALF], [E - 0.3, F, HALF], [E - 0.3, LOW, HALF], [E - 0.3, LOW, -HALF]);
  both(plaster, [E - 0.3, LOW, -HALF], [E - 0.3, LOW, HALF], [E - 0.3, RIDGE - 0.1, 0.05], [E - 0.3, RIDGE - 0.1, -0.05]);
  for (let v = -HALF; v < HALF - 0.01; v += 0.41) g.solid(E - 0.3, E, -1.4, roofAt(Math.min(Math.abs(v), Math.abs(v + 0.41))), v, v + 0.41);
  // boards under the roof
  for (const e of [-1, 1]) {
    const [a, b] = [HALF - 0.05, RIDGE - 0.36];
    both(timber, [W, roofAt(a) - 0.36, e * a], [E - 0.3, roofAt(a) - 0.36, e * a], [E - 0.3, b, 0], [W, b, 0], [0, 0, 9.5, 0, 9.5, 3, 0, 3]);
    both(timber, [W, roofAt(a) - 0.36, e * a], [W, b, 0], [W - 2.55, b + 0.9, 0], [W, roofAt(a) - 0.36, e * a], [0, 0, 0, 3, 0.7, 3, 0, 0]);
  }

  // ---------- the bow in front, with the way in ----------
  // s: 0 in the middle, 1 at the corner; y up to the edge of the roof
  const top = (s) => 13.2 - 10.1 * s;
  const lean = (s, y, e, back = 0) => [-19.6 + s - ((2 - 2 * s) * (y + 1)) / (top(s) + 1) + back, y, e * s * HALF];
  const cut = DOOR / HALF;
  for (const e of [-1, 1]) {
    const cuts = [0, cut, 0.4, 0.7, 1];
    for (let i = 0; i < 4; i++) {
      const [a, b] = [cuts[i], cuts[i + 1]];
      const from = i ? -1 : HEAD;
      g.sheet(stone, [lean(a, from, e), lean(b, from, e), lean(b, top(b), e), lean(a, top(a), e)], pale);
      const k = i ? F : HEAD;
      both(plaster, lean(a, k, e, 0.3), lean(b, k, e, 0.3), lean(b, top(b) - 0.2, e, 0.3), lean(a, top(a) - 0.2, e, 0.3));
    }
    for (let v = 0.12; v < HALF; v += 0.25) {
      const s = v / HALF;
      town.solidBar(g.p(...lean(s, v < DOOR + 0.1 ? HEAD + 0.12 : -1, e, 0.12)), g.p(...lean(s, top(s), e, 0.12)), 0.13);
      town.solidBar(g.p(...lean(s, top(s), e)), g.p(W, roofAt(v), e * v), 0.13);
    }
    // jambs, and the leaves standing open against the wall inside
    const at = (a, b) => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
    const J = at(DOOR, DOOR + 0.16);
    g.box(trim, -20.15, -19.3, -0.6, HEAD, ...J, WHITE, true);
    box(beam, -19.25, -18.05, F + 0.03, HEAD - 0.1, ...at(DOOR + 0.16, DOOR + 0.23), true);
    for (const y of [0.35, 1.5]) box(pew, -19.05, -18.25, F + y, F + y + 0.9, ...at(DOOR + 0.145, DOOR + 0.165));
  }
  g.box(trim, -20.3, -19.3, HEAD, HEAD + 0.14, -DOOR - 0.16, DOOR + 0.16, WHITE, true);
  // the tall window: dark from outside, glowing from inside
  const pane = (t, y, back = 0) => [-19.72 - (1.98 * y) / 13.2 - (1 - Math.abs(t)) * 0.12 + back, y, t * 1.75 * (1 - y / 12.7)];
  for (const [a, b] of [[-1, 0], [0, 1]]) {
    g.sheet(trim, [pane(a, 2.9), pane(b, 2.9), pane(b, 12.4), pane(a, 12.4)], [0.06, 0.09, 0.12]);
    const q = (t, y) => [lean(0, y, 1, 0.34)[0] + Math.abs(t) * 0.26, y, t * 1.75 * (1 - y / 12.7)];
    both(window, q(a, 2.9), q(b, 2.9), q(b, 11.4), q(a, 11.4), [(a + 1) / 2, 0, (b + 1) / 2, 0, (b + 1) / 2, 1, (a + 1) / 2, 1]);
  }
  for (const t of [-1, -0.5, 0, 0.5, 1]) {
    const [p, q] = [pane(t, 2.9), pane(t, 12.5)];
    const d = 0.05;
    g.sheet(trim, [[p[0] - d, p[1], p[2] - d], [p[0] - d, p[1], p[2] + d], [q[0] - d, q[1], q[2] + d], [q[0] - d, q[1], q[2] - d]], WHITE);
  }
  for (let y = 4.2; y < 11.5; y += 1.3) for (const e of [-1, 1]) g.strut(trim, [pane(0, y)[0] - 0.06, y, 0], [pane(e, y)[0] - 0.06, y, pane(e, y)[2]], 0.04, WHITE);

  // ---------- floors ----------
  stand(-21.4, -18.6, -2, 2, F - 0.02);
  stand(-17.3, E - 0.3, -AISLE + 0.25, AISLE - 0.25, F);
  stand(-18.6, -17.3, -HALF, HALF, F);
  stand(-19.6, -18.6, -4, 4, F);
  g.box(stone, -21.4, -19.3, -0.6, F - 0.02, -2, 2, pale);
  laid(floor, -17.3, E - 0.3, -AISLE + 0.2, AISLE - 0.2, F, [0, 0, 9.1, 0, 9.1, 5.7, 0, 5.7]);
  laid(floor, -18.6, -17.3, -HALF, HALF, F, [0, 0, 0.33, 0, 0.33, 4.1, 0, 4.1]);
  shell.tri(floor, g.p(-19.7, F, 0), g.p(-18.6, F, HALF - 0.1), g.p(-18.6, F, -HALF + 0.1), ONE);
  laid(carpet, -19.4, 14, -1.05, 1.05, F + 0.012);

  // ---------- low aisles to both sides, open to the nave between pillars ----------
  const BAY = 4.7;
  const pillars = Array.from({ length: 9 }, (_, i) => -18.3 + i * BAY);
  for (const e of [-1, 1]) {
    const at = (a, b) => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
    g.box(stone, -17.5, 19.2, -1.4, 3.25, ...at(AISLE - 0.2, AISLE), pale, true);
    for (const u of [-17.5, 19]) g.box(stone, u, u + 0.2, -1.4, 3.25, ...at(HALF - 0.3, AISLE - 0.2), pale, true);
    g.box(stone, -17.3, 19, 2.95, 3.06, ...at(HALF - 0.1, AISLE - 0.2), [0.2, 0.2, 0.2], true);
    g.box(trim, -17.52, 19.22, 3.25, 3.3, ...at(AISLE - 0.22, AISLE + 0.02), WHITE);
    const out = e < 0 ? g.wall([19.2, -AISLE], [-17.5, -AISLE]) : g.wall([-17.5, AISLE], [19.2, AISLE]);
    out.rows('pair', 10, [0.7], 1.7, 1.8);
    // plaster inside, and a glowing window in every bay
    box(plaster, -17.3, 19, F, 2.95, ...at(AISLE - 0.24, AISLE - 0.2));
    for (const u of [-17.3, 18.96]) box(plaster, u, u + 0.04, F, 2.95, ...at(HALF, AISLE - 0.2));
    box(white, -17.3, 19, 2.9, 2.95, ...at(HALF - 0.1, AISLE - 0.2));
    for (let i = 0; i < 10; i++) {
      const u = -15.66 + i * 3.67;
      const v = e * (AISLE - 0.26);
      both(window, [u - 0.6, 0.85, v], [u + 0.6, 0.85, v], [u + 0.6, 2.4, v], [u - 0.6, 2.4, v], [0, 0.1, 1, 0.1, 1, 0.42, 0, 0.42]);
      if (i % 2) box(lamp, u + 1.4, u + 2.2, 2.86, 2.9, ...at(9.4, 10));
    }
    pillars.forEach((u, i) => {
      const [a, b] = [i ? u - 0.5 : -18.6, i < 8 ? u + 0.5 : 19.1];
      box(plaster, a, b, -0.1, 2.6, ...at(HALF - 0.35, HALF + 0.05), true);
      box(gold, a - 0.03, b + 0.03, 2.28, 2.36, ...at(HALF - 0.38, HALF + 0.08));
    });
    box(plaster, W, E - 0.3, 2.6, 3.15, ...at(HALF - 0.35, HALF + 0.05), true);
    box(plaster, -17.3, E - 0.4, 2.4, 2.95, ...at(HALF - 0.34, HALF + 0.55), true); // hides the eaves
  }

  // ---------- beams across the nave, with posts to the ridge ----------
  for (const u of pillars.slice(2, 8)) {
    const [y, half] = [F + 7.1, 4.35];
    box(beam, u - 0.14, u + 0.14, y - 0.32, y, -half, half, true);
    box(beam, u - 0.1, u + 0.1, y, RIDGE - 0.4, -0.1, 0.1, true);
    for (const e of [-1, 1]) bar(beam, [u, F + 2.7, e * 7.75], [u, RIDGE - 0.75, e * 0.15], 0.15);
  }

  // ---------- balcony over the doors, to land on ----------
  {
    const { u0, u1, v, y } = BALCONY;
    box(timber, u0, u1, F + y - 0.3, F + y, -v, v);
    g.solid(u0, u1, F + y - 0.3, F + y - 0.12, -v, v);
    stand(u0, u1, -v, v, F + y, true);
    for (const e of [-1, 1]) {
      const at = (a, b) => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
      box(beam, u1 - 0.3, u1 - 0.05, F, F + y - 0.3, ...at(v - 0.3, v - 0.05), true);
      // a railing with a gap in the middle
      box(beam, u1 - 0.1, u1, F + y + 0.78, F + y + 0.88, ...at(1.2, v), true);
      for (let q = 1.24; q < v; q += 0.4) box(white, u1 - 0.07, u1 - 0.03, F + y, F + y + 0.78, ...at(q, q + 0.05));
      g.solid(u1 - 0.08, u1 - 0.02, F + y, F + y + 0.8, ...at(1.2, v));
    }
    box(lamp, -17, -15.4, F + y - 0.33, F + y - 0.3, -0.25, 0.25);
    [[1, red, 0.012], [0.68, white, 0.018], [0.34, red, 0.024]].forEach(([r, m, o]) => {
      for (let i = 0; i < 24; i++) {
        const p = (k) => g.p(-15.9 + Math.cos((k / 24) * 6.2832) * r, F + y + o, Math.sin((k / 24) * 6.2832) * r);
        shell.tri(m, g.p(-15.9, F + y + o, 0), p(i + 1), p(i), ONE);
      }
    });
  }

  // ---------- pews ----------
  for (const e of [-1, 1])
    for (let i = 0; i < 12; i++) {
      const u = -8.6 + i * 1.6;
      const at = (a, b) => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
      box(pew, u, u + 0.45, F + 0.4, F + 0.46, ...at(1.7, 6.3));
      box(pew, u - 0.08, u, F + 0.1, F + 0.92, ...at(1.7, 6.3));
      for (const q of [1.7, 6.22]) box(beam, u - 0.1, u + 0.5, F, F + 0.62, ...at(q, q + 0.08));
      g.solid(u - 0.1, u, F, F + 0.92, ...at(1.7, 6.3));
      g.solid(u, u + 0.5, F, F + 0.55, ...at(1.7, 6.3));
    }

  // ---------- altar, and a screen with a narrow way behind it ----------
  box(carpet, 14, E - 0.3, F, F + 0.3, -6, 6);
  stand(14, E - 0.3, -6, 6, F + 0.3);
  box(white, 14.9, 15.7, F + 0.3, F + 1.25, -1.2, 1.2, true);
  box(gold, 14.85, 15.75, F + 1.25, F + 1.32, -1.3, 1.3);
  box(beam, 16.4, 16.65, F + 0.3, F + 4.4, -3, 3, true);
  box(gold, 16.36, 16.69, F + 4.4, F + 4.52, -3.05, 3.05);
  box(gold, 16.3, 16.4, F + 1.7, F + 4, -0.09, 0.09);
  box(gold, 16.3, 16.4, F + 3, F + 3.18, -0.7, 0.7);
  for (const v of [-2, 2]) box(rose, 16.34, 16.4, F + 1.2, F + 3.8, v - 0.6, v + 0.6);
  for (const v of [-4.6, 4.6]) {
    box(gold, 15.2, 15.3, F + 0.3, F + 1.7, v - 0.05, v + 0.05, true);
    box(lamp, 15.21, 15.29, F + 1.7, F + 1.95, v - 0.04, v + 0.04);
  }
  // round window over it
  for (let i = 0; i < 24; i++) {
    const P = (k, r) => [E - 0.34, 7.6 + Math.sin((k / 24) * 6.2832) * r, Math.cos((k / 24) * 6.2832) * r];
    const U = (k) => [0.5 + 0.5 * Math.cos((k / 24) * 6.2832), 0.5 + 0.5 * Math.sin((k / 24) * 6.2832)];
    both(rose, P(i, 0), P(i, 1.9), P(i + 1, 1.9), P(i + 1, 0), [0.5, 0.5, ...U(i), ...U(i + 1), 0.5, 0.5]);
    both(gold, P(i, 1.88), P(i, 2.08), P(i + 1, 2.08), P(i + 1, 1.88));
  }

  // ---------- things to fly through ----------
  // slalom poles along the middle
  for (let i = 0; i < 6; i++) {
    const [u, v] = [-6.5 + i * 3, i % 2 ? 0.45 : -0.45];
    for (let k = 0; k < 6; k++) bar(k % 2 ? white : orange, [u, F + k * 0.6, v], [u, F + (k + 1) * 0.6, v], 0.07);
    foot(dark, u, v);
  }
  // hoops that climb over the pews, from the altar towards the balcony, on ropes
  [[8.6, 2.1, 1.05, red], [4.4, 3, 1, orange], [0.2, 3.8, 0.95, yellow], [-4, 4.6, 0.9, green], [-8.2, 5.3, 0.85, violet]].forEach(([u, y, r, m]) => {
    hoop(m, u, F + y, LANES.hoops, r, 'across');
    const v = LANES.hoops;
    bar(dark, [u, F + y + r, v], [u, roofAt(v) - 0.4, v], 0.025);
  });
  // bars over the pews: over, under, over, under
  [[8.2, 1.75, true], [3.4, 2.35], [-1.4, 1.9, true], [-6.2, 2.25]].forEach(([u, y, over]) => {
    const [a, b] = [LANES.bars - 1.6, LANES.bars + 1.6];
    for (const v of [a, b]) bar(dark, [u, F, v], [u, F + y + 0.15, v], 0.05);
    for (let k = 0; k < 8; k++) bar(k % 2 ? white : red, [u, F + y, a + (3.2 * k) / 8], [u, F + y, a + (3.2 * (k + 1)) / 8], 0.06);
    if (over) box(yellow, u - 0.02, u + 0.02, F + 0.95, F + y - 0.1, a + 0.05, b - 0.05, true);
  });
  // a ring of lamps to dive through, and two smaller ones high up
  for (const [u, y, r] of [[12.2, 5.1, 1.35], [2.9, 9.1, 0.95], [-6.5, 9.1, 0.95]]) {
    hoop(gold, u, F + y, 0, r, true);
    for (let i = 0; i < 8; i++) {
      const [a, b] = [u + Math.cos((i * 6.2832) / 8) * r, Math.sin((i * 6.2832) / 8) * r];
      box(lamp, a - 0.05, a + 0.05, F + y + 0.07, F + y + 0.27, b - 0.05, b + 0.05);
      if (i % 4 === 2) bar(dark, [a, F + y, b], [a, roofAt(b) - 0.4, b], 0.02);
    }
  }
  // right aisle: frames, wide to narrow. Left aisle: half walls, to one side and the other
  [[11, 1.15, 0.5, 2.3], [6.3, 1, 0.7, 2.2], [1.6, 0.9, 0.9, 2.15], [-3.1, 0.8, 0.6, 1.75], [-7.8, 0.7, 1, 2.1]].forEach(([u, half, lo, hi], i) => {
    const c = LANES.passage;
    const m = [green, yellow, orange, red, violet][i];
    const [p, q, a, b] = [HALF + 0.05, AISLE - 0.24, c - half, c + half];
    for (const [y0, y1, v0, v1] of [[F, 2.9, p, a], [F, 2.9, b, q], [F, F + lo, a, b], [F + hi, 2.9, a, b]]) box(plaster, u - 0.08, u + 0.08, y0, y1, v0, v1, true);
    const o = 0.015; // a little inside the opening
    for (const [y0, y1, v0, v1] of [[lo - 0.09, lo + o, a - 0.09, b + 0.09], [hi - o, hi + 0.09, a - 0.09, b + 0.09], [lo + o, hi - o, a - 0.09, a + o], [lo + o, hi - o, b - o, b + 0.09]]) box(m, u - 0.11, u + 0.11, F + y0, F + y1, v0, v1);
  });
  for (let i = 0; i < 6; i++) {
    const u = -11.4 + i * 4.7;
    const [a, b] = i % 2 ? [-AISLE + 0.24, -9.7] : [-9.7, -HALF - 0.05];
    box(plaster, u - 0.08, u + 0.08, F, 2.9, a, b, true);
    box(i % 2 ? orange : green, u - 0.1, u + 0.1, F, 2.9, i % 2 ? b - 0.1 : a, i % 2 ? b : a + 0.1);
  }
}
