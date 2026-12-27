// The school and the shopping street of the Ohio neighbourhood, modelled by
// hand. Outlines, eaves, ridges, chimneys and awnings are measured in the laser
// scan; the fronts are modelled freely after what stands there. Signs only say
// what kind of shop it is. Every site has its own axes: u to the right, v down
// the map, both in metres, heights above the ground at its foot.
import { canvas, lambert } from './campus.js';
import { groundAt } from './place.js';

const [FLAT, ALONG, ACROSS, RISE] = [0, 1, 2, 6]; // roofs, as in neighborhood.js; RISE climbs with u
const WHITE = [0.7, 0.69, 0.66];
const CREAM = [0.62, 0.56, 0.44];
const STONE = [0.8, 0.76, 0.67];
const RED = [1.05, 0.85, 0.8];
const BUFF = [4.1, 5.2, 3.7];
const NAVY = [0.012, 0.018, 0.075];
const BLACK = [0.018, 0.018, 0.02];
const DARK = [0.05, 0.05, 0.055];
const TAR = [0.16, 0.16, 0.165];
const PALE = [1.35, 1.35, 1.3];

const SCHOOL = [-10.2, 141.9, 0.0548];
const STREET = [277, 300, 0.063];
// what the scan alone had drawn there gives way: [site, u0, u1, v0, v1]
const CLEAR = [
  [SCHOOL, -44, 39, -8, 167],
  [STREET, -45, 3, -101.5, 71.5],
  [STREET, -27, 3, -157, -115],
  [STREET, -48, 1, -242, -189],
  [STREET, 21, 45, -111, -18],
];
const into = ([x, z, yaw], px, pz) => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return [(px - x) * c + (pz - z) * s, -(px - x) * s + (pz - z) * c];
};
export const replaced = (x, z) => CLEAR.some(([site, u0, u1, v0, v1]) => ((p) => p[0] > u0 && p[0] < u1 && p[1] > v0 && p[1] < v1)(into(site, x, z)));

