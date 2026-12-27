// Public buildings and churches of the Ohio neighbourhood, modelled by hand:
// the library with its open-air stage, the old town hall, two churches and a tower of flats.
import { groundAt } from './place.js';
import { ACROSS, ALONG, BLACK, BUFF, CREAM, DARK, RED, STONE, TAR, WHITE, placed } from './sites.js';

const LIBRARY = [-145, 507, 0.0513];
const HALL = [307, 892, 0.0531];
const NAVE = [360, -68, 0.0551];
const PARISH = [352, -40, 0.07];
const CHAPEL = [-797, 306, 0.0582];

const TOWER = [-101, 970, -0.5413];
const GARDEN = [-161.3, 434.7, 0.046]; // courtyard of the flats, not a building
export const CIVIC = [
  [TOWER, -40, 36, -14, 14], [GARDEN, -3, 3, -3, 3],
  [LIBRARY, -30, 30, -22, 25],
  [LIBRARY, 34, 43, -8, 9], // the stage
  [LIBRARY, 35, 46, 18, 25], // where books are handed out to drivers
  [HALL, -21, 19, -23, 24],
  [NAVE, -23, 22, -13, 13],
];
export const CIVIC_PAVED = [
  [TOWER, -5, 3, -38, -8],
  [LIBRARY, 3.5, 10.5, -30, -20], [LIBRARY, -29, 42, 20, 24], [LIBRARY, 29.6, 33, -26, 24], [LIBRARY, 33, 43, 7, 22],
  [HALL, -24, -18, -5.5, 5], [HALL, -5.5, -0.8, -29, -21],
  [NAVE, -31, -21, -2.5, 2.5],
  [CHAPEL, -24, -16, -1.2, 1.8],
];
// no trees here, whatever the scan saw then: the stage, the main doors, the lit front
export const CIVIC_OPEN = [[TOWER, -38, 34, -11, 15], [TOWER, -7, 5, -37, -9], [LIBRARY, 31, 47, -9, 24], [LIBRARY, 1, 13, -30, -16], [HALL, -8, 2, -30, -20], [NAVE, -34, -20, -6, 6], [CHAPEL, -28, -15, -5, 6]];
const MEMBRANE = [0.62, 0.61, 0.58]; // pale flat roofs
const SLATE = [0.2, 0.205, 0.21];
const BRICK = [1.25, 0.85, 0.72];

