// A blue house with a deep cream cornice in the Ohio neighbourhood: roofs
// measured in the laser scan, the rest modelled freely after old photographs.
import { canvas, lambert } from './campus.js';
import { FALL, HIP, RISE, placed } from './sites.js';

const S = [178.3, 386.2, 0.0643]; // the street lies at -u
const RISE_V = 7; // climbs down the map, as in neighborhood.js
export const BLUE_HOUSE = [[S, -9, 8, -5.5, 6]];

const BLUE = [0.142, 0.182, 0.225];
const HEDGE = [0.1, 0.19, 0.04];
const MAPLE = [0.2, 0.062, 0.045];
const CREAM = [0.66, 0.62, 0.53];
const FRAME = [0.03, 0.024, 0.02];
const ROOF = [0.068, 0.073, 0.08];
const DOOR = [0.05, 0.026, 0.017];
const [FLOOR, BELT, FRIEZE, EAVES] = [0.8, 3.6, 6.1, 6.95];

// rows of shakes, or flat stones laid in courses; repeats on all sides
function courses(rows, wide, tones, gap, seed) {
  return canvas(512, 512, (g) => {
    const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.fillStyle = gap;
    g.fillRect(0, 0, 512, 512);
    const h = 512 / rows;
    for (let i = 0; i < rows; i++)
      for (let x = 0; x < 512; ) {
        let w = wide * (0.6 + luck() * 0.8);
        if (512 - x - w < wide * 0.6) w = 512 - x;
        const drop = luck() * 2;
        g.fillStyle = tones[Math.floor(luck() * tones.length)];
        g.fillRect(x + 1, i * h, w - 2, h - 3 + drop);
        g.fillStyle = 'rgba(0,0,0,.16)';
        g.fillRect(x + 1, i * h, w - 2, 3);
        g.fillStyle = 'rgba(255,255,255,.1)';
        g.fillRect(x + 1, i * h + h - 6 + drop, w - 2, 2);
        x += w;
      }
  });
}

// round bushes of leaf tufts: returns (u, v, radius, height, colour) => ...
export function planter(town, g) {
  const { trim, shell } = town;
  // a tuft of leaves with nothing between them
  const leaves = (town.tufts ??= lambert('#ffffff', 'plain', { side: 2, alphaTest: 0.5, map: canvas(256, 256, (g) => {
    for (let i = 0, q = 3; i < 210; i++) {
      q = (q * 16807) % 2147483647;
      const [a, r] = [(q % 6283) / 1000, Math.sqrt(((q >> 8) % 1000) / 1000) * 108];
      g.fillStyle = `hsl(0 0% ${45 + (q % 55)}%)`;
      g.beginPath();
      g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 15, 8, q % 7, 0, 7);
      g.fill();
    }
  }) }));
  return (u, v, r, h, color) => {
    const [x, z] = g.spot(u, v);
    const up = [[-0.3, 0.75], [0.3, 0.97], [0.55, 1], [0.78, 0.8], [0.93, 0.48], [1, 0]];
    shell.turned(trim, x, z, up.map(([y, k]) => [g.base + (y < 0 ? y : y * h * 0.86), k * r * 0.86]), color.map((q) => q * 0.35), 7);
    const n = Math.round(50 + 60 * r);
    for (let i = 0; i < n; i++) {
      // tufts all over it, lying more or less along its surface
      const [y, a, t] = [(i + 0.5) / n, i * 2.4, 0.16 + 0.12 * r];
      const k = (y < 0.5 ? 0.9 + 0.2 * y : Math.sqrt(1 - ((y - 0.5) / 0.52) ** 2)) * r;
      const [c, e, lean] = [Math.cos(a), Math.sin(a), 0.25 + y * 1.1 + 0.4 * Math.sin(i * 5.1)];
      const P = (m, o) => [x + c * (k - o * Math.sin(lean)) - e * m, g.base + 0.06 + y * h + o * Math.cos(lean), z + e * (k - o * Math.sin(lean)) + c * m];
      shell.quad(leaves, P(t, -t), P(-t, -t), P(-t, t), P(t, t), color.map((q) => q * (0.75 + 0.5 * y + 0.35 * Math.sin(i * 3.7))), [0, 0, 1, 0, 1, 1, 0, 1]);
    }
    town.solidRound(x, z, r * 0.9, g.base, g.base + h * 0.9);
  };
}