// paved from the shops to the kerb
const PAVED = [[-2.6, 9, -103, 72], [0, 9, -158, -114], [15, 25, -88, -18], [15, 29, -112, -94]];
export const pavement = () =>
  PAVED.map(([u0, u1, v0, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].flatMap(([u, v]) => {
    const [x, z, yaw] = STREET;
    return [(x + u * Math.cos(yaw) - v * Math.sin(yaw)) * 10, (z + u * Math.sin(yaw) + v * Math.cos(yaw)) * 10];
  }));

// ---------- one picture for all windows, doors and signs ----------
const SIZE = [2048, 1024];
const CELL = {
  sash: [0, 0, 256, 512], arch: [256, 0, 256, 512], triple: [512, 0, 512, 512], // school windows
  shop: [1024, 0, 512, 256], shop2: [1024, 256, 512, 256], glass: [1536, 0, 512, 256], // shop windows
  leaves: [1536, 256, 384, 256], leaf: [1920, 256, 128, 256], // the cinema's doors, a shop door
  small: [0, 512, 256, 256], entry: [256, 512, 256, 256], // upper window, school door
  board: [512, 512, 512, 192], poster: [1024, 512, 128, 192], poster2: [1152, 512, 128, 192], modern: [1280, 512, 256, 256],
};
const SIGNS = ['PIZZA', 'BOOKS', 'CAFÉ', 'COFFEE', 'ICE CREAM', 'BAKERY', 'TOYS', 'FLOWERS', 'GRILL', 'BARBER', 'CANDLES', 'GIFTS', 'MUSIC', 'BICYCLES', 'NOODLES', 'WINE', 'CINEMA', 'MARKET', 'DELI', 'HARDWARE'];
SIGNS.forEach((s, i) => (CELL[s] = [(i % 8) * 256, 832 + Math.floor(i / 8) * 64, 256, 64]));

function pictures() {
  return canvas(...SIZE, (g) => {
    const box = (color, x, y, w, h) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    const pane = (x, y, w, h, warm = 0) => {
      const r = g.createLinearGradient(x, y, x + w * 0.5, y + h);
      r.addColorStop(0, warm ? '#6d6a5e' : '#8299a8');
      r.addColorStop(0.5, warm ? '#4a4338' : '#3b4b56');
      r.addColorStop(1, warm ? '#2a251f' : '#26313a');
      g.fillStyle = r;
      g.fillRect(x, y, w, h);
    };
    // glazing bars: n by m panes
    const bars = (x, y, w, h, n, m, t = 5, color = '#ebe9e2') => {
      for (let i = 1; i < n; i++) box(color, x + (w * i) / n - t / 2, y, t, h);
      for (let i = 1; i < m; i++) box(color, x, y + (h * i) / m - t / 2, w, t);
    };
    const sash = (x, y, w, h, n) => {
      box('#ebe9e2', x, y, w, h);
      pane(x + 14, y + 14, w - 28, h - 28);
      bars(x + 14, y + 14, w - 28, h - 28, n, 6);
      box('#ebe9e2', x + 8, y + h / 2 - 7, w - 16, 14);
      box('rgba(0,0,0,.35)', x + 14, y + 14, w - 28, 7);
    };
    sash(0, 0, 256, 512, 4);
    sash(512, 0, 512, 512, 8);
    for (const x of [512 + 122, 512 + 366]) box('#ebe9e2', x, 0, 24, 512);
    // round-headed window, clear above its arch
    g.save();
    g.beginPath();
    g.moveTo(256, 512);
    g.lineTo(256, 128);
    g.arc(384, 128, 128, Math.PI, 0);
    g.lineTo(512, 512);
    g.clip();
    sash(256, 0, 256, 512, 4);
    g.strokeStyle = '#ebe9e2';
    g.lineWidth = 28;
    g.beginPath();
    g.arc(384, 128, 128, Math.PI, 0);
    g.stroke();
    g.restore();
    // shop windows: light inside, goods on low stands
    [1024, 1024].forEach((x, k) => {
      const y = k * 256;
      const frame = k ? '#e6e3da' : '#1d1e20';
      box(frame, x, y, 512, 256);
      pane(x + 10, y + 10, 492, 46, 1);
      pane(x + 10, y + 64, 492, 182, 1);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = 'rgba(255,221,150,.55)';
        g.beginPath();
        g.arc(x + 40 + i * 54, y + 80 + (i % 3) * 7, 5, 0, 7);
        g.fill();
        box(['#8d6b45', '#a8483a', '#c5b48a', '#50685a', '#5a6f8d'][(i * 3 + k) % 5], x + 22 + i * 54, y + 190 - ((i * 37 + k * 20) % 44), 34, 56 + ((i * 37 + k * 20) % 44));
      }
      box('rgba(170,195,215,.16)', x + 10, y + 64, 492, 90);
      for (const o of [168, 338]) box(frame, x + o, y, 9, 256);
      box(frame, x, y + 54, 512, 10);
      box(frame, x, y + 238, 512, 18);
    });
    // plain glass front in dark frames
    box('#26282b', 1536, 0, 512, 256);
    for (let i = 0; i < 4; i++) for (const [y, h] of [[8, 66], [82, 166]]) pane(1536 + 8 + i * 126, y, 118, h);
    // red doors with long narrow lights
    box('#5e0f14', 1536, 256, 384, 256);
    for (let i = 0; i < 4; i++) {
      box('#a01a22', 1539 + i * 96, 259, 90, 253);
      for (const o of [22, 54]) pane(1536 + i * 96 + o, 280, 18, 200, 1);
      for (const y of [330, 390, 450]) box('#a01a22', 1536 + i * 96 + 18, y, 60, 5);
    }
    box('#25272a', 1920, 256, 128, 256);
    pane(1932, 268, 104, 40, 1);
    pane(1932, 318, 104, 176, 1);
    box('#b9b6ab', 2020, 400, 6, 44);
    // upper window of the shops
    box('#dedbd2', 0, 512, 256, 256);
    pane(16, 528, 224, 106);
    pane(16, 648, 224, 106);
    box('#dedbd2', 124, 512, 9, 256);
    // the school's door
    box('#ebe9e2', 256, 512, 256, 256);
    for (const x of [272, 390]) {
      box('#d9d6cd', x, 566, 106, 202);
      pane(x + 14, 580, 78, 120);
      bars(x + 14, 580, 78, 120, 2, 3, 4);
    }
    pane(272, 526, 224, 30);
    bars(272, 526, 224, 30, 6, 1, 4);
    // the cinema's letter board
    box('#17181a', 512, 512, 512, 192);
    box('#efeee6', 522, 522, 492, 172);
    for (let y = 565; y < 690; y += 43) box('#b9b8b0', 522, y, 492, 3);
    g.fillStyle = '#17181a';
    g.font = 'bold 34px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['NOW SHOWING', 'THE FLYING DRONE', '4.30   7.00   9.15', 'POPCORN FRESH TODAY'].forEach((s, i) => g.fillText(s, 768, 545 + i * 43, 470));
    [['#1d3f63', '#e7b04a'], ['#7b2a2a', '#e8dcc0']].forEach(([a, b], i) => {
      const x = 1024 + i * 128;
      box('#c09028', x, 512, 128, 192);
      box(a, x + 10, 522, 108, 172);
      g.fillStyle = b;
      g.beginPath();
      g.arc(x + 64, 590 + i * 20, 32, 0, 7);
      g.fill();
      box(b, x + 24, 660, 80, 8);
      box(b, x + 36, 674, 56, 6);
    });
    // window of the flats: two lights and a blind
    box('#e9e7e0', 1280, 512, 256, 256);
    for (const x of [1292, 1412]) pane(x, 524, 112, 232);
    box('#d5cfc0', 1412, 524, 112, 70);
    g.fillStyle = '#f0ede4';
    g.font = 'bold 44px Georgia, serif';
    for (const s of SIGNS) {
      const [x, y, w, h] = CELL[s];
      box('#1b1d22', x, y, w, h);
      g.fillStyle = '#f0ede4';
      g.fillText(s, x + w / 2, y + h / 2 + 3, w - 20);
    }
  });
}