function library(town) {
  const { brick, trim, stone, metal, wood } = town;
  const g = placed(town, LIBRARY, [[-28, -19], [4, -21], [29, -18], [30, 0], [30, 20], [7, 24], [-28, 20]], -0.25);
  const flat = (u0, u1, v0, v1, h, rim = 0.35) => g.flat(u0, u1, v0, v1, h, h, rim, brick, BRICK, WHITE, MEMBRANE);
  const gable = (kind, u0, u1, v0, v1, lo, hi, off) => g.mass(kind, u0, u1, v0, v1, lo, hi, brick, BRICK, SLATE, off);
  flat(-28.6, 4, -9, 6.6, 4.4, 0.25);
  flat(-28.8, 4, 6.6, 19.2, 7.3);
  flat(10.2, 23, -10, 8.8, 5.6, 0.3);
  flat(10.2, 23.4, 8.8, 19.6, 7.4);
  // pitched roofs round the edge, each with white boards at its gables
  gable(ALONG, -28.6, 4.2, -18.6, -8.6, 4.3, 6.5);
  gable(ALONG, 10, 29.4, -17.8, -8.8, 4.3, 6.6);
  gable(ACROSS, 22, 28.2, -10, 14, 4.0, 6.3, -0.55);
  gable(ALONG, 21.6, 29.4, 12.4, 20.8, 4.3, 7.0);
  gable(ACROSS, -20.6, -13, -21, -1, 4.5, 6.6);
  gable(ACROSS, -5.4, 2.4, -14, 1.6, 4.5, 6.6);
  // the long hall under a glass and metal roof, from the front to the back door
  g.mass(ACROSS, 3.9, 10.3, -17.5, 23.4, 5.2, 7.3, brick, BRICK, [0.62, 0.66, 0.66]);
  for (let v = -16; v < 23; v += 2.2) {
    // standing seams
    g.strut(metal, [3.8, 5.24, v], [7.1, 7.42, v], 0.05, [0.4, 0.42, 0.42]);
    g.strut(metal, [10.4, 5.24, v], [7.1, 7.42, v], 0.05, [0.4, 0.42, 0.42]);
  }
  g.units([[-15, 9.2, 3, 1.5], [-10.4, 9.4, 3, 1.5], [-24.5, 7.5, 1.4, 1.4]], 7.4, 1);
  g.units([[17, 5.4, 3, 2.6], [12, 7, 3, 2]], 5.7, 2);
  g.units([[-8, -2, 3, 1.4]], 4.5, 1.6);

  // east side: a long row of square windows between brick piers with gablets
  const E = g.wall([28.2, 12.4], [28.2, -8.8]);
  E.box(stone, 0, E.l, -1, 0.22, 0, 0.08, STONE);
  E.box(trim, 0, E.l, 3.72, 4, 0, 0.3, WHITE);
  for (let i = 0; i < 9; i++) {
    const m = (E.l * (i + 0.5)) / 9;
    if (i === 1 || i === 4 || i === 7) E.gablet(m, 1.28, -1, 4.1, 5.3, 0.45, 2.6, brick, BRICK, SLATE);
    E.window('square', m, 1.1, 1.75, 2.1);
    if (i % 3 === 1) E.pic('square', m, 1.1, 1.75, 2.1, 0.5);
  }
  // brick gables at both ends of it, with a round louvre and two windows
  for (const [v0, v1, hi] of [[20.8, 12.4, 7.0], [-8.8, -17.8, 6.6]]) {
    const w = g.wall([29.4, v0], [29.4, v1]);
    w.rakes(4.05, hi + 0.12, WHITE, { from: -0.45, to: w.l + 0.45, out: 0.4, thick: 0.4 });
    w.pic('round', w.l / 2, 4.35, 1.3, 1.3, 0.06);
    for (const e of [-1.7, 1.7]) w.window('square', w.l / 2 + e, 1.0, 1.75, 2.2);
    w.box(stone, 0, w.l, -1, 0.22, 0, 0.08, STONE);
    for (const m of [0.35, w.l - 0.35]) w.box(brick, m - 0.35, m + 0.35, -1, 4.1, 0, 0.2, BRICK, true);
  }
  // black iron fence along the walk
  for (let v = -8; v < 12; v += 0.35) g.box(metal, 29.28, 29.31, -0.7, 0.65, v - 0.015, v + 0.015, BLACK);
  for (const y of [-0.2, 0.5]) g.box(metal, 29.27, 29.32, y, y + 0.05, -8.2, 12, BLACK);

  // north front
  const N = g.wall([4.2, -18.6], [-28.6, -18.6]);
  N.box(stone, 0, N.l, -1, 0.22, 0, 0.08, STONE);
  for (const m of [2.2, 5.6, 9, 12.4, 14.8, 27, 30.4]) N.window('square', m, 1.0, 1.75, 2.2);
  const NE = g.wall([29.4, -17.8], [10, -17.8]);
  NE.box(stone, 0, NE.l, -1, 0.22, 0, 0.08, STONE);
  for (let i = 0; i < 6; i++) NE.window('square', 1.9 + i * 3.1, 1.0, 1.75, 2.2);
  // the small gabled porch further along, on white columns
  const P = g.wall([-13, -21], [-20.6, -21]);
  P.rakes(4.3, 6.75, WHITE, { from: -0.45, to: P.l + 0.45, out: 0.45, thick: 0.45 });
  P.box(trim, -0.2, P.l + 0.2, 4.05, 4.5, 0, 0.35, WHITE);
  P.pic('round', P.l / 2, 4.75, 1.15, 1.15);
  P.window('square', P.l / 2 - 1.5, 1.1, 1.75, 2.2);
  P.window('square', P.l / 2 + 1.5, 1.1, 1.75, 2.2);
  for (const m of [0.3, 2.3, P.l - 2.3, P.l - 0.3]) {
    const [u, v] = P.at(m, 0.35);
    g.post(trim, u, v, -0.6, 4.05, 0.19, WHITE, 12);
  }

  // main door: a white portico with a slatted pediment before a sloping glass porch
  const entrance = (F, name) => {
    const mid = F.l / 2;
    F.pic('glass', mid, 0.05, 5.8, 3.9, 0.06);
    const top = 5.3;
    F.box(trim, -0.5, F.l + 0.5, 3.95, 4.5, 0, 3.4, WHITE, true);
    const S = (m, y, o) => [F.at(m, o)[0], y, F.at(m, o)[1]];
    g.sheet(trim, [S(-0.5, 4.5, 3.1), S(F.l + 0.5, 4.5, 3.1), S(mid, 7.2, 3.1)], [0.52, 0.42, 0.2]);
    for (let q = 0.1; q < F.l; q += 0.34) {
      const h = 4.5 + 2.7 * (1 - Math.abs(q - mid) / (mid + 0.5));
      F.box(trim, q - 0.06, q + 0.06, 4.5, h, 3.12, 3.22, [0.7, 0.62, 0.42]);
    }
    F.rakes(4.5, 7.35, WHITE, { from: -0.7, to: F.l + 0.7, out: 3.45, thick: 0.42, back: -3.1 });
    for (const e of [-1, 1]) g.sheet(metal, [S(mid + e * (mid + 0.75), 4.45, 3.4), S(mid, 7.38, 3.4), S(mid, 7.38, -0.2), S(mid + e * (mid + 0.75), 4.45, -0.2)], [0.1, 0.2, 0.15]);
    for (const m of [-0.15, 1.35, F.l - 1.35, F.l + 0.15]) {
      const [u, v] = F.at(m, 3);
      g.box(stone, u - 0.32, u + 0.32, -0.8, 0.35, v - 0.32, v + 0.32, STONE);
      g.post(trim, u, v, 0.3, 3.95, 0.21, WHITE, 14);
    }
    if (name) F.letters(name, mid, 4.02, 2.0, [0.05, 0.12, 0.08], null, 3.42);
    return top;
  };
  entrance(g.wall([10.3, -17.5], [3.9, -17.5]), 'LIBRARY');
  entrance(g.wall([3.9, 23.4], [10.3, 23.4]));

  // south side, two storeys, towards the car park
  for (const [a, b, n] of [[-28.8, 3.9, 9], [10.3, 21.6, 3]]) {
    const v = a < 0 ? 19.2 : 19.6;
    const w = g.wall([a, v], [b, v]);
    w.rows('square', n, [1.0, 4.6], 1.75, 1.75);
    w.box(trim, 0, w.l, 7.25, 7.6, 0, 0.12, WHITE);
    w.box(stone, 0, w.l, -1, 0.22, 0, 0.08, STONE);
  }
  const SE = g.wall([21.6, 20.8], [29.4, 20.8]);
  SE.rows('square', 2, [1.0], 1.75, 2.2);
  const W = g.wall([-28.8, -9], [-28.8, 19.2]);
  W.rows('square', 9, [1.0, 4.6], 1.75, 1.9, { skip: (i, f) => f === 1 && i < 5 });

  // flower beds, benches and a flag at the front
  const lawn = (u, v) => groundAt(...g.spot(u, v)) - g.base;
  const bed = (u0, u1, v0, v1, color = [0.15, 0.13, 0.24]) => {
    const y = lawn((u0 + u1) / 2, (v0 + v1) / 2);
    g.box(stone, u0, u1, y - 0.3, y + 0.14, v0, v1, [0.2, 0.14, 0.09]);
    for (let u = u0 + 0.35; u < u1 - 0.2; u += 0.62)
      for (let v = v0 + 0.3; v < v1 - 0.15; v += 0.55) {
        const k = 0.8 + 0.4 * Math.abs(Math.sin(u * 7 + v * 13));
        g.box(trim, u - 0.17, u + 0.17, y + 0.1, y + 0.42, v - 0.15, v + 0.15, [0.05 * k, 0.12 * k, 0.04 * k]);
        g.box(trim, u - 0.12, u + 0.12, y + 0.42, y + 0.58 * k + 0.1, v - 0.11, v + 0.11, color);
      }
  };
  bed(-10, 2.6, -22.4, -20.2);
  bed(11.6, 21, -20.8, -19);
  bed(30, 30.9, -7, 11, [0.3, 0.25, 0.08]);
  for (const [u, v] of [[1.6, -25], [12.4, -25]]) {
    const y = lawn(u, v);
    g.box(wood, u - 0.85, u + 0.85, y + 0.42, y + 0.48, v - 0.22, v + 0.22, [0.7, 0.6, 0.5], true);
    g.box(wood, u - 0.85, u + 0.85, y + 0.55, y + 0.95, v + 0.2, v + 0.25, [0.7, 0.6, 0.5]);
    for (const e of [-0.7, 0.7]) g.box(metal, u + e - 0.03, u + e + 0.03, y - 0.1, y + 0.42, v - 0.2, v + 0.2, BLACK);
  }
  g.post(trim, 13.4, -23, -1, 9.5, 0.09, [0.6, 0.6, 0.6], 8);
  // sign on the lawn
  const board = g.wall([31.6, -21.6], [28.4, -21.6]);
  const y = lawn(30, -21.6);
  board.box(brick, 0, 3.2, y - 0.4, y + 0.45, -0.3, 0.3, BRICK, true);
  board.box(trim, 0.2, 3, y + 0.45, y + 1.5, -0.12, 0.12, [0.03, 0.12, 0.07], true);
  board.pic('LIBRARY', 1.6, y + 0.68, 2.3, 0.58, 0.14);

  // book drive-through behind the building
  const drop = placed(town, LIBRARY, [[36, 20], [44, 20], [36, 24], [44, 24]], 0.05);
  drop.box(metal, 36.6, 44, -0.6, 2.6, 19.8, 23.2, [0.05, 0.05, 0.055], true);
  drop.box(metal, 36.4, 44.2, 2.6, 2.85, 19.6, 23.4, [0.2, 0.2, 0.2]);
  drop.wall([36.6, 23.2], [44, 23.2]).pic('glass', 2.6, 0.9, 3, 1.3, 0.05);
  drop.wall([44, 23.2], [44, 19.8]).pic('leaf', 1.7, 0.05, 1.1, 2.2, 0.05);

  // the open-air stage: a slab, a low wall behind, one sloping roof on a white frame
  const s = placed(town, LIBRARY, [[35, -6], [42, -6], [42, 7], [35, 7]]);
  s.box(stone, 35, 41.8, -0.9, 0.55, -6.2, 6.9, [0.62, 0.6, 0.56], true);
  s.box(stone, 41.8, 42.3, -0.9, 0.25, -6.2, 6.9, [0.62, 0.6, 0.56], true);
  s.box(stone, 35, 35.35, 0.55, 2.1, -5.4, 6.1, [0.55, 0.53, 0.5], true);
  const roof = (u) => 3.6 + ((u - 34.4) / 8.2) * 1.3;
  for (const u of [35.5, 40.6]) for (const v of [-5.4, -1.6, 2.3, 6.1]) s.box(metal, u - 0.08, u + 0.08, 0.5, roof(u) - 0.2, v - 0.08, v + 0.08, WHITE, true);
  for (const [k, mat, color] of [[0, wood, [0.95, 0.5, 0.27]], [0.16, metal, WHITE]]) s.sheet(mat, [[34.4, roof(34.4) + k, -6.6], [42.6, roof(42.6) + k, -6.6], [42.6, roof(42.6) + k, 7.3], [34.4, roof(34.4) + k, 7.3]], color);
  for (let v = -6.5; v <= 7.3; v += 1.15) s.strut(metal, [34.4, roof(34.4) - 0.12, v], [42.6, roof(42.6) - 0.12, v], 0.11, WHITE);
  for (const u of [35.5, 40.6]) s.strut(metal, [u, roof(u) - 0.33, -6.6], [u, roof(u) - 0.33, 7.3], 0.14, WHITE);
  for (const u of [34.4, 42.6]) s.sheet(metal, [[u, roof(u) - 0.24, -6.6], [u, roof(u) - 0.24, 7.3], [u, roof(u) + 0.17, 7.3], [u, roof(u) + 0.17, -6.6]], WHITE);
  s.solid(34.4, 42.6, 3.5, 4.6, -6.6, 7.3);
  // white tables and chairs
  for (const [u, v] of [[45, -7], [46.5, 0], [45, 7.5], [38, 11], [36, 15], [40.5, 14]]) {
    const y0 = groundAt(...s.spot(u, v)) - s.base;
    s.box(metal, u - 0.45, u + 0.45, y0 + 0.7, y0 + 0.74, v - 0.45, v + 0.45, WHITE);
    s.box(metal, u - 0.04, u + 0.04, y0, y0 + 0.7, v - 0.04, v + 0.04, WHITE);
    for (const [a, b] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) {
      s.box(metal, u + a - 0.2, u + a + 0.2, y0 + 0.42, y0 + 0.46, v + b - 0.2, v + b + 0.2, WHITE);
      s.box(metal, u + a * 1.24 - (a ? 0.02 : 0.2), u + a * 1.24 + (a ? 0.02 : 0.2), y0 + 0.42, y0 + 0.85, v + b * 1.24 - (b ? 0.02 : 0.2), v + b * 1.24 + (b ? 0.02 : 0.2), WHITE);
      s.box(metal, u + a - 0.16, u + a + 0.16, y0, y0 + 0.42, v + b - 0.015, v + b + 0.015, [0.5, 0.5, 0.5]);
    }
  }
}

