// A white house with black shutters in the Ohio neighbourhood: roofs measured
// in the laser scan, the rest modelled freely after old photographs.
import { planter } from './bluehouse.js';
import { ACROSS, ALONG, placed } from './sites.js';

const S = [-280.5, 759.1, 0.0391]; // the street lies at -u
export const WHITE_HOUSE = [[S, -6, 8, -5.5, 6]];

const BOARDS = [0.68, 0.68, 0.66];
const TRIM = [0.74, 0.74, 0.72];
const BLACK = [0.012, 0.014, 0.014];
const ROOF = [0.062, 0.063, 0.07];
const BRICKS = [0.95, 0.8, 0.75];
const GREEN = [0.1, 0.19, 0.04];
const CHAIR = [0.5, 0.03, 0.03];
const FLOOR = 0.32;

export function whiteHouse(town) {
  const { siding, shingle, trim, stone, brick, metal, shell } = town;
  const g = placed(town, S, [[-4.8, -5], [-4.8, 5.5], [3.4, 0]], 0);
  const white = (...box) => g.box(trim, ...box, TRIM);
  const up = (...points) => {
    const q = points.map((p) => g.p(...p));
    const [a, b, c] = q;
    if ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0]) > 0) q.reverse();
    shell.quad(shingle, ...q, ROOF);
  };
  // walls below a gable, and its two slopes with narrow eaves; the ridge runs along u or v
  const gabled = (along, u0, u1, v0, v1, lo, hi, { eave = 0.32, end = 0.14, walls = true, low = -1.2 } = {}) => {
    const w = g.wing(along ? ALONG : ACROSS, u0, u1, v0, v1, lo, hi);
    if (walls) {
      town._walls(w, g.base, g.base + low, [-w.a, w.a, -w.b, w.b], siding, BOARDS, null);
      town._solidWing(w, [-w.a, w.a, -w.b, w.b], g.base, g.base + low);
    }
    const [a0, a1, c0, c1] = along ? [u0, u1, v0, v1] : [v0, v1, u0, u1]; // along the ridge, across it
    const P = (a, y, c) => (along ? [a, y, c] : [c, y, a]);
    const mid = (c0 + c1) / 2;
    const y = lo - (eave * (hi - lo)) / (c1 - mid);
    for (const [c, s] of [[c0 - eave, -1], [c1 + eave, 1]]) {
      up(P(a0 - end, y + 0.06, c), P(a1 + end, y + 0.06, c), P(a1 + end, hi + 0.06, mid), P(a0 - end, hi + 0.06, mid));
      // gutter and soffit
      const [p, q] = [c - s * 0.02, c + s * 0.1];
      const box = along ? [a0 - end, a1 + end, y - 0.08, y + 0.05, Math.min(p, q), Math.max(p, q)] : [Math.min(p, q), Math.max(p, q), y - 0.08, y + 0.05, a0 - end, a1 + end];
      white(...box);
      g.sheet(trim, [P(a0 - end, y - 0.05, c), P(a1 + end, y - 0.05, c), P(a1 + end, y - 0.05, c - s * eave), P(a0 - end, y - 0.05, c - s * eave)], TRIM);
      for (const e of [a0 - end, a1 + end]) g.sheet(trim, [P(e, y - 0.13, c), P(e, y + 0.06, c), P(e, hi + 0.06, mid), P(e, hi - 0.13, mid)], TRIM);
    }
    g.solid(...(along ? [u0 - end, u1 + end, y, lo, v0 - eave, v1 + eave] : [u0 - eave, u1 + eave, y, lo, v0 - end, v1 + end]));
  };

  // ---------- the house, its wing at the back, the glazed room ----------
  gabled(false, -4.85, 3.45, -5.1, 5.6, 5.5, 7.78);
  gabled(true, 1, 5.1, -1.35, 5.65, 5.5, 7.5);
  gabled(true, 3.4, 7.7, -5.35, -0.35, 2.85, 3.42, { eave: 0.25 });
  // a flat roof on two posts over the back door
  g.box(stone, 5, 7, -1, FLOOR, -0.3, 2.4, [0.36, 0.35, 0.33], true);
  g.sheet(shingle, [[5.05, 3.05, -0.3], [5.05, 3.05, 2.6], [7.1, 2.75, 2.6], [7.1, 2.75, -0.3]], ROOF);
  g.box(trim, 5.05, 7.1, 2.62, 2.75, -0.3, 2.6, TRIM, true);
  g.box(trim, 6.85, 7, FLOOR, 2.65, 2.3, 2.45, TRIM, true);
  // a strip of masonry shows at the foot of the walls; corner boards, downspout
  for (const [u0, u1, v0, v1] of [[-4.85, 3.45, -5.1, 5.6], [3.4, 5.1, -1.35, 5.65], [3.4, 7.7, -5.35, -0.35]]) g.box(stone, u0 - 0.03, u1 + 0.03, -1.2, 0.18, v0 - 0.03, v1 + 0.03, [0.34, 0.33, 0.31]);
  for (const v of [-5.1, 5.6]) white(-4.89, -4.76, 0.18, 5.35, v - 0.05, v + 0.05);
  white(-4.94, -4.85, 0.1, 5.25, -4.75, -4.65);

  // ---------- chimney on the north side: broad below, a shoulder, a clay-red top ----------
  g.box(brick, -1.45, 0.15, -1.2, 2.5, -5.95, -5.1, BRICKS, true);
  const [n0, n1] = [[-1.45, 0.15, 2.5, -5.95], [-1.15, -0.1, 3.3, -5.75]];
  const corner = (q) => [[q[0], q[2], q[3]], [q[1], q[2], q[3]], [q[1], q[2], -5.1], [q[0], q[2], -5.1]];
  const [low, high] = [corner(n0), corner(n1)];
  for (const [i, j] of [[0, 1], [1, 2], [3, 0]]) g.sheet(brick, [low[i], low[j], high[j], high[i]], BRICKS);
  g.box(brick, -1.15, -0.1, 3.3, 8.45, -5.75, -5.1, BRICKS, true);
  g.box(brick, -1.2, -0.05, 8.2, 8.5, -5.8, -5.05, [1.15, 0.7, 0.6], true);
  for (const v of [-5.62, -5.23]) g.box(metal, -1, -0.25, 8.5, 8.68, v - 0.03, v + 0.03, [0.12, 0.11, 0.1]);
  g.box(metal, -1.1, -0.15, 8.68, 8.73, -5.72, -5.12, [0.14, 0.12, 0.11], true);

  // ---------- windows ----------
  const windowAt = (w, m, y, wide, h, shut = 0) => {
    w.box(trim, m - wide / 2 - 0.11, m + wide / 2 + 0.11, y - 0.09, y + h + 0.11, 0, 0.05, TRIM);
    w.box(trim, m - wide / 2 - 0.15, m + wide / 2 + 0.15, y - 0.13, y - 0.07, 0, 0.09, TRIM);
    w.pic('plain', m, y, wide, h, 0.07);
    for (const s of shut ? [-1, 1] : []) {
      const c = m + s * (wide / 2 + 0.13 + shut / 2);
      w.box(trim, c - shut / 2, c + shut / 2, y - 0.09, y + h + 0.11, 0, 0.05, BLACK);
      // two raised panels
      for (const [a, b] of [[0.06, 0.46], [0.54, 0.94]]) w.box(trim, c - shut / 2 + 0.07, c + shut / 2 - 0.07, y - 0.09 + (h + 0.2) * a, y - 0.09 + (h + 0.2) * b, 0.05, 0.065, BLACK.map((q) => q * 1.9));
    }
  };
  const front = g.wall([-4.85, -5.1], [-4.85, 5.6]);
  for (const m of [2.05, 5.2, 8.4]) windowAt(front, m, 3.72, 0.95, 1.2, 0.4);
  for (const m of [2.05, 8.4]) windowAt(front, m, 1.0, 1.05, 1.32, 0.4);
  const north = g.wall([3.45, -5.1], [-4.85, -5.1]);
  windowAt(north, 6.75, 3.72, 0.62, 1.2);
  windowAt(north, 1.7, 3.72, 0.85, 1.2, 0.36);
  windowAt(north, 6.75, 1.0, 0.62, 1.2);
  north.box(trim, 5.15, 5.45, 6.1, 6.65, 0, 0.04, [0.1, 0.1, 0.1]);
  const south = g.wall([-4.85, 5.6], [3.45, 5.6]);
  for (const m of [2, 5.2]) {
    windowAt(south, m, 3.72, 0.85, 1.2);
    windowAt(south, m, 1.0, 0.95, 1.3);
  }
  south.box(trim, 4, 4.3, 6.1, 6.65, 0, 0.04, [0.1, 0.1, 0.1]);
  const back = g.wall([5.1, 5.65], [5.1, -1.35]);
  for (const m of [1.6, 4.8]) windowAt(back, m, 3.72, 0.9, 1.2);
  windowAt(back, 1.6, 1.1, 1.1, 1.25);
  const door = (w, m, y, wide = 0.88) => {
    w.box(trim, m - wide / 2 - 0.1, m + wide / 2 + 0.1, y, y + 2.15, 0, 0.05, TRIM);
    w.pic('plain', m, y + 0.62, wide * 0.68, 1.3, 0.07);
  };
  door(back, 4.4, FLOOR);
  // the glazed room: panes all round between slender posts
  const room = g.sides(3.45, 7.7, -5.35, -0.35);
  for (const [w, n] of [[room.n, 4], [room.e, 5], [room.s, 4]]) {
    const from = w === room.s ? 1.7 : 0;
    const step = (w.l - 0.2 - from) / n;
    w.box(trim, from, w.l, 0.85, 0.95, 0, 0.05, TRIM);
    for (let i = 0; i < n; i++) w.pic('plain', from + 0.1 + step * (i + 0.5), 0.95, step - 0.12, 1.62, 0.05);
  }

  // ---------- entry porch: a gable on two square posts ----------
  const [L, R, F] = [-1.3, 1.45, -7.0]; // posts to the left and right, front line
  const mid = (L + R) / 2;
  g.box(brick, F - 0.25, -4.85, -1, FLOOR - 0.05, L - 0.3, R + 0.3, BRICKS, true);
  g.box(stone, F - 0.32, -4.85, FLOOR - 0.06, FLOOR, L - 0.36, R + 0.36, [0.36, 0.3, 0.26]);
  g.box(stone, F - 0.75, F - 0.25, -1, 0.14, mid - 0.9, mid + 0.9, [0.38, 0.33, 0.29], true);
  for (const v of [L, R]) {
    g.box(trim, F - 0.11, F + 0.11, FLOOR, 2.5, v - 0.11, v + 0.11, TRIM, true);
    for (const y of [FLOOR, 2.38]) white(F - 0.15, F + 0.15, y, y + 0.12, v - 0.15, v + 0.15);
    white(-4.97, -4.85, FLOOR, 2.5, v - 0.11, v + 0.11);
    g.box(trim, F - 0.13, -4.85, 2.5, 2.78, v - 0.13, v + 0.13, TRIM, true);
  }
  g.box(trim, F - 0.13, F + 0.13, 2.5, 2.78, L - 0.13, R + 0.13, TRIM, true);
  white(F, -4.85, 2.72, 2.78, L, R);
  g.sheet(siding, [[F - 0.1, 2.78, L - 0.13], [F - 0.1, 2.78, R + 0.13], [F - 0.1, 3.42, mid]], BOARDS);
  gabled(true, F - 0.1, -4.85, L - 0.13, R + 0.13, 2.86, 3.45, { eave: 0.26, end: 0.16, walls: false });
  g.solid(F, -4.85, 2.72, 3.2, L, R);
  // door: white with a tall light, dark lights beside it, a white panel with the letter box
  const hall = g.wall([-4.85, L + 0.11], [-4.85, R - 0.11]);
  hall.box(trim, 0, hall.l, FLOOR, 2.5, 0, 0.03, TRIM);
  const at = 1.0;
  hall.box(trim, at - 0.66, at + 0.66, FLOOR, 2.42, 0.03, 0.06, BLACK);
  hall.box(trim, at - 0.44, at + 0.44, FLOOR + 0.04, 2.36, 0.06, 0.09, TRIM);
  hall.pic('plain', at, FLOOR + 0.55, 0.58, 1.4, 0.1);
  hall.box(metal, at + 0.32, at + 0.36, FLOOR + 0.95, FLOOR + 1.1, 0.09, 0.13, [0.35, 0.28, 0.12]);
  hall.box(metal, 1.98, 2.22, 1.25, 1.62, 0.03, 0.13, BLACK);
  g.box(metal, -6, -5.8, 2.5, 2.72, mid - 0.1, mid + 0.1, [0.6, 0.5, 0.3]);

  // ---------- front garden: a big bush at the corner, flowers, two red chairs ----------
  const bush = planter(town, g);
  bush(-5.7, -6.3, 1.3, 1.75, GREEN);
  bush(-6.9, -5.4, 0.95, 1.35, GREEN);
  const TONES = [GREEN, [0.13, 0.2, 0.05], [0.24, 0.25, 0.05], GREEN, [0.27, 0.32, 0.2], [0.09, 0.15, 0.05]];
  const BED = [[-6.2, -4.1, 0.5, 1.0], [-7.2, -4, 0.55, 0.9], [-6.1, -3.1, 0.5, 1.15], [-7.3, -3, 0.5, 0.8], [-6.2, -2.2, 0.45, 0.95], [-8.2, -3.5, 0.5, 0.65], [-8.2, -2.4, 0.45, 0.6], [-6, 2.6, 0.5, 0.85], [-5.8, 3.6, 0.45, 0.8], [-5.8, 4.9, 0.5, 0.85], [-8.2, 2.4, 0.5, 0.6]];
  BED.forEach(([u, v, r, h], i) => bush(u, v, r, h, TONES[(i * 5) % 6]));
  for (const v of [4.1, 5.25]) {
    // sloping seat and back of slats, broad arms
    const u = -7.4;
    g.sheet(trim, [[u - 0.35, 0.4, v - 0.28], [u - 0.35, 0.4, v + 0.28], [u + 0.2, 0.26, v + 0.28], [u + 0.2, 0.26, v - 0.28]], CHAIR);
    for (let i = 0; i < 5; i++) g.sheet(trim, [[u + 0.16, 0.24, v - 0.27 + i * 0.11], [u + 0.16, 0.24, v - 0.17 + i * 0.11], [u + 0.45, 1 - Math.abs(i - 2) * 0.05, v - 0.17 + i * 0.11], [u + 0.45, 1 - Math.abs(i - 2) * 0.05, v - 0.27 + i * 0.11]], CHAIR);
    for (const s of [-0.34, 0.34]) {
      g.box(trim, u - 0.42, u + 0.32, 0.55, 0.58, v + s - 0.07, v + s + 0.07, CHAIR);
      for (const o of [-0.34, 0.22]) g.box(trim, u + o - 0.04, u + o + 0.04, -0.35, 0.55, v + s - 0.02, v + s + 0.02, CHAIR);
    }
    g.solid(u - 0.4, u + 0.4, 0, 0.6, v - 0.38, v + 0.38);
  }
  // a small red box on a post by the pavement
  g.box(town.wood, -18.06, -17.94, -0.5, 0.95, 2.94, 3.06, [0.2, 0.17, 0.14], true);
  g.box(trim, -18.2, -17.8, 0.95, 1.27, 2.78, 3.22, CHAIR, true);
}
