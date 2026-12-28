// A bungalow of cobbles and dark shingles in the Ohio neighbourhood: roofs
// measured in the laser scan, the rest modelled freely after old photographs.
import { canvas, lambert } from './campus.js';
import { ACROSS, HIP, placed } from './sites.js';

const S = [-493.7, 701.7, 0.038]; // the street lies at -u
export const BUNGALOW = [[S, -8, 11, -8, 9]];

const DARK = [0.05, 0.036, 0.028]; // walls
const RUST = [0.17, 0.06, 0.035]; // beam over the porch
const ROOF = [0.17, 0.09, 0.07];
const EDGE = [0.035, 0.028, 0.024];
const CAP = [0.42, 0.37, 0.3];
const GLASS = [0.62, 0.55, 0.48]; // tint of the windows: dark frames
const FLOOR = 1.25;

// round field stones in mortar, four metres across; repeats on all sides
function cobbles() {
  return canvas(1024, 1024, (g) => {
    let seed = 7;
    const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#6d655a';
    g.fillRect(0, 0, 1024, 1024);
    const tones = ['#a89a86', '#8f8576', '#b7a78e', '#7f7a72', '#9c8468', '#c0b5a2', '#86725e', '#a3a09a', '#93705a'];
    for (let row = 0; row < 20; row++)
      for (let x = (row % 2) * 30; x < 1024; ) {
        const w = 42 + luck() * 42;
        const h = 44 + luck() * 14;
        const [cx, cy, turn, tone] = [x + w / 2, row * 51.2 + 25 + luck() * 8 - 4, luck() * 0.5 - 0.25, tones[Math.floor(luck() * tones.length)]];
        for (const dx of [-1024, 0, 1024])
          for (const dy of [-1024, 0, 1024]) {
            if (Math.abs(cx + dx - 512) > 580 || Math.abs(cy + dy - 512) > 580) continue;
            const blob = (color, r, up = 0) => {
              g.fillStyle = color;
              g.beginPath();
              g.ellipse(cx + dx, cy + dy - up, w * r, h * r, turn, 0, 7);
              g.fill();
            };
            blob('#3b352e', 0.52);
            blob(tone, 0.47, 1);
            blob('rgba(255,246,228,.16)', 0.3, 7);
          }
        x += w * 0.97;
      }
  });
}

