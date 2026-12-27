// Shops, offices and flats along the avenue and a side street of the Ohio
// neighbourhood, modelled by hand like the buildings in landmarks.js. All
// lettering says what is sold there and nothing else.
import { groundAt } from './place.js';
import { ACROSS, ALONG, BLACK, BUFF, CREAM, DARK, NAVY, RED, STONE, WHITE, placed } from './sites.js';

// one set of axes for every building, all measured
const S = {
  store: [241, -187, 0.0674], low: [350, -195, 0.0685], curry: [347, -172, 0.0674], bank: [339, -140, 0.0706],
  mansard: [284, -125, 0.069], row: [291, -103, 0.0693], plaza: [279, -71, 0.07], court: [268, -15, 0.067],
  arcade: [324, 42, 0.066], pasta: [270, 64, 0.0593], mart: [271.6, 93.3, 0.0628], pizza: [326, 102, 0.066],
  cafe: [310, 154, 0.06], vault: [361, 158, 0.055],
  blue: [260, 405, 0.073], frame: [254, 419, 0.067], cream: [257, 393, 0.05], shingle: [253, 378, 0.066],
  lodge: [257, 460, 0.056], corner: [308, 461, 0.06], tall: [236, 467, 0.058], studio: [219, 470, 0.058], till: [184, 452, 0.056],
  flats: [128.1, 452.7, 0.0675], new: [73, 462, 0.056], yellow: [-20, 461, 0.056], pair: [-42, 457, 0.06], town: [-64, 447, 0.06],
  market: [-117, 440, 0.056], rooms: [190, 160, 0.06], diner: [-294, 136, 0.05], village: [-914, -261, 0.05], south: [-34, 500, 0.056],
};
export const AVENUE = [
  [S.store, -46, 42, -41, 41], [S.low, -18, 25, -17, 17], [S.curry, -23, 20, -9, 10], [S.bank, -16, 16, -11, 11],
  [S.mansard, -22, 21, -8.5, 8], [S.row, -13, 13, -14, 18], [S.plaza, -21, 23, -21, 17], [S.court, -28, 30, -42, 40],
  [S.arcade, -15, 19, -38, 42], [S.pasta, -26, 27, -8, 9], [S.mart, -8, 8, -19, 20], [S.pizza, -8, 7, -11, 13],
  [S.cafe, -7, 6, -14, 14], [S.vault, -8, 9, -13, 15],
  [S.blue, -12, 10, -5.5, 7.5], [S.frame, -9, 8, -5, 8], [S.cream, -9, 9, -6, 7.5], [S.shingle, -8, 11, -6, 8],
  [S.lodge, -12, 12, -21, 24], [S.corner, -23, 24, -11, 12], [S.tall, -6, 9, -11, 16], [S.studio, -7, 9, -11, 11], [S.till, -11, 12, -24, 23],
  [S.flats, -6, 6, -21, 21], [S.new, -39, 39, -15, 15], [S.yellow, -8, 8, -11, 12], [S.pair, -13, 13, -13, 12], [S.town, -11, 11, -24, 23],
  [S.market, -20, 27, -19, 22], [S.rooms, -9, 6, -21, 23], [S.diner, -7, 7, -13, 14.5], [S.village, -9, 7, -8, 10], [S.south, -23, 23, -11, 38],
];
export const AVENUE_PAVED = [
  [S.diner, -7, 14, -24, -5], [S.diner, 6, 13, -6, 14],
  [S.store, 38, 44, -38, 32], [S.low, -23, -15, -15, 14], [S.mansard, 18, 26, -8, 8], [S.row, 10, 17, -17, 18], [S.plaza, 17, 25, -20, 16], [S.plaza, -20, 22, 11, 16],
  [S.court, 27, 34, -8, 40], [S.court, -14, 28, -10, -4], [S.arcade, -21, -11, -37, 42], [S.pasta, 24, 33, -8, 7], [S.pizza, -9, 7, 5, 14], [S.cafe, -11, -5, -16, 14],
  [S.vault, -9, 9, -16, -10], [S.blue, 7, 14, -7, 7], [S.lodge, 9, 17, -21, 26], [S.lodge, -12, 16, 20, 27], [S.corner, -29, 24, 9, 16], [S.corner, -29, -21, -11, 14],
  [S.studio, -7, 10, 7, 14], [S.till, -11, 12, 17, 26], [S.new, -39, 39, 11, 18], [S.yellow, -8, 8, 9, 15], [S.pair, -13, 13, 9, 15], [S.market, 3, 26, 9, 15], [S.market, -20, -8, 4, 21], [S.south, -23, 24, -14, -6],
];

const [GREY, STEEL, PLUM, CORAL] = [[0.22, 0.225, 0.23], [0.16, 0.18, 0.18], [0.055, 0.013, 0.022], [0.3, 0.02, 0.02]];
const PAINTED = [0.66, 0.65, 0.61];
const CHAR = [0.1, 0.1, 0.105];
const DUSK = [0.55, 0.42, 0.42]; // dark brown brick

