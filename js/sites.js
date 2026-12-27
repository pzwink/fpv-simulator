// Tools for buildings modelled by hand: one picture with all windows, doors and
// signs, and a site with its own axes: u to the right, v down the map, both in
// metres, heights above the ground at its foot.
import { canvas } from './campus.js';
import { groundAt } from './place.js';

export const [FLAT, ALONG, ACROSS, HIP, RISE, FALL] = [0, 1, 2, 3, 6, 9]; // roofs, as in neighborhood.js; RISE climbs with u, FALL drops with v
export const WHITE = [0.7, 0.69, 0.66];
export const CREAM = [0.62, 0.56, 0.44];
export const STONE = [0.8, 0.76, 0.67];
export const RED = [1.05, 0.85, 0.8];
export const BUFF = [4.1, 5.2, 3.7];
export const NAVY = [0.012, 0.018, 0.075];
export const BLACK = [0.018, 0.018, 0.02];
export const DARK = [0.05, 0.05, 0.055];
export const TAR = [0.16, 0.16, 0.165];
export const PALE = [1.35, 1.35, 1.3];

// ---------- one picture for all windows, doors and signs ----------
const SIZE = [2048, 2048];
const CELL = {
  sash: [0, 0, 256, 512], arch: [256, 0, 256, 512], triple: [512, 0, 512, 512], // school windows
  shop: [1024, 0, 512, 256], shop2: [1024, 256, 512, 256], glass: [1536, 0, 512, 256], // shop windows
  leaves: [1536, 256, 384, 256], leaf: [1920, 256, 128, 256], // the cinema's doors, a shop door
  small: [0, 512, 256, 256], entry: [256, 512, 256, 256], // upper window, school door
  board: [512, 512, 512, 192], poster: [1024, 512, 128, 192], poster2: [1152, 512, 128, 192], modern: [1280, 512, 256, 256],
  square: [0, 1024, 256, 256], round: [256, 1024, 256, 256], ribbon: [512, 1024, 512, 256], bay: [1024, 1024, 512, 512], // library, town hall
  dark: [1536, 1024, 256, 256], shutters: [1792, 1024, 256, 256], pair: [1536, 1280, 256, 256], garage: [1792, 1280, 256, 256],
  lattice: [0, 1280, 256, 384], portal: [256, 1280, 256, 384], gothic: [512, 1280, 128, 384], panel: [640, 1280, 128, 256], oval: [768, 1280, 128, 256], hung: [896, 1280, 128, 256], plain: [896, 1536, 128, 128], // churches, house doors, a dark sash window
};
const SIGNS = ['PIZZA', 'BOOKS', 'CAFÉ', 'COFFEE', 'ICE CREAM', 'BAKERY', 'TOYS', 'FLOWERS', 'GRILL', 'BARBER', 'CANDLES', 'GIFTS', 'MUSIC', 'BICYCLES', 'NOODLES', 'WINE', 'CINEMA', 'MARKET', 'DELI', 'HARDWARE'];
SIGNS.forEach((s, i) => (CELL[s] = [(i % 8) * 256, 832 + Math.floor(i / 8) * 64, 256, 64]));
// letters without a board, to be tinted
const LETTERS = ['LIBRARY', 'YOGA', 'BANK', 'TACOS', 'BRUNCH', 'BURGERS', 'POST', 'SALON', 'DENTIST', 'TAILOR', 'OPTICIAN', 'FLORIST', 'COINS', 'PLANTS', 'KEBAB', 'ANTIQUES', 'CURRY', 'LIGHTING', 'CHOCOLATE', 'BOUTIQUE', 'NAILS', 'OFFICE', 'SUSHI', 'PASTA', 'STUDIO', 'GARDEN', 'HAIR', 'SANDWICHES', 'CAKES', 'THE GRILL', 'DINER', 'MARKET HALL', 'TOWN HALL', 'TILES', 'TATTOO', 'NEWS', 'CLUB', 'VINTAGE', 'JEWELLER', 'BREAD'];
LETTERS.forEach((s, i) => (CELL[s] = [(i % 8) * 256, 1728 + Math.floor(i / 8) * 64, 256, 64]));