export function bungalow(town) {
  const { siding, shingle, trim, stone, metal, cloth, shell } = town;
  const cobble = lambert('#ffffff', 'plain', { map: cobbles() });
  const ROCK = [0.95, 0.93, 0.9];
  const g = placed(town, S, [[-12, -5], [-12, 2], [0, 7]], 0);
  // cobbles keep their size on every side of a wall or pillar
  const rocks = (u0, u1, y0, y1, v0, v1) => {
    for (const w of Object.values(g.sides(u0, u1, v0, v1))) {
      const [o, l] = [Math.abs(w.a[0] * 0.37 + w.a[1] * 0.61), w.l];
      shell.quad(cobble, w.p(0, y0, 0), w.p(l, y0, 0), w.p(l, y1, 0), w.p(0, y1, 0), ROCK, [o, y0 / 4, o + l / 4, y0 / 4, o + l / 4, y1 / 4, o, y1 / 4]);
    }
    g.solid(u0, u1, y0, y1, v0, v1);
  };
  const up = (...points) => {
    const q = points.map((p) => g.p(...p));
    const [a, b, c] = q;
    if ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0]) > 0) q.reverse();
    if (q.length === 3) shell.tri(shingle, ...q, ROOF);
    else shell.quad(shingle, ...q, ROOF);
  };
  const eave = (a, b) => g.strut(trim, [a[0], a[1] - 0.09, a[2]], [b[0], b[1] - 0.09, b[2]], 0.1, EDGE);
  const roof = (kind, ...size) => {
    const w = g.wing(kind, ...size);
    town._roof(w, g.base, ROOF, EDGE);
    town._solidWing(w, [-w.a, w.a, -w.b, w.b], g.base + w.lo - 0.3, g.base + w.lo - 0.3);
  };

  // ---------- walls ----------
  g.box(siding, -7.2, 6.2, -1.4, 4.75, -6.2, 5.6, DARK, true);
  g.box(siding, 6.1, 9, -1.4, 4.75, -6.2, 0.1, DARK, true);
  g.box(siding, -1, 6.4, -1.4, 3.75, 5.5, 7, DARK, true);

  // ---------- roofs ----------
  // the big one: a gable to the south, a hip to the north
  roof(ACROSS, -7.65, 6.65, 0.4, 5.7, 4.57, 8.15);
  const [nw, ne, top] = [[-8.1, 4.4, -7.05], [7.1, 4.4, -7.05], [-0.5, 8.2, 0.45]];
  up(nw, ne, top);
  up(nw, [-8.1, 4.4, 0.45], top);
  up(ne, [7.1, 4.4, 0.45], top);
  eave(nw, ne);
  eave(nw, [-8.1, 4.4, 0.45]);
  eave(ne, [7.1, 4.4, 0.45]);
  g.solid(-6, 5, 4.4, 5.4, -5, 0.4);
  g.solid(-3.6, 2.6, 5.4, 6.6, -2.6, 0.4);
  // the wing at the back, the porch in front, a dormer to the north
  roof(HIP, 2, 9.45, -6.65, 0.5, 4.6, 6.35);
  roof(HIP, -11.15, -3.4, -3.75, 2.6, 4.8, 6.4);
  g.box(siding, -1.9, 2.3, 4.4, 6.1, -6.2, -2, DARK);
  roof(ACROSS, -2.1, 2.5, -6.3, -1.2, 6.2, 7.45);
  g.sheet(siding, [[-1.9, 6.1, -6.2], [2.3, 6.1, -6.2], [0.2, 7.4, -6.2]], DARK);
  // the south gable over a strip of roof
  g.sheet(siding, [[-7.1, 4.75, 5.62], [6.1, 4.75, 5.62], [-0.5, 8.1, 5.62]], DARK);
  up([-8.1, 4.35, 6.5], [7.1, 4.35, 6.5], [6.4, 5.1, 5.6], [-7.4, 5.1, 5.6]);
  eave([-8.1, 4.35, 6.5], [7.1, 4.35, 6.5]);
  up([-1.4, 3.6, 7.4], [6.8, 3.6, 7.4], [6.8, 4.3, 5.6], [-1.4, 4.3, 5.6]);
  eave([-1.4, 3.6, 7.4], [6.8, 3.6, 7.4]);

  // ---------- the chimney ----------
  rocks(-4.65, -3.4, -1.2, 8.2, -6.75, -5.75);
  g.box(stone, -4.75, -3.3, 8.2, 8.34, -6.85, -5.65, CAP);
  g.box(metal, -4.25, -3.8, 8.34, 8.6, -6.45, -6.05, EDGE);

  // ---------- porch: cobbles below, two stout pillars, a dark beam ----------
  const wall = (u0, u1, v0, v1, h = 2.05) => {
    rocks(u0, u1, -1.2, h, v0, v1);
    g.box(stone, u0 - 0.06, u1 + 0.06, h, h + 0.1, v0 - 0.06, v1 + 0.06, CAP);
  };
  g.box(stone, -10.4, -7.2, -1.2, FLOOR, -6.2, 1.8, [0.34, 0.31, 0.27], true);
  for (const v of [-3.3, 1.3]) rocks(-10.75, -10, -1.2, 3.65, v, v + 0.72);
  wall(-10.7, -10.3, -6.4, -3.3);
  wall(-10.3, -7.2, -6.4, -6.05);
  wall(-10.7, -10.3, -2.58, -1.5);
  wall(-10.7, -10.3, 0.35, 1.3);
  wall(-10, -7.2, 1.62, 2);
  for (const [u0, u1, v0, v1] of [[-10.7, -10.1, -3.3, 2.02], [-10.1, -7.2, -3.3, -2.8], [-10.1, -7.2, 1.5, 2.02]]) {
    g.box(siding, u0, u1, 3.72, 4.75, v0, v1, DARK, true);
    g.box(trim, u0 - 0.05, u1 + 0.02, 3.63, 3.74, v0 - 0.04, v1 + 0.04, RUST);
  }
  // six steps between low stone blocks
  for (let i = 0; i < 6; i++) g.box(stone, -10.4 - (i + 1) * 0.31, -10.4 - i * 0.31, -1, FLOOR - 0.2 * (i + 1), -1.4, 0.25, [0.36, 0.31, 0.26], true);
  for (const v of [-1.85, 0.3]) {
    wall(-11.4, -10.7, v, v + 0.42, 1.15);
    wall(-12, -11.4, v, v + 0.42, 0.6);
  }
  for (const v of [-1.35, 0.2]) {
    g.strut(metal, [-10.7, FLOOR + 0.85, v], [-12.2, 0.95, v], 0.025, EDGE);
    g.post(metal, -12.2, v, -0.3, 0.95, 0.025, EDGE, 6);
  }

  // ---------- the pergola beside it, with curtains ----------
  for (const [u, v] of [[-10.5, -6.2], [-10.5, -4.8], [-10.5, -3.45], [-9, -6.2]]) g.post(metal, u, v, 2.1, 3.6, 0.045, EDGE, 6);
  for (const u of [-10.55, -9, -7.5]) g.box(trim, u - 0.06, u + 0.06, 3.55, 3.68, -6.7, -3.3, EDGE);
  for (let v = -6.6; v < -3.3; v += 0.36) g.box(trim, -11, -7.2, 3.68, 3.76, v - 0.05, v + 0.05, [0.12, 0.09, 0.07]);
  g.solid(-11, -7.2, 3.55, 3.76, -6.7, -3.3);
  const LINEN = [0.42, 0.36, 0.22];
  // folds: narrow strips, in and out by turns
  const curtain = (v0, v1, u = -10.42) => {
    const n = 6;
    const at = (i) => [u + (i % 2 ? 0.07 : 0), v0 + ((v1 - v0) * i) / n];
    for (let i = 0; i < n; i++) {
      const [a, b] = [at(i), at(i + 1)];
      shell.quad(cloth, g.p(a[0], 2.12, a[1]), g.p(b[0], 2.12, b[1]), g.p(b[0], 3.55, b[1]), g.p(a[0], 3.55, a[1]), LINEN.map((q) => q * (i % 2 ? 0.8 : 1)));
    }
  };
  for (const [a, b] of [[-6.15, -5.75], [-5.1, -4.5], [-3.9, -3.5]]) curtain(a, b);

  // ---------- windows and doors ----------
  const house = g.sides(-7.2, 6.2, -6.2, 5.6);
  const frame = (w, m, y, wide, h) => w.box(trim, m - wide / 2 - 0.1, m + wide / 2 + 0.1, y - 0.1, y + h + 0.1, 0, 0.03, EDGE);
  const pane = (w, name, m, y, wide, h) => {
    frame(w, m, y, wide, h);
    w.pic(name === 'sash' ? 'small' : name, m, y, wide, h, 0.05, name === 'sash' ? [0.3, 0.27, 0.24] : GLASS);
  };
  const front = (v) => v + 6.2; // along the front, from its left end
  pane(house.w, 'glass', front(-4.7), 2, 1.7, 1.6);
  pane(house.w, 'sash', front(-2.2), 2, 0.95, 1.6);
  frame(house.w, front(-0.6), FLOOR + 0.1, 1.05, 2.1);
  // the front door stands open: js/wonder.js looks after what lies behind it
  g.box(trim, -8.26, -7.24, FLOOR + 0.02, FLOOR + 2.08, -0.07, -0.02, [0.075, 0.034, 0.018]);
  for (const v of [-0.1, 0]) g.box(metal, -8.17, -8.12, FLOOR + 0.95, FLOOR + 1.1, v - 0.02, v + 0.02, [0.5, 0.36, 0.14]);
  town.threshold = { p: g.p(-7.25, FLOOR, -0.6), yaw: S[2] };
  pane(house.w, 'glass', front(0.9), 2, 1.1, 1.6);
  pane(house.w, 'sash', front(3.6), 1.85, 1.15, 1.75);
  const south = (u) => u + 7.2;
  pane(house.s, 'sash', south(-6.3), 1.85, 1.1, 1.75);
  pane(house.s, 'glass', south(-4.1), 1.75, 1.9, 1.9);
  for (const u of [-2.4, -1.6]) pane(house.s, 'sash', south(u), 2.3, 0.55, 1.2);
  for (let i = 0; i < 5; i++) pane(house.s, 'sash', south(-2.3 + i * 0.9), 5.45, 0.78, 1.25);
  const bay = g.sides(-1, 6.4, 5.5, 7);
  for (const m of [1.2, 2.2, 4.4, 5.4, 6.4]) pane(bay.s, 'sash', m, 1.7, 0.85, 1.6);
  pane(bay.w, 'sash', 0.75, 1.7, 0.8, 1.6);
  for (const [u, w] of [[4.6, 1], [0.8, 0.95], [-0.4, 0.95], [-5.9, 0.95]]) pane(house.n, 'sash', 6.2 - u, 1.9, w, 1.6);
  for (const u of [-0.35, 0.75]) pane(house.n, 'sash', 6.2 - u, 5, 0.9, 1.15);
  const back = g.sides(6.1, 9, -6.2, 0.1);
  for (const m of [1.2, 3.1, 5]) pane(back.e, 'sash', m, 1.9, 1, 1.6);
  pane(back.n, 'sash', 1.4, 1.9, 1, 1.6);
  frame(house.e, 2.6, FLOOR, 1, 2.1);
  house.e.pic('leaf', 2.6, FLOOR, 1, 2.1, 0.05, [0.7, 0.5, 0.36]);
  for (let i = 0; i < 4; i++) g.box(stone, 6.2 + i * 0.3, 6.5 + i * 0.3, -1, FLOOR - 0.3 * i, 2.2, 3.8, [0.36, 0.31, 0.26], true);

  // ---------- planting: a weeping shrub at the corner, low green along the wall ----------
  for (const [u, v, size] of [[-9.3, 3.5, 2.3], [-8.7, 4.6, 1.7], [-11.6, -5.8, 0.75], [-11.8, -4.6, 0.65], [-11.6, -3.4, 0.8], [-11.5, -2.4, 0.6], [-11.7, 1.5, 0.6]]) town.nature.shrub(...g.spot(u, v), size, (u * 7.3 + v * 3.1 + 200) % 1);
}
