// Shops, banks and garages along a main road and a corner bar in the Ohio
// neighbourhood. Outlines, heights and roofs are measured; the bar's front is
// drawn after photographs, the others are modelled freely to suit their trade.
import { ACROSS, ALONG, BLACK, BUFF, CREAM, DARK, HIP, RED, STONE, WHITE, placed } from './sites.js';

const S = {
  bankN: [152, -311, 0.061], grill: [118, -303.2, 0.061], garage: [83.8, -319.7, 0.068], office: [67, -320, 0.065],
  pub: [137, -262, 0.07], gable: [125, -266, 0.07], vintage: [89, -262, 0.06], bank: [30, -262, 0.061], pantry: [-12, -267, 0.061],
  studio: [-60.8, -279, 0.066], strip: [-79, -262, 0.045], court: [-129, -275, 0.0525], white: [-181.5, -277.2, 0.059],
  dark: [-223.8, -279.4, 0.057], brickbank: [-246, -282, 0.049], tacos: [-311, -283, 0.049], tiled: [-347, -280, 0.05],
  burgers: [-408, -283, 0.036], pizza: [-434.7, -285.5, 0.05], dentist: [-465, -285, 0.048], noodles: [-483, -293, 0.054],
  optic: [-511.3, -301.5, 0.055], corner: [-565, -303, 0.057], pumps: [-621.8, -308.7, 0.039], kiosk: [-632, -298, 0.53],
  pumpsN: [-147.8, -329.9, 0.011], bar: [-524, -94, 0.056],
};
export const PARADE = [
  [S.bankN, -17, 15, -13, 13], [S.grill, -8, 8, -11, 7], [S.garage, -7, 7, -15, 15], [S.office, -18, 10, -14, 15],
  [S.pub, -5, 11, -16, 14], [S.gable, -7, 7, -13, 14], [S.vintage, -16, 15, -18, 28], [S.bank, -13, 13, -10, 20], [S.pantry, -10, 9, -17, 18],
  [S.studio, -6, 6, -11, 11], [S.strip, -21, 21, -6, 8], [S.court, -31, 31, -19, 14], [S.white, -10, 10, -13, 14],
  [S.dark, -10, 10, -13, 13], [S.brickbank, -12, 12, -11, 10], [S.tacos, -11, 12, -11, 9], [S.tiled, -12, 11, -12, 16],
  [S.burgers, -12, 18, -14, 17], [S.pizza, -5, 5, -10, 11], [S.dentist, -13, 13, -14, 15], [S.noodles, -7, 7, -14, 15],
  [S.optic, -6, 6, -9, 9], [S.corner, -18, 17, -13, 14], [S.pumps, -9, 9, -9, 9], [S.kiosk, -6, 6, -5, 5], [S.pumpsN, -8, 12, -9, 9],
  [S.bar, -17, 9, -13, 7],
];
export const PARADE_PAVED = [
  [S.pumps, -20, 20, -9, 16], [S.pumpsN, -14, 16, -9, 19], [S.court, -20, 20, -24, -1], [S.strip, -21, 21, -26, -5], [S.studio, -7, 6, -14, -9],
  [S.pizza, -8, 8, -16, -9], [S.dentist, -13, 22, -20, -10], [S.corner, -19, 15, -17, -11], [S.noodles, -7, 7, -17, -12], [S.gable, -7, 7, -16, -11],
  [S.pub, 4, 34, -10, 20], [S.vintage, -9, 15, -18, -12], [S.garage, 5, 13, -14, 18], [S.garage, -7, 7, 13, 18], [S.bar, 6, 11, -13, 8],
];

// no trees below the roofs of the filling stations or before the bar
export const PARADE_OPEN = [[S.pumps, -9, 9, -9, 9], [S.pumpsN, -9, 9, -9, 9], [S.bar, 6, 13, -7, 4]];

const [TAN, GREY, SLATE] = [BUFF.map((q) => q * 0.42), [0.22, 0.225, 0.23], [0.075, 0.08, 0.085]];
const [PAINT, CHAR, ROOF] = [[0.66, 0.65, 0.61], [0.1, 0.1, 0.105], [0.34, 0.11, 0.055]];