// ---------- tools ----------
class Site {
  constructor(town, [x, z, yaw], base) {
    Object.assign(this, { town, x, z, yaw, base, c: Math.cos(yaw), s: Math.sin(yaw) });
  }
  spot(u, v) {
    return [this.x + u * this.c - v * this.s, this.z + u * this.s + v * this.c];
  }
  p(u, y, v) {
    const [x, z] = this.spot(u, v);
    return [x, this.base + y, z];
  }
  // a box from u0 to u1, y0 to y1, v0 to v1
  box(mat, u0, u1, y0, y1, v0, v1, color, hard = false) {
    const [x, z] = this.spot((u0 + u1) / 2, (v0 + v1) / 2);
    this.town._block(mat, x, this.base + y0, z, Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0), color, -this.yaw, hard);
  }
  solid(u0, u1, y0, y1, v0, v1) {
    this.town.solidPoly([this.spot(u0, v0), this.spot(u1, v0), this.spot(u1, v1), this.spot(u0, v1)], [], this.base + y0, this.base + y1);
  }
  wing(kind, u0, u1, v0, v1, lo, hi, off = 0) {
    const [x, z] = this.spot((u0 + u1) / 2, (v0 + v1) / 2);
    return { kind, x, z, a: (u1 - u0) / 2, b: (v1 - v0) / 2, lo, hi, off, tone: -1, c: this.c, s: this.s };
  }
  // walls and a roof; steep ones as on the houses
  mass(kind, u0, u1, v0, v1, lo, hi, mat, color, roof, off) {
    const w = this.wing(kind, u0, u1, v0, v1, lo, hi, off);
    this.town._walls(w, this.base, this.base - 1.4, [-w.a, w.a, -w.b, w.b], mat, color, null);
    this.town._roof(w, this.base, roof);
    this.town._solidWing(w, [-w.a, w.a, -w.b, w.b], this.base, this.base - 1.4);
  }
  // a flat roof behind a low wall all round, falling from one end to the other
  flat(u0, u1, v0, v1, back, front, rim, mat, color, cap = [0.5, 0.48, 0.44]) {
    const { town } = this;
    const at = (u) => back + ((front - back) * (u - u0)) / (u1 - u0);
    const t = 0.25;
    const Q = (m, a, b, c, d, k) => town.shell.quad(m, this.p(...a), this.p(...b), this.p(...c), this.p(...d), k);
    const wall = (a, b) => {
      // a, b: left and right end as seen from outside
      const [n, m] = [[-(b[1] - a[1]), b[0] - a[0]], Math.hypot(b[0] - a[0], b[1] - a[1])];
      const [iu, iv] = [(-n[0] / m) * t, (-n[1] / m) * t];
      const [ha, hb] = [at(a[0]) + rim, at(b[0]) + rim];
      Q(mat, [a[0], -1.4, a[1]], [b[0], -1.4, b[1]], [b[0], hb, b[1]], [a[0], ha, a[1]], color);
      Q(mat, [b[0] + iu, hb - rim, b[1] + iv], [a[0] + iu, ha - rim, a[1] + iv], [a[0] + iu, ha, a[1] + iv], [b[0] + iu, hb, b[1] + iv], color);
      Q(town.trim, [a[0], ha, a[1]], [b[0], hb, b[1]], [b[0] + iu, hb, b[1] + iv], [a[0] + iu, ha, a[1] + iv], cap);
    };
    wall([u0, v1], [u1, v1]);
    wall([u1, v1], [u1, v0]);
    wall([u1, v0], [u0, v0]);
    wall([u0, v0], [u0, v1]);
    Q(town.stone, [u0, at(u0), v1], [u1, at(u1), v1], [u1, at(u1), v0], [u0, at(u0), v0], TAR);
    const w = this.wing(RISE, u0, u1, v0, v1, back + rim, front + rim);
    town._solidWing(w, [-w.a, w.a, -w.b, w.b], this.base, this.base - 1.4);
  }
  // machines on a flat roof
  units(list, y, h = 1.3) {
    for (const [u, v, w, l] of list) this.box(this.town.metal, u - w / 2, u + w / 2, y - 0.1, y + h, v - l / 2, v + l / 2, [0.42, 0.43, 0.43], true);
  }
  // a wall to hang things on: from a to b, left to right as seen from outside
  wall(a, b) {
    return new Wall(this, a, b);
  }
}