function townHall(town) {
  const { brick, trim, stone, metal } = town;
  const g = placed(town, HALL, [[-19, -7], [-19, 6], [-18, -18], [-3, -21], [10, -18], [10, 6], [0, 22]]);
  const tan = BUFF.map((q) => q * 0.86);
  const green = [0.025, 0.075, 0.045];
  const tiles = [0.17, 0.09, 0.065];
  const low = (u0, u1, v0, v1, h) => {
    g.flat(u0, u1, v0, v1, h, h, 0.2, brick, tan, green);
    const all = g.sides(u0, u1, v0, v1);
    for (const w of Object.values(all)) w.box(metal, 0, w.l, h - 0.45, h + 0.22, 0, 0.18, green);
    return all;
  };
  const front = low(-18.4, 10.4, -18.4, -6.4, 2.95);
  const car = { roof: 3.15 };
  g.flat(10.2, 17.4, -20.6, -4, car.roof, car.roof, 0.15, metal, [0.3, 0.3, 0.29], WHITE, [0.55, 0.54, 0.5]);
  low(-4.8, 9.6, -6.4, 6.2, 4.1);
  const back = low(-0.2, 10, 6.2, 21.9, 2.85);
  g.flat(-5.2, 0, 6.2, 9, 3.9, 3.9, 0.2, brick, tan, green);
  // glazed entrance that stands out to the street
  const door = low(-5.4, -0.8, -21.4, -12.4, 3.35);
  door.n.pic('glass', 2.3, 0.05, 4, 2.75, 0.05);
  door.w.pic('glass', 2, 0.05, 3.4, 2.75, 0.05);
  door.e.pic('glass', door.e.l - 2, 0.05, 3.4, 2.75, 0.05);
  door.n.letters('TOWN HALL', 2.3, 2.93, 2.3, [0.75, 0.72, 0.62], null, 0.2);
  // ribbon windows in green frames
  for (const [w, a, b] of [[front.n, 11.6, 15], [front.n, 17, 27.6], [front.w, 1, 11], [front.n, 0.6, 9], [back.e, 2, 14], [back.s, 1, 9]]) {
    const n = Math.max(1, Math.round((b - a) / 4.6));
    for (let i = 0; i < n; i++) w.pic('ribbon', a + ((b - a) * (i + 0.5)) / n, 1.05, (b - a) / n - 0.3, 1.35);
  }
  // the old house: a steep roof with small dormers on both sides
  g.mass(ACROSS, -18.5, -4.8, -7, 13.8, 4.3, 7.8, brick, tan, tiles);
  const w = g.wall([-18.5, -7], [-18.5, 13.8]);
  const e = g.wall([-4.8, 13.8], [-4.8, -7]);
  for (const q of [w, e]) for (let i = 0; i < 7; i++) q.gablet(1.9 + i * 2.84, 0.55, 5.0, 6.25, 6.85, -2.6, 5, trim, WHITE, tiles, 'small');
  w.box(stone, 0, w.l, -1, 0.5, 0, 0.1, STONE);
  // doors of the fire engines
  for (const m of [4.2, 9.4]) {
    w.box(trim, m - 2.05, m + 2.05, 3.42, 3.75, 0, 0.16, STONE);
    w.pic('bay', m, 0, 3.7, 3.4, 0.05);
  }
  for (const m of [1.1, 13.4, 15.6, 18.6]) w.window('sash', m, 1.2, 1.0, 1.9);
  const s = g.wall([-18.5, 13.8], [-4.8, 13.8]);
  const n = g.wall([-4.8, -7], [-18.5, -7]);
  for (const m of [2.4, 6.85, 11.3]) s.window('sash', m, 1.2, 1.1, 1.9);
  for (const q of [s, n]) {
    q.window('sash', 6.85, 4.7, 1.1, 1.7);
    q.rakes(3.95, 7.95, WHITE, { from: -0.5, to: q.l + 0.5, out: 0.36, thick: 0.3 });
  }
  for (const v of [-6.4, 13.2]) {
    g.box(brick, -14.6, -13.4, 4, 9.1, v - 0.45, v + 0.45, tan, true);
    g.box(stone, -14.75, -13.25, 9.1, 9.3, v - 0.6, v + 0.6, STONE);
  }
  g.units([[-1.5, 3.2, 1.8, 1.8], [-1.6, -4.6, 1.2, 1.2]], 4.2, 1.2);
  g.box(metal, -16.5, -8, 3, 3.6, -11.5, -10.9, [0.5, 0.5, 0.5]);
  g.units([[-13.4, -14.2, 2, 2]], 3, 1);
  // radio mast: a lattice of steel
  const [mu, mv, H] = [10.9, 0.6, 24];
  const steel = [0.45, 0.46, 0.46];
  const r = (y) => 0.75 - (0.5 * y) / H;
  const legs = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  legs.forEach(([a, b], i) => {
    const [c, d] = legs[(i + 1) % 4];
    for (let y = -0.5; y < H - 1; y += 1.75) {
      const [p, q] = [r(Math.max(0, y)), r(y + 1.75)];
      const t = y + 1.75;
      g.box(metal, mu + a * p - 0.045, mu + a * p + 0.045, y, t, mv + b * p - 0.045, mv + b * p + 0.045, steel);
      g.strut(metal, [mu + a * p, y, mv + b * p], [mu + c * q, t, mv + d * q], 0.035, steel);
      g.strut(metal, [mu + a * q, t, mv + b * q], [mu + c * q, t, mv + d * q], 0.035, steel);
    }
  });
  g.solid(mu - 0.7, mu + 0.7, -0.5, H, mv - 0.7, mv + 0.7);
  g.box(metal, mu - 0.03, mu + 0.03, H - 1, H + 2.4, mv - 0.03, mv + 0.03, steel);
}