export function parade(town) {
  const { brick, stucco, siding, trim, metal, stone, shingle } = town;
  const block = (g, u0, u1, v0, v1, h, { rim = 0.4, mat = brick, color = RED, cap, deck, back = h } = {}) => {
    g.flat(u0, u1, v0, v1, back, h, rim, mat, color, cap, deck);
    return g.sides(u0, u1, v0, v1);
  };
  const house = (g, kind, u0, u1, v0, v1, lo, hi, mat, color, roof = GREY, off = 0) => {
    g.mass(kind, u0, u1, v0, v1, lo, hi, mat, color, roof, off);
    return g.sides(u0, u1, v0, v1);
  };
  const band = (w, y0, y1, color, out = 0.18, m0 = 0, m1 = w.l) => w.box(trim, m0, m1, y0, y1, 0, out, color);
  const foot = (w, y = 0.6, color = STONE) => w.box(stone, 0, w.l, -1, y, 0, 0.08, color);
  const board = (w, name, m, y, l, out = 0.24) => {
    w.box(trim, m - l / 2 - 0.1, m + l / 2 + 0.1, y - 0.06, y + l / 4 + 0.06, 0, out, BLACK);
    w.pic(name, m, y, l, l / 4, out + 0.02);
  };
  // a roof on posts, open below
  const canopy = (g, u0, u1, v0, v1, y0, y1, color, posts, thick = 0.2, stripe) => {
    g.box(trim, u0, u1, y0, y1, v0, v1, color, true);
    if (stripe) for (const w of Object.values(g.sides(u0, u1, v0, v1))) w.box(trim, 0, w.l, y0 + 0.25, y1 - 0.3, 0, 0.03, stripe);
    for (const [u, v] of posts) g.box(metal, u - thick, u + thick, -1, y0, v - thick, v + thick, [0.5, 0.5, 0.48], true);
  };
  const pump = (g, u, v) => {
    g.box(stone, u - 0.6, u + 0.6, -0.4, 0.16, v - 1.5, v + 1.5, [0.55, 0.54, 0.5], true);
    g.box(metal, u - 0.3, u + 0.3, 0.16, 1.75, v - 0.5, v + 0.5, [0.35, 0.36, 0.37], true);
    for (const e of [-1, 1]) g.box(trim, u + e * 0.31 - 0.01, u + e * 0.31 + 0.01, 1, 1.55, v - 0.3, v + 0.3, BLACK);
  };

  { // bank: buff brick and glass, a lower wing to the west
    const g = placed(town, S.bankN, [[0, 11], [9, 11], [-12, 4]]);
    const a = block(g, -2.6, 10.4, -11, 10.6, 4.4, { color: TAN, deck: [0.5, 0.41, 0.31] });
    const b = block(g, -15.6, -2.6, -4.6, 4.6, 4.1, { color: TAN, deck: [0.5, 0.41, 0.31] });
    a.s.shopfront(1, 12, { door: 2, look: 'glass', h: 2.6, bay: 2.2 });
    band(a.s, 3.5, 4.2, DARK, 0.16);
    a.s.letters('BANK', 6.5, 3.5, 2.7, WHITE, null, 0.18);
    a.e.rows('glass', 5, [0.7], 2, 2.3);
    b.s.rows('glass', 4, [0.8], 1.9, 2);
    g.box(stone, 10.4, 13.8, -1, 4.1, -0.4, 5, [0.5, 0.41, 0.31], true);
    g.units([[2, -5, 2, 2], [7, 1, 2, 2]], 4.4);
  }
  { // fast food under a red band
    const g = placed(town, S.grill, [[-6, 6], [6, 6], [0, -6]]);
    const q = block(g, -6.3, 6.3, -6, 6, 3.8, { mat: stucco, color: [0.55, 0.47, 0.35], cap: [0.42, 0.03, 0.01], deck: [0.13, 0.13, 0.13] });
    for (const w of Object.values(q)) {
      band(w, 3.25, 4.22, [0.4, 0.028, 0.012], 0.3);
      foot(w, 0.9, TAN);
    }
    q.s.shopfront(1, 11.6, { door: 2, look: 'glass', y: 0.9, h: 2, bay: 2.1 });
    q.e.rows('glass', 3, [0.95], 1.9, 1.9);
    q.w.rows('glass', 3, [0.95], 1.9, 1.9);
    q.s.letters('BURGERS', 6.3, 3.36, 3, WHITE, null, 0.31);
    g.units([[0, 0, 2, 2.4], [-3, -2, 1.2, 1.2]], 3.8, 1.5);
  }
  { // garage with its lifts along the east side
    const g = placed(town, S.garage, [[0, 14], [6, 14], [6, -10]]);
    const q = house(g, ACROSS, -6.2, 6.2, -14, 14, 4.4, 5.1, stucco, PAINT, [0.05, 0.055, 0.065]);
    for (let i = 0; i < 5; i++) q.e.pic('garage', 8 + i * 4.1, 0, 3.1, 3);
    q.e.rows('glass', 2, [0.8], 2, 1.9, { from: 0.5, to: 5.6 });
    q.s.shopfront(1, 11.4, { door: 1, look: 'glass', h: 2.1, bay: 2.6 });
    q.s.box(trim, -0.2, q.s.l + 0.2, 3.5, 5.4, 0, 0.3, [0.62, 0.5, 0.2], true);
    board(q.s, 'HARDWARE', 6.2, 3.9, 4, 0.36);
    band(q.e, 3.5, 4.4, [0.62, 0.5, 0.2]);
  }
  { // low offices beside it
    const g = placed(town, S.office, [[5, 13], [-10, -2]]);
    block(g, -16, 8.6, -13.4, -0.8, 3.2, { color: RED, deck: [0.16, 0.16, 0.17] });
    const q = block(g, 0.2, 9.4, -0.8, 13.6, 3.7, { color: RED, deck: [0.12, 0.12, 0.13] });
    q.s.shopfront(0.8, 8.4, { door: 1, h: 2, bay: 2.5 });
    q.s.letters('OFFICE', 4.6, 3.1, 2.4, WHITE, null, 0.06);
    q.w.rows('small', 4, [1.1], 1.4, 1.4);
  }
  { // long low pub, its terrace towards the car park
    const g = placed(town, S.pub, [[0, -13], [4, 0], [9, -10]]);
    const q = house(g, ACROSS, -4.6, 4.6, -13.2, 12, 3, 6.4, siding, [0.2, 0.22, 0.2], [0.15, 0.175, 0.165]);
    const e = block(g, 4.6, 11.2, -14.2, -7, 3.6, { mat: siding, color: [0.2, 0.22, 0.2], rim: 0.25, deck: [0.17, 0.19, 0.18] });
    g.box(siding, -4.9, 4.9, -1, 4.6, -14.9, -13.2, [0.2, 0.22, 0.2], true);
    const n = g.wall([4.9, -14.9], [-4.9, -14.9]);
    n.shopfront(0.8, 9, { door: 1, h: 2, bay: 2.7 });
    n.letters('THE GRILL', 4.9, 3.2, 4.6, [0.85, 0.8, 0.66], null, 0.06);
    e.n.rows('pair', 3, [0.8], 1.7, 1.6);
    e.e.rows('pair', 3, [0.8], 1.7, 1.6);
    q.n.rakes(2.9, 6.5, WHITE, { from: -0.3, to: q.n.l + 0.3, out: 0.3 });
    q.s.rakes(2.9, 6.5, WHITE, { from: -0.3, to: q.s.l + 0.3, out: 0.3 });
    q.e.rows('small', 6, [1], 1.3, 1.4, { from: 1, to: 17.5 });
    for (let i = 0; i < 3; i++) {
      const v = -4.6 + i * 4;
      g.box(metal, 6.6, 6.66, -0.5, 2.7, v - 0.03, v + 0.03, DARK);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.sheet(town.cloth, [[6.63 + a * 1.4, 2.15, v + b * 1.4], [6.63 - b * 1.4, 2.15, v + a * 1.4], [6.63, 2.7, v]], [0.03, 0.09, 0.05]);
      g.box(trim, 6.1, 7.15, 0.65, 0.72, v - 0.5, v + 0.5, [0.3, 0.18, 0.09]);
      for (const o of [-0.95, 0.95]) g.box(trim, 6.63 + o - 0.2, 6.63 + o + 0.2, -0.3, 0.42, v - 0.5, v + 0.5, [0.3, 0.18, 0.09]);
    }
    for (const [u0, u1, v0, v1] of [[4.6, 9, 6, 6.1], [8.9, 9, -7, 6]]) g.box(town.wood, u0, u1, -0.6, 0.95, v0, v1, [0.2, 0.12, 0.07], true);
  }
  { // brick shop with a two-storey gable set back on the roof
    const g = placed(town, S.gable, [[0, -12], [5, 10], [-5, 10]]);
    const q = block(g, -5.9, 5.8, -11.6, 13, 3.9, { deck: [0.62, 0.61, 0.58], cap: WHITE });
    house(g, ACROSS, -3, 2.6, -11.3, -1.4, 5.2, 7.6, siding, PAINT, GREY);
    const w = g.wall([2.6, -11.3], [-3, -11.3]);
    w.rakes(5.1, 7.7, WHITE, { from: -0.3, to: w.l + 0.3 });
    w.pic('pair', 2.8, 4.7, 2, 1.3);
    q.n.shopfront(0.6, 11, { door: 2, h: 2.1, bay: 2.6 });
    q.n.box(trim, 0, q.n.l, 3, 4.35, 0, 0.18, [0.02, 0.05, 0.12]);
    q.n.letters('LIGHTING', 5.8, 3.2, 3.8, WHITE, null, 0.2);
  }
  { // second-hand clothes: tall shop and a long metal-roofed one beside it
    const g = placed(town, S.vintage, [[-8, -17], [7, -15], [12, 10], [-4, 20]]);
    const a = block(g, -14.6, 1, -18.4, 2.8, 6.4, { mat: stucco, color: [0.5, 0.48, 0.43], deck: [0.09, 0.095, 0.105], rim: 0.6 });
    const b = house(g, ACROSS, 1, 13.8, -16.4, 7.4, 4.2, 5.4, stucco, [0.5, 0.48, 0.43], [0.12, 0.135, 0.15]);
    house(g, ACROSS, 0, 12.6, 7.4, 21, 2.8, 4.9, siding, [0.42, 0.42, 0.4], [0.1, 0.115, 0.13]);
    house(g, HIP, -7, 12.4, 20.6, 28, 2.9, 5, siding, [0.42, 0.42, 0.4], [0.1, 0.115, 0.13]);
    a.n.shopfront(1, 14.6, { door: 2, look: 'shop2', h: 2.6, bay: 2.8 });
    a.n.rows('square', 4, [4.4], 1.8, 1.4);
    b.n.shopfront(1, 11.8, { door: 2, look: 'shop2', h: 2.4, bay: 2.7 });
    for (const [w, m] of [[a.n, 7.8], [b.n, 6.4]]) w.awning(0.8, w.l - 0.8, 3.6, 2.9, 1.1, [[0.09, 0.012, 0.03]]);
    a.n.letters('VINTAGE', 7.8, 5.95, 3.4, DARK, null);
    a.w.rows('square', 4, [1, 4.3], 1.6, 1.5);
    b.e.rows('small', 5, [1.1], 1.4, 1.4);
    g.units([[-8, -8, 2.4, 2.4], [-3, -2, 1.6, 1.6]], 6.4);
  }
  { // country-style bank with a drive-through at the back
    const g = placed(town, S.bank, [[-11, -8], [11, -8], [11, 3]]);
    const q = house(g, ALONG, -12, 12, -7.8, 3.6, 3, 6.3, brick, RED, SLATE);
    const p = house(g, ACROSS, -2.6, 2.8, -10, -2.6, 3, 5.3, brick, RED, SLATE);
    p.n.rakes(2.9, 5.45, WHITE, { from: -0.35, to: p.n.l + 0.35, out: 0.35 });
    p.n.pic('glass', p.n.l / 2, 0.05, 2.6, 2.5);
    p.n.letters('BANK', p.n.l / 2, 3.1, 2.2, WHITE, null);
    for (const w of [q.e, q.w]) {
      w.rakes(2.9, 6.4, WHITE, { from: -0.35, to: w.l + 0.35, out: 0.35 });
      w.rows('shutters', 3, [0.9], 2, 1.7);
    }
    q.n.rows('shutters', 6, [0.9], 2, 1.7, { skip: (i) => i === 2 || i === 3 });
    q.s.rows('small', 5, [1], 1.3, 1.5, { skip: (i) => i === 2 });
    g.box(trim, -2.4, 2.4, 2.85, 3.1, 3.6, 19, WHITE, true);
    const y = [[-2.8, 3.05], [0, 4.4], [2.8, 3.05]];
    for (const i of [0, 1]) g.sheet(shingle, [[y[i][0], y[i][1], 19.3], [y[i + 1][0], y[i + 1][1], 19.3], [y[i + 1][0], y[i + 1][1], 3.4], [y[i][0], y[i][1], 3.4]], SLATE);
    g.sheet(siding, [[-2.5, 3.1, 19], [2.5, 3.1, 19], [0, 4.3, 19]], WHITE);
    for (const v of [7.2, 11, 14.8, 18.6]) for (const u of [-2, 2]) g.box(brick, u - 0.25, u + 0.25, -1, 2.85, v - 0.25, v + 0.25, RED, true);
  }
  { // old breakfast room: closed-in porch in front, two storeys behind
    const g = placed(town, S.pantry, [[-5, -15], [5, -15], [5, 5]]);
    const f = house(g, ACROSS, -6.4, 6.4, -15.6, -8.2, 3.1, 3.9, siding, [0.11, 0.12, 0.12], CHAR);
    const q = block(g, -6.4, 6.4, -8.2, 7, 3.6, { color: [0.95, 0.72, 0.62], cap: WHITE, deck: [0.62, 0.61, 0.58] });
    const b = block(g, -5.6, 6.6, 7, 17, 6.4, { color: [0.95, 0.72, 0.62], deck: [0.1, 0.1, 0.105] });
    f.n.shopfront(0.8, 12, { door: 2, h: 2, bay: 2.3 });
    f.n.letters('BRUNCH', 6.4, 2.72, 2.6, WHITE, DARK, 0.6);
    f.w.rows('pair', 3, [0.8], 1.8, 1.6);
    q.w.rows('small', 4, [1.1], 1.3, 1.4);
    b.w.rows('small', 3, [1.1, 4.1], 1.2, 1.4);
    b.s.rows('small', 3, [1.1, 4.1], 1.2, 1.4);
    g.units([[-2, -4, 1.8, 1.8], [2, 1, 1.4, 1.4]], 3.6);
    g.units([[0, 12, 2.2, 2]], 6.4);
  }
  { // small studio on the corner and the row of shops behind the car park
    const g = placed(town, S.studio, [[0, -9], [4, 6], [-4, 6]]);
    const q = block(g, -4.7, 4.7, -9, 9.6, 4, { color: TAN, deck: [0.09, 0.095, 0.1] });
    q.n.shopfront(0.6, 8.8, { door: 1, h: 2.3, bay: 2.7 });
    q.w.shopfront(0.8, 9.6, { door: 2, h: 2.3, bay: 2.9 });
    q.n.letters('STUDIO', 4.7, 3.2, 3, DARK, null);
    q.e.rows('small', 4, [1.2], 1.4, 1.4);
    const r = placed(town, S.strip, [[-18, -4], [0, -4], [18, -4]]);
    const w = block(r, -20.4, 20.4, -2.8, 6.6, 4.1, { color: TAN, deck: [0.09, 0.095, 0.1], cap: DARK });
    w.n.pent(metal, 0, 40.8, 4.2, 3, 1.7, [0.06, 0.065, 0.07], { fascia: 0.4, posts: 8 });
    ['HAIR', 'NEWS', 'TAILOR', 'SANDWICHES', 'NAILS', 'PLANTS'].forEach((t, i) => {
      w.n.shopfront(0.4 + i * 6.75, 6.6 + i * 6.75, { door: i % 2, h: 2.1, bay: 2.2 });
      w.n.letters(t, 3.5 + i * 6.75, 2.64, 1.5, WHITE, null, 1.71);
    });
    w.s.rows('small', 10, [1.2], 1, 1.2);
    r.units([[-14, 3, 1.6, 1.6], [-4, 3, 1.6, 1.6], [7, 3, 1.6, 1.6], [15, 3, 1.6, 1.6]], 4.1);
  }
  { // two storeys of shops and offices round three sides of a car park
    const g = placed(town, S.court, [[-20, -1], [0, -1], [20, -1], [-24, -16], [24, -16]]);
    const roof = [0.2, 0.21, 0.215];
    const M = house(g, HIP, -29.6, 29.6, 0, 12.4, 6, 8, brick, RED, roof);
    const W = house(g, HIP, -29.7, -18, -17.6, 5.6, 6, 8, brick, RED, roof);
    const E = house(g, HIP, 18.2, 29.7, -15, 8, 6, 8, brick, RED, roof);
    const inner = [[g.wall([18.2, 0], [-18, 0]), 9], [g.wall([-18, 0], [-18, -17.6]), 4], [g.wall([18.2, -15], [18.2, 0]), 4]];
    for (const [w, n] of inner) {
      w.shopfront(0.4, w.l - 0.4, { door: 1, h: 2.2, bay: w.l / n - 0.05 });
      w.rows('square', n, [3.75], 1.9, 1.5);
      band(w, 2.95, 3.5, CREAM, 0.14);
    }
    ['FLORIST', 'SALON', 'COINS'].forEach((t, i) => inner[0][0].letters(t, 6 + i * 12, 2.98, 2, DARK, null, 0.15));
    inner[1][0].letters('CLUB', 8, 2.98, 2, DARK, null, 0.15);
    inner[2][0].letters('CAKES', 8, 2.98, 2, DARK, null, 0.15);
    for (const w of [W.n, E.n]) {
      w.shopfront(1, w.l - 1, { door: 1, h: 2.2, bay: 3 });
      w.rows('square', 3, [3.75], 1.9, 1.5);
      band(w, 2.95, 3.5, CREAM, 0.14);
    }
    for (const [w, n] of [[M.s, 14], [W.w, 6], [E.e, 6]]) w.rows('square', n, [1, 3.9], 1.6, 1.4);
    for (const w of [M.s, M.e, M.w, W.n, W.w, E.n, E.e]) band(w, 5.75, 6.05, WHITE, 0.4);
  }
  { // white-roofed shop and the tall dark-roofed hall next door
    const g = placed(town, S.white, [[0, -11], [7, 5], [-7, 5]]);
    const q = block(g, -7.9, 7.7, -12, 12.4, 4.3, { mat: stucco, color: [0.52, 0.5, 0.44], cap: WHITE, deck: [0.62, 0.61, 0.58] });
    q.n.shopfront(0.8, 14.8, { door: 2, look: 'shop2', h: 2.5, bay: 2.8 });
    q.n.awning(0.6, 15, 3.5, 2.9, 1.1, [[0.09, 0.012, 0.03]]);
    q.n.letters('BOUTIQUE', 7.8, 3.6, 3.6, DARK, null);
    q.w.rows('small', 5, [1.4], 1.2, 1.2);
    q.e.rows('small', 5, [1.4], 1.2, 1.2);
    g.units([[2, 0, 2, 2], [3, 3, 2, 2]], 4.3);
    const d = placed(town, S.dark, [[0, -11], [9, 5], [-9, 5]]);
    const p = block(d, -9.7, 9.7, -12.1, 12.1, 5.9, { color: [0.85, 0.66, 0.6], deck: [0.085, 0.09, 0.095] });
    p.n.shopfront(1, 18.4, { door: 3, look: 'glass', h: 3, bay: 2.5 });
    p.n.letters('MARKET HALL', 9.7, 4.35, 5, WHITE, null);
    p.n.box(stone, 0, p.n.l, 5.8, 6.4, 0, 0.12, STONE);
    for (const w of [p.e, p.w]) for (let i = 0; i < 6; i++) w.box(brick, i * 4.6, i * 4.6 + 0.6, -1, 6, 0, 0.14, [0.85, 0.66, 0.6]);
    p.e.rows('small', 5, [3.4], 1.6, 1.1);
  }
  { // brick bank: tall front, gables behind, lanes under the hipped roof
    const g = placed(town, S.brickbank, [[-8, -9], [8, -3], [-6, 6]]);
    const f = block(g, -10.4, 3.2, -10.4, -3.8, 6.0, { rim: 0.7, deck: [0.1, 0.1, 0.105] });
    house(g, ACROSS, -10, 3, -3.8, 7.2, 3.2, 6.1, brick, RED, SLATE);
    g.mass(HIP, 3, 10.6, -4, 7, 3.6, 5.8, brick, RED, SLATE, 0);
    const n = f.n;
    n.shopfront(1.4, 12.2, { door: 1, look: 'glass', h: 2.6, bay: 3.6 });
    n.rows('square', 4, [4], 1.7, 1.5);
    band(n, 3.35, 3.8, CREAM, 0.14);
    n.box(stone, 0, n.l, 6.4, 6.8, 0, 0.15, STONE);
    n.letters('BANK', 6.8, 5.75, 2.4, WHITE, null);
    g.wall([-10, -3.8], [-10, 7.2]).rows('square', 3, [1], 1.7, 1.7);
    g.wall([10.6, 7], [10.6, -4]).rows('square', 3, [0.9], 1.7, 1.7);
    f.w.rows('square', 2, [1, 4], 1.6, 1.6);
  }
  { // Mexican kitchen: plain rendered box with a frame round the door
    const g = placed(town, S.tacos, [[0, -7], [9, 5], [-9, 5]]);
    const q = block(g, -9.8, 10.1, -6.9, 7, 4.9, { mat: stucco, color: [0.5, 0.38, 0.26], cap: WHITE, deck: [0.62, 0.61, 0.57], rim: 0.5 });
    q.n.shopfront(1, 6.8, { door: -1, look: 'glass', h: 2.4, bay: 2.9 });
    q.n.shopfront(12, 18.8, { door: -1, look: 'glass', h: 2.4, bay: 2.3 });
    const D = [0.055, 0.04, 0.035];
    for (const u of [-1.2, 5]) g.box(brick, u, u + 0.8, -1, 6.6, -9.3, -6.9, D.map((v) => v * 9), true);
    g.box(stucco, -1.2, 5.8, 5.9, 6.6, -9.3, -6.9, D, true);
    q.n.pic('glass', 7.8, 0.05, 4.8, 3.2);
    q.n.letters('TACOS', 7.8, 4.1, 3.6, [0.9, 0.86, 0.75], null);
    for (const w of [q.e, q.w]) {
      w.rows('glass', 4, [0.8], 2, 2);
      band(w, 3.5, 3.75, D);
    }
    g.units([[-6, 3, 2, 2], [-2, 4, 2, 2], [3, 3, 2, 2], [6, 4, 1.4, 1.4]], 4.9);
  }
  { // bank under a hipped roof of red tiles
    const g = placed(town, S.tiled, [[-8, -9], [7, -9], [-8, 5]]);
    const q = house(g, HIP, -10.6, 7.8, -10, 6.6, 3.3, 5.1, brick, TAN, ROOF, 0);
    for (const w of [q.n, q.w, q.e]) w.rows('glass', 5, [0.7], 1.7, 2.1, { skip: (i) => w === q.n && i === 2 });
    q.n.shopfront(7.6, 10.8, { door: 1, look: 'glass', h: 2.5, bay: 1.1 });
    for (const w of Object.values(q)) band(w, 3, 3.35, WHITE, 0.45);
    q.n.letters('BANK', 9.2, 3.02, 1.3, DARK, null, 0.46);
    // the lanes at the back
    g.box(trim, -0.6, 7.6, 3, 3.35, 6.6, 14.4, WHITE, true);
    const [a, b, c, d] = [[-0.9, 3.35, 6.6], [7.9, 3.35, 6.6], [7.9, 3.35, 14.7], [-0.9, 3.35, 14.7]];
    const [t, l] = [[3.5, 4.6, 5], [3.5, 4.6, 11]];
    g.sheet(shingle, [d, c, l], ROOF);
    g.sheet(shingle, [a, d, l, t], ROOF);
    g.sheet(shingle, [c, b, t, l], ROOF);
    for (const v of [9.4, 14]) for (const u of [-0.2, 3.5, 7.2]) g.box(brick, u - 0.25, u + 0.25, -1, 3, v - 0.25, v + 0.25, TAN, true);
  }
  { // two low restaurants
    const g = placed(town, S.burgers, [[0, -12], [8, 5], [-8, 5]]);
    const q = block(g, -10.4, 8.2, -13, 9.8, 3.8, { deck: [0.09, 0.095, 0.1] });
    block(g, -10.4, 8.2, 9.8, 15.6, 3.6, { deck: [0.09, 0.095, 0.1] });
    const p = block(g, 8.2, 16.8, -10, -3.4, 4, { mat: siding, color: CHAR, deck: [0.1, 0.1, 0.105] });
    q.n.box(trim, 0, q.n.l, 3.1, 4.7, 0, 0.3, [0.09, 0.02, 0.016], true);
    q.n.shopfront(1, 17.6, { door: 3, h: 2.2, bay: 2.8 });
    q.n.letters('BURGERS', 9.3, 3.4, 4.2, [0.88, 0.82, 0.68], null, 0.32);
    p.n.rows('glass', 3, [0.6], 2, 2.2);
    p.e.rows('glass', 2, [0.6], 2, 2.2);
    q.w.rows('small', 5, [1.2], 1.4, 1.3);
    g.units([[-2, -3, 2.4, 1.4], [0, 3, 2, 1.4], [-5, 5, 1.6, 1.6]], 3.7);
    const z = placed(town, S.pizza, [[0, -8], [3, 6], [-3, 6]]);
    const w = block(z, -3.9, 3.9, -9.2, 9.6, 3.9, { deck: [0.1, 0.1, 0.105] });
    w.n.shopfront(0.5, 7.3, { door: 1, h: 2.1, bay: 2.2 });
    w.n.awning(0.2, 7.6, 3.2, 2.5, 1.2, [[0.3, 0.02, 0.015], [0.7, 0.68, 0.62]]);
    board(w.n, 'PIZZA', 3.9, 3.3, 3);
    w.e.rows('small', 4, [1.2], 1.2, 1.2);
    w.w.rows('small', 4, [1.2], 1.2, 1.2);
    z.units([[0, 2, 1.8, 1.8], [0, -4, 2, 1.4]], 3.9);
  }
  { // flat brick block of small practices, then a tall narrow one
    const g = placed(town, S.dentist, [[-8, -11], [8, -11], [8, 5]]);
    const q = block(g, -11, 11.4, -12.4, 7.8, 4.1, { color: TAN, deck: [0.095, 0.1, 0.105] });
    block(g, -11, -1.4, 7.8, 14, 3.9, { color: TAN, deck: [0.095, 0.1, 0.105] });
    q.n.pent(metal, 0, 22.4, 4.4, 3.1, 1.3, [0.055, 0.06, 0.062], { fascia: 0.35 });
    ['DENTIST', 'OPTICIAN', 'BREAD'].forEach((t, i) => {
      q.n.shopfront(0.7 + i * 7.3, 7.4 + i * 7.3, { door: i, h: 2.1, bay: 2.2 });
      q.n.letters(t, 4 + i * 7.3, 2.78, 1.4, WHITE, null, 1.32);
    });
    q.e.rows('small', 5, [1.2], 1.4, 1.4);
    g.units([[-5, 0, 2.4, 2.4], [6, -2, 2.4, 2.4], [0, 4, 1.4, 1.4]], 4.1);
    const t = placed(town, S.noodles, [[0, -11], [5, 5], [-5, 5]]);
    const w = block(t, -5.8, 5.8, -12.8, 10.8, 7.7, { color: [0.95, 0.72, 0.62], deck: [0.1, 0.105, 0.11], rim: 0.5 });
    block(t, -5.8, 5.8, 10.8, 14.4, 3.3, { color: [0.95, 0.72, 0.62] });
    w.n.shopfront(0.6, 11, { door: 2, h: 2.4, bay: 2.1 });
    band(w.n, 3.1, 3.4, STONE, 0.14);
    w.n.rows('pair', 3, [4.4], 1.9, 1.7);
    w.n.box(trim, -0.1, w.n.l + 0.1, 7.8, 8.25, 0, 0.3, CREAM);
    board(w.n, 'NOODLES', 5.8, 3.45, 3.2);
    w.w.rows('small', 6, [4.4], 1.2, 1.6);
    w.e.rows('small', 6, [4.4], 1.2, 1.6);
  }
  { // small pale-roofed shop
    const g = placed(town, S.optic, [[0, -7], [4, 5], [-4, 5]]);
    const q = block(g, -4.9, 4.9, -7.7, 7.7, 3.4, { deck: [0.5, 0.49, 0.46], cap: WHITE });
    q.n.shopfront(0.6, 9.2, { door: 1, h: 2.1, bay: 2.8 });
    q.n.letters('LIGHTING', 4.9, 2.95, 2.8, WHITE, null);
    q.e.rows('small', 4, [1.1], 1.3, 1.3);
  }
  { // big corner shop: steep shingled skirt and a pointed tower at the crossing
    const g = placed(town, S.corner, [[-14, -10], [0, -10], [12, -10], [12, 8]]);
    const q = block(g, -15.8, 13.6, -10.4, 11.3, 4.1, { deck: [0.085, 0.09, 0.095], rim: 0.3 });
    const roof = [0.07, 0.075, 0.085];
    const slope = (w, m0, m1) => {
      w.pent(shingle, m0, m1, 6.6, 3.4, 1.5, roof, { fascia: 0.35, edge: WHITE, foot: -1.4 });
      w.site.sheet(siding, [w.at(m0, -1.4), w.at(m1, -1.4)].flatMap(([u, v], i) => (i ? [[u, 6.6, v], [u, 4, v]] : [[u, 4, v], [u, 6.6, v]])), [0.3, 0.3, 0.3]);
    };
    slope(q.n, 0, 25.4);
    slope(q.w, 4, q.w.l);
    const t = house(g, HIP, -16.4, -11.6, -11.6, -6.8, 5, 8.8, brick, RED, roof);
    for (const w of [t.n, t.w]) {
      w.pic('glass', 2.4, 0.05, 3, 2.7);
      w.box(trim, -0.2, 5, 4.7, 5.05, 0, 0.35, WHITE);
      board(w, 'MARKET', 2.4, 3.3, 3);
    }
    q.n.shopfront(1, 24, { door: 7, look: 'glass', h: 2.3, bay: 2.8 });
    q.w.rows('glass', 5, [0.7], 2.2, 2, { from: 5 });
    q.e.rows('small', 5, [1.4], 1.3, 1.2);
    g.units([[-4, 0, 2.4, 2.4], [4, 2, 2, 2], [8, -2, 3, 2]], 4.1);
  }
  { // filling stations
    const g = placed(town, S.pumps, [[-5, -5], [5, 5], [5, -5]], 0);
    canopy(g, -7.1, 7.1, -8, 8, 4.3, 5.2, WHITE, [[-3.6, -5], [3.6, -5], [-3.6, 5], [3.6, 5]], 0.2, [0.02, 0.05, 0.22]);
    for (const u of [-3.6, 3.6]) for (const v of [-2.2, 2.2]) pump(g, u, v);
    const k = placed(town, S.kiosk, [[0, 0], [-4, 0], [4, 0]]);
    const q = block(k, -4.6, 4.6, -3.5, 3.5, 3.3, { mat: stucco, color: PAINT, cap: WHITE, deck: [0.62, 0.61, 0.58] });
    q.n.shopfront(0.6, 8.6, { door: 1, look: 'glass', h: 2.1, bay: 2.7 });
    q.n.box(trim, 0, q.n.l, 2.9, 3.72, 0, 0.12, [0.02, 0.05, 0.22]);
    const o = placed(town, S.pumpsN, [[-5, 0], [5, 0], [5, 7]], 0);
    canopy(o, -6.9, 6.9, -7.7, 7.7, 4.2, 5.1, WHITE, [[-3.6, -5], [3.6, -5], [-3.6, 5], [3.6, 5]], 0.2, [0.4, 0.028, 0.012]);
    for (const u of [-3.6, 3.6]) for (const v of [-2.2, 2.2]) pump(o, u, v);
  }
  { // corner bar: painted shop below, clapboard above, a house joined to it
    const g = placed(town, S.bar, [[7, -9], [7, 0], [7, 5], [-10, 0]], -0.05);
    const [LAP, OLD] = [[0.42, 0.44, 0.47], [0.68, 0.68, 0.65]]; // grey boards; whitewash
    const s = house(g, ACROSS, -4.4, 7.4, -0.6, 6.2, 5.8, 7.9, siding, LAP, GREY, -0.15);
    const m = house(g, ALONG, -2, 7.4, -6.2, -0.6, 6, 7.4, siding, LAP, GREY);
    const n = house(g, ACROSS, -0.2, 5.6, -11.2, -5.6, 5.5, 7.3, stucco, OLD, GREY);
    house(g, ALONG, -15.6, -4.4, -4.6, 5.4, 2.8, 3.6, siding, PAINT, [0.17, 0.18, 0.18]);
    g.box(stucco, 5.6, 7.62, -1, 3.1, -6.4, 6.3, OLD, true);
    const f = g.wall([7.62, 6.3], [7.62, -6.4]);
    f.box(trim, -0.15, f.l + 0.1, 3.0, 3.5, 0, 0.35, WHITE);
    f.box(trim, 0, f.l, 2.7, 2.85, 0, 0.12, WHITE);
    f.pic('leaf', 6.4, 0.1, 1.05, 2.4, 0.05);
    for (const q of [4.3, 8.5]) f.window('pair', q, 0.95, 1.7, 1.6);
    f.window('small', 1.7, 1, 1.1, 1.6);
    f.window('small', 11.2, 1, 1.1, 1.6);
    s.e.rows('small', 2, [3.95], 1, 1.5);
    m.e.rows('small', 2, [3.95], 1, 1.5);
    s.s.rows('small', 3, [3.95], 1, 1.4);
    n.n.rows('small', 2, [1, 3.7], 1, 1.5);
    n.n.rakes(5.4, 7.4, WHITE, { from: -0.25, to: n.n.l + 0.25 });
    s.s.rakes(5.7, 8, WHITE, { from: -0.25, to: s.s.l + 0.25 });
    // porch of the house
    const p = g.wall([5.6, -6.4], [5.6, -11.2]);
    p.pent(shingle, 0, p.l, 3.4, 2.5, 1.9, CHAR, { fascia: 0.2, edge: WHITE, posts: 2, post: WHITE });
    p.pic('leaf', 1.3, 0.1, 1, 2.1);
    p.window('small', 3.4, 0.9, 1, 1.5);
    p.window('small', 2.4, 3.7, 1, 1.5);
    // the hanging sign
    const [u, v] = f.at(6.4, 0);
    g.box(metal, u, u + 2.3, 4.6, 4.66, v - 0.03, v + 0.03, BLACK);
    g.box(trim, u + 0.3, u + 2.2, 3.62, 4.5, v - 0.09, v + 0.09, [0.02, 0.07, 0.045], true);
    for (const w of [g.wall([u + 0.3, v + 0.09], [u + 2.2, v + 0.09]), g.wall([u + 2.2, v - 0.09], [u + 0.3, v - 0.09])]) w.letters('THE GRILL', 0.95, 3.85, 1.7, [0.9, 0.05, 0.03], null, 0.01);
    g.box(brick, 0.4, 1.2, 6, 8.8, -1, -0.2, RED, true);
  }
}