export function avenue(town) {
  const { brick, stucco, siding, trim, metal, stone, shingle, wood } = town;
  // a flat-roofed block and its four walls
  const block = (g, u0, u1, v0, v1, h, { rim = 0.4, mat = brick, color = RED, cap, deck, back = h } = {}) => {
    g.flat(u0, u1, v0, v1, back, h, rim, mat, color, cap, deck);
    return g.sides(u0, u1, v0, v1);
  };
  // a gabled house and its four walls
  const house = (g, kind, u0, u1, v0, v1, lo, hi, mat, color, roof = GREY, off = 0) => {
    g.mass(kind, u0, u1, v0, v1, lo, hi, mat, color, roof, off);
    return g.sides(u0, u1, v0, v1);
  };
  const plain = (w, y = 0.45, color = STONE) => w.box(stone, 0, w.l, -1, y, 0, 0.08, color);
  const cornice = (w, y, color = CREAM, out = 0.3, h = 0.35) => {
    w.box(trim, 0, w.l, y, y + h, 0, out, color);
    w.box(trim, 0, w.l, y - 0.25, y - 0.1, 0, out * 0.45, color);
  };
  const lamp = (w, m, y) => w.box(metal, m - 0.13, m + 0.13, y, y + 0.5, 0.05, 0.32, BLACK);
  const parasol = (g, u, v, color, r = 1.35) => {
    const y = groundAt(...g.spot(u, v)) - g.base;
    g.box(metal, u - 0.03, u + 0.03, y, y + 2.5, v - 0.03, v + 0.03, DARK);
    const rim = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [u + r * Math.cos((i * Math.PI) / 4), y + 2.1, v + r * Math.sin((i * Math.PI) / 4)]);
    rim.forEach((p, i) => g.sheet(town.cloth, [p, rim[(i + 1) % 8], [u, y + 2.65, v]], color));
    g.box(metal, u - 0.45, u + 0.45, y + 0.7, y + 0.75, v - 0.45, v + 0.45, [0.3, 0.3, 0.3]);
    for (const [a, b] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) {
      g.box(trim, u + a - 0.2, u + a + 0.2, y + 0.42, y + 0.46, v + b - 0.2, v + b + 0.2, color);
      g.box(metal, u + a - 0.16, u + a + 0.16, y, y + 0.42, v + b - 0.16, v + b + 0.16, DARK);
    }
  };
  const planter = (w, m, out, l = 1.2, color = [0.12, 0.12, 0.12]) => {
    w.box(stone, m - l / 2, m + l / 2, -0.2, 0.45, out, out + 0.45, color, true);
    for (let q = -l / 2 + 0.15; q < l / 2; q += 0.28) w.box(trim, m + q - 0.1, m + q + 0.1, 0.45, 0.8 + 0.12 * Math.sin(q * 9), out + 0.08, out + 0.36, [0.05, 0.13, 0.03]);
  };

  // ---------- north of Third, west side ----------
  {
    // big charcoal store behind its car park, shop windows between lanterns
    const g = placed(town, S.store, [[39, -30], [39, 0], [39, 24]]);
    block(g, -42.6, -4, -36.4, 38, 4.9, { mat: stucco, color: CHAR, deck: [0.34, 0.31, 0.26] });
    const { e, s } = block(g, -4, 38.8, -36, 24, 5.2, { mat: stucco, color: [0.045, 0.055, 0.075], deck: [0.34, 0.31, 0.26] });
    const low = block(g, -4, 26, 24, 33, 5.9, { mat: stucco, color: CHAR, deck: [0.34, 0.31, 0.26] });
    e.box(trim, 0, e.l, 4.1, 4.3, 0, 0.16, [0.09, 0.1, 0.13]);
    for (let i = 0; i < 6; i++) {
      const m = 1.4 + i * 9.8;
      e.shopfront(m, m + 7.4, { door: i === 2 || i === 4 ? 1 : -1, look: 'glass', y: 0.35, h: 2.6, bay: 2.5 });
      lamp(e, m - 0.75, 2.5);
      e.box(stucco, m - 1.15, m - 0.35, -0.5, 5.3, 0, 0.2, [0.055, 0.065, 0.09]);
    }
    e.box(trim, 21, 29, 3.4, 5.9, 0, 0.35, [0.05, 0.06, 0.085], true);
    e.letters('ANTIQUES', 25, 4.25, 5, [0.9, 0.88, 0.8], null, 0.4);
    s.shopfront(1, 11, { door: 1, look: 'glass', bay: 3.3 });
    low.e.pic('garage', 4.4, 0, 3.2, 3);
    g.units([[-30, -30, 3, 3], [-12, -33, 3, 3], [2, -2, 3, 4], [10, -24, 2, 2], [22, -26, 2, 2], [8, 8, 2, 2], [24, 9, 2, 2], [-24, 12, 3, 3]], 5.1, 1.2);
  }
  {
    // three shops under dark, black and red mansards
    const g = placed(town, S.mansard, [[21, -7], [21, 0], [21, 8]]);
    block(g, -20.8, -4, -6.8, 6.8, 3.7, { color: DUSK });
    const { e, n } = block(g, -4, 18.6, -7, 9, 3.5, { color: DUSK });
    e.pent(shingle, 0, 5.6, 4.7, 3.1, 1.9, [0.17, 0.016, 0.013], { fascia: 0.18 });
    e.pent(shingle, 5.6, 9.6, 4.7, 3.1, 1.9, [0.03, 0.03, 0.033], { fascia: 0.18 });
    e.pent(shingle, 9.6, 16, 4.7, 3.1, 1.9, [0.06, 0.055, 0.055], { fascia: 0.18 });
    e.box(stucco, 0, 5.5, -0.5, 3, 0, 0.12, [0.5, 0.4, 0.28]);
    e.box(stucco, 5.6, 9.5, -0.5, 3, 0, 0.12, [0.07, 0.2, 0.22]);
    for (const [m, w] of [[1.4, 1.7], [4.3, 1.9]]) e.pic('pair', m, 0.9, w, 1.7, 0.16);
    e.pic('leaf', 2.85, 0.05, 1, 2.2, 0.16);
    e.pic('pair', 7, 0.8, 2, 1.7, 0.16);
    e.pic('leaf', 8.8, 0.05, 1, 2.2, 0.16);
    e.shopfront(10, 15.7, { door: 1, h: 2, bay: 1.9 });
    e.letters('KEBAB', 2.8, 3.45, 2.6, WHITE, [0.02, 0.05, 0.03], 1.75);
    e.letters('TATTOO', 7.6, 3.5, 2, [0.8, 0.8, 0.75], null, 1.7);
    e.letters('THE GRILL', 12.8, 3.4, 3.2, [0.9, 0.88, 0.8], null, 1.7);
    for (const m of [2, 4, 10.8, 13, 15]) planter(e, m, 2.2);
    n.pent(shingle, 0, 9, 4.5, 3.2, 1.1, [0.06, 0.055, 0.055], { fascia: 0.18 });
    for (let i = 0; i < 4; i++) {
      n.pic('pair', 3 + i * 4.6, 0.9, 1.9, 1.7);
      n.awning(1.9 + i * 4.6, 4.1 + i * 4.6, 3, 2.4, 0.9, [BLACK]);
    }
    g.units([[6, -5, 1.8, 1.8], [12, 3, 2, 1.6], [-14, 0, 1.8, 1.8]], 3.6, 1.1);
  }
  {
    // a row of four: olive brick, rust-red front, white awning on brick piers
    const g = placed(town, S.row, [[12, -16], [12, 0], [12, 17]]);
    const a = block(g, -10.8, 11.4, -15, 2.2, 4.0, { color: DUSK, back: 3.5 });
    const b = block(g, -11.2, 11.2, 2.2, 17, 4.2, { color: [0.85, 0.68, 0.62], back: 3.6 });
    const e = b.e;
    e.shopfront(0.5, 8, { door: 1, look: 'shop2', frame: WHITE, bay: 2.5 });
    e.awning(0.2, 8.4, 3.5, 2.7, 1.9, [[0.55, 0.52, 0.46]], { hang: 0.35 });
    e.letters('GARDEN', 4.3, 2.83, 3.2, [0.12, 0.12, 0.12], null, 1.2);
    for (const m of [0.4, 4.4, 8.3]) e.box(brick, m - 0.3, m + 0.3, -0.5, 1, 1.4, 2, RED, true);
    e.shopfront(9, 14.3, { door: 1, bay: 1.8 });
    e.box(trim, 8.7, 14.7, 2.95, 4.5, 0, 0.3, [0.075, 0.018, 0.012], true);
    e.letters('PASTA', 11.7, 3.35, 3, [0.85, 0.82, 0.72], null, 0.36);
    for (const [o, v] of [[13.6, 4.2], [13.6, 6.8]]) parasol(g, o, v, [0.75, 0.52, 0.03]);
    const f = a.e;
    f.box(brick, 0, 8.6, -0.5, 4.35, 0, 0.1, BUFF.map((q) => q * 0.42));
    f.pic('pair', 3, 0.8, 2.8, 1.7, 0.15);
    f.awning(1.5, 4.6, 3.05, 2.45, 0.8, [[0.05, 0.02, 0.022]]);
    f.pic('garage', 6.8, 0, 2, 2.4, 0.15, [0.75, 0.7, 0.6]);
    f.letters('HAIR', 3, 3.3, 2.4, [0.05, 0.05, 0.05], null, 0.16);
    f.shopfront(9, 16.8, { door: 1, look: 'shop2', bay: 2.6, frame: [0.05, 0.02, 0.02] });
    f.pent(shingle, 8.7, f.l, 4.4, 3.2, 0.9, [0.16, 0.025, 0.02], { fascia: 0.25 });
    f.letters('SALON', 13, 3.02, 2, [0.8, 0.78, 0.7], null, 1);
    g.units([[4, -9, 2, 1.8], [-4, 5, 2, 2], [3, 11, 1.8, 1.8]], 3.8, 1.1);
  }
  {
    // corner plaza: a broad gabled roof with a grey metal canopy round it on brick piers
    const g = placed(town, S.plaza, [[21, -18], [21, 0], [21, 13], [0, 15]]);
    block(g, -7, 18.6, -19, -14.8, 3.8, { color: RED });
    const mid = block(g, -4.4, 18.6, -14.8, -5, 6.6, { color: RED, cap: DARK });
    const main = house(g, ALONG, -19, 18.8, -5, 12.6, 4.7, 6.6, brick, RED, [0.055, 0.055, 0.06]);
    const steel = [0.2, 0.225, 0.22];
    const e = g.wall([18.8, 12.6], [18.8, -19]);
    e.pent(metal, -2.4, e.l, 4.75, 3.45, 3.1, steel, { fascia: 0.3, edge: [0.5, 0.49, 0.45], posts: 7, post: RED, thick: 0.32 });
    main.s.pent(metal, 0, main.s.l + 3, 4.6, 3.3, 2.6, steel, { fascia: 0.3, edge: [0.5, 0.49, 0.45], posts: 8, post: RED, thick: 0.32 });
    for (let m = -2.4; m < e.l; m += 0.62) g.strut(metal, [...[18.8 + 3.1, 3.47, 12.6 - m]], [18.8, 4.77, 12.6 - m], 0.025, [0.12, 0.135, 0.13]);
    e.shopfront(0.8, 8, { door: 1, look: 'glass', y: 0.55, h: 2.3, bay: 2.4 });
    e.shopfront(9.2, 16.8, { door: 1, look: 'glass', y: 0.55, h: 2.3, bay: 2.5 });
    e.shopfront(18, 23.8, { door: 1, look: 'shop2', h: 2.3, bay: 1.95, frame: WHITE });
    e.shopfront(24.8, 31, { door: 1, look: 'shop2', h: 2.3, bay: 2.05, frame: WHITE });
    const s = main.s;
    for (let i = 0; i < 5; i++) s.shopfront(1 + i * 7.4, 6.8 + i * 7.4, { door: i % 2 ? 1 : 0, look: i % 2 ? 'shop2' : 'glass', h: 2.2, bay: 2.9, frame: i % 2 ? WHITE : BLACK });
    s.letters('OPTICIAN', 11, 2.95, 2.6, [0.85, 0.83, 0.76], [0.05, 0.06, 0.09], 2.72);
    s.letters('CAKES', 26, 2.95, 2, [0.85, 0.83, 0.76], [0.13, 0.03, 0.04], 2.72);
    // pediment with red letters at the corner
    e.gablet(4.6, 3.4, 3.2, 3.9, 5.7, 3.25, 1, trim, [0.5, 0.49, 0.45], [0.055, 0.055, 0.06]);
    e.letters('DINER', 4.6, 4.0, 3.2, [0.7, 0.02, 0.03], null, 3.4);
    e.letters('BREAD', 13, 3.12, 2.2, [0.9, 0.88, 0.8], [0.03, 0.1, 0.05], 3.2);
    e.letters('TACOS', 21, 3.12, 2.2, [0.9, 0.5, 0.05], BLACK, 3.2);
    e.letters('BOUTIQUE', 27.8, 3.12, 2.6, [0.85, 0.83, 0.76], [0.09, 0.02, 0.05], 3.2);
    for (const v of [9, 4, 0, -7]) parasol(g, 23.2, v, [0.05, 0.05, 0.055]);
    mid.w.rows('pair', 3, [1], 1.6, 1.5);
    main.w.rows('pair', 4, [1], 1.7, 1.6);
    g.units([[-14, -0.6, 3, 2], [-5, -0.8, 3, 2], [2, -0.6, 4, 2], [8, -0.8, 3, 2]], 5.9, 1.4);
  }
  {
    // shops round a car park under plum-coloured metal, and the two-storey post office block
    const g = placed(town, S.court, [[28.5, -6], [28.5, 5], [0, -7], [28.5, 20], [28.5, 36]]);
    const wing = block(g, -26.6, -13.6, -38.5, -7.5, 4.5, { color: RED, deck: [0.5, 0.49, 0.45] });
    block(g, -26.6, -12, -7.5, 9.4, 5.3, { color: RED, deck: [0.5, 0.49, 0.45] });
    const { n, e } = block(g, -12, 26.6, -3.4, 9.4, 4.8, { color: RED, deck: [0.5, 0.49, 0.45] });
    const white = [0.6, 0.58, 0.55];
    n.pent(metal, -2.4, n.l, 5.2, 3.5, 3.2, PLUM, { fascia: 0.75, edge: white, posts: 7, post: white, thick: 0.1 });
    e.pent(metal, 0, e.l + 3, 5.2, 3.5, 2.4, PLUM, { fascia: 0.75, edge: white, posts: 3, post: RED, thick: 0.32 });
    wing.e.pent(metal, 0.5, wing.e.l, 5.0, 3.4, 2.6, PLUM, { fascia: 0.7, edge: white, posts: 6, post: white, thick: 0.1 });
    for (let i = 0; i < 6; i++) n.shopfront(0.8 + i * 6.35, 6.2 + i * 6.35, { door: 1, look: i % 3 === 1 ? 'glass' : 'shop2', frame: WHITE, h: 2.15, bay: 1.8 });
    ['BOUTIQUE', 'NAILS', 'TAILOR', 'SUSHI', 'FLORIST', 'NEWS'].forEach((t, i) => n.letters(t, 3.5 + i * 6.35, 2.84, 2.2, [[0.03, 0.05, 0.2], PLUM, [0.03, 0.09, 0.2], [0.3, 0.02, 0.02], [0.03, 0.12, 0.05], BLACK][i], null, 3.24));
    for (let i = 0; i < 4; i++) wing.e.shopfront(1 + i * 7.2, 7 + i * 7.2, { door: 1, look: i % 2 ? 'shop' : 'shop2', frame: WHITE, h: 2.15, bay: 2 });
    ['STUDIO', 'VINTAGE', 'CHOCOLATE', 'LIGHTING'].forEach((t, i) => wing.e.letters(t, 4 + i * 7.2, 2.78, 2.4, [[0.1, 0.02, 0.12], BLACK, [0.12, 0.04, 0.02], NAVY][i], null, 2.64));
    e.shopfront(0.8, 11.8, { door: 1, look: 'glass', y: 0.6, h: 2.1, bay: 2.2, frame: WHITE });
    block(g, -7.4, 12.2, 9.6, 23.6, 3.4, { color: DUSK });
    const post = block(g, 12.2, 28.4, 9.6, 37.4, 6.9, { color: DUSK, deck: [0.5, 0.49, 0.45] });
    const w = post.e;
    cornice(w, 6.7, [0.13, 0.1, 0.08], 0.25, 0.3);
    w.box(trim, 0, w.l, 3.35, 3.7, 0, 0.18, [0.1, 0.07, 0.055]);
    for (let i = 0; i < 5; i++) {
      const m = 0.5 + i * 5.45;
      w.shopfront(m, m + 5, { door: i % 2 ? 0 : 1, look: i % 2 ? 'glass' : 'shop', h: 2.6, y: 0.4, bay: 2.5, frame: [0.055, 0.035, 0.03] });
      if (i !== 3) w.awning(m, m + 5, 3.35, 2.75, 1.0, [i === 4 ? [0.02, 0.08, 0.05] : BLACK]);
    }
    w.rows('small', 9, [4.4], 1.3, 1.6);
    ['COINS', 'HAIR', 'FLORIST', 'VINTAGE', 'POST'].forEach((t, i) => w.letters(t, 3 + i * 5.45, 3.74, 1.9, [0.85, 0.82, 0.74], i === 4 ? [0.02, 0.05, 0.2] : null, 0.2));
    post.s.rows('small', 5, [1.3, 4.4], 1.3, 1.6);
    post.n.rows('small', 2, [4.9], 1.3, 1.2);
    g.units([[0, 5, 2, 2], [6, 5, 2, 2], [11, 5, 2, 2], [18, 5, 2, 2], [-22, 0, 3, 3], [-22, -22, 2.4, 2]], 5, 1);
    g.units([[20, 24, 4, 2.4]], 7, 1);
  }
  {
    // long two-storey house: cream and brick upstairs, dark awnings over the restaurants
    const g = placed(town, S.pasta, [[25.4, -5], [25.4, 0], [25.4, 5.5]]);
    const { e, s, n } = block(g, -23.6, 25.2, -6.2, 6.2, 6.8, { mat: stucco, color: [0.55, 0.47, 0.35], back: 6.1, cap: CREAM });
    e.shopfront(0.5, 11.9, { door: 2, look: 'glass', h: 2.4, bay: 2.3, frame: BLACK });
    e.awning(0.2, 6, 3.7, 2.7, 1.7, [[0.04, 0.03, 0.03]]);
    e.awning(6.4, 12.2, 3.7, 2.7, 1.7, [[0.05, 0.012, 0.02]]);
    e.letters('BRUNCH', 3.1, 2.85, 2.2, [0.85, 0.8, 0.7], null, 1.45);
    e.letters('PASTA', 9.3, 2.85, 2.2, [0.85, 0.8, 0.7], null, 1.45);
    e.rows('small', 5, [4.3], 1.25, 1.6);
    cornice(e, 6.75);
    s.box(brick, 0, s.l, -1, 3.5, 0, 0.06, RED);
    s.box(trim, 0, s.l, 3.5, 3.7, 0, 0.14, CREAM);
    s.rows('pair', 11, [0.9], 1.9, 1.9, { out: 0.12 });
    s.rows('small', 14, [4.2], 1.2, 1.5);
    n.rows('small', 14, [1.1, 4.2], 1.2, 1.5);
    for (let i = 0; i < 4; i++) s.awning(33 + i * 4.4, 35.4 + i * 4.4, 3.35, 2.8, 0.9, [BLACK]);
    g.units([[-8, 0, 2, 2], [6, -1, 2, 2], [15, 1, 2, 2]], 6.7, 1);
  }
  {
    // corner shops in the middle of a car park
    const g = placed(town, S.mart, [[6, -15], [6, 0], [6, 16]]);
    const { e, s, n } = block(g, -5.4, 4.9, -16.8, 17, 3.8, { color: [0.75, 0.55, 0.48] });
    e.pent(shingle, 0, 15.5, 4.7, 3.2, 1.0, [0.045, 0.07, 0.11], { fascia: 0.2 });
    e.box(trim, 15.6, 33.6, 3.0, 4.6, 0, 0.5, CORAL, true);
    e.letters('MARKET HALL', 24.6, 3.25, 6, WHITE, null, 0.52);
    e.letters('SANDWICHES', 7.7, 3.4, 4.2, WHITE, [0.03, 0.1, 0.2], 0.85);
    e.shopfront(0.8, 14.6, { door: 2, look: 'shop2', frame: WHITE, h: 2, bay: 2.7 });
    e.shopfront(16.4, 33, { door: 3, look: 'shop', h: 2.1, bay: 2.7 });
    n.rows('small', 2, [1.2], 1.4, 1.3);
    s.rows('small', 2, [1.2], 1.4, 1.3);
    planter(e, 12.8, 1.2, 1.5);
    e.box(metal, 31, 32.6, -0.2, 1.8, 0.3, 1.1, [0.6, 0.62, 0.65], true); // ice chest
    g.units([[-1, -9, 1.8, 1.8], [0, 2, 1.8, 1.8], [-1, 11, 1.8, 1.8]], 3.8, 1.1);
  }

  // ---------- north of Third, east side ----------
  {
    // low dark-brown brick shop by itself, white band under the roof
    const g = placed(town, S.low, [[-16, -12], [-16, 0], [-16, 13]]);
    block(g, 3, 22.8, -14.8, -1, 3.5, { color: DUSK, deck: [0.5, 0.49, 0.45] });
    const { w, n, s } = block(g, -15.8, 3, -14.8, 15, 3.4, { color: [0.8, 0.62, 0.5] });
    w.box(trim, 11.6, 20.6, 2.55, 2.9, 0, 1.3, [0.6, 0.59, 0.55], true);
    w.shopfront(12.6, 14.6, { door: 0, h: 2.2, bay: 2, frame: DARK });
    w.pic('glass', 17.6, 0.6, 5, 1.85, 0.06);
    w.letters('STUDIO', 7, 1.6, 3.2, [0.8, 0.79, 0.74], null, 0.1);
    w.rows('dark', 2, [1], 1.8, 1.4, { from: 21.5, to: 29 });
    n.rows('dark', 5, [1.3], 1.6, 1.2);
    s.rows('dark', 3, [1.3], 1.6, 1.2);
    g.units([[-5, 2, 2.4, 2.4], [10, -8, 2, 2]], 3.4, 1);
  }
  {
    // two storeys at the corner: pale plaster at the entrance, striped awning over the terrace
    const g = placed(town, S.curry, [[-21, -5], [-21, 5], [0, 8], [16, 6]]);
    const { s, w, n } = block(g, -20.8, 16.6, -5.5, 5.4, 6.9, { color: [0.95, 0.74, 0.62], cap: CREAM });
    block(g, 16.6, 20.4, -5, 5, 2.7, { color: DUSK });
    block(g, -14, 3.4, -8.6, -5.5, 3.3, { color: DUSK });
    for (const [q, a, b] of [[w, w.l - 5.4, w.l], [s, 0, 5.4]]) q.box(stucco, a, b, -0.6, 7.3, 0, 0.1, [0.52, 0.44, 0.33]);
    w.pic('pair', w.l - 2.6, 0.05, 1.7, 2.3, 0.14);
    w.awning(w.l - 4.4, w.l - 0.8, 3.3, 2.6, 1.2, [[0.02, 0.09, 0.04]]);
    w.letters('CURRY', w.l - 2.7, 3.9, 2.4, WHITE, [0.02, 0.09, 0.04], 0.2);
    s.awning(3.2, 23.5, 3.9, 2.8, 3.1, [[0.02, 0.11, 0.05], [0.72, 0.72, 0.66]], { stripe: 0.55, posts: true });
    s.shopfront(5.8, 23, { door: 2, h: 2.2, bay: 3, frame: DARK });
    s.rows('small', 9, [4.5], 1.5, 1.4, { from: 1 });
    s.rows('small', 4, [1.3], 1.4, 1.4, { from: 24 });
    w.rows('small', 2, [4.5], 1.5, 1.4, { out: 0.12 });
    n.rows('small', 9, [4.5], 1.4, 1.4);
    for (let i = 0; i < 5; i++) parasol(g, -14 + i * 3.6, 7.2, [0.05, 0.05, 0.055], 0.01);
    g.units([[7.6, -3, 1, 1]], 6.9, 1.6);
  }
  {
    // bank: brick with raised corners, arched stone heads, pale cornice, drive-through behind
    const g = placed(town, S.bank, [[-14, -7], [-14, 7], [0, 9]]);
    const all = block(g, -13.6, 4.2, -7.4, 8.2, 4.3, { color: [1.15, 0.8, 0.68], cap: WHITE });
    g.flat(4.2, 13.8, -5, 7.8, 4.35, 4.35, 0.25, trim, WHITE, WHITE);
    for (const v of [-4.6, 1.2, 7.2]) g.box(brick, 13, 13.7, -0.8, 3.4, v - 0.35, v + 0.35, [1.15, 0.8, 0.68], true);
    for (const [u, v] of [[-11.6, -5.8], [-11.6, 6.6], [2.4, -5.8], [2.4, 6.6]]) {
      g.box(brick, u - 2.2, u + 2.2, -1, 5.1, v - 1.9, v + 1.9, [1.15, 0.8, 0.68], true);
      g.box(trim, u - 2.4, u + 2.4, 5.1, 5.45, v - 2.1, v + 2.1, WHITE);
      g.box(trim, u - 2.28, u + 2.28, 4.35, 4.5, v - 1.98, v + 1.98, WHITE);
    }
    for (const q of [all.w, all.s, all.n]) {
      q.box(trim, 0, q.l, 4.6, 4.95, 0, 0.3, WHITE);
      plain(q, 0.8);
      q.rows('pair', q === all.w ? 3 : 4, [1.0], 1.6, 2.4, { from: 4, to: q.l - 4 });
      for (const m of [2, q.l - 2]) {
        q.pic('pair', m, 1.0, 1.7, 2.3, 0.46);
        q.box(stone, m - 1.05, m + 1.05, 3.3, 3.6, 0.3, 0.5, STONE);
      }
    }
    all.w.letters('BANK', all.w.l / 2, 3.7, 2.2, [0.03, 0.06, 0.16], null, 0.12);
  }
  {
    // four storeys: a pale stone arcade of shops, red brick above, pale top; a lower brick house to the south
    const g = placed(town, S.arcade, [[-13.5, -34], [-13.5, 0], [-13.5, 20], [-13.5, 36]]);
    const all = block(g, -13, 11.2, -35.4, 20.8, 15.5, { rim: 0.5, color: [1.1, 0.72, 0.6], cap: WHITE });
    const low = block(g, -13, 16.8, 20.8, 36.2, 7.9, { color: [1.0, 0.72, 0.62], cap: CREAM });
    const cast = [0.55, 0.48, 0.36];
    const w = all.w;
    w.box(stone, 0, w.l, -1, 4.4, 0, 0.22, cast);
    w.box(stone, 0, w.l, 4.3, 4.75, 0, 0.5, cast);
    w.box(stucco, 0, w.l, 12.1, 16, 0, 0.06, [0.5, 0.43, 0.33]);
    w.box(trim, 0, w.l, 12, 12.25, 0, 0.25, CREAM);
    cornice(w, 15.6, CREAM, 0.55, 0.45);
    const names = ['LIGHTING', 'BOUTIQUE', 'NAILS', 'BRUNCH', 'SALON', 'JEWELLER', 'YOGA'];
    const bay = w.l / 7;
    for (let i = 0; i < 7; i++) {
      const m = bay * (i + 0.5);
      for (const e of [-1, 1]) w.box(stone, m + e * (bay / 2 - 0.45) - 0.4, m + e * (bay / 2 - 0.45) + 0.4, -1, 4.3, 0.22, 0.45, cast);
      w.pic(i % 2 ? 'shop' : 'glass', m, 0.15, bay - 2, 3.1, 0.26);
      w.pic('leaf', m, 0.05, 1.2, 2.5, 0.3);
      if (i % 2) w.awning(m - bay / 2 + 0.9, m + bay / 2 - 0.9, 3.35, 2.65, 1.2, [i % 4 === 1 ? [0.09, 0.09, 0.1] : [0.03, 0.03, 0.035]]);
      w.letters(names[i], m, 3.45, 2.5, i % 2 ? [0.05, 0.05, 0.05] : [0.08, 0.07, 0.06], null, 0.26);
      // every second bay of the flats stands forward and carries balconies
      if (i % 2 === 0) w.box(brick, m - 2.6, m + 2.6, 4.75, 15.9, 0, 0.7, [1.1, 0.72, 0.6]);
      const o = i % 2 === 0 ? 0.74 : 0.1;
      for (let f = 0; f < 3; f++) {
        const y = 5.3 + f * 3.6;
        for (const e of [-1.25, 1.25]) w.pic('modern', m + e, y, 1.7, 2.2, o);
        w.box(trim, m - 2.3, m + 2.3, y - 0.18, y, 0, o + 0.08, CREAM);
        if (i % 2) {
          w.box(metal, m - 2.2, m + 2.2, y - 0.1, y, 0, 1.3, DARK, true);
          for (const h of [0.55, 1]) w.box(metal, m - 2.2, m + 2.2, y + h, y + h + 0.05, 1.25, 1.3, BLACK);
          for (let q = -2.2; q <= 2.2; q += 0.22) w.box(metal, m + q - 0.012, m + q + 0.012, y, y + 1, 1.26, 1.29, BLACK);
          for (const e of [-2.2, 2.2]) w.box(metal, m + e - 0.03, m + e + 0.03, y + 0.98, y + 1.05, 0, 1.3, BLACK);
        }
      }
    }
    for (const q of [all.e, all.n, all.s]) {
      const n = Math.round(q.l / 4);
      for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) if (q !== all.s || f > 1) q.pic('modern', (q.l * (i + 0.5)) / n, 1.4 + f * 3.7, 1.8, 2.1, 0.05);
    }
    const v = low.w;
    v.box(stone, 0, v.l, -1, 0.6, 0, 0.12, cast);
    v.shopfront(0.8, v.l - 0.8, { door: 2, look: 'glass', h: 2.7, bay: 2.8 });
    v.awning(0.6, v.l - 0.6, 3.7, 3, 1.3, [[0.04, 0.045, 0.05]]);
    v.rows('small', 6, [4.7], 1.35, 1.9);
    cornice(v, 7.8);
    const s = low.s;
    s.pent(metal, 0.5, 17, 3.5, 2.95, 3.4, [0.05, 0.055, 0.06], { fascia: 0.3, posts: 5, thick: 0.06 });
    s.shopfront(0.8, 17, { door: 2, look: 'glass', h: 2.4, bay: 2.8 });
    s.rows('small', 10, [4.7], 1.35, 1.9);
    s.rows('small', 5, [1.3], 1.35, 1.6, { from: 18 });
    s.letters('THE GRILL', 8.7, 2.64, 3, [0.8, 0.77, 0.68], null, 3.42);
    for (let i = 0; i < 4; i++) parasol(g, -11 + i * 3.9, 38, [0.3, 0.02, 0.02], 0.01);
    g.units([[-3, -21, 4, 5], [0, -30, 3, 3], [0, -4, 2.5, 6], [0, 11, 2.5, 5]], 15.6, 1.3);
    g.units([[0, 34, 2.4, 2]], 8, 1.3);
  }
  {
    // small white corner building with green awnings and a flat canopy in front
    const g = placed(town, S.pizza, [[-6, -8], [-6, 5], [4, 10]]);
    const { w, s, n, e } = block(g, -6.2, 4.4, -9.6, 6.2, 4.1, { mat: stucco, color: PAINTED, cap: [0.02, 0.12, 0.06] });
    const green = [0.02, 0.12, 0.06];
    w.shopfront(6.5, 15.2, { door: 1, look: 'shop2', frame: WHITE, h: 2.1, bay: 2.9 });
    w.awning(6, 15.6, 3.4, 2.6, 1.3, [green]);
    w.rows('small', 2, [1.3], 1.2, 1.3, { to: 5.8 });
    s.shopfront(0.8, 9.8, { door: 1, look: 'shop2', frame: WHITE, h: 2.1, bay: 3 });
    g.box(metal, -5.6, 4, 2.75, 3, 6.2, 11.2, [0.65, 0.18, 0.09], true);
    for (const u of [-5.3, 3.7]) g.box(metal, u - 0.06, u + 0.06, -0.5, 2.75, 10.9, 11.02, WHITE, true);
    s.letters('PASTA', 5.3, 3.2, 3, WHITE, green, 0.1);
    w.letters('SANDWICHES', 10.8, 3.5, 3.4, WHITE, green, 0.1);
    n.rows('small', 3, [1.4], 1.2, 1.2);
    e.rows('small', 4, [1.4], 1.2, 1.2);
    for (const u of [-3.4, 0.8]) parasol(g, u, 8.6, green, 0.01);
  }
  {
    // corner pub: two storeys of dark brick with an iron balcony round the corner
    const g = placed(town, S.cafe, [[-6.6, -12], [-6.6, 0], [-6.6, 12], [5, -12.6]]);
    const { w, n, s } = block(g, -6.5, 5.6, -12.5, 9.8, 7.1, { color: [0.42, 0.3, 0.28], cap: BLACK });
    const back = block(g, -6.4, 2, 9.8, 14, 5.5, { color: [0.42, 0.3, 0.28] });
    for (const q of [w, n]) {
      q.shopfront(0.6, q.l - 0.6, { door: 2, h: 2.4, bay: 2.8 });
      q.rows('dark', Math.round(q.l / 3), [4.2], 1.7, 1.9, { out: 0.06 });
      q.box(metal, -1.4, q.l + (q === w ? 0 : 1.4), 3.35, 3.55, 0, 1.4, BLACK, true);
      for (const h of [0.5, 1]) q.box(metal, 0, q.l, 3.55 + h, 3.6 + h, 1.34, 1.39, BLACK);
      for (let m = 0; m < q.l; m += 0.3) q.box(metal, m - 0.012, m + 0.012, 3.55, 4.55, 1.35, 1.38, BLACK);
      for (let m = 0.1; m < q.l; m += 3.6) q.box(metal, m - 0.05, m + 0.05, -0.5, 3.35, 1.28, 1.38, BLACK, true);
      q.letters('BURGERS', q.l / 2, 6.25, 3.2, [0.75, 0.72, 0.64], null, 0.08);
    }
    s.rows('small', 2, [1.4], 1.3, 1.5, { from: 9 });
    back.w.rows('dark', 1, [1.2, 3.6], 1.6, 1.5);
    for (let i = 0; i < 4; i++) parasol(g, -8.8, 7 - i * 3, BLACK, 1.1);
    g.units([[0, -6.5, 2, 2], [1.5, 5, 3, 3]], 7.3, 1);
  }
  {
    // old workshop with a barrel roof: grey stepped front, red windows
    const g = placed(town, S.vault, [[-6, -12], [0, -13], [7, -12]]);
    const grey = [0.24, 0.235, 0.24];
    const arc = (u) => 4.3 + 1.85 * (1 - ((u - 0.3) / 7) ** 2);
    for (let i = 0; i < 6; i++) {
      const [a, b] = [-6.7 + i * (14 / 6), -6.7 + (i + 1) * (14 / 6)];
      g.sheet(metal, [[a, arc(a), 13], [b, arc(b), 13], [b, arc(b), -11.4], [a, arc(a), -11.4]], [0.3, 0.29, 0.28]);
      g.sheet(stucco, [[a, -1, 13], [b, -1, 13], [b, arc(b), 13], [a, arc(a), 13]], grey);
      g.solid(a, b, -1, (arc(a) + arc(b)) / 2, -11.4, 13);
    }
    for (const u of [-6.7, 7.3]) g.sheet(stucco, [[u, -1, 13], [u, -1, -11.4], [u, 4.3, -11.4], [u, 4.3, 13]], grey);
    const n = g.wall([7.5, -12], [-6.9, -12]);
    for (const [a, b, h] of [[0, 14.4, 5.2], [2.2, 12.2, 6.2], [4.6, 9.8, 6.8]]) n.box(brick, a, b, -1, h, -0.6, 0, [0.35, 0.42, 0.5], true);
    n.box(trim, 4.4, 10, 6.8, 6.95, -0.7, 0.08, DARK);
    for (const [m, w] of [[2.7, 3.4], [11.7, 3.4]]) {
      n.pic('pair', m, 0.8, w, 2.6, 0.05);
      for (const [y, h] of [[0.65, 0.15], [2.1, 0.08], [3.4, 0.15]]) n.box(trim, m - w / 2 - 0.1, m + w / 2 + 0.1, y, y + h, 0, 0.12, [0.33, 0.015, 0.015]);
      for (const q of [-1, -0.33, 0.33, 1]) n.box(trim, m + q * (w / 2) - 0.05, m + q * (w / 2) + 0.05, 0.7, 3.5, 0, 0.12, [0.33, 0.015, 0.015]);
    }
    n.pic('leaves', 7.2, 0.05, 2.6, 2.7, 0.05);
    n.box(metal, 5.2, 9.2, 2.95, 3.2, 0, 1.4, [0.33, 0.015, 0.015], true);
    n.letters('THE GRILL', 7.2, 3.3, 3.6, [0.4, 0.02, 0.02], null, 0.1);
    for (const m of [2.4, 12]) planter(n, m, 0.5, 3, [0.25, 0.12, 0.08]);
  }

  // ---------- between the old shopping block and First, west side ----------
  {
    // white-painted double shop with a little roof of blue tiles between its end walls
    const g = placed(town, S.blue, [[9, -5], [9, 0], [9, 6]]);
    const { e, s } = block(g, -10, 8.4, -5.8, 6.4, 3.6, { mat: stucco, color: PAINTED, back: 3.2 });
    const blue = [0.016, 0.045, 0.14];
    for (const m of [0.35, e.l - 0.35]) e.box(stucco, m - 0.35, m + 0.35, -0.8, 5.4, -0.6, 0.35, PAINTED, true);
    e.box(stucco, 0.6, e.l - 0.6, 3.2, 4.9, -0.3, 0, PAINTED);
    e.pent(shingle, 0.7, e.l - 0.7, 5.05, 3.9, 0.95, blue, { fascia: 0.12, edge: WHITE });
    for (let m = 1; m < e.l - 0.6; m += 0.85) e.box(trim, m - 0.06, m + 0.06, 3.5, 3.78, 0, 0.8, WHITE);
    e.shopfront(0.9, 5.8, { door: 1, look: 'glass', h: 2.4, bay: 1.7 });
    e.shopfront(6.4, e.l - 0.9, { door: 0, look: 'glass', h: 2.4, bay: 1.7 });
    e.letters('OFFICE', 3.3, 2.95, 2.4, WHITE, [0.03, 0.05, 0.09], 0.12);
    e.letters('COINS', 8.8, 2.95, 2.4, WHITE, [0.03, 0.05, 0.09], 0.12);
    e.box(brick, 4.2, 7.4, -0.5, 0.55, 1.7, 2.7, [0.8, 0.62, 0.55], true);
    for (let i = 0; i < 5; i++) e.box(trim, 4.5 + i * 0.6, 4.95 + i * 0.6, 0.55, 1.0, 1.9, 2.5, [0.06, 0.13, 0.03]);
    s.rows('small', 4, [1.1], 1.2, 1.3);
  }
  // timber houses that hold offices now
  const porch = (g, w, m0, m1, deep, y, roofLow, roofTop, roof, { posts = 4, color = WHITE } = {}) => {
    w.box(stone, m0, m1, -1, y, 0, deep, [0.4, 0.385, 0.36], true);
    w.pent(shingle, m0 - 0.2, m1 + 0.2, roofTop, roofLow, deep + 0.25, roof, { fascia: 0.28, edge: WHITE });
    for (let i = 0; i < posts; i++) {
      const [u, v] = w.at(m0 + 0.25 + ((m1 - m0 - 0.5) * i) / (posts - 1), deep - 0.25);
      g.post(trim, u, v, y, roofLow - 0.28, 0.13, color);
    }
    const mid = (m0 + m1) / 2;
    for (const [a, b] of [[m0 + 0.2, mid - 0.9], [mid + 0.9, m1 - 0.2]]) {
      for (const h of [0.15, 0.8]) w.box(trim, a, b, y + h, y + h + 0.06, deep - 0.28, deep - 0.22, WHITE);
      for (let q = a; q < b; q += 0.2) w.box(trim, q - 0.02, q + 0.02, y + 0.2, y + 0.8, deep - 0.27, deep - 0.23, WHITE);
    }
    for (let i = 0; i < 3; i++) w.box(stone, mid - 0.9, mid + 0.9, -1, y - 0.18 * (i + 1), deep + i * 0.3, deep + (i + 1) * 0.3, [0.4, 0.385, 0.36]);
  };
  {
    // white house, gable to the street, dark red trim and grey-green shutters
    const g = placed(town, S.frame, [[7, -3], [7, 6]]);
    const { e, s, n } = house(g, ALONG, -5, 6, -3.9, 5.2, 5.8, 8.4, siding, [0.66, 0.65, 0.61], GREY);
    const dark = [0.13, 0.015, 0.015];
    e.rakes(5.6, 8.55, dark, { from: -0.5, to: e.l + 0.5, out: 0.36, thick: 0.28 });
    e.window('shutters', 2.4, 1.1, 1.9, 1.8);
    e.pic('panel', 5.4, 0.35, 1.1, 2.3);
    e.awning(4.6, 6.2, 3.15, 2.7, 0.9, [dark]);
    e.rows('shutters', 2, [3.9], 1.8, 1.6);
    e.pic('small', e.l / 2, 6.3, 0.9, 1.1);
    s.rows('shutters', 3, [1.1, 3.8], 1.8, 1.6);
    n.rows('shutters', 3, [1.1, 3.8], 1.8, 1.6);
    house(g, ALONG, -8, -5, -2.5, 4.5, 3, 3.7, siding, [0.66, 0.65, 0.61], GREY);
    e.box(stone, 5, 5.9, -0.8, 0.3, 0, 1.6, STONE, true);
    // garden wall of rough stone
    for (const [a, b] of [[-0.5, 4.6], [6.4, 9.6]]) e.box(stone, a, b, -1, 0.15, 3.4, 3.8, [0.5, 0.45, 0.36], true);
  }
  {
    // cream house: the big roof slopes to the street over a porch, one wide dormer
    const g = placed(town, S.cream, [[7.6, -4], [7.6, 6]]);
    const cream = [0.62, 0.55, 0.38];
    const { s, n, e, w } = house(g, ACROSS, -6, 5, -4, 5.6, 5.9, 8.8, siding, cream, [0.1, 0.09, 0.085], -0.1);
    porch(g, e, 0, e.l, 2.4, 0.5, 3.4, 5.9, [0.1, 0.09, 0.085], { posts: 4, color: cream });
    e.gablet(e.l / 2, 2.2, 5.2, 6.9, 7.7, 0.4, 4.5, siding, cream, [0.1, 0.09, 0.085]);
    for (const q of [-1.35, 0, 1.35]) e.pic('small', e.l / 2 + q, 5.65, 1.1, 1.1, 0.45);
    e.rows('sash', 2, [1.1], 1.3, 1.7, { from: 0, to: 4.4 });
    e.pic('panel', 5.6, 0.5, 1.1, 2.2);
    e.window('sash', 8, 1.1, 1.3, 1.7);
    for (const q of [s, n]) q.rows('sash', 3, [1.1, 3.9], 1.1, 1.5);
    w.rows('sash', 3, [1.1, 3.9], 1.1, 1.5);
  }
  {
    // blue-grey shingled house, gable to the street, porch with a roof of its own
    const g = placed(town, S.shingle, [[11, -4], [11, 6]]);
    const blue = [0.17, 0.22, 0.27];
    const { e, s, n, w } = house(g, ALONG, -3, 9, -3.4, 5.4, 6.1, 9.6, siding, blue, [0.09, 0.09, 0.095]);
    house(g, ALONG, -6, -3, -3, 5, 3.4, 4.2, siding, blue, [0.09, 0.09, 0.095]);
    e.rakes(5.9, 9.75, WHITE, { from: -0.5, to: e.l + 0.5, out: 0.36, thick: 0.28 });
    porch(g, e, 0, e.l, 2.1, 0.6, 3.1, 3.9, [0.09, 0.09, 0.095]);
    e.rows('sash', 2, [4.2], 1.2, 1.7);
    e.pic('small', e.l / 2, 7, 1, 1.2);
    e.window('sash', 2, 1.2, 1.6, 1.6);
    e.pic('panel', 5.6, 0.6, 1.05, 2.2);
    for (const q of [s, n]) q.rows('sash', 4, [1.2, 4.2], 1.1, 1.6);
    w.rows('sash', 2, [4.6], 1.1, 1.3);
  }

  // ---------- First, north side, from east to west ----------
  {
    // former lodge: three storeys of red-brown brick with stone trim, shops on two streets
    const g = placed(town, S.lodge, [[11, -18], [11, 0], [11, 21], [-10, 22.5], [0, 22.5]]);
    const { e, s, n, w } = block(g, -10.5, 10.5, -19, 22, 10.1, { rim: 0.7, color: [0.95, 0.68, 0.58], cap: CREAM });
    for (const q of [e, s]) {
      q.box(stone, 0, q.l, 3.65, 4.05, 0, 0.3, STONE);
      cornice(q, 10, CREAM, 0.5, 0.5);
      q.box(trim, 0, q.l, 9.2, 9.35, 0, 0.12, CREAM);
      const k = Math.round(q.l / 5);
      for (let i = 0; i < k; i++) {
        const m = (q.l * (i + 0.5)) / k;
        q.window('sash', m - 1.1, 4.6, 1.2, 2.0);
        q.window('sash', m + 1.1, 4.6, 1.2, 2.0);
        q.window('sash', m - 1.1, 7.2, 1.2, 1.7);
        q.window('sash', m + 1.1, 7.2, 1.2, 1.7);
        q.box(stone, m - 0.2, m + 0.2, 8.95, 9.2, 0, 0.14, STONE);
      }
      for (let i = 0; i <= k; i++) {
        const m = Math.min(q.l - 0.35, Math.max(0.35, (q.l * i) / k));
        q.box(brick, m - 0.35, m + 0.35, -1, 9.9, 0, 0.16, [0.95, 0.68, 0.58]);
        q.box(stone, m - 0.42, m + 0.42, -1, 0.5, 0, 0.22, STONE);
      }
    }
    for (let i = 0; i < 8; i++) {
      const m = (e.l * (i + 0.5)) / 8;
      e.shopfront(m - 2.1, m + 2.1, { door: i % 2, look: i % 3 ? 'shop2' : 'shop', h: 2.4, bay: 2.1, frame: i % 3 ? WHITE : DARK });
      if (i === 5) e.letters('CHOCOLATE', m, 2.98, 2.4, [0.85, 0.8, 0.7], [0.05, 0.02, 0.06], 0.2);
      if (i === 2) e.letters('BOUTIQUE', m, 2.98, 2.4, [0.85, 0.8, 0.7], [0.03, 0.04, 0.05], 0.2);
      if (i === 7) e.letters('VINTAGE', m, 2.98, 2.4, [0.85, 0.8, 0.7], [0.03, 0.04, 0.05], 0.2);
    }
    for (const m of [2.6, 18.2]) s.shopfront(m - 1.9, m + 1.9, { door: -1, h: 2.4, bay: 1.9, frame: DARK });
    // stone doorway on the side street
    s.box(stone, 8.6, 12.4, -1, 3.6, 0, 0.35, STONE);
    s.pic('pair', 10.5, 0.05, 2.1, 2.7, 0.4);
    n.rows('sash', 5, [1.2, 4.6, 7.2], 1.2, 1.7);
    w.rows('sash', 9, [1.2, 4.6, 7.2], 1.2, 1.7);
    g.units([[0, -8, 2.4, 2.4], [-3, 8, 2, 2]], 10.2, 1.3);
  }
  {
    // corner house of three storeys: shops, brick flats with iron balconies
    const g = placed(town, S.corner, [[-22, -8], [-22, 10], [0, 11], [22, 11]]);
    const { w, s, n, e } = block(g, -21.6, 22.4, -8.8, 10.2, 10.3, { rim: 0.6, color: [1.0, 0.68, 0.58], cap: STONE });
    g.box(brick, -11.4, -5, 10, 14.6, -1.2, 3.8, [1.0, 0.68, 0.58], true);
    for (const q of [w, s]) {
      q.box(stone, 0, q.l, 3.75, 4.1, 0, 0.25, STONE);
      q.box(stone, 0, q.l, 9.9, 10.15, 0, 0.2, STONE);
      const k = Math.round(q.l / 5.4);
      for (let i = 0; i < k; i++) {
        const [m, half] = [(q.l * (i + 0.5)) / k, q.l / k / 2 - 0.45];
        q.shopfront(m - half, m + half, { door: i % 3 === 1 ? 0 : -1, look: 'glass', h: 2.7, bay: half });
        if (i % 2 === 0) q.hood(m - half, m + half, 3, 0.75, 1.1, [0.07, 0.08, 0.1]);
        for (const y of [4.7, 7.4]) {
          q.pic('modern', m, y, 2.6, 2.1, 0.05);
          if (i % 2) {
            q.box(metal, m - 1.7, m + 1.7, y - 0.1, y, 0, 1.2, DARK, true);
            for (const h of [0.5, 0.95]) q.box(metal, m - 1.7, m + 1.7, y + h, y + h + 0.05, 1.14, 1.19, BLACK);
            for (let z = -1.7; z <= 1.7; z += 0.24) q.box(metal, m + z - 0.012, m + z + 0.012, y, y + 0.95, 1.15, 1.18, BLACK);
          } else q.box(stone, m - 1.5, m + 1.5, y - 0.18, y, 0, 0.14, STONE);
        }
      }
    }
    w.letters('OFFICE', w.l - 3, 3.15, 2.2, [0.85, 0.82, 0.72], null, 1.16);
    for (const q of [n, e]) q.rows('modern', Math.round(q.l / 4.4), [1.3, 4.6, 7.4], 1.9, 1.9, { sill: false });
  }
  {
    // tall white house with a wide dormer; a low shop on a brick base before it
    const g = placed(town, S.tall, [[-5, 14], [0, 15], [7, 14]]);
    const white = [0.64, 0.63, 0.59];
    const main = house(g, ALONG, -5, 7.6, -0.6, 9, 6.2, 9.4, siding, white, GREY, -0.2);
    house(g, ACROSS, -3, 5.4, -10.6, -0.6, 6.1, 7.4, siding, white, GREY);
    const shop = block(g, -5, 7.4, 9, 14.6, 3.7, { mat: siding, color: white });
    shop.s.box(brick, 0, shop.s.l, -1, 0.7, 0, 0.1, RED);
    shop.s.shopfront(0.5, shop.s.l - 0.5, { door: 2, look: 'glass', y: 0.8, h: 2, bay: 2.3, frame: WHITE });
    cornice(shop.s, 3.6, WHITE, 0.25, 0.25);
    main.s.rows('shutters', 3, [4.3], 1.9, 1.6);
    main.s.gablet(main.s.l / 2, 3, 6, 8.1, 8.5, -1.2, 3, siding, white, GREY);
    for (const q of [-2, 0, 2]) main.s.pic('small', main.s.l / 2 + q, 6.7, 1.3, 1.15, -1.14);
    for (const q of [main.e, main.w]) q.rows('shutters', 2, [1.1, 4.2], 1.8, 1.6);
    g.box(brick, 6.6, 7.4, 6, 10.6, 3, 4.2, [0.9, 0.7, 0.62], true);
  }
  {
    // red brick double shop: stepped front with stone insets, shingle roof over the windows
    const g = placed(town, S.studio, [[-6, 9], [0, 10], [8, 10]]);
    const { s, e, w } = block(g, -6, 8.4, -10, 8.2, 4.1, { color: [1.15, 0.72, 0.6], back: 3.9, rim: 0.2 });
    const m = s.l / 2;
    s.box(brick, 0, s.l, 3.9, 4.6, -0.4, 0, [1.15, 0.72, 0.6]);
    s.box(brick, m - 3.4, m + 3.4, 4.6, 5.1, -0.4, 0, [1.15, 0.72, 0.6]);
    s.box(stone, -0.05, s.l + 0.05, 4.6, 4.7, -0.45, 0.06, STONE);
    s.box(stone, m - 3.5, m + 3.5, 5.1, 5.22, -0.45, 0.06, STONE);
    for (const q of [1, m - 2.6, m + 2.6, s.l - 1]) s.box(stone, q - 0.22, q + 0.22, 4.05, 4.45, 0, 0.05, STONE);
    s.pent(shingle, 0.1, s.l - 0.1, 4.0, 2.85, 1.35, [0.15, 0.065, 0.035], { fascia: 0.18, edge: [0.2, 0.1, 0.05] });
    s.box(trim, 0.3, s.l - 0.3, -0.3, 2.7, 0, 0.02, [0.55, 0.53, 0.47]);
    const frame = [0.22, 0.29, 0.34];
    s.shopfront(0.5, 6.7, { door: 2, look: 'glass', y: 0.55, h: 2.05, bay: 2.05, frame });
    s.shopfront(7.6, s.l - 0.5, { door: 0, look: 'glass', y: 0.55, h: 2.05, bay: 2.1, frame });
    s.letters('YOGA', m + 2, 4.72 - 1.35, 2.2, [0.85, 0.82, 0.74], null, 0.8);
    for (const q of [3.4, 11]) {
      s.box(wood, q - 0.9, q + 0.9, 0.38, 0.45, 0.5, 0.95, [0.6, 0.45, 0.3]);
      for (const x of [-0.7, 0.7]) s.box(metal, q + x - 0.04, q + x + 0.04, -0.2, 0.38, 0.55, 0.9, BLACK);
      planter(s, q + 1.9, 0.5, 0.9, STONE);
    }
    for (const q of [e, w]) q.rows('small', 4, [1.5], 1.3, 1.2);
  }
  {
    // bank of the sixties: a white box, tall glass between slender white fins, low granite entrance
    const g = placed(town, S.till, [[-9, 20], [0, 21.5], [10, 18.5]]);
    const white = [0.68, 0.67, 0.64];
    const { s, e, w, n } = block(g, -9, 10.6, -9.6, 18, 5.6, { mat: stucco, color: white, rim: 0.3, cap: WHITE, deck: [0.5, 0.49, 0.46] });
    for (let i = 0; i < 6; i++) s.pic('dark', 1.7 + i * 3.24, 0.1, 3.1, 4.8, 0.05);
    for (let i = 0; i <= 12; i++) s.box(trim, 0.08 + i * 1.62, 0.24 + i * 1.62, -0.5, 5.2, 0.05, 0.4, WHITE);
    s.box(trim, 0, s.l, 5.1, 5.9, 0, 0.5, white);
    const low = block(g, -9.2, 3.4, 18, 21.2, 2.95, { mat: stone, color: [0.035, 0.035, 0.04], rim: 0.15, cap: BLACK });
    low.s.pic('pair', 9.5, 0.05, 2.4, 2.4, 0.05);
    low.s.letters('BANK', 3.8, 1.55, 3, [0.8, 0.79, 0.74], null, 0.08);
    for (const q of [e, w]) q.rows('dark', 4, [0.8], 1.5, 3.8, { sill: false });
    n.pic('glass', 6, 0.8, 5, 1.8);
    // drive-through at the back
    g.box(metal, -9.6, -2.4, 3.6, 4.15, -23.4, -9.6, [0.6, 0.59, 0.56], true);
    for (const v of [-22.4, -16.4, -11]) for (const u of [-9, -3]) g.box(brick, u - 0.3, u + 0.3, -1, 3.6, v - 0.3, v + 0.3, [0.9, 0.7, 0.62], true);
    g.box(stone, -6.6, -5.4, -0.6, 0.2, -21, -12, STONE, true);
    g.post(trim, 8.4, 21.6, -1, 9, 0.08, [0.6, 0.6, 0.6], 8);
  }
  {
    // brown-roofed flats end-on to the street
    const g = placed(town, S.flats, [[-5, 20], [5, 20], [-5, 0]], -0.1);
    const { s, e, w, n } = house(g, ACROSS, -4.6, 4.6, -19.6, 19.6, 5.2, 7.7, brick, [1.05, 0.72, 0.6], [0.17, 0.11, 0.075]);
    for (const q of [e, w]) q.rows('small', 12, [1.1, 3.6], 1.4, 1.3);
    for (const q of [n, s]) q.rows('small', 2, [1.1, 3.6], 1.5, 1.3);
    for (const m of [6.5, 19.6, 32.6]) {
      w.pic('panel', m, 0.1, 1, 2.1, 0.06);
      w.box(trim, m - 0.9, m + 0.9, 2.45, 2.6, 0, 1.1, WHITE, true);
    }
  }
  {
    // new three-storey block: tan brick, dark metal link in the middle over a court
    const g = placed(town, S.new, [[-36, 13], [-20, 14], [-7, 13], [9, 13], [22, 14], [37, 13]], -0.35);
    const tan = BUFF.map((q) => q * 0.82);
    const slate = [0.05, 0.053, 0.06];
    const east = block(g, 8.6, 37.2, -13.4, 12.2, 12, { rim: 0.75, color: tan, cap: [0.3, 0.27, 0.2], deck: [0.45, 0.44, 0.42] });
    const west = block(g, -36.8, -5.2, -13.4, 12.2, 12, { rim: 0.75, color: tan, cap: [0.3, 0.27, 0.2], deck: [0.45, 0.44, 0.42] });
    g.flat(-5.2, 8.6, -11.8, 5.4, 11.9, 11.9, 0.3, metal, slate, DARK);
    const link = g.sides(-5.2, 8.6, -11.8, 5.4);
    for (const q of [link.s, link.n]) {
      for (let i = 0; i < 4; i++) for (const y of [4.8, 8.4]) q.pic('dark', 1.8 + i * 3.4, y, 2.5, 2.5, 0.05);
      for (let i = 0; i <= 4; i++) q.box(brick, Math.min(q.l - 0.5, i * 3.4), Math.min(q.l, 0.5 + i * 3.4), -1, 3.9, 0, 0.25, tan, true);
      q.shopfront(0.6, q.l - 0.6, { door: 1, look: 'glass', y: 0.1, h: 3.2, bay: 3.2 });
      q.box(metal, 0, q.l, 3.8, 4.2, 0, 0.6, DARK);
    }
    const facade = (q, shops) => {
      const k = Math.round(q.l / 5.3);
      const bay = q.l / k;
      for (let i = 0; i < k; i++) {
        const m = bay * (i + 0.5);
        const slot = k > 4 && i === Math.floor(k / 2); // dark recess with balconies
        if (slot) q.box(metal, m - bay / 2 + 0.3, m + bay / 2 - 0.3, 4.1, 12.6, 0, 0.06, slate);
        if (shops) q.shopfront(m - bay / 2 + 0.55, m + bay / 2 - 0.55, { door: i % 3 === 1 ? 0 : -1, look: 'glass', y: 0.45, h: 2.9, bay: (bay - 1.1) / 2 });
        else q.pic('pair', m, 0.8, 2.6, 2, 0.05);
        for (const y of [4.8, 8.4]) {
          q.pic('pair', m - 1.05, y, 1.7, 2.4, 0.1);
          q.pic('pair', m + 1.05, y, 1.7, 2.4, 0.1);
          q.box(stone, m - 2, m + 2, y - 0.2, y, 0, 0.12, [0.45, 0.4, 0.3]);
          if (!slot) continue;
          q.box(metal, m - 2, m + 2, y - 0.25, y - 0.1, 0, 1.3, DARK, true);
          for (const h of [0.4, 0.85]) q.box(metal, m - 2, m + 2, y + h, y + h + 0.05, 1.24, 1.29, BLACK);
          for (let z = -2; z <= 2; z += 0.2) q.box(metal, m + z - 0.012, m + z + 0.012, y - 0.1, y + 0.85, 1.25, 1.28, BLACK);
        }
      }
      q.box(brick, 0, q.l, 3.85, 4.15, 0, 0.14, tan);
      // brick teeth under the parapet
      for (let m = 0.3; m < q.l; m += 0.6) q.box(brick, m - 0.14, m + 0.14, 11.55, 12, 0, 0.16, tan);
      q.box(brick, 0, q.l, 12, 12.2, 0, 0.18, tan);
    };
    for (const b of [east, west]) facade(b.s, true);
    for (const q of [east.e, west.w]) facade(q, true);
    facade(east.n, false);
    facade(west.n, false);
    for (const q of [east.w, west.e]) q.rows('pair', 1, [0.6, 4.8, 8.4], 2, 2.4, { sill: false, from: q === east.w ? 19 : 0, to: q === east.w ? 25 : 6 });
    // dark glass corner with a canopy, low wall round the court
    g.box(metal, -37.1, -33.4, 3.5, 11.6, 9.3, 12.5, slate, true);
    for (const y of [4.7, 8.3]) g.wall([-37.1, 12.5], [-33.4, 12.5]).pic('dark', 1.85, y, 3.2, 2.7, 0.05);
    for (const y of [4.7, 8.3]) g.wall([-37.1, 9.3], [-37.1, 12.5]).pic('dark', 1.6, y, 2.8, 2.7, 0.05);
    g.box(metal, -38.2, -32.8, 3.4, 3.65, 9, 13.8, DARK, true);
    g.box(brick, -4.4, 1, -1, 0.9, 13.2, 13.6, tan, true);
    g.wall([-4.4, 13.6], [1, 13.6]).letters('OFFICE', 2.7, 0.2, 2.2, DARK, null, 0.02);
    for (const [u, v] of [[-3, 9.4], [1.6, 9.8], [6.4, 9.2]]) parasol(g, u, v, [0.09, 0.09, 0.1]);
    ['DENTIST', 'BRUNCH', 'BANK', 'SALON'].forEach((t, i) => (i < 2 ? west : east).s.letters(t, 8 + (i % 2) * 13.4, 3.42, 2.2, [0.1, 0.09, 0.08], null, 0.16));
    g.units([[-22, 0, 7, 5], [-28, -2, 3, 6], [24, 2, 8, 6], [17, 5, 4, 3]], 12.1, 2.7);
  }
  {
    // square house of yellow brick, round green awning over the door
    const g = placed(town, S.yellow, [[-6, 11], [0, 11], [6, 11]]);
    const yellow = BUFF.map((q) => q * 0.95);
    const { s, e, w, n } = block(g, -6.1, 6.1, -9.8, 10.2, 7.0, { color: yellow, back: 7.0, cap: CREAM });
    s.box(brick, 0, s.l, 3.5, 3.72, 0, 0.08, [1.1, 0.8, 0.7]);
    s.pic('leaf', s.l / 2, 0.1, 1.15, 2.3);
    s.hood(s.l / 2 - 1.1, s.l / 2 + 1.1, 2.5, 0.85, 1.2, [0.02, 0.11, 0.055]);
    for (const q of [-1.9, 1.9]) s.pic('oval', s.l / 2 + q, 1.2, 0.55, 1.05);
    for (const q of [2, s.l - 2]) for (const y of [1.0, 4.4]) s.window('sash', q, y, 1.5, 1.8);
    s.window('sash', s.l / 2, 4.4, 1.5, 1.8);
    for (const q of [e, w]) q.rows('sash', 5, [1.0, 4.4], 1.2, 1.7);
    n.rows('sash', 3, [1.0, 4.4], 1.2, 1.7);
    g.box(brick, -5.6, -4.7, 7, 8.9, -3, -1.6, yellow, true);
  }
  {
    // brick shops: a narrow one with a stepped front, a wide plain one with awnings
    const g = placed(town, S.pair, [[-11, 10.5], [0, 10.5], [11, 10.5]]);
    const a = block(g, -11.4, -6.3, -11.8, 9.6, 4.0, { color: [0.95, 0.68, 0.58], back: 3.8, cap: STONE });
    const b = block(g, -6.3, 11.2, -11.8, 9.7, 4.6, { color: [1.05, 0.74, 0.62], back: 4.5, cap: STONE });
    a.s.shopfront(0.7, 4.4, { door: 1, look: 'glass', h: 2.5, bay: 1.85 });
    for (const m of [0.3, 4.8]) a.s.box(brick, m - 0.3, m + 0.3, -1, 4.6, 0, 0.18, [0.95, 0.68, 0.58]);
    for (const y of [3.05, 3.9]) a.s.box(stone, 0, a.s.l, y, y + 0.18, 0, 0.2, STONE);
    a.s.box(brick, 1.5, 3.6, 4.4, 4.95, -0.3, 0.02, [0.95, 0.68, 0.58]);
    a.s.box(stone, 1.4, 3.7, 4.95, 5.07, -0.35, 0.08, STONE);
    for (let i = 0; i < 3; i++) {
      const m = 0.8 + i * 5.7;
      b.s.shopfront(m, m + 4.6, { door: i === 1 ? 1 : -1, look: 'glass', h: 2.3, bay: 1.55, frame: i === 1 ? BLACK : WHITE });
      b.s.awning(m - 0.1, m + 4.7, 3.5, 2.8, 1.1, [BLACK]);
      planter(b.s, m + 2.3, 1.2, 1.8);
    }
    b.s.letters('JEWELLER', 8.7, 3.75, 3, [0.85, 0.82, 0.74], null, 0.06);
    b.e.rows('small', 5, [1.6], 1.3, 1.3);
    a.w.rows('small', 5, [1.6], 1.3, 1.3);
    g.units([[3, -3, 2, 2]], 4.6, 1.1);
  }
  {
    // four pale-yellow gabled houses in a row on a stone base, white porches under green metal
    const g = placed(town, S.town, [[-9, -20], [-9, 0], [-9, 20], [9, 0]]);
    const yellow = [0.66, 0.56, 0.3];
    const roof = [0.17, 0.165, 0.16];
    g.mass(ACROSS, -7.6, 7.6, -21, 20.6, 6.3, 8.8, siding, yellow, roof);
    for (const v of [-13.6, -3.6, 6.4, 16.4]) {
      g.mass(ALONG, -8.2, 8.2, v - 3.3, v + 3.3, 6.5, 9.6, siding, yellow, roof);
      for (const q of [g.wall([-8.2, v - 3.3], [-8.2, v + 3.3]), g.wall([8.2, v + 3.3], [8.2, v - 3.3])]) {
        q.box(stone, 0, q.l, -1, 1, 0, 0.12, [0.5, 0.46, 0.38]);
        for (const m of [1.6, 5]) q.window('sash', m, 4.4, 1.2, 1.7);
        q.pic('arch', q.l / 2, 7.1, 0.9, 1.5);
        q.window('sash', 1.7, 1.3, 1.4, 1.7);
        q.pic('panel', 5, 0.35, 1.05, 2.2, 0.14);
        q.box(stone, 0, q.l, -1, 0.35, 0, 1.6, [0.42, 0.4, 0.37], true);
        q.pent(metal, -0.1, q.l + 0.1, 4.0, 3.3, 1.8, [0.05, 0.14, 0.085], { fascia: 0.3, edge: WHITE, posts: 3, post: WHITE, thick: 0.1 });
      }
    }
    const s = g.wall([-7.6, 20.6], [7.6, 20.6]);
    s.box(stone, 0, s.l, -1, 1, 0, 0.12, [0.5, 0.46, 0.38]);
    s.rows('sash', 4, [1.3, 4.4], 1.2, 1.7);
  }
  {
    // the former food market, white-painted, behind its car park; a low double shop at the corner
    const g = placed(town, S.market, [[4, 12], [14, 13], [24, 13], [-6, -5]]);
    const white = [0.66, 0.65, 0.61];
    block(g, -8, 3.6, -17.4, -7.4, 3.9, { mat: stucco, color: white });
    const { s, e, w } = block(g, 3.6, 24.5, -17.4, 10, 4.1, { mat: stucco, color: white, cap: DARK, deck: [0.5, 0.49, 0.45] });
    s.shopfront(5.4, 20.4, { door: 2, look: 'glass', h: 2.4, bay: 2.5 });
    s.pent(metal, 4.6, s.l, 3.5, 3.1, 2.3, BLACK, { fascia: 0.35, posts: 4 });
    s.box(stucco, 0, 4.4, -1, 4.9, 0, 0.5, white, true);
    s.pic('pair', 2.2, 0.05, 2.2, 2.5, 0.55);
    s.awning(0.6, 3.8, 3.4, 2.7, 1.4, [BLACK]);
    s.letters('CLUB', 2.2, 3.75, 2.2, DARK, null, 0.52);
    s.letters('TILES', 13, 3.72, 3.4, DARK, null, 0.06);
    e.rows('dark', 6, [1.2], 1.8, 1.5, { sill: false });
    w.rows('dark', 3, [1.2], 1.8, 1.5, { sill: false, from: 10 });
    for (const u of [6, 11, 16, 21]) parasol(g, u, 13.6, [0.42, 0.02, 0.025]);
    for (const m of [5.6, 9.4, 13.6, 18, 20]) planter(s, m, 4.6, 1.6);
    g.units([[8, -6, 2, 2], [15, 0, 2, 2], [20, -2, 2.4, 2]], 4.1, 1.1);
    const c = placed(town, S.market, [[-18, 20], [-10, 20], [-18, 5]]);
    const q = block(c, -18.2, -9.8, 4.8, 19.8, 3.7, { mat: stucco, color: white, cap: BLACK });
    for (const f of [q.s, q.w, q.e]) {
      f.box(trim, 0, f.l, 2.95, 4.15, 0, 0.12, BLACK);
      f.box(brick, 0, f.l, -1, 0.55, 0, 0.08, DUSK);
    }
    q.s.shopfront(0.4, 8, { door: 1, look: 'glass', y: 0.6, h: 2.2, bay: 1.9 });
    q.w.shopfront(0.5, 9, { door: 1, look: 'glass', y: 0.6, h: 2.2, bay: 2.1 });
    q.e.rows('dark', 4, [1], 1.8, 1.6, { sill: false });
    q.s.letters('PLANTS', 4.2, 3.2, 2.6, WHITE, null, 0.14);
    q.w.letters('LIGHTING', 4.6, 3.2, 2.6, WHITE, null, 0.14);
  }

  {
    // three storeys of flats end-on to the road
    const g = placed(town, S.rooms, [[-8, -20], [5, 22], [5, 0]], -0.1);
    const all = block(g, -7.9, 4.9, -20.2, 21.6, 10.4, { color: [0.95, 0.68, 0.58], cap: CREAM });
    for (const [k, q] of Object.entries(all)) {
      q.rows('small', Math.round(q.l / 3.5), [1.2, 4.3, 7.4], 1.5, 1.5);
      q.box(trim, 0, q.l, 10.2, 10.45, 0, 0.12, CREAM);
      if (k !== 'e') continue;
      for (const m of [10.5, 31.4]) {
        q.box(brick, m - 1.4, m + 1.4, -1, 3.1, 0, 0.35, [0.95, 0.68, 0.58], true);
        q.pic('leaf', m, 0.1, 1.2, 2.4, 0.4);
        q.box(trim, m - 1.7, m + 1.7, 2.75, 2.95, 0, 1.4, WHITE, true);
      }
    }
  }

  // ---------- further west ----------
  {
    // breakfast place: low white-roofed rooms behind a terrace under a big red awning
    const g = placed(town, S.diner, [[-6, -12], [0, -12], [6, 0], [6, 12]]);
    const a = block(g, -6.2, 0.6, -5.6, 12.4, 3.7, { mat: siding, color: [0.12, 0.025, 0.02], cap: WHITE, deck: [0.6, 0.6, 0.58], back: 3.5 });
    const b = block(g, 0.6, 6.5, -4, 12.4, 3.5, { mat: siding, color: [0.12, 0.025, 0.02], cap: WHITE, deck: [0.6, 0.6, 0.58], back: 3.3 });
    a.n.box(trim, 0, a.n.l, -0.5, 3.6, 0, 0.08, BLACK);
    for (const m of [1.3, 3.2, 5.1]) a.n.pic('dark', m, 0.7, 1.6, 1.8, 0.12);
    b.e.rows('dark', 4, [1], 1.3, 1.3);
    a.w.rows('dark', 3, [1.2], 1.1, 1);
    const RUST = [0.17, 0.008, 0.018];
    g.sheet(town.cloth, [[-6.6, 2.75, -12.2], [1.9, 2.95, -12.2], [1.9, 4.25, -5.5], [-6.6, 4.1, -5.5]], RUST);
    g.sheet(town.cloth, [[-6.6, 2.75, -12.2], [-6.6, 4.1, -5.5], [-6.6, 2.75, -5.5]], RUST);
    g.sheet(town.cloth, [[1.9, 2.95, -12.2], [1.9, 4.25, -5.5], [1.9, 2.95, -5.5]], RUST);
    g.solid(-6.6, 1.9, 2.9, 3.5, -12.2, -5.6);
    for (let i = 0; i < 17; i++) g.sheet(town.cloth, [[-6.6 + i * 0.5, 2.76 + i * 0.012, -12.2], [-6.1 + i * 0.5, 2.77 + i * 0.012, -12.2], [-6.35 + i * 0.5, 2.42 + i * 0.012, -12.2]], RUST);
    for (const u of [-6.4, -3.7, -1, 1.7]) {
      g.box(metal, u - 0.05, u + 0.05, 0, 2.95, -12.1, -12, DARK, true);
      g.box(metal, u - 0.16, u + 0.16, -0.5, 0.95, -12.2, -11.9, [0.2, 0.21, 0.22], true);
    }
    const FENCE = [0.27, 0.12, 0.05];
    for (const [u0, u1, v0, v1] of [[-6.4, -2.6, -12.1, -12], [-1.2, 1.7, -12.1, -12], [-6.45, -6.35, -12, -5.6], [1.65, 1.75, -12, -5.6]]) g.box(wood, u0, u1, -0.5, 1, v0, v1, FENCE, true);
    for (const [u, v] of [[-5, -10], [-5, -7.6], [-0.4, -10], [-0.4, -7.6]]) {
      g.box(wood, u - 0.5, u + 0.5, 0.7, 0.76, v - 0.4, v + 0.4, [0.22, 0.1, 0.05]);
      g.box(metal, u - 0.05, u + 0.05, 0, 0.7, v - 0.05, v + 0.05, DARK);
      for (const q of [-0.75, 0.75]) g.box(trim, u + q - 0.2, u + q + 0.2, 0, 0.45, v - 0.2, v + 0.2, [0.3, 0.02, 0.02]);
    }
    // the small hipped porch beside it
    const mid = [4.3, 3.45, -6.6];
    const rim = [[2.2, 2.5, -9.2], [6.6, 2.5, -9.2], [6.6, 2.5, -4], [2.2, 2.5, -4]];
    rim.forEach((q, i) => g.sheet(shingle, [q, rim[(i + 1) % 4], mid], GREY));
    g.solid(2.2, 6.6, 2.5, 3, -9.2, -4);
    for (const [u, v] of [[2.4, -9], [6.4, -9]]) g.box(wood, u - 0.08, u + 0.08, -0.5, 2.5, v - 0.08, v + 0.08, FENCE, true);
    b.n.pic('leaf', 3.8, 0.05, 1, 2.1);
    b.n.pic('pair', 1.7, 0.9, 1.7, 1.4);
    // sign on a pole at the kerb
    g.post(metal, 5.6, -11.6, -0.5, 4.6, 0.09, DARK);
    g.box(trim, 4.5, 6.7, 3.3, 4.6, -11.68, -11.5, BLACK, true);
    for (const w of [g.wall([6.7, -11.68], [4.5, -11.68]), g.wall([4.5, -11.5], [6.7, -11.5])]) w.letters('DINER', 1.1, 3.72, 1.8, WHITE, null, 0.01);
    g.units([[-3, 8, 1.8, 1.8], [-4, 4, 1, 1], [3, 8.5, 1.8, 1.6], [4.5, 11, 1.4, 1.4]], 3.4, 1.1);
  }
  {
    // village hall: red brick under a plain gable, white porch with a pediment
    const g = placed(town, S.village, [[-6, -7], [-6, 8], [6, 8], [6, -7]]);
    const { n, s, e, w } = house(g, ACROSS, -6.1, 6.1, -7.4, 9.1, 4.1, 6.9, brick, RED, GREY);
    for (const q of [n, s]) {
      q.rakes(3.95, 6.95, WHITE, { from: -0.35, to: q.l + 0.35, out: 0.35, thick: 0.28 });
      q.rows('small', 3, [1.5], 1.1, 1.6);
    }
    e.rows('small', 5, [1.5], 1.1, 1.6);
    for (const q of [e, w]) q.box(trim, -0.3, q.l + 0.3, 3.75, 4, 0, 0.3, WHITE);
    for (const q of [n, s, e, w]) q.box(brick, 0, q.l, -1, 0.95, 0, 0.06, [0.85, 0.66, 0.62]);
    const M = 7.4; // middle of the porch along the west wall
    for (const m of [2.2, 12.4, 15]) w.window('small', m, 1.5, 1.1, 1.6);
    w.pic('small', M - 1.05, 1.2, 0.6, 2.0, 0.06);
    w.pic('small', M + 1.05, 1.2, 0.6, 2.0, 0.06);
    w.box(trim, M - 1.45, M + 1.45, 0.95, 3.35, 0, 0.05, WHITE);
    w.box(trim, M - 0.5, M + 0.5, 1, 3.15, 0, 0.1, [0.62, 0.62, 0.6]);
    w.box(brick, M - 2.5, M + 2.5, -1, 0.8, 0, 2.3, RED, true);
    w.box(stone, M - 2.6, M + 2.6, 0.8, 0.95, 0, 2.4, STONE, true);
    for (let i = 0; i < 5; i++) w.box(stone, M - 1.5, M + 1.5, -1, 0.78 - i * 0.18, 2.4 + i * 0.32, 2.72 + i * 0.32, STONE, true);
    for (const m of [M - 2.3, M + 2.3])
      for (const o of [0.2, 2.1]) w.box(trim, m - 0.14, m + 0.14, 0.95, 3.75, o - 0.14, o + 0.14, WHITE, o > 1);
    for (const m of [M - 1.5, M + 1.5]) {
      const at = (y, o) => [w.at(m, o)[0], y, w.at(m, o)[1]];
      g.strut(metal, at(1.85, 2.4), at(0.95, 4), 0.03, BLACK);
      for (const o of [2.4, 3.2, 4]) w.box(metal, m - 0.02, m + 0.02, -0.2, 1.85 - (o - 2.4) * 0.56, o - 0.02, o + 0.02, BLACK);
    }
    w.box(trim, M - 2.6, M + 2.6, 3.7, 4.2, 0, 2.35, WHITE, true);
    const T = (m, y, o) => [w.at(m, o)[0], y, w.at(m, o)[1]];
    g.sheet(siding, [T(M - 2.7, 4.2, 2.2), T(M + 2.7, 4.2, 2.2), T(M, 5.5, 2.2)], WHITE);
    w.pic('dark', M, 4.45, 0.8, 0.4, 2.24);
    w.rakes(4.2, 5.65, WHITE, { from: M - 2.9, to: M + 2.9, out: 2.5, thick: 0.25, back: -2.1 });
    for (const q of [-1, 1]) g.sheet(shingle, [T(M + q * 2.9, 4.2, 2.5), T(M, 5.66, 2.5), T(M, 5.66, -3), T(M + q * 2.9, 4.2, -3)], GREY);
    w.letters('TOWN HALL', M, 3.72, 1.7, [0.05, 0.12, 0.08], null, 2.36);
    // solar panels on both slopes
    const slope = (u) => 6.98 - (Math.abs(u) * 2.8) / 6.1;
    for (const [u0, u1, v0, v1] of [[-3.8, -0.5, -5.6, 6.2], [0.6, 5.6, -6, 0.4], [0.6, 5.6, 3.6, 8]])
      for (let v = v0; v < v1 - 0.5; v += 1.05) g.sheet(trim, [[u0, slope(u0) + 0.06, v], [u1, slope(u1) + 0.06, v], [u1, slope(u1) + 0.06, v + 1], [u0, slope(u0) + 0.06, v + 1]], [0.012, 0.02, 0.05]);
  }

  // ---------- First, south side ----------
  {
    const g = placed(town, S.south, [[-20, -6], [-8, -8.5], [2, -8.5], [6, -9], [20, -9]]);
    // charcoal office with an angular white canopy on thin posts
    const a = block(g, -20.6, -10, -5.6, 19.4, 3.8, { mat: brick, color: [0.2, 0.24, 0.28], cap: DARK });
    a.n.shopfront(0.6, a.n.l - 0.6, { door: 2, look: 'glass', y: 0.1, h: 2.6, bay: 1.9 });
    a.n.box(metal, -0.4, a.n.l + 0.4, 2.95, 3.25, 0, 2.6, WHITE, true);
    for (let i = 0; i < 4; i++) {
      const m = 0.3 + (i * (a.n.l - 0.6)) / 3;
      const [p, q] = [a.n.at(m - 1.2, 2.6), a.n.at(m + 1.2, 2.6)];
      g.sheet(trim, [[p[0], 3.25, p[1]], [q[0], 3.25, q[1]], [(p[0] + q[0]) / 2, 3.75, (p[1] + q[1]) / 2]], WHITE);
      a.n.box(metal, m - 0.04, m + 0.04, -0.6, 2.95, 2.4, 2.48, WHITE, true);
    }
    a.w.rows('dark', 6, [1], 1.7, 1.5, { sill: false });
    a.e.rows('dark', 6, [1], 1.7, 1.5, { sill: false });
    a.n.letters('OFFICE', 5.3, 3.32, 2, DARK, null, 2.2);
    // grey-blue front, metal mansard, striped awnings, brick gable to the side
    const b = house(g, ALONG, -8.8, 3.4, -7, 6, 4.4, 6.5, brick, [1.05, 0.72, 0.6], STEEL);
    b.n.box(stucco, 0, b.n.l, -1, 3.4, 0, 0.1, [0.2, 0.26, 0.31]);
    b.n.pent(metal, 0, b.n.l, 5.0, 3.3, 0.8, STEEL, { fascia: 0.2, edge: WHITE });
    for (const [m0, m1] of [[0.6, 5], [7, 11.6]]) {
      b.n.shopfront(m0, m1, { door: -1, look: 'glass', y: 0.7, h: 1.9, bay: 2.2, frame: WHITE });
      b.n.awning(m0 - 0.1, m1 + 0.1, 3.1, 2.4, 1.1, [BLACK, WHITE], { stripe: 0.35 });
    }
    b.n.pic('leaf', 6, 0.05, 1.1, 2.3, 0.14);
    b.n.letters('SALON', 6.1, 3.7, 2.2, WHITE, null, 0.72);
    b.s.rows('small', 4, [1.3], 1.3, 1.3);
    // long low office: bricks in many reds, a strip of windows under the roof, an old dry-stone wall in front
    const c = block(g, 5, 20.6, -8.8, 34, 3.5, { color: [1.0, 0.66, 0.54], cap: DARK, back: 3.4 });
    for (const q of [c.n, c.e, c.w]) {
      const k = Math.round(q.l / 3.1);
      for (let i = 0; i < k; i++) q.pic('glass', (q.l * (i + 0.5)) / k, 2.35, q.l / k - 0.15, 0.75, 0.06);
      q.box(trim, 0, q.l, 3.15, 3.55, 0, 0.45, [0.1, 0.07, 0.055]);
      for (let i = 0; i < k * 4; i++) q.box(brick, ((i * 37) % 97) / 97 * (q.l - 1.2), ((i * 37) % 97) / 97 * (q.l - 1.2) + 0.5, 0.2 + ((i * 7) % 20) / 10, 0.32 + ((i * 7) % 20) / 10, 0, 0.02, [[0.6, 0.4, 0.36], [1.5, 0.8, 0.5]][i % 2]);
    }
    c.n.shopfront(6, 10, { door: 0, look: 'glass', y: 0.1, h: 2.2, bay: 2 });
    c.n.box(stone, -0.6, 5.6, -1, 0.55, 2.4, 2.9, [0.42, 0.38, 0.3], true);
    c.n.box(stone, 10.4, c.n.l + 0.6, -1, 0.55, 2.4, 2.9, [0.42, 0.38, 0.3], true);
    g.units([[12, 4, 2, 2], [13, 18, 2.4, 2]], 3.5, 1.1);
  }
}

// colours of buildings that keep their shape from the scan, as they are known
// from old surveys and photographs: [x, z, reach, wall, colour, roof]
export const COLOURS = [
  [-522.6, -300.1, 3, 'stucco', [0.6, 0.5, 0.36], [0.33, 0.17, 0.08]], // cottage with a tiled roof
  [-12.3, -326.7, 3, 'siding', [0.55, 0.57, 0.58], [0.35, 0.42, 0.47]],
  [227.9, -34.7, 3, 'stucco', [0.5, 0.505, 0.51], null], // new flats behind the shops, pale cladding
  [230.1, -103.3, 3, 'stucco', [0.5, 0.505, 0.51], null],
  [-793, 358, 6, 'brick', BUFF.map((q) => q * 0.8), [0.12, 0.16, 0.13]],
  [203.5, 390.4, 2, 'siding', [0.142, 0.182, 0.225], [0.068, 0.073, 0.08]], // garage of the blue house
];