export function pictures() {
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
    // ---- second half ----
    // library: four dark panes in a white surround
    box('#e9e7e0', 0, 1024, 256, 256);
    box('#23262a', 18, 1042, 220, 220);
    for (const i of [0, 1]) for (const j of [0, 1]) pane(28 + i * 104, 1052 + j * 104, 96, 96);
    // round louvre
    g.fillStyle = '#efece4';
    g.beginPath();
    g.arc(384, 1152, 126, 0, 7);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(384, 1152, 98, 0, 7);
    g.clip();
    for (let y = 1050; y < 1254; y += 17) {
      box('#cfcbbf', 280, y, 210, 11);
      box('#77756d', 280, y + 11, 210, 6);
    }
    g.restore();
    // ribbon of windows in dark green frames
    box('#1f3a2c', 512, 1024, 512, 256);
    for (let i = 0; i < 6; i++) for (const [y, h] of [[1032, 150], [1190, 82]]) pane(520 + i * 84, y, 76, h);
    // big glazed door of a fire engine bay
    box('#1f4a33', 1024, 1024, 512, 512);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) if (j < 4) pane(1040 + i * 122, 1040 + j * 100, 110, 88);
    // tall window in dark frames; the same, two lights with a transom
    box('#1c1d20', 1536, 1024, 256, 256);
    pane(1546, 1034, 236, 236);
    bars(1546, 1034, 236, 236, 2, 1, 9, '#1c1d20');
    box('#1c1d20', 1536, 1280, 256, 256);
    for (const x of [1546, 1668]) {
      pane(x, 1290, 114, 60);
      pane(x, 1358, 114, 168);
    }
    // house window between shutters
    box('#26352f', 1792, 1024, 256, 256);
    for (const x of [1798, 1986]) for (let y = 1032; y < 1272; y += 12) box('#3a4d45', x, y, 56, 7);
    box('#ece9e1', 1858, 1024, 124, 256);
    pane(1868, 1034, 104, 112);
    pane(1868, 1156, 104, 114);
    // roller door
    box('#d9d6cd', 1792, 1280, 256, 256);
    for (let y = 1290; y < 1536; y += 30) box('#a9a69d', 1792, y, 256, 4);
    // leaded glass between slender bars
    box('#c9c6bc', 0, 1280, 256, 384);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) {
      const [x, y] = [5 + i * 42, 1285 + j * 48];
      pane(x, y, 36, 42);
      box(['rgba(60,110,160,.35)', 'rgba(150,60,60,.28)', 'rgba(190,150,70,.28)', 'rgba(70,120,90,.3)'][(i * 5 + j * 3) % 4], x, y, 36, 42);
    }
    // church door under a round arch, and a narrow round-headed window
    for (const [x, w, stone] of [[256, 256, '#cdbf9f'], [512, 128, '#cdbf9f']]) {
      const r = w / 2;
      const shape = (d) => {
        g.beginPath();
        g.moveTo(x + d, 1664);
        g.lineTo(x + d, 1280 + r);
        g.arc(x + r, 1280 + r, r - d, Math.PI, 0);
        g.lineTo(x + w - d, 1664);
        g.closePath();
      };
      shape(0);
      g.fillStyle = stone;
      g.fill();
      g.save();
      shape(w > 200 ? 34 : 14);
      g.clip();
      if (w > 200) {
        box('#3f2a18', x, 1280, w, 384);
        for (let q = x + 40; q < x + 220; q += 22) box('#2a1b0f', q, 1420, 3, 244);
        pane(x + 34, 1300, 188, 108, 1);
        box('#2a1b0f', x + r - 4, 1410, 8, 254);
        box('#cdbf9f', x, 1404, w, 12);
      } else {
        pane(x, 1280, w, 384);
        bars(x, 1280, w, 384, 3, 9, 4, '#6e6a60');
      }
      g.restore();
    }
    // panelled house door, and a small oval window
    box('#ece9e1', 640, 1280, 128, 256);
    box('#4a1512', 654, 1294, 100, 242);
    for (const [y, h] of [[1306, 60], [1378, 66], [1456, 66]]) for (const x of [664, 710]) box('#6a231d', x, y, 34, h);
    g.fillStyle = '#ece9e1';
    g.beginPath();
    g.ellipse(832, 1408, 62, 126, 0, 0, 7);
    g.fill();
    g.fillStyle = '#33424c';
    g.beginPath();
    g.ellipse(832, 1408, 46, 108, 0, 0, 7);
    g.fill();
    // plain white sash window
    box('#e9e8e2', 896, 1536, 128, 128);
    pane(904, 1542, 112, 53);
    pane(904, 1603, 112, 55);
    // sash window in a dark frame, small panes above
    box('#17130f', 896, 1280, 128, 256);
    pane(905, 1289, 110, 114);
    pane(905, 1412, 110, 114);
    bars(905, 1289, 110, 114, 3, 2, 3, '#2a231d');
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    LETTERS.forEach((s, i) => {
      const [x, y, w, h] = CELL[s];
      g.font = `bold 48px ${i % 3 === 0 ? 'Arial' : i % 3 === 1 ? 'Georgia' : 'Trebuchet MS'}, sans-serif`;
      g.fillText(s, x + w / 2, y + h / 2 + 3, w - 16);
    });
  });
}

