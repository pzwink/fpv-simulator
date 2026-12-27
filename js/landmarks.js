// Everything in the Ohio neighbourhood that is modelled by hand: the school and
// the old shopping block here, public buildings and churches in civic.js, the
// other shops in avenue.js. Outlines, eaves, ridges, chimneys and awnings are
// measured in the laser scan; the fronts are modelled freely after what stands
// there. Signs only say what kind of shop it is.
import { lambert } from './campus.js';
import { HOLE, groundAt } from './place.js';
import { ACROSS, ALONG, BLACK, BUFF, CREAM, DARK, FLAT, NAVY, RED, STONE, Site, TAR, WHITE, into, pictures } from './sites.js';
import { AVENUE, AVENUE_PAVED, COLOURS, avenue } from './avenue.js';
import { PARADE, PARADE_OPEN, PARADE_PAVED, parade } from './parade.js';
import { BUNGALOW, bungalow } from './bungalow.js';
import { BLUE_HOUSE, blueHouse } from './bluehouse.js';
import { WHITE_HOUSE, whiteHouse } from './whitehouse.js';
import { hall } from './hall.js';
import { CIVIC, CIVIC_OPEN, CIVIC_PAVED, civic } from './civic.js';

const SCHOOL = [-10.2, 141.9, 0.0548];
const STREET = [277, 300, 0.063];
// what the scan alone had drawn there gives way: [site, u0, u1, v0, v1]
const CLEAR = [
  [SCHOOL, -44, 39, -8, 167],
  [STREET, -45, 3, -101.5, 71.5],
  [STREET, -27, 3, -157, -115],
  [STREET, 21, 45, -111, -18],
  ...CIVIC,
  ...AVENUE,
  ...PARADE,
  ...BUNGALOW,
  ...BLUE_HOUSE,
  ...WHITE_HOUSE,
];
const within = (list, x, z) => list.some(([site, u0, u1, v0, v1]) => ((p) => p[0] > u0 && p[0] < u1 && p[1] > v0 && p[1] < v1)(into(site, x, z)));
export const replaced = (x, z) => within(CLEAR, x, z);
// what is known of the walls and the roof of a building from the scan
export const known = (x, z) => COLOURS.find((q) => Math.hypot(x - q[0], z - q[1]) < q[2]);