// a tall narrow church of pale stone: the roof comes down almost to the ground,
// and its front stands forward like a bow, with a pointed window from floor to ridge
function bow(town) {
  const { trim, stone, metal, shingle, brick } = town;
  const g = placed(town, NAVE, [[-21, -8], [-21, 0], [-21, 8]], 0.1);
  const roof = [0.065, 0.06, 0.06];
  const pale = [0.5, 0.45, 0.36];
  g.mass(ALONG, -18.6, 19.4, -8.2, 8.2, 3.1, 12.2, stone, pale, roof);
  for (const [v0, v1] of [[-11.6, -7.6], [7.6, 11.6]]) {
    g.flat(-17.5, 19.2, v0, v1, 3.05, 3.05, 0.2, stone, pale, WHITE);
    const w = v0 < 0 ? g.wall([19.2, v0], [-17.5, v0]) : g.wall([-17.5, v1], [19.2, v1]);
    w.rows('pair', 10, [0.7], 1.7, 1.8);
  }
  // the bow: both halves of the front lean out to the ridge
  const [L, R, T] = [[-18.6, 0, 8.2], [-18.6, 0, -8.2], [-21.6, 13.2, 0]];
  const foot = [-19.6, -1, 0];
  g.sheet(stone, [[L[0], -1, L[2]], [L[0], 3.1, L[2]], T, foot], pale);
  g.sheet(stone, [[R[0], -1, R[2]], [R[0], 3.1, R[2]], T, foot], pale);
  // roof over it, with a dark edge
  for (const e of [-1, 1]) {
    g.sheet(shingle, [[-18.4, 2.7, e * 8.7], [-19.3, 2.7, e * 8.7], [-22.4, 13.35, 0], [-18.4, 12.35, 0]], roof);
    g.strut(trim, [-19.3, 2.55, e * 8.7], [-22.4, 13.2, 0], 0.2, [0.1, 0.09, 0.085]);
  }
  // glass between slender pale bars, wide below and pointed at the ridge
  const glass = [0.06, 0.09, 0.12];
  const at = (t, y) => [-19.72 - (1.98 * y) / 13.2 - (1 - Math.abs(t)) * 0.12, y, t * 1.75 * (1 - y / 12.7)];
  for (const [a, b] of [[-1, 0], [0, 1]]) g.sheet(trim, [at(a, 0.1), at(b, 0.1), at(b, 12.4), at(a, 12.4)], glass);
  for (const t of [-1, -0.5, 0, 0.5, 1]) {
    const [p, q] = [at(t, 0), at(t, 12.5)];
    const d = 0.05;
    g.sheet(trim, [[p[0] - d, p[1], p[2] - d], [p[0] - d, p[1], p[2] + d], [q[0] - d, q[1], q[2] + d], [q[0] - d, q[1], q[2] - d]], WHITE);
  }
  for (let y = 1.6; y < 11.5; y += 1.3) for (const e of [-1, 1]) g.strut(trim, [at(0, y)[0] - 0.06, y, 0], [at(e, y)[0] - 0.06, y, at(e, y)[2]], 0.04, WHITE);
  const door = g.wall([-19.85, -1.3], [-19.85, 1.3]);
  door.pic('glass', 1.3, 0.05, 2.3, 2.4, 0.25);
  door.box(trim, 0.1, 2.5, 2.45, 2.62, 0.1, 0.3, WHITE);
  g.solid(-20.2, -18.6, -1, 5, -3, 3);
  // parish rooms behind it
  const p = placed(town, PARISH, [[8, -5], [16, -14], [8, 5]], 0.1);
  p.flat(12, 27.5, -13.5, -5.4, 3.2, 3.4, 0.25, brick, [1.1, 0.9, 0.82], CREAM);
  p.mass(ALONG, 9.4, 28, -5.6, 5, 6.1, 8, brick, [1.1, 0.9, 0.82], roof);
  const s = p.wall([9.4, 5], [28, 5]);
  s.rows('sash', 6, [1.1, 3.8], 1.2, 1.7);
  const w = p.wall([9.4, -5.6], [9.4, 5]);
  w.rows('sash', 3, [1.1, 3.8], 1.2, 1.7);
  p.wall([12, -13.5], [12, -5.4]).rows('pair', 3, [0.9], 1.6, 1.6);
  // a cross on the lawn
  const c = g.spot(-27, 9);
  const y = groundAt(...c) - g.base;
  g.box(metal, -27.09, -26.91, y, y + 4.2, 8.91, 9.09, DARK, true);
  g.box(metal, -27.09, -26.91, y + 2.8, y + 2.98, 8.1, 9.9, DARK, true);
}