// ---------- tools ----------
export class Site {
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
  flat(u0, u1, v0, v1, back, front, rim, mat, color, cap = [0.5, 0.48, 0.44], deck = TAR) {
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
    Q(town.stone, [u0, at(u0), v1], [u1, at(u1), v1], [u1, at(u1), v0], [u0, at(u0), v0], deck);
    const w = this.wing(RISE, u0, u1, v0, v1, back + rim, front + rim);
    town._solidWing(w, [-w.a, w.a, -w.b, w.b], this.base, this.base - 1.4);
  }
  // machines on a flat roof
  units(list, y, h = 1.3) {
    for (const [u, v, w, l] of list) this.box(this.town.metal, u - w / 2, u + w / 2, y - 0.1, y + h, v - l / 2, v + l / 2, [0.42, 0.43, 0.43], true);
  }
  // all four walls, by the side they face
  sides(u0, u1, v0, v1) {
    return { n: this.wall([u1, v0], [u0, v0]), s: this.wall([u0, v1], [u1, v1]), e: this.wall([u1, v1], [u1, v0]), w: this.wall([u0, v0], [u0, v1]) };
  }
  // round column or pole
  post(mat, u, v, y0, y1, r, color, n = 10) {
    const [x, z] = this.spot(u, v);
    const b = this.base;
    this.town.shell.turned(mat, x, z, [[b + y0, r], [b + y1, r * 0.88], [b + y1, 0]], color, n);
    this.town.solidRound(x, z, r, b + y0, b + y1);
  }
  // triangle or four corners in the axes of the site, seen from both sides
  sheet(mat, points, color) {
    const q = points.map((p) => this.p(...p));
    const { shell } = this.town;
    if (q.length === 3) {
      shell.tri(mat, ...q, color);
      shell.tri(mat, q[1], q[0], q[2], color);
    } else {
      shell.quad(mat, ...q, color);
      shell.quad(mat, q[1], q[0], q[3], q[2], color);
    }
  }
  // flat strip between two points, seen from both sides: a brace, a railing
  strut(mat, a, b, t, color) {
    this.sheet(mat, [[a[0], a[1] - t, a[2]], [b[0], b[1] - t, b[2]], [b[0], b[1] + t, b[2]], [a[0], a[1] + t, a[2]]], color);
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
  // letters, on a board if it has a colour
  letters(name, m, y, w, color, board, out = 0.06) {
    const h = w / 4;
    if (board) this.box(this.site.town.trim, m - w * 0.56, m + w * 0.56, y - h * 0.1, y + h * 1.1, 0, out, board);
    this.pic(name, m, y, w, h, out + 0.05, color);
  }
  // n windows side by side on every one of the given heights
  rows(name, n, ys, w, h, { from = 0, to = this.l, skip = () => false, sill = true, out = 0.04 } = {}) {
    for (let i = 0; i < n; i++) {
      const m = from + ((to - from) * (i + 0.5)) / n;
      ys.forEach((y, f) => {
        if (skip(i, f)) return;
        if (sill && out < 0.1) this.window(name, m, y, w, h);
        else this.pic(name, m, y, w, h, out);
      });
    }
  }
  // small gable in front of a roof: a dormer, or a gablet that breaks the eaves
  gablet(m, half, y0, lo, hi, out, back, mat, color, roof, name) {
    const { site } = this;
    const { town } = site;
    const S = (q, y, o) => [this.at(q, o)[0], y, this.at(q, o)[1]];
    this.box(mat, m - half, m + half, y0, lo, -back, out, color, true);
    site.sheet(mat, [S(m - half, lo, out), S(m + half, lo, out), S(m, hi, out)], color);
    const e = half + 0.15;
    const k = (hi - lo) / half;
    for (const s of [-1, 1]) site.sheet(town.shingle, [S(m + s * e, lo - 0.15 * k + 0.04, out + 0.15), S(m, hi + 0.04, out + 0.15), S(m, hi + 0.04, -back), S(m + s * e, lo - 0.15 * k + 0.04, -back)], roof);
    this.rakes(lo - 0.15 * k, hi + 0.06, WHITE, { from: m - e, to: m + e, out: out + 0.17, thick: 0.16, back: -out });
    if (name) this.pic(name, m, y0 + (lo - y0) * 0.12, half * 1.5, (lo - y0) * 0.84, out + 0.04);
  }
  // white boards along a gable's edges; lo at both ends, hi in the middle
  rakes(lo, hi, color, { from = 0, to = this.l, out = 0.25, thick = 0.35, mat = this.site.town.trim, back = 0.1 } = {}) {
    const { shell } = this.site.town;
    const mid = (from + to) / 2;
    for (const [a, b, ya, yb] of [[from, mid, lo, hi], [mid, to, hi, lo]]) {
      const P = (m, y, o) => this.p(m, y, o);
      shell.quad(mat, P(a, ya - thick, out), P(b, yb - thick, out), P(b, yb, out), P(a, ya, out), color);
      shell.quad(mat, P(a, ya, out), P(b, yb, out), P(b, yb, -back), P(a, ya, -back), color);
      shell.quad(mat, P(a, ya - thick, -back), P(b, yb - thick, -back), P(b, yb - thick, out), P(a, ya - thick, out), color);
    }
  }
  // a sloping roof of metal or shingles along the front; top at the wall
  pent(mat, m0, m1, top, low, out, color, { fascia = 0.35, edge = color, posts = 0, post = DARK, thick = 0.09, foot = 0 } = {}) {
    const { town } = this.site;
    const P = (m, y, o) => this.p(m, y, o);
    town.shell.quad(mat, P(m0, low, out), P(m1, low, out), P(m1, top, foot), P(m0, top, foot), color);
    town.shell.quad(town.trim, P(m0, low - fascia, out), P(m1, low - fascia, out), P(m1, low, out), P(m0, low, out), edge);
    town.shell.quad(town.trim, P(m0, low - fascia, 0), P(m1, low - fascia, 0), P(m1, low - fascia, out), P(m0, low - fascia, out), edge);
    for (const [m, flip] of [[m0, false], [m1, true]]) {
      const [a, b, c, d] = [P(m, low - fascia, 0), P(m, low - fascia, out), P(m, low, out), P(m, top, foot)];
      town.shell.quad(town.trim, ...(flip ? [b, a, d, c] : [a, b, c, d]), edge);
    }
    const [p, q] = [this.at(m0, 0), this.at(m1, out)];
    this.site.solid(Math.min(p[0], q[0]), Math.max(p[0], q[0]), low - fascia, (low + top) / 2, Math.min(p[1], q[1]), Math.max(p[1], q[1]));
    for (let i = 0; posts && i <= posts; i++) {
      const m = m0 + thick + ((m1 - m0 - thick * 2) * i) / posts;
      this.box(thick > 0.15 ? town.brick : town.metal, m - thick, m + thick, -0.6, low - fascia, out - thick * 2 - 0.05, out - 0.05, post, true);
    }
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

// a site whose foot is the highest ground along the given spots
export function placed(town, [x, z, yaw], spots, lift = 0.03) {
  const flat = new Site(town, [x, z, yaw], 0);
  return new Site(town, [x, z, yaw], Math.max(...spots.map((p) => groundAt(...flat.spot(...p)))) + lift);
}
export const into = ([x, z, yaw], px, pz) => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return [(px - x) * c + (pz - z) * s, -(px - x) * s + (pz - z) * c];
};