// paved from the shops to the kerb
const PAVED = [...[[-2.6, 9, -103, 72], [0, 9, -158, -114], [15, 25, -88, -18], [15, 29, -112, -94]].map((q) => [STREET, ...q]), ...CIVIC_PAVED, ...AVENUE_PAVED, ...PARADE_PAVED];
export const pavement = () =>
  PAVED.map(([[x, z, yaw], u0, u1, v0, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].flatMap(([u, v]) => [(x + u * Math.cos(yaw) - v * Math.sin(yaw)) * 10, (z + u * Math.sin(yaw) + v * Math.cos(yaw)) * 10]));

// ---------- the school: the old front to the north, the new one to the south ----------
function school(town) {
  const g = new Site(town, SCHOOL, -0.6);
  const { brick, trim, stone, metal } = town;
  const slate = [0.17, 0.18, 0.185];
  const gable = (kind, u0, u1, v0, v1, lo, hi) => g.mass(kind, u0, u1, v0, v1, lo, hi, brick, RED, slate);
  const flat = (u0, u1, v0, v1, h, rim = 0.35, mat = brick, color = RED) => g.flat(u0, u1, v0, v1, h, h, rim, mat, color, WHITE);
  // inner parts
  // the old middle is one big hall now, open to the front doors
  g.box(stone, -14, 14, 8.75, 9.05, 6.5, 41, TAR, true);
  g.box(brick, -14, 14, -1.4, 9.4, 40.6, 41, RED);
  hall(town, g);
  flat(-9.5, 9.5, 43, 78, 8.6);
  flat(-25.9, -9.5, 57.5, 84.2, 9.1);
  flat(9.5, 15.5, 60, 74, 2.8);
  flat(-4.7, 31.3, 74, 90, 7.4);
  flat(-4.7, 29.4, 90, 118.8, 9.15);
  flat(-22, -4.7, 84.2, 118.8, 9.25);
  flat(-27, 28.5, 118.8, 153, 9.3);
  // low parts to the west
  flat(-42.8, -26, 37, 69.5, 3.9);
  flat(-33.2, -26, 69.5, 84.4, 4.5);
  // roofs with a ridge
  {
    // above the lobby only: below, hall.js has the wall with the open doors
    const w = g.wing(ALONG, -10.8, 10.8, -7, 6.8, 10.9, 15.2);
    town._walls(w, g.base, g.base + 5.2, [-w.a, w.a, -w.b, w.b], brick, RED, null);
    town._roof(w, g.base, slate);
    town._solidWing(w, [-w.a, w.a, -w.b, w.b], g.base, g.base + 4.6);
  }
  gable(ALONG, -27.2, -10.7, -6.4, 6, 9.2, 13.3);
  gable(ALONG, 10.7, 27.2, -6.4, 6, 9.2, 13.3);
  gable(ACROSS, -26.3, -13.9, 0, 38.2, 9.0, 13.2);
  gable(ACROSS, 13.9, 26.3, 0, 38.2, 9.0, 13.2);
  gable(ACROSS, -26.2, -9.6, 38.2, 57.6, 9.0, 14.4);
  gable(ACROSS, 9.6, 26, 38.2, 59.6, 9.0, 14.4);
  gable(ACROSS, -44, -20.6, 84.2, 119.8, 9.1, 13.2);
  gable(ACROSS, -35.8, -24.8, 122.4, 159, 9.2, 13.3);
  gable(ACROSS, 26.6, 37.6, 122.4, 159, 9.2, 13.4);
  gable(ALONG, -15.5, 17.4, 152.8, 165.6, 10.1, 14.4);
  gable(ALONG, -36.8, -15.4, 153.2, 165, 9.1, 13.3);
  gable(ALONG, 17.3, 38.6, 153.2, 165, 9.1, 13.4);
  // chimneys, two at every joint of the roofs and one on every end
  for (const [u, v, a, b, h] of [
    [-10.1, -0.6, 1.7, 3.2, 16.5], [10.1, -0.6, 1.7, 3.2, 16.5], [-26.2, 0, 1.5, 3, 14.8], [26.2, 0, 1.5, 3, 14.8],
    [-19.6, 38.3, 3.2, 1.4, 14.4], [19.2, 38.3, 3.2, 1.4, 14.4], [-18, 56.9, 5.6, 1.3, 16], [17.6, 58.9, 5.6, 1.3, 16],
    [-14.5, 158.8, 1.8, 2.8, 16], [16.4, 158.8, 1.8, 2.8, 16], [-35.9, 159, 1.5, 2.8, 14.8], [37.7, 159, 1.5, 2.8, 14.8],
  ]) {
    g.box(brick, u - a / 2, u + a / 2, 8.5, h, v - b / 2, v + b / 2, RED, true);
    g.box(trim, u - a / 2 - 0.14, u + a / 2 + 0.14, h - 0.7, h - 0.45, v - b / 2 - 0.14, v + b / 2 + 0.14, CREAM);
    g.box(trim, u - a / 2 - 0.1, u + a / 2 + 0.1, h, h + 0.18, v - b / 2 - 0.1, v + b / 2 + 0.1, CREAM);
  }
  g.units([[-6, 13, 6, 9], [5, 13, 6, 9]], 9.05, 0.6);
  g.units([[-10, 28, 7, 6], [10, 28, 7, 6]], 9.05, 1);
  g.units([[-19, 94, 2.4, 6.5], [-18.8, 106, 2.6, 10], [-10, 93, 1.8, 2.4], [-10, 99, 1.8, 2.4], [-10, 105, 1.8, 2.4]], 9.25, 1.9);
  g.units([[-16.5, 125, 5, 3.6], [-10, 132, 6, 2.4], [10, 132, 7, 2.4], [-19, 143.5, 2.8, 10.5], [17, 145, 2.8, 10.5], [-13, 141, 3.6, 2.4], [0.5, 139.5, 3.8, 2.4]], 9.3, 2.2);
  g.units([[8, 86, 2.4, 7], [16, 86, 2.4, 7]], 7.4, 1.5);
  // rows of windows on a wall, two storeys
  const rows = (w, from, to, n, name, wide, skip = () => false, tall = 2.5) => {
    for (let i = 0; i < n; i++) {
      const m = from + ((to - from) * (i + 0.5)) / n;
      for (const [f, y] of [[0, 1.5], [1, 5.5]]) if (!skip(i, f)) w.window(name, m, y, wide, tall);
    }
  };
  // a pale cornice under the eaves and a stone course above the ground
  const dress = (w, y) => {
    w.box(trim, 0, w.l, y - 0.55, y - 0.1, 0, 0.28, WHITE);
    w.box(trim, 0, w.l, y - 0.95, y - 0.75, 0, 0.12, WHITE);
    w.box(stone, 0, w.l, -1, 0.8, 0, 0.09, STONE);
  };
  // stone front of a door: two pairs of columns, a beam and steps
  const portico = (w, m, wide, y = 0.9, high = 3.1, deep = 1.5, open = false) => {
    w.box(stone, m - wide / 2 - 0.4, m + wide / 2 + 0.4, -1, y, 0, deep + 0.5, STONE);
    w.box(stone, m - wide / 2 - 0.4, m + wide / 2 + 0.4, -1, y - 0.12, 0, deep + 0.5, STONE, true); // the drone may stand on it
    for (let i = 0; i < 4; i++) w.box(stone, m - wide / 2 + 0.2, m + wide / 2 - 0.2, -1, y - 0.22 * (i + 1), deep + 0.5 + i * 0.34, deep + 0.84 + i * 0.34, STONE);
    for (const e of [-1, 1]) for (const o of [0.3, 0.95]) {
      const [u, v] = w.at(m + e * (wide / 2 - o), deep - 0.1);
      const [x, z] = g.spot(u, v);
      const b = g.base + y;
      town.shell.turned(stone, x, z, [[b, 0.27], [b + 0.12, 0.27], [b + 0.14, 0.21], [b + high - 0.2, 0.175], [b + high - 0.16, 0.26], [b + high, 0.26]], STONE, 12);
      town.solidRound(x, z, 0.24, b, b + high);
    }
    w.box(stone, m - wide / 2, m + wide / 2, y + high, y + high + 0.55, 0, deep + 0.2, STONE, true);
    w.box(stone, m - wide / 2 - 0.15, m + wide / 2 + 0.15, y + high + 0.55, y + high + 0.72, 0, deep + 0.35, STONE);
    if (!open) w.pic('entry', m, y, 2.3, 2.75, 0.06);
    for (const e of [-1, 1]) {
      // lantern and hand rail
      w.box(metal, m + e * (wide / 2 + 0.55) - 0.14, m + e * (wide / 2 + 0.55) + 0.14, y + 1.9, y + 2.45, 0.05, 0.35, BLACK);
      w.box(metal, m + e * (wide / 2) - 0.03, m + e * (wide / 2) + 0.03, y + 0.55, y + 0.62, deep, deep + 1.8, BLACK);
      for (const o of [deep + 0.1, deep + 1.75]) w.box(metal, m + e * (wide / 2) - 0.03, m + e * (wide / 2) + 0.03, -0.8, y + 0.6, o - 0.03, o + 0.03, BLACK);
    }
  };
  // small iron balcony
  const balcony = (w, m, y, wide) => {
    w.box(stone, m - wide / 2, m + wide / 2, y - 0.12, y, 0, 0.5, STONE);
    for (const h of [0.08, 0.85]) w.box(metal, m - wide / 2, m + wide / 2, y + h, y + h + 0.05, 0.45, 0.5, BLACK);
    for (let q = 0; q <= wide / 0.16; q++) w.box(metal, m - wide / 2 + q * 0.16 - 0.01, m - wide / 2 + q * 0.16 + 0.01, y, y + 0.85, 0.465, 0.485, BLACK);
  };
  const flag = (u, v) => {
    const [x, z] = g.spot(u, v);
    const y = groundAt(x, z);
    town.shell.turned(town.trim, x, z, [[y, 0.09], [y + 10.5, 0.05], [y + 10.5, 0.11], [y + 10.7, 0]], [0.6, 0.6, 0.6], 8);
    town.solidRound(x, z, 0.1, y, y + 10.5);
    for (let i = 0; i < 7; i++) {
      const color = i % 2 ? [0.7, 0.7, 0.68] : [0.42, 0.02, 0.03];
      const h = y + 10.3 - i * 0.2;
      town.shell.quad(town.cloth, [x + (i < 4 ? 0.95 : 0.05), h - 0.2, z], [x + 2.4, h - 0.2, z + 0.25], [x + 2.4, h, z + 0.25], [x + (i < 4 ? 0.95 : 0.05), h, z], color);
    }
    town.shell.quad(town.cloth, [x + 0.05, y + 9.5, z], [x + 0.95, y + 9.5, z], [x + 0.95, y + 10.3, z], [x + 0.05, y + 10.3, z], NAVY);
  };
  // both long fronts have a raised middle with five tall windows, the
  // three in the centre under brick arches, and wide windows to either side
  const long = (left, right, from, to, out, side, old) => {
    // left, right: ends of the middle as seen from outside
    const mid = g.wall([left, out], [right, out]);
    dress(mid, old ? 10.9 : 10.1);
    if (old) mid.box(brick, 0, mid.l, 10.8, 11.7, -0.35, 0.02, RED);
    if (old) mid.box(trim, -0.05, mid.l + 0.05, 11.7, 11.9, -0.4, 0.1, CREAM);
    const n = old ? 5 : 7;
    const door = (n - 1) / 2;
    for (let i = 0; i < n; i++) {
      const m = (mid.l * (i + 0.5)) / n;
      if (i !== door) mid.window('sash', m, 1.6, 1.8, 2.7);
      const round = Math.abs(i - door) < 1.5;
      if (round) {
        mid.pic('arch', m, 5.55, 2.1, 4.15, 0.05);
        balcony(mid, m, 5.5, 2.4);
      } else mid.window('sash', m, 5.6, 1.8, 3.4);
    }
    portico(mid, mid.l / 2, old ? 4.4 : 6.4, old ? 0.95 : 0.3, 3.1, old ? 1.5 : 4, old);
    for (const [a, b] of [[from, left], [right, to]]) {
      const w = g.wall([a, side], [b, side]);
      dress(w, 9.1);
      rows(w, 0.9, w.l - 0.9, old ? 3 : 4, 'triple', old ? 3.5 : 3.4);
    }
  };
  long(10.8, -10.8, 27.2, -27.2, -7, -6.4, true);
  long(-15.5, 17.4, -36.8, 38.6, 165.6, 165, false);
  // gable ends: a stone doorway, a round-headed window with a balcony above
  for (const [u, v0, v1] of [[27.2, 6, -6.4], [-27.2, -6.4, 6], [38.6, 165, 153.2], [-36.8, 153.2, 165]]) {
    const w = g.wall([u, v0], [u, v1]);
    const m = w.l / 2;
    w.box(stone, 0, w.l, -1, 0.8, 0, 0.09, STONE);
    w.box(stone, m - 1.7, m + 1.7, 0, 4, 0, 0.25, STONE);
    w.box(stone, m - 1.9, m + 1.9, 4, 4.4, 0, 0.42, STONE);
    w.pic('entry', m, 0.3, 2.2, 3, 0.29);
    w.box(stone, m - 1.5, m + 1.5, -1, 0.3, 0.09, 1.4, STONE, true);
    balcony(w, m, 5.3, 2.6);
    w.pic('arch', m, 5.35, 1.9, 4.2, 0.05);
  }
  // the long sides: pairs of tall windows
  const side = (u, v0, v1, n, y = 9) => {
    const w = g.wall([u, v0], [u, v1]);
    dress(w, y);
    for (let i = 0; i < n; i++)
      for (const e of [-0.72, 0.72]) {
        const m = (w.l * (i + 0.5)) / n + e;
        for (const q of [1.5, 5.4]) w.window('sash', m, q, 1.3, 2.6);
      }
  };
  side(26.3, 38.2, 6, 8);
  side(-26.3, 6, 38.2, 8);
  side(26, 59.6, 38.2, 5);
  side(37.6, 153.2, 122.4, 8);
  side(-35.8, 122.4, 153.2, 8);
  side(-44, 84.2, 119.8, 7);
  // south and north ends of the side ranges
  for (const [a, b, v, dir] of [[-26.2, -9.6, 57.6, 1], [9.6, 26, 59.6, 1], [-44, -20.6, 119.8, 1], [-44, -26, 84.2, -1]]) {
    const w = g.wall(dir > 0 ? [a, v] : [b, v], dir > 0 ? [b, v] : [a, v]);
    for (const m of [w.l / 2 - 2.2, w.l / 2 + 2.2]) w.window('sash', m, 5.5, 1.3, 2.6);
  }
  // glazed halls of today along the east side, in dark frames
  for (const [u0, u1, v0, v1, h] of [[26, 29.6, 38.4, 59.4, 4.2], [15.5, 36.4, 62.4, 78, 3.7], [29.4, 36.9, 78, 118.6, 3.9]]) {
    g.flat(u0, u1, v0, v1, h, h, 0.3, metal, DARK, DARK);
    const w = g.wall([u1, v1], [u1, v0]);
    const n = Math.round(w.l / 3.4);
    for (let i = 0; i < n; i++) w.pic('glass', (w.l * (i + 0.5)) / n, 0.1, w.l / n - 0.25, 3, 0.05);
    for (let i = 0; i <= n; i += 2) w.box(brick, Math.max(0, (w.l * i) / n - 0.35), Math.min(w.l, (w.l * i) / n + 0.35), -1, h, 0, 0.2, RED);
    for (const [e, a, b] of [[v1, u0, u1], [v0, u1, u0]]) {
      const q = g.wall([a, e], [b, e]);
      const k = Math.max(1, Math.round(q.l / 4));
      for (let i = 0; i < k; i++) q.pic('glass', (q.l * (i + 0.5)) / k, 0.1, q.l / k - 0.4, 3, 0.05);
    }
  }
  // the upper floor of the hall behind them, and the low part to the west
  const gym = g.wall([29.4, 118.8], [29.4, 98]);
  for (let i = 0; i < 5; i++) gym.pic('triple', (gym.l * (i + 0.5)) / 5, 5, 3, 2.6);
  const west = g.wall([-42.8, 37], [-42.8, 69.5]);
  for (let i = 0; i < 8; i++) west.window('triple', (west.l * (i + 0.5)) / 8, 1, 2.8, 2.2);
  flag(33, -9);
}

// ---------- the shops ----------
function shops(town) {
  const { brick, stucco, trim, metal, stone } = town;
  // base: the pavement in front of them
  const site = (u, v0, v1) => {
    const flat = new Site(town, STREET, 0);
    const y = [0, 0.25, 0.5, 0.75, 1].map((t) => groundAt(...flat.spot(u, v0 + (v1 - v0) * t)));
    return new Site(town, STREET, Math.max(...y) + 0.03);
  };
  // west side of the street, looking east: the wall runs from south to north
  const west = (v0, v1, front, back, low, high, rim, mat, color, cap) => {
    const g = site(front + 0.6, v0, v1);
    g.flat(back, front, v0, v1, low, high, rim, mat, color, cap);
    return [g, g.wall([front, v1], [front, v0])];
  };
  const east = (v0, v1, front, back, high, rim, mat, color, cap) => {
    const g = site(front - 0.6, v0, v1);
    g.flat(front, back, v0, v1, high, high, rim, mat, color, cap);
    return [g, g.wall([front, v0], [front, v1])];
  };
  const sign = (w, name, m, y, wide, tint) => w.pic(name, m, y, wide, wide / 5, 0.09, tint);
  // an upper floor: four pairs of small windows, each under its own awning
  const upstairs = (w, y, cloth) => {
    w.box(trim, 0, w.l, y - 0.75, y - 0.55, 0, 0.12, CREAM);
    for (let i = 0; i < 4; i++)
      for (const e of [-1, 1]) {
        const m = (w.l * (i + 0.5)) / 4 + e * 1.15;
        w.window('small', m, y, 1.1, 1.5);
        w.awning(m - 0.7, m + 0.7, y + 1.65, y + 0.95, 0.75, [cloth], { hang: 0.14 });
      }
    w.box(trim, 0, w.l, y + 2.15, y + 2.3, 0, 0.1, CREAM);
  };
  // tables and chairs on the pavement
  const terrace = (w, m0, m1, out, color) => {
    for (let m = m0 + 0.9; m < m1 - 0.6; m += 2.3) {
      w.box(metal, m - 0.38, m + 0.38, 0.68, 0.73, out - 0.38, out + 0.38, [0.3, 0.3, 0.3]);
      w.box(metal, m - 0.04, m + 0.04, 0, 0.7, out - 0.04, out + 0.04, DARK);
      for (const e of [-1, 1]) {
        w.box(trim, m + e * 0.8 - 0.21, m + e * 0.8 + 0.21, 0.4, 0.45, out - 0.21, out + 0.21, color);
        w.box(trim, m + e * 1.01 - 0.02, m + e * 1.01 + 0.02, 0.45, 0.88, out - 0.21, out + 0.21, color);
        w.box(metal, m + e * 0.8 - 0.17, m + e * 0.8 + 0.17, 0, 0.4, out - 0.17, out + 0.17, DARK);
      }
    }
  };

  // the old shopping block, from south to north: one, two, one, two storeys
  {
    const [g, w] = west(15.2, 37.2, -2.6, -22, 3.2, 4.1, 0.5, brick, [0.75, 0.72, 0.72]);
    w.shopfront(0.5, 14.6, { door: 2 });
    w.awning(0.3, 14.8, 3.55, 2.65, 2.4, [BLACK], { posts: true });
    sign(w, 'PIZZA', 7.5, 3.72, 3.2);
    terrace(w, 0.8, 8, 1.5, DARK);
    w.shopfront(15.4, 21.6, { door: 1, look: 'shop2', frame: WHITE });
    w.awning(15.2, 21.8, 3.7, 2.7, 2.7, [NAVY, WHITE], { stripe: 0.33 });
    sign(w, 'BOOKS', 18.5, 3.85, 2.8);
    g.units([[-9, 21, 1.8, 2.2], [-14, 30, 2.2, 1.8]], 3.6, 1.2);
  }
  {
    const [g, w] = west(-8, 15.2, -2.5, -14, 6.2, 6.9, 0.5, brick, BUFF, CREAM);
    upstairs(w, 4.4, NAVY);
    w.shopfront(0.5, 10.3, { door: 2, bay: 3.2 });
    w.awning(0.3, 10.3, 3.5, 2.6, 2.5, [[0.72, 0.42, 0.03]], { posts: true });
    terrace(w, 0.6, 9.8, 1.5, DARK);
    w.pic('leaf', 11.6, 0.05, 1.3, 2.6, 0.05);
    w.hood(10.5, 12.7, 2.6, 1.1, 2.7, NAVY);
    w.shopfront(12.9, 22.7, { door: 1, bay: 3.2 });
    w.awning(12.9, 23, 3.5, 2.6, 2.5, [[0.33, 0.012, 0.02]], { posts: true });
    terrace(w, 14, 22.4, 1.5, [0.4, 0.03, 0.03]);
    g.flat(-21.5, -14, -8, 15.2, 3.3, 3.5, 0.25, brick, [0.7, 0.6, 0.62]);
    g.units([[-8, -1, 2, 1.8]], 6.5, 1);
  }
  {
    const [g, w] = west(-30.2, -8, -2.5, -21.5, 3.2, 4.0, 0.5, brick, [2.0, 1.9, 1.9]);
    w.shopfront(0.5, 10.8, { door: 1, look: 'shop2', frame: [0.25, 0.06, 0.05] });
    w.awning(0.2, 11, 3.6, 2.7, 2.6, [[0.36, 0.015, 0.02]], { posts: true });
    sign(w, 'COFFEE', 5.6, 3.75, 3);
    terrace(w, 0.6, 10.6, 1.6, [0.4, 0.03, 0.03]);
    w.shopfront(11.4, 16.4, { door: 0, look: 'shop2', frame: WHITE, bay: 2.5 });
    w.awning(11.3, 16.6, 3.6, 2.75, 2.4, [[0.13, 0.03, 0.2]]);
    sign(w, 'BARBER', 14, 3.75, 2.4);
    w.shopfront(17, 21.8, { door: 0, look: 'shop2', frame: WHITE, bay: 2.4 });
    w.awning(16.8, 22, 3.6, 2.75, 2.4, [[0.62, 0.2, 0.04]]);
    sign(w, 'ICE CREAM', 19.4, 3.75, 2.6);
    g.units([[-13, -13, 1.8, 2], [-13, -22, 2.2, 1.6]], 3.6, 1.2);
  }
  {
    const [g, w] = west(-54, -30.2, -2.5, -18.5, 6.0, 6.7, 0.5, brick, BUFF, CREAM);
    upstairs(w, 4.3, NAVY);
    w.shopfront(0.5, 11.6, { door: 1, bay: 3.6 });
    w.awning(0.2, 11.6, 3.45, 2.65, 2.4, [[0.1, 0.16, 0.24]], { posts: true });
    w.shopfront(12.2, 23.3, { door: 2, bay: 3.6 });
    w.awning(12.2, 23.6, 3.45, 2.65, 2.4, [BLACK], { posts: true });
    terrace(w, 12.8, 22.8, 1.5, DARK);
    g.flat(-27.3, -18.5, -54, -30.2, 3.2, 3.4, 0.25, brick, [0.7, 0.6, 0.62]);
    g.units([[-9, -42, 1.6, 1.8]], 6.3, 1);
  }
  {
    // plain modern front under a long flat canopy
    const [g, w] = west(-77.2, -54, -2.2, -23, 3.2, 4.1, 0.4, brick, [0.95, 0.8, 0.78]);
    w.shopfront(0.4, 22.8, { door: 3, look: 'glass', y: 0.1, h: 3, bay: 3.7 });
    w.box(metal, 0, w.l, 3.35, 3.75, 0, 2.6, DARK, true);
    for (let i = 0; i <= 5; i++) w.box(metal, 0.15 + i * 4.55, 0.25 + i * 4.55, -0.4, 3.35, 2.35, 2.45, DARK, true);
    sign(w, 'GRILL', 11.6, 3.8, 3);
    terrace(w, 1, 9.6, 1.4, [0.32, 0.2, 0.1]);
    g.units([[-8, -72.5, 3.2, 2.2], [-15, -59, 4.6, 2.4], [-11, -72.5, 2.2, 2.6]], 3.7, 1.4);
  }
  {
    // restaurant at the north corner: awnings at both ends, a gabled porch of glass
    const [g, w] = west(-101.5, -82.5, -2.7, -24, 4.5, 5.0, 0.5, brick, [0.9, 0.72, 0.68], CREAM);
    w.shopfront(0.8, 6.2, { door: -1, bay: 2.7 });
    w.shopfront(12.8, 18.2, { door: -1, bay: 2.7 });
    for (const m of [0.7, 12.6]) w.awning(m, m + 5.7, 3.5, 2.8, 1.8, [[0.04, 0.09, 0.06]]);
    w.box(metal, 6.6, 6.75, -0.3, 2.9, 1.7, 1.85, DARK, true);
    w.box(metal, 12.25, 12.4, -0.3, 2.9, 1.7, 1.85, DARK, true);
    w.shopfront(7, 12, { door: 1, look: 'glass', bay: 1.7 });
    w.awning(6.4, 12.6, 4.2, 2.95, 1.9, [[0.04, 0.09, 0.06]]);
    sign(w, 'MARKET', 9.5, 4.5, 3);
    for (const v of [-101.5, -82.5]) {
      const q = g.wall(v < -90 ? [-2.7, v] : [-24, v], v < -90 ? [-24, v] : [-2.7, v]);
      for (let i = 0; i < 5; i++) q.window('small', 2.2 + i * 4.2, 1.3, 1.3, 1.6);
    }
    g.units([[-14, -88.5, 2.6, 1.4], [-6.8, -93, 1.8, 1.6], [-20, -90, 2.2, 1.6]], 4.6, 1.5);
  }

  // the cinema: a pale stone middle with a pediment, a brick shop to each side
  {
    const [g, w] = west(42.5, 58.8, -2.6, -15.2, 4.1, 4.6, 0.35, brick, [1.25, 1.0, 0.95], CREAM);
    g.mass(ACROSS, -54, -34.5, 44.8, 57.2, 5.6, 6, brick, [0.9, 0.7, 0.68], TAR);
    g.mass(FLAT, -34.5, -15.2, 44.8, 57.2, 5.9, 5.9, brick, [0.9, 0.7, 0.68], TAR);
    g.units([[-20, 49, 3, 4]], 5.9, 1.3);
    const m = w.l / 2;
    // side bays between pilasters
    for (const [a, b, name] of [[0, 5.3, 'BARBER'], [w.l - 5.3, w.l, 'CANDLES']]) {
      for (const q of [a, b - 0.6]) w.box(trim, q, q + 0.6, -0.4, 4.3, 0, 0.16, CREAM);
      w.box(trim, a, b, 4.25, 4.55, 0, 0.26, CREAM);
      w.box(trim, a, b, 4.9, 5.05, -0.25, 0.14, CREAM);
      w.box(trim, a + 0.6, b - 0.6, 3.15, 3.3, 0, 0.12, CREAM);
      w.box(trim, (a + b) / 2 - 0.22, (a + b) / 2 + 0.22, 3.55, 3.99, 0, 0.1, CREAM);
      w.shopfront(a + 0.75, b - 0.75, { door: a ? 0 : 1, bay: 1.9, h: 2.4, frame: DARK });
      w.awning(a + 0.6, b - 0.6, 3.1, 2.35, 1.1, [BLACK]);
      w.pic(name, (a + b) / 2, 2.12, 2, 0.24, 1.14);
    }
    // the middle steps forward and ends in a low gable
    const [a, b] = [m - 2.85, m + 2.85];
    w.box(trim, a, b, -0.4, 5.1, 0, 0.3, CREAM);
    const f = (q, y, o) => w.p(q, y, o);
    for (const [o, flip] of [[0.3, false], [-0.3, true]]) town.shell.tri(trim, ...(flip ? [f(b, 5.1, o), f(a, 5.1, o), f(m, 6.05, o)] : [f(a, 5.1, o), f(b, 5.1, o), f(m, 6.05, o)]), CREAM);
    for (const [p, q] of [[a - 0.15, m], [b + 0.15, m]]) {
      const y = (t) => (t === m ? 6.12 : 5.1);
      const c = p < q ? [p, q] : [q, p];
      town.shell.quad(trim, f(c[0], y(c[0]), 0.5), f(c[1], y(c[1]), 0.5), f(c[1], y(c[1]), -0.35), f(c[0], y(c[0]), -0.35), WHITE);
      town.shell.quad(trim, f(c[0], y(c[0]) - 0.18, 0.5), f(c[1], y(c[1]) - 0.18, 0.5), f(c[1], y(c[1]), 0.5), f(c[0], y(c[0]), 0.5), WHITE);
    }
    w.box(trim, a - 0.1, b + 0.1, 4.95, 5.1, 0.3, 0.48, WHITE);
    w.pic('leaves', m, 0.03, 3.7, 2.5, 0.34);
    w.pic('board', m, 2.6, 3.9, 0.98, 0.36);
    w.box(trim, m - 2, m + 2, 3.65, 4.4, 0.3, 0.42, [0.4, 0.37, 0.31]);
    w.pic('CINEMA', m, 3.7, 3.2, 0.62, 0.45, [1.5, 1.4, 1.1]);
    w.box(trim, m - 0.85, m + 0.85, 4.42, 4.85, 0.3, 0.6, [0.55, 0.38, 0.06]);
    for (const e of [-1, 1]) {
      for (let i = 0; i < 4; i++) w.box(town.neon, m + e * 0.9, m + e * (2.1 - i * 0.18), 4.42 + i * 0.12, 4.47 + i * 0.12, 0.34, 0.42, [0.35, 0.16, 1]);
      w.pic(e < 0 ? 'poster' : 'poster2', m + e * 2.4, 0.85, 0.82, 1.35, 0.36);
      // lamp in the shape of a fan
      const [p, q, r] = [f(m + e * 2.4 - 0.3, 3.35, 0.45), f(m + e * 2.4, 2.5, 0.38), f(m + e * 2.4 + 0.3, 3.35, 0.45)];
      town.shell.tri(trim, p, q, r, [0.75, 0.45, 0.06]);
    }
  }
  {
    // red brick shop with a little tiled roof over its windows
    const [g, w] = west(60.6, 71.6, -2.6, -21, 3.3, 4.1, 0.4, brick, [1.3, 0.85, 0.75], [0.35, 0.12, 0.07]);
    w.awning(0, w.l, 3.95, 3.15, 1.05, [[0.12, 0.115, 0.11]], { hang: 0.16 });
    w.shopfront(0.5, 5.2, { door: 1, look: 'shop2', frame: WHITE, bay: 1.55 });
    w.shopfront(5.8, 10.5, { door: -1, look: 'shop2', frame: WHITE, bay: 1.55 });
    w.box(trim, 5.2, 5.8, -0.3, 3.2, 0, 0.16, WHITE);
    const q = g.wall([-21, 71.6], [-2.6, 71.6]);
    for (let i = 0; i < 3; i++) q.window('small', 3 + i * 4.5, 1.4, 1.3, 1.4);
  }

  // four storeys of flats above shops
  {
    const [g, w] = west(-157, -115.5, 1, -27, 16, 17.1, 0.4, stucco, [0.5, 0.49, 0.45], WHITE);
    w.box(brick, 0, w.l, -1, 4, -0.2, 0.04, [0.95, 0.8, 0.76]);
    const n = 9;
    const bay = w.l / n;
    w.shopfront(0.5, w.l - 0.5, { door: 4, look: 'glass', y: 0.1, h: 3.4, bay: 4.4 });
    w.box(trim, 0, w.l, 3.9, 4.4, 0, 0.25, WHITE);
    ['BAKERY', 'TOYS', 'GIFTS', 'WINE'].forEach((s, i) => {
      const m = bay * (1 + i * 2.33);
      w.awning(m - 2, m + 2, 3.75, 3, 1.4, [[NAVY, [0.3, 0.02, 0.02], BLACK, [0.03, 0.12, 0.07]][i]]);
      sign(w, s, m, 4.0, 1.7);
    });
    for (let i = 0; i < n; i++) {
      const pale = i % 3 !== 1; // every third bay is darker and stands forward
      if (!pale) w.box(stucco, bay * i + 0.3, bay * (i + 1) - 0.3, 4.4, 16.2, 0, 0.35, [0.3, 0.29, 0.27]);
      for (let f = 0; f < 3; f++) {
        const y = 5.4 + f * 4;
        for (const e of [-1.05, 1.05]) w.pic('modern', bay * (i + 0.5) + e, y, 1.7, 2.1, pale ? 0.05 : 0.4);
      }
    }
    w.box(trim, -0.1, w.l + 0.1, 17, 17.5, 0, 0.5, WHITE);
    for (const [a, b] of [[[1, -157], [-27, -157]], [[-27, -115.5], [1, -115.5]], [[-27, -157], [-27, -115.5]]]) {
      const q = g.wall(a, b);
      const k = Math.round(q.l / 4.6);
      for (let i = 0; i < k; i++) for (let f = 0; f < 4; f++) q.pic('modern', (q.l * (i + 0.5)) / k, 1.2 + f * 4.05, 1.9, 2, 0.05);
    }
    g.units([[-9, -147, 3, 2], [-15, -135, 5, 3], [-8, -128, 3, 2], [-17, -126, 2, 3]], 16.8, 1.3);
  }
  // east side
  {
    // tan office with a round-backed awning along the street and the south side
    const [g, w] = east(-36.8, -19.6, 24.4, 37.4, 4.1, 0.3, stucco, [0.46, 0.36, 0.25]);
    const maroon = [0.03, 0.003, 0.007];
    const south = g.wall([24.4, -19.6], [37.4, -19.6]);
    for (let i = 0; i < 3; i++) w.pic(i === 1 ? 'entry' : 'glass', w.l * (0.2 + 0.3 * i), i === 1 ? 0.05 : 0.9, i === 1 ? 2.2 : 3, i === 1 ? 2.5 : 1.6);
    w.hood(0, w.l, 2.7, 1.15, 1.1, maroon);
    south.hood(0, south.l, 2.7, 1.15, 1.1, maroon);
    south.pic('glass', 3.4, 0.9, 2.4, 1.6);
    south.pic('leaf', 8.5, 0.05, 1.1, 2.3);
  }
  {
    const [, w] = east(-62.6, -44.2, 21.8, 43.8, 4.5, 0.45, brick, [1.7, 1.4, 1.2], CREAM);
    w.shopfront(0.6, 17.8, { door: 2, look: 'glass', y: 0.3, h: 2.6, bay: 3.4 });
    w.awning(0.6, 17.8, 3.7, 3.1, 1.2, [[0.03, 0.12, 0.07]]);
    sign(w, 'MUSIC', 9.2, 3.95, 3);
  }
  {
    const [g, w] = east(-86.4, -64, 21.8, 46.5, 3.6, 0.45, brick, [1.0, 0.8, 0.75], CREAM);
    [['FLOWERS', [0.05, 0.16, 0.09], 'shop2'], ['WINE', [0.2, 0.012, 0.04], 'shop'], ['GIFTS', NAVY, 'shop2']].forEach(([s, color, look], i) => {
      const m = (w.l / 3) * i;
      w.shopfront(m + 0.4, m + w.l / 3 - 0.4, { door: i === 1 ? 0 : 1, look, bay: 2.3, h: 2.1, frame: i === 1 ? BLACK : WHITE });
      w.awning(m + 0.3, m + w.l / 3 - 0.3, 3.2, 2.5, 1.5, [color]);
      sign(w, s, m + w.l / 6, 3.4, 2.4);
    });
    g.units([[30, -78.5, 1.8, 1.6], [40, -68, 2.2, 1.8], [36, -81, 1.6, 1.6]], 3.6, 1.1);
  }
  {
    // snack bar behind a covered terrace
    const [g, w] = east(-111, -94.6, 28.8, 47.6, 4.0, 0.35, brick, [0.9, 0.75, 0.72]);
    w.shopfront(0.6, 15.8, { door: 2, look: 'glass', y: 0.2, h: 2.5, bay: 3 });
    sign(w, 'DELI', 8.2, 3.5, 2.6);
    g.box(metal, 21.2, 28.8, 3.15, 3.45, -110.6, -96.6, [0.3, 0.31, 0.32], true);
    for (const v of [-110.4, -105.8, -101.3, -96.8]) for (const u of [21.4, 25]) g.box(metal, u - 0.06, u + 0.06, -0.4, 3.15, v - 0.06, v + 0.06, DARK, true);
    terrace(w, 1, 14, 2, [0.4, 0.03, 0.03]);
    terrace(w, 1, 14, 5, [0.4, 0.03, 0.03]);
    g.units([[41, -102.5, 1.8, 2.4], [34, -106, 2, 1.8]], 4, 1.2);
  }
  // a bench or a planter here and there on the pavement
  const open = new Site(town, STREET, 0);
  for (const [v, kind] of [[-24, 1], [-14.5, 0], [8, 1], [24, 0], [32, 1], [47, 0], [55.5, 1], [-60, 0], [-70, 1], [-88, 1]]) {
    const [x, z] = open.spot(1.3, v);
    const g = new Site(town, STREET, groundAt(x, z));
    if (kind) {
      g.box(town.wood, 1.05, 1.5, 0.42, 0.48, v - 0.8, v + 0.8, [0.7, 0.6, 0.5]);
      g.box(town.wood, 1.0, 1.05, 0.5, 0.88, v - 0.8, v + 0.8, [0.7, 0.6, 0.5]);
      for (const e of [-0.65, 0.65]) g.box(metal, 1.05, 1.5, -0.1, 0.42, v + e - 0.03, v + e + 0.03, BLACK);
    } else {
      g.box(stone, 0.95, 1.65, -0.1, 0.55, v - 0.35, v + 0.35, STONE);
      g.box(trim, 1.0, 1.6, 0.55, 0.85, v - 0.3, v + 0.3, [0.06, 0.14, 0.03]);
    }
  }
}

export function landmarks(town) {
  town.fronts = lambert('#ffffff', 'plain', { map: pictures(), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  town.cloth = lambert('#ffffff', 'plain', { side: 2 }); // seen from both sides
  town.neon = lambert('#ffffff', 'plain', { emissive: '#3b1c9c' });
  school(town);
  shops(town);
  civic(town);
  avenue(town);
  parade(town);
  bungalow(town);
  blueHouse(town);
  whiteHouse(town);
}
// what the scan took for a tree may have been a porch or a wall
export const taken = (town, x, z) => {
  if (Math.hypot(x - HOLE.x, z - HOLE.z) < HOLE.r + 5) return true;
  const [u, v] = into(SCHOOL, x, z);
  if (Math.abs(u) < 6 && ((v > -12 && v < 0) || (v > 160 && v < 178))) return true;
  if (Math.abs(u) < 14 && v > -12 && v < 41) return true; // nothing grows in the hall
  if (within([...CIVIC_OPEN, ...PARADE_OPEN], x, z)) return true;
  return replaced(x, z) && !!town._touch({ x, y: groundAt(x, z) + 1.5, z }, 0.1);
};