// the big old church keeps the shape from the scan; its west front is dressed
function gableChurch(town) {
  const { brick, stone } = town;
  const g = placed(town, CHAPEL, [[-17, -7], [-17, 0], [-17, 7]]);
  const tan = BUFF.map((q) => q * 0.8);
  const pale = [0.72, 0.65, 0.5];
  const w = g.wall([-16.7, -7], [-16.7, 7.6]);
  const [lo, hi, mid] = [4.0, 13.2, w.l / 2];
  const S = (m, y, o) => [w.at(m, o)[0], y, w.at(m, o)[1]];
  for (const o of [0, -0.7]) {
    g.sheet(brick, [S(0, -1, o), S(w.l, -1, o), S(w.l, lo, o), S(0, lo, o)], tan);
    g.sheet(brick, [S(0, lo, o), S(w.l, lo, o), S(mid, hi, o)], tan);
  }
  for (const m of [0, w.l]) g.sheet(brick, [S(m, -1, 0), S(m, -1, -0.7), S(m, lo, -0.7), S(m, lo, 0)], tan);
  w.rakes(lo, hi + 0.15, pale, { from: -0.1, to: w.l + 0.1, out: 0.1, thick: 0.3, back: 0.8, mat: stone });
  g.solid(-16.7, -16, -1, 6, -7, 7.6);
  g.solid(-16.7, -16, 6, 12, -2.5, 3.1);
  // finial like a little chimney
  w.box(brick, mid - 0.55, mid + 0.55, hi - 0.8, hi + 1.5, -0.75, 0.05, tan, true);
  w.box(stone, mid - 0.7, mid + 0.7, hi + 1.5, hi + 1.72, -0.9, 0.2, pale);
  w.gablet(mid, 0.55, hi + 1.72, hi + 1.8, hi + 2.3, 0, 0.7, brick, tan, [0.12, 0.17, 0.13]);
  // round-arched stone doorway, steps, a tall window and slender ones beside it
  w.box(stone, mid - 2.3, mid + 2.3, -1, 0.25, 0, 1.6, pale, true);
  w.box(stone, mid - 2.6, mid + 2.6, -1, 0.05, 1.6, 2.1, pale);
  w.box(stone, mid - 1.95, mid + 1.95, 0.25, 0.6, 0, 0.35, pale);
  w.pic('portal', mid, 0.25, 3.5, 4.9, 0.08);
  w.pic('gothic', mid, 6.6, 1.5, 3.9, 0.08);
  for (const e of [-1, 1]) {
    w.pic('gothic', mid + e * 3.7, 1.6, 0.85, 2.4, 0.06);
    w.pic('gothic', mid + e * 1.75, 6.6, 0.6, 1.9, 0.06);
    w.box(brick, mid + e * 6.75 - 0.5, mid + e * 6.75 + 0.5, -1, 3.6, 0, 0.55, tan, true);
    w.box(stone, mid + e * 6.75 - 0.6, mid + e * 6.75 + 0.6, 3.6, 3.8, -0.1, 0.65, pale);
  }
  w.pic('round', mid, 11, 0.9, 0.9, 0.06);
}