class Wall {
  constructor(site, a, b) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    Object.assign(this, { site, a, l, d, n: [-d[1], d[0]] });
  }
  at(m, out = 0) {
    return [this.a[0] + this.d[0] * m + this.n[0] * out, this.a[1] + this.d[1] * m + this.n[1] * out];
  }
  p(m, y, out) {
    const [u, v] = this.at(m, out);
    return this.site.p(u, y, v);
  }
  // m: middle, y: lower edge
  pic(name, m, y, w, h, out = 0.04, tint = [1, 1, 1]) {
    const [x, t, cw, ch] = CELL[name];
    const e = 1;
    const [u0, u1, v0, v1] = [(x + e) / SIZE[0], (x + cw - e) / SIZE[0], 1 - (t + ch - e) / SIZE[1], 1 - (t + e) / SIZE[1]];
    this.site.town.shell.quad(this.site.town.fronts, this.p(m - w / 2, y, out), this.p(m + w / 2, y, out), this.p(m + w / 2, y + h, out), this.p(m - w / 2, y + h, out), tint, [u0, v0, u1, v0, u1, v1, u0, v1]);
  }
  // a box on the wall, from out0 to out1 before it
  box(mat, m0, m1, y0, y1, out0, out1, color, hard = false) {
    const [p, q] = [this.at(m0, out0), this.at(m1, out1)];
    this.site.box(mat, Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[1], q[1]), Math.max(p[1], q[1]), color, hard);
  }
  // window with a stone sill
  window(name, m, y, w, h) {
    this.pic(name, m, y, w, h);
    this.box(this.site.town.trim, m - w / 2 - 0.1, m + w / 2 + 0.1, y - 0.16, y, 0, 0.12, CREAM);
  }
  // cloth awning; colours repeat along it in stripes
  awning(m0, m1, top, low, out, colors, { stripe = 0, posts = false, hang = 0.28 } = {}) {
    const { town } = this.site;
    const n = stripe ? Math.max(1, Math.round((m1 - m0) / stripe)) : 1;
    for (let i = 0; i < n; i++) {
      const [a, b] = [m0 + ((m1 - m0) * i) / n, m0 + ((m1 - m0) * (i + 1)) / n];
      const k = colors[i % colors.length];
      town.shell.quad(town.cloth, this.p(a, low, out), this.p(b, low, out), this.p(b, top, 0.02), this.p(a, top, 0.02), k);
      town.shell.quad(town.cloth, this.p(a, low - hang, out), this.p(b, low - hang, out), this.p(b, low, out), this.p(a, low, out), k.map((q) => q * 0.85));
    }
    for (const [m, flip] of [[m0, false], [m1, true]]) {
      const [a, b, c] = [this.p(m, low, 0.02), this.p(m, low, out), this.p(m, top, 0.02)];
      town.shell.tri(town.cloth, ...(flip ? [b, a, c] : [a, b, c]), colors[0]);
    }
    const [p, q] = [this.at(m0, 0), this.at(m1, out)];
    this.site.solid(Math.min(p[0], q[0]), Math.max(p[0], q[0]), low - hang, (low + top) / 2, Math.min(p[1], q[1]), Math.max(p[1], q[1]));
    if (!posts) return;
    const k = Math.max(1, Math.round((m1 - m0) / 4.5));
    for (let i = 0; i <= k; i++) {
      const m = m0 + 0.1 + ((m1 - m0 - 0.2) * i) / k;
      this.box(town.metal, m - 0.04, m + 0.04, -0.4, low, out - 0.1, out - 0.02, DARK, true);
    }
  }
  // round-topped awning over a window or a whole front
  hood(m0, m1, y, h, out, color) {
    const { town } = this.site;
    const N = 5;
    const at = (i) => ((a) => [y + h * Math.cos(a), out * Math.sin(a)])((i / N) * (Math.PI / 2));
    for (let i = 0; i < N; i++) {
      const [[y0, o0], [y1, o1]] = [at(i), at(i + 1)];
      town.shell.quad(town.cloth, this.p(m0, y1, o1 + 0.02), this.p(m1, y1, o1 + 0.02), this.p(m1, y0, o0 + 0.02), this.p(m0, y0, o0 + 0.02), color);
      for (const [m, flip] of [[m0, false], [m1, true]]) {
        const [a, b, c] = [this.p(m, y, 0.02), this.p(m, y1, o1 + 0.02), this.p(m, y0, o0 + 0.02)];
        town.shell.tri(town.cloth, ...(flip ? [b, a, c] : [a, b, c]), color);
      }
    }
    if (out < 0.8) return;
    const [p, q] = [this.at(m0, 0), this.at(m1, out)];
    this.site.solid(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y, y + h * 0.7, Math.min(p[1], q[1]), Math.max(p[1], q[1]));
  }
  // shop windows with a door in one of the bays; door: which bay, -1 none
  shopfront(m0, m1, { door = 1, look = 'shop', y = 0.5, h = 2.3, frame = BLACK, bay = 3 } = {}) {
    const { town } = this.site;
    const n = Math.max(1, Math.round((m1 - m0) / bay));
    const w = (m1 - m0) / n;
    this.box(town.trim, m0, m1, y + h, y + h + 0.14, 0, 0.1, frame);
    for (let i = 0; i <= n; i++) this.box(town.trim, m0 + w * i - 0.09, m0 + w * i + 0.09, -0.3, y + h, 0, 0.1, frame);
    for (let i = 0; i < n; i++) {
      const m = m0 + w * (i + 0.5);
      if (i === door) {
        const side = (w - 1.25) / 2;
        this.pic('leaf', m, 0.05, 1.15, y + h - 0.05, 0.05);
        for (const e of [-1, 1]) if (side > 0.25) this.pic(look, m + e * (0.6 + side / 2), y, side, h, 0.05);
      } else this.pic(look, m, y, w - 0.18, h, 0.05);
    }
  }
}