export function blueHouse(town) {
  const shakes = lambert('#ffffff', 'plain', { map: courses(12, 38, ['#e9e9e9', '#dedede', '#f4f4f4', '#d6d6d6'], '#8b8b8b', 5) });
  const ledge = lambert('#ffffff', 'plain', { map: courses(14, 90, ['#857c72', '#988d80', '#726b64', '#a89d8f', '#7d746b', '#6c6863'], '#4c463f', 11) });
  const { siding, shingle, trim, stone, wood, metal, shell } = town;
  const g = placed(town, S, [[-6.6, -4.5], [-8.9, 3.6], [6.6, 4.5]], 0);
  const roof = (kind, ...size) => {
    const w = g.wing(kind, ...size);
    town._roof(w, g.base, ROOF, CREAM);
    town._solidWing(w, [-w.a, w.a, -w.b, w.b], g.base + w.lo - 0.2, g.base + w.lo - 0.2);
  };
  const up = (...points) => {
    const q = points.map((p) => g.p(...p));
    const [a, b, c] = q;
    if ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0]) > 0) q.reverse();
    if (q.length === 3) shell.tri(shingle, ...q, ROOF);
    else shell.quad(shingle, ...q, ROOF);
  };
  const cream = (...box) => g.box(trim, ...box, CREAM);

  // ---------- walls: the body, less a porch at its back corner, and the front block ----------
  const BODY = [-6.6, 4.5, -4.5, 4.55];
  const BACK = [4.4, 6.6, -4.5, 1.7];
  const BLOCK = [-8.85, -6.5, -1, 3.65];
  for (const [u0, u1, v0, v1] of [BODY, BACK, BLOCK]) {
    g.box(stone, u0 - 0.02, u1 + 0.02, -1.2, FLOOR - 0.12, v0 - 0.02, v1 + 0.02, [0.36, 0.35, 0.33]);
    g.box(siding, u0, u1, FLOOR - 0.12, EAVES, v0, v1, BLUE);
    g.solid(u0, u1, -1.2, EAVES, v0, v1);
  }
  // seen from the street the upper floor is clad in shakes
  for (const [a, b, half] of [[[-6.6, -4.5], [-6.6, -1], 0], [[-8.85, -1], [-8.85, 3.65], 0], [[-8.85, 3.65], [-6.6, 3.65], 0], [[-6.6, 3.65], [-6.6, 4.55], 0], [[-6.6, -1], [-8.85, -1], 0]]) {
    const w = g.wall(a, b);
    shell.quad(shakes, w.p(half, BELT, 0.02), w.p(w.l, BELT, 0.02), w.p(w.l, FRIEZE, 0.02), w.p(half, FRIEZE, 0.02), BLUE.map((q) => q * 1.3), [half, BELT, w.l, BELT, w.l, FRIEZE, half, FRIEZE].map((q) => q / 2.2));
  }

  // cream boards: skirting, belt, frieze and corners; a bracket under the eaves here and there
  const bracket = (w, m) => {
    const [t, lo, hi, d] = [0.06, FRIEZE + 0.22, EAVES - 0.04, 0.58];
    for (const s of [-t, t]) {
      const q = [w.p(m + s, lo, 0.03), w.p(m + s, lo + 0.17, 0.03), w.p(m + s, hi, d), w.p(m + s, hi - 0.13, d)];
      shell.quad(trim, ...q, CREAM);
      shell.quad(trim, q[3], q[2], q[1], q[0], CREAM);
    }
    shell.quad(trim, w.p(m - t, lo, 0.03), w.p(m + t, lo, 0.03), w.p(m + t, hi - 0.13, d), w.p(m - t, hi - 0.13, d), CREAM);
    w.box(trim, m - t, m + t, lo - 0.12, lo + 0.17, 0, 0.09, CREAM);
  };
  const dress = (a, b, brackets, corners = [1, 1]) => {
    const w = g.wall(a, b);
    w.box(trim, 0, w.l, FLOOR - 0.2, FLOOR - 0.02, 0, 0.05, CREAM);
    w.box(trim, 0, w.l, BELT - 0.1, BELT + 0.1, 0, 0.05, CREAM);
    w.box(trim, 0, w.l, FRIEZE, EAVES, 0, 0.04, CREAM);
    w.box(trim, 0, w.l, FRIEZE - 0.03, FRIEZE + 0.07, 0, 0.07, CREAM);
    if (corners[0]) w.box(trim, 0, 0.14, FLOOR - 0.1, FRIEZE, 0, 0.045, CREAM);
    if (corners[1]) w.box(trim, w.l - 0.14, w.l, FLOOR - 0.1, FRIEZE, 0, 0.045, CREAM);
    for (const m of brackets) bracket(w, m);
    return w;
  };
  const even = (n, l) => Array.from({ length: n }, (_, i) => 0.12 + (i * (l - 0.24)) / (n - 1));
  const recess = dress([-6.6, -4.5], [-6.6, -1], [0.12, 1.75]);
  const front = dress([-8.85, -1], [-8.85, 3.65], even(3, 4.65));
  dress([-6.6, -1], [-8.85, -1], [2.1], [0, 1]);
  dress([-8.85, 3.65], [-6.6, 3.65], [0.12, 1.3], [1, 1]);
  dress([-6.6, 3.65], [-6.6, 4.55], [0.78]);
  const south = dress([-6.6, 4.55], [4.5, 4.55], even(7, 11.1));
  const north = dress([6.6, -4.5], [-6.6, -4.5], even(8, 13.2));
  const back = dress([6.6, 1.7], [6.6, -4.5], even(4, 6.2));

  // ---------- roofs ----------
  cream(-7.25, 7.25, EAVES - 0.02, EAVES + 0.03, -5.2, 5.2);
  cream(-9.5, -6, EAVES - 0.02, EAVES + 0.03, -1.65, 4.3);
  roof(HIP, -6.85, 6.85, -4.8, 4.8, 7.34, 10.4);
  roof(HIP, -9.1, -1.5, -1.23, 3.88, 7.32, 8.85);
  // long dormers to either side, a small one to the garden
  g.box(siding, -2.6, 2.2, 7, 9.42, -4.4, -1.4, BLUE, true);
  roof(RISE_V, -2.95, 2.5, -4.88, -1.3, 9.3, 9.62);
  g.box(siding, -2.5, 2.4, 7, 9.35, 1.2, 4.42, BLUE, true);
  roof(FALL, -2.85, 2.75, 1.0, 4.88, 9.22, 9.62);
  g.box(siding, 4, 6.5, 7, 9.1, -1.15, 1.35, BLUE, true);
  roof(8, 3.6, 7.0, -1.4, 1.6, 9.02, 9.45);
  // cream below their eaves
  g.sheet(trim, [[-3.1, 9.2, -5.05], [2.65, 9.2, -5.05], [2.65, 9.4, -3], [-3.1, 9.4, -3]], CREAM);
  g.sheet(trim, [[-3, 9.12, 5.05], [2.9, 9.12, 5.05], [2.9, 9.32, 3], [-3, 9.32, 3]], CREAM);
  g.sheet(trim, [[7.15, 8.95, -1.55], [7.15, 8.95, 1.75], [4.6, 9.28, 1.75], [4.6, 9.28, -1.55]], CREAM);
  // chimney
  g.box(siding, 2.55, 3.85, -0.8, 11.1, -4.95, -3.75, BLUE, true);
  g.box(trim, 2.47, 3.93, 11.1, 11.28, -5.03, -3.67, CREAM, true);
  g.post(metal, 3.2, -4.35, 11.28, 11.55, 0.13, [0.2, 0.2, 0.2], 8);

  // ---------- windows and doors ----------
  const surround = (w, m, y, wide, h) => {
    w.box(trim, m - wide / 2 - 0.12, m + wide / 2 + 0.12, y - 0.1, y + h + 0.13, 0, 0.055, CREAM);
    w.box(trim, m - wide / 2 - 0.17, m + wide / 2 + 0.17, y + h + 0.13, y + h + 0.19, 0, 0.1, CREAM);
  };
  // n dark sash windows side by side in one cream surround
  const sashes = (w, m, y, n, wide, h) => {
    const gap = 0.13;
    const all = n * wide + (n - 1) * gap;
    surround(w, m, y, all, h);
    for (let i = 0; i < n; i++) w.pic('hung', m - all / 2 + wide / 2 + i * (wide + gap), y, wide, h, 0.075);
  };
  sashes(front, 2.33, 1.05, 3, 0.98, 1.8);
  sashes(front, 2.33, 4.25, 2, 1.14, 1.62);
  sashes(recess, 2.0, 4.25, 1, 1.0, 1.62);
  sashes(south, 2.95, 1.95, 1, 0.66, 0.85);
  sashes(south, 4.95, 4.85, 1, 0.66, 0.85);
  sashes(south, 8.85, 4.2, 2, 0.8, 1.65);
  sashes(south, 9.9, 1.2, 1, 0.62, 1.6);
  sashes(north, 11.2, 4.4, 1, 0.75, 1.45);
  for (const m of [10.7, 11.7]) sashes(north, m, 1.4, 1, 0.6, 1.4);
  sashes(north, 7.6, 4.4, 1, 0.8, 1.45);
  sashes(north, 6.8, 1.3, 2, 0.8, 1.5);
  sashes(north, 1.6, 4.4, 1, 0.8, 1.45);
  sashes(north, 1.8, 1.3, 1, 0.8, 1.5);
  sashes(back, 3.1, 1.2, 3, 0.9, 1.65);
  sashes(back, 3.1, 4.25, 2, 0.95, 1.6);
  sashes(g.wall([-2.5, 4.42], [2.4, 4.42]), 2.9, 7.95, 2, 0.8, 1.05);
  sashes(g.wall([2.2, -4.4], [-2.6, -4.4]), 2.4, 7.95, 2, 0.8, 1.05);
  sashes(g.wall([6.5, 1.35], [6.5, -1.15]), 1.25, 7.8, 2, 0.75, 1.0);
  const entrance = (w, m, lights) => {
    const all = lights ? 1.75 : 0.95;
    surround(w, m, FLOOR, all, 2.1);
    w.box(trim, m - all / 2, m + all / 2, FLOOR, FLOOR + 2.1, 0.05, 0.065, FRAME);
    w.box(trim, m - 0.47, m + 0.47, FLOOR, FLOOR + 2.08, 0.06, 0.09, DOOR);
    w.pic('hung', m, FLOOR + 0.95, 0.62, 0.95, 0.11, [0.75, 0.7, 0.62]);
    for (const s of lights ? [-1, 1] : []) {
      w.pic('hung', m + s * 0.69, FLOOR + 0.12, 0.28, 1.9, 0.08);
      w.box(trim, m + s * 0.51 - 0.035, m + s * 0.51 + 0.035, FLOOR, FLOOR + 2.1, 0.06, 0.1, CREAM);
    }
  };
  entrance(recess, 2.05, true);
  entrance(south, 5.35, false);

  // ---------- front porch: tapered columns on piers of stone, broad steps ----------
  g.box(stone, -8.95, -6.6, -1.2, FLOOR - 0.06, -4.6, -1, [0.36, 0.34, 0.31], true);
  g.box(wood, -9.05, -6.6, FLOOR - 0.08, FLOOR, -4.7, -1, [0.4, 0.37, 0.32]);
  for (const v of [-4.25, -1.38]) {
    for (const w of Object.values(g.sides(-8.95, -8.3, v - 0.33, v + 0.33))) shell.quad(ledge, w.p(0, -1, 0), w.p(w.l, -1, 0), w.p(w.l, 1.72, 0), w.p(0, 1.72, 0), [0.95, 0.93, 0.9], [0, -1, w.l, -1, w.l, 1.72, 0, 1.72].map((q) => q / 1.3));
    g.solid(-8.95, -8.3, -1, 1.72, v - 0.33, v + 0.33);
    g.box(trim, -9.02, -8.23, 1.72, 1.82, v - 0.4, v + 0.4, CREAM);
    const [x, z] = g.spot(-8.62, v);
    town._tapered(g, x, g.base + 1.82, z, 0.27, 0.17, 1.33, CREAM);
    g.solid(-8.86, -8.38, 1.8, 3.2, v - 0.24, v + 0.24);
    g.box(trim, -8.85, -8.4, 3.07, 3.17, v - 0.23, v + 0.23, CREAM);
  }
  cream(-8.82, -8.42, 3.15, 3.4, -4.55, -1);
  cream(-8.5, -6.6, 3.15, 3.4, -4.55, -4.2);
  cream(-9.3, -6.6, 3.36, 3.4, -5.05, -1);
  up([-9.4, 3.42, -5.15], [-9.4, 3.42, -1], [-6.6, 4.12, -1], [-6.6, 4.12, -3.5]);
  up([-9.4, 3.42, -5.15], [-6.6, 3.42, -5.15], [-6.6, 4.12, -3.5]);
  cream(-9.45, -9.36, 3.28, 3.46, -5.2, -1);
  cream(-9.4, -6.6, 3.28, 3.46, -5.2, -5.11);
  g.solid(-9.4, -6.6, 3.28, 3.8, -5.15, -1);
  for (let i = 0; i < 4; i++) {
    const [u, y] = [-9.05 - (i + 1) * 0.32, FLOOR - 0.19 * (i + 1)];
    g.box(stone, u, -9.0, -1, y, -3.75, -1.9, [0.4, 0.37, 0.32], true);
  }
  // white posts and rails down the steps
  for (const v of [-3.85, -1.8]) {
    for (const [u, y0, y1] of [[-9.1, 0.4, 1.8], [-10.2, -0.3, 1.1]]) {
      cream(u - 0.08, u + 0.08, y0, y1, v - 0.08, v + 0.08);
      cream(u - 0.11, u + 0.11, y1, y1 + 0.06, v - 0.11, v + 0.11);
    }
    g.strut(trim, [-9.1, 1.62, v], [-10.2, 0.92, v], 0.05, CREAM);
    g.strut(trim, [-9.1, 0.98, v], [-10.2, 0.28, v], 0.04, CREAM);
    for (let i = 1; i < 8; i++) {
      const u = -9.1 - i * 0.1375;
      const y = 1.62 - i * 0.0875;
      g.strut(trim, [u - 0.02, y - 0.33, v], [u + 0.02, y - 0.33, v], 0.33, CREAM);
    }
    g.solid(-10.25, -9.05, 0, 1.4, v - 0.06, v + 0.06);
  }

  // ---------- side door to the drive: a landing with rails, a little hipped roof on brackets ----------
  g.box(stone, -2.45, 0, -1, FLOOR, 4.55, 5.85, [0.4, 0.38, 0.34], true);
  for (let i = 0; i < 3; i++) g.box(stone, 0, 0.32 * (i + 1), -1, FLOOR - 0.2 * (i + 1), 4.65, 5.75, [0.4, 0.38, 0.34], true);
  const rail = (a, b) => {
    const w = g.wall(a, b);
    w.box(trim, 0, w.l, FLOOR + 0.9, FLOOR + 0.98, -0.05, 0.05, CREAM);
    w.box(trim, 0, w.l, FLOOR + 0.1, FLOOR + 0.16, -0.03, 0.03, CREAM);
    for (let m = 0.12; m < w.l; m += 0.14) w.box(trim, m - 0.02, m + 0.02, FLOOR + 0.16, FLOOR + 0.9, -0.02, 0.02, CREAM);
    for (const m of [0, w.l]) w.box(trim, m - 0.08, m + 0.08, FLOOR, FLOOR + 1.08, -0.08, 0.08, CREAM);
  };
  rail([-2.4, 4.7], [-2.4, 5.78]);
  rail([-2.4, 5.78], [-0.05, 5.78]);
  g.solid(-2.45, 0, FLOOR, FLOOR + 1, 5.72, 5.84);
  g.solid(-2.45, -2.33, FLOOR, FLOOR + 1, 4.6, 5.84);
  cream(-2.55, 0.05, 3.38, 3.5, 4.55, 5.75);
  up([-2.65, 3.5, 5.85], [0.15, 3.5, 5.85], [-0.6, 4.05, 4.57], [-1.9, 4.05, 4.57]);
  up([-2.65, 3.5, 5.85], [-1.9, 4.05, 4.57], [-2.65, 3.5, 4.57]);
  up([0.15, 3.5, 5.85], [0.15, 3.5, 4.57], [-0.6, 4.05, 4.57]);
  g.solid(-2.6, 0.1, 3.38, 3.8, 4.55, 5.8);
  for (const u of [-2.35, -0.15]) {
    cream(u - 0.05, u + 0.05, 2.5, 3.4, 4.55, 4.65);
    for (const s of [-0.05, 0.05]) g.strut(trim, [u + s, 2.65, 4.62], [u + s, 3.36, 5.4], 0.08, CREAM);
  }

  // ---------- the back corner: a porch below, a balcony above ----------
  for (const y of [FLOOR, BELT + 0.1]) {
    g.box(y < 1 ? stone : trim, 4.5, 6.6, y < 1 ? -1.2 : y - 0.3, y, 1.7, 4.55, CREAM, true);
    cream(4.5, 6.6, y, y + 0.95, 4.45, 4.55);
    cream(6.5, 6.6, y, y + 0.95, 1.7, 4.55);
    g.solid(4.5, 6.6, y, y + 0.95, 4.43, 4.55);
    g.solid(6.48, 6.6, y, y + 0.95, 1.7, 4.55);
  }
  for (const [u, v] of [[4.62, 4.43], [6.48, 4.43], [6.48, 1.82]]) g.box(trim, u - 0.13, u + 0.13, FLOOR, EAVES, v - 0.13, v + 0.13, CREAM, true);
  cream(4.5, 6.6, FRIEZE, EAVES, 4.45, 4.55);
  cream(6.5, 6.6, FRIEZE, EAVES, 1.7, 4.55);
  g.solid(4.5, 6.6, FRIEZE, EAVES, 4.4, 4.55);
  g.solid(6.45, 6.6, FRIEZE, EAVES, 1.7, 4.55);
  const inner = g.wall([4.5, 1.7], [6.6, 1.7]);
  entrance(inner, 1.05, false);
  sashes(inner, 1.05, 4.4, 1, 0.8, 1.5);

  // ---------- the front garden: low green, a row of flower pots, a little library ----------
  const bush = planter(town, g);
  for (const [u, v, r, h] of [[-9.75, -0.35, 0.55, 0.95], [-9.8, 0.6, 0.52, 0.9], [-9.75, 1.5, 0.55, 0.95], [-9.8, 2.4, 0.5, 0.88], [-9.95, -5.2, 0.8, 1.25], [-8.9, -5.75, 0.75, 1.45], [-9.6, -4.35, 0.3, 1.5]]) bush(u, v, r, h, HEDGE);
  bush(-9.7, 3.95, 0.95, 1.25, MAPLE);
  bush(-4.6, 5.25, 0.5, 0.95, MAPLE);
  bush(-3.4, 5.2, 0.45, 0.8, HEDGE);
  const POTS = [[0.35, 0.09, 0.03], [0.6, 0.55, 0.45], [0.08, 0.2, 0.3], [0.1, 0.22, 0.07], [0.45, 0.06, 0.04], [0.5, 0.3, 0.06]];
  for (let i = 0; i < 12; i++) {
    const v = -0.9 + i * 0.36;
    g.box(trim, -10.72, -10.52, -0.1, 0.24, v - 0.1, v + 0.1, POTS[(i * 5 + (i >> 2)) % 6]);
  }
  const [u, v] = [-16.4, -1.75];
  g.box(wood, u - 0.06, u + 0.06, -0.6, 1.05, v - 0.06, v + 0.06, [0.13, 0.13, 0.13], true);
  g.box(trim, u - 0.2, u + 0.2, 1.05, 1.5, v - 0.28, v + 0.28, [0.5, 0.48, 0.43], true);
  g.wall([u - 0.2, v - 0.28], [u - 0.2, v + 0.28]).pic('dark', 0.28, 1.1, 0.44, 0.35, 0.02);
  for (const s of [-1, 1]) g.sheet(shingle, [[u - 0.27, 1.46, v + s * 0.37], [u + 0.27, 1.46, v + s * 0.37], [u + 0.27, 1.78, v], [u - 0.27, 1.78, v]], [0.3, 0.3, 0.3]);
  for (const o of [-0.2, 0.2]) g.sheet(trim, [[u + o, 1.5, v - 0.28], [u + o, 1.5, v + 0.28], [u + o, 1.75, v]], [0.5, 0.48, 0.43]);
}