export function civic(town) {
  library(town);
  townHall(town);
  bow(town);
  gableChurch(town);
  tower(town);
}

// 22 storeys of flats: brick between brick fins, pale floors, balconies here and there
function tower(town) {
  const { brick, trim, stone, metal } = town;
  const g = placed(town, TOWER, [[-1, -9], [-20, -9]], 0.1);
  const [BROWN, PALE, FLOORS, H] = [[1.5, 1.72, 1.6], [0.62, 0.61, 0.57], 22, 2.87];
  const [u0, u1, v0, v1, top] = [-36.3, 30.6, -8.6, 12.3, FLOORS * H];
  g.flat(u0, u1, v0, v1, top, top, 1.1, brick, BROWN, PALE, [0.4, 0.4, 0.39]);
  g.box(brick, u0 - 0.1, u1 + 0.1, -9, -1, v0 - 0.1, v1 + 0.1, BROWN, true);
  g.flat(-32.4, 24.6, -3.6, 6.6, 69.6, 69.6, 0.3, brick, BROWN, PALE, [0.15, 0.15, 0.155]);
  g.units([[-24, 1, 3, 3], [-6, 0, 2, 2], [4, 2, 2.4, 2], [16, 1, 3, 3]], 69.6, 1.6);
  const { n, s, e, w } = g.sides(u0, u1, v0, v1);
  const BAYS = 11;
  for (const [q, side] of [[n, 0], [s, 5]]) {
    const b = q.l / BAYS;
    for (let i = 0; i <= BAYS; i++) q.box(brick, i * b - 0.22, i * b + 0.22, -8, top + 0.4, 0, 0.85, BROWN.map((c) => c * 0.8));
    for (let f = 0; f < FLOORS; f++) {
      q.box(trim, 0, q.l, f * H - 0.12, f * H + 0.12, 0, 0.1, PALE);
      for (let i = 0; i < BAYS; i++) {
        const m = (i + 0.5) * b;
        const left = i % 2 ? 1 : -1;
        const out = f > 0 && (f * 5 + i * 3 + side + (i % 3) * (f >> 2)) % 7 < 3;
        if (!f && !side && Math.abs(i - 5) < 2) continue;
        q.pic('glass', m + left * b * 0.2, f * H + (out ? 0.12 : 0.75), b * (out ? 0.5 : 0.42), out ? 2.3 : 1.6, 0.05);
        if (!out) continue;
        q.box(stone, m - b / 2 + 0.22, m + b / 2 - 0.22, f * H - 0.14, f * H + 0.08, 0, 1.6, PALE);
        q.box(trim, m - b / 2 + 0.22, m + b / 2 - 0.22, f * H - 0.14, f * H + 0.72, 1.5, 1.62, PALE);
        q.box(metal, m - b / 2 + 0.22, m + b / 2 - 0.22, f * H + 1.02, f * H + 1.08, 1.53, 1.59, DARK);
      }
    }
    q.box(trim, 0, q.l, top + 0.4, top + 1.15, 0, 0.9, PALE);
    const [a, z] = [q.at(0, 0), q.at(q.l, 1.62)];
    g.solid(Math.min(a[0], z[0]), Math.max(a[0], z[0]), H - 0.2, top, Math.min(a[1], z[1]), Math.max(a[1], z[1]));
  }
  for (const q of [e, w]) {
    q.rows('glass', 2, Array.from({ length: FLOORS }, (_, f) => f * H + 0.8), 1.3, 1.5, { sill: false });
    for (let f = 0; f < FLOORS; f++) q.box(trim, 0, q.l, f * H - 0.12, f * H + 0.12, 0, 0.06, PALE);
    q.box(brick, q.l / 2 - 2, q.l / 2 + 2, -8, top + 1, 0, 1.6, BROWN.map((c) => c * 0.85), true);
  }
  // covered way to the turning circle
  g.box(trim, -4.6, 2.6, 3, 3.9, -24, v0, [0.05, 0.045, 0.04], true);
  g.box(trim, -6.6, 4.6, 3.1, 4.1, -36, -24, [0.05, 0.045, 0.04], true);
  for (const [u, v] of [[-6, -35.4], [4, -35.4], [-6, -24.6], [4, -24.6], [-4.2, -14], [2.2, -14]]) g.box(brick, u - 0.45, u + 0.45, -4, 3.1, v - 0.45, v + 0.45, BROWN, true);
  n.pic('glass', n.l - 35.3, 0.05, 6.4, 2.7, 0.06);
}