// ---------- the school: the old front to the north, the new one to the south ----------
function school(town) {
  const g = new Site(town, SCHOOL, -0.6);
  const { brick, trim, stone, metal } = town;
  const slate = [0.17, 0.18, 0.185];
  const gable = (kind, u0, u1, v0, v1, lo, hi) => g.mass(kind, u0, u1, v0, v1, lo, hi, brick, RED, slate);
  const flat = (u0, u1, v0, v1, h, rim = 0.35, mat = brick, color = RED) => g.flat(u0, u1, v0, v1, h, h, rim, mat, color, WHITE);
  // inner parts
  flat(-14, 14, 6, 41, 9.05);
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
  gable(ALONG, -10.8, 10.8, -7, 6.8, 10.9, 15.2);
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
  const portico = (w, m, wide, y = 0.9, high = 3.1, deep = 1.5) => {
    w.box(stone, m - wide / 2 - 0.4, m + wide / 2 + 0.4, -1, y, 0, deep + 0.5, STONE, true);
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
    w.pic('entry', m, y, 2.3, 2.75, 0.06);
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
    portico(mid, mid.l / 2, old ? 4.4 : 6.4, old ? 0.95 : 0.3, 3.1, old ? 1.5 : 4);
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
  // further north: a low row behind its car park, two storeys at the kerb
  {
    const [g, w] = west(-222.5, -189, -14, -24, 3.6, 3.7, 0.25, brick, [0.95, 0.8, 0.75]);
    ['HARDWARE', 'DELI', 'MUSIC', 'BICYCLES'].forEach((s, i) => {
      const m = i * (w.l / 4);
      w.shopfront(m + 0.4, m + w.l / 4 - 0.4, { door: 1, look: i % 2 ? 'shop2' : 'shop', y: 0.4, h: 2, bay: 2.7 });
      w.pic(s, m + w.l / 8, 2.98, 3, 0.6, 1.54);
    });
    w.box(metal, 0, w.l, 2.9, 3.65, 0, 1.5, [0.32, 0.33, 0.33], true);
    g.units([[-19, -195, 2, 1.6], [-19, -209, 2, 1.6], [-19, -218, 2, 1.6]], 3.7, 1.1);
  }
  {
    const [g, w] = west(-241.6, -229.2, -1.2, -47.5, 6.1, 6.9, 0.4, brick, [1.1, 0.9, 0.85], CREAM);
    w.shopfront(0.5, 11.9, { door: 1, bay: 2.9 });
    sign(w, 'GIFTS', 6.2, 3.1, 2.6);
    for (let i = 0; i < 4; i++) w.window('small', 1.9 + i * 2.87, 4.3, 1.4, 1.6);
    for (const [a, b] of [[-1.2, -47.5], [-47.5, -1.2]]) {
      const v = a > b ? -241.6 : -229.2;
      const q = g.wall([a, v], [b, v]);
      for (let i = 0; i < 9; i++) for (const y of [1.2, 4.3]) q.window('small', 3.5 + i * 4.9, y, 1.3, 1.5);
    }
    g.units([[-25.5, -235, 1.8, 2]], 6.5, 1);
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
}
// what the scan took for a tree may have been a porch or a wall
export const taken = (town, x, z) => {
  const [u, v] = into(SCHOOL, x, z);
  if (Math.abs(u) < 6 && ((v > -12 && v < 0) || (v > 160 && v < 178))) return true;
  return replaced(x, z) && !!town._touch({ x, y: groundAt(x, z) + 1.5, z }, 0.1);
};
