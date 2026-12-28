// Builds a car from its measured lines: a body lofted along its length, a
// cabin on top, and windows, lamps, vents and wheel arches cut into the skin
// with sharp edges. The lines themselves are in js/garage.js.
//
// Authoring axes, metres: s from the nose to the tail, y up, z to the side.
// Everything is drawn for one side and mirrored. In the finished geometry the
// nose points to +x and the wheels stand on y = 0. Nothing is imported here, so
// that a worker can build the cars while the page goes on (js/showroom.js).

const { min, max, abs, hypot, sqrt, PI, cos, sin, round } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => ((l) => [a[0] / l, a[1] / l, a[2] / l])(hypot(...a) || 1);

// finishes: [r, g, b, roughness, metal, how much of the car's own paint, kind]
// kinds: 0 plain, 1 window, 2 clear lamp, 3 red lamp
export const LOOK = {
  paint: [1, 1, 1, 0.2, 0.25, 1, 0],
  second: [1, 1, 1, 0.2, 0.25, 0, 0], // colour set by the car
  glass: [0.012, 0.014, 0.015, 0.06, 0, 0, 1],
  gloss: [0.012, 0.012, 0.013, 0.16, 0, 0, 0],
  matt: [0.018, 0.018, 0.019, 0.75, 0, 0, 0],
  mesh: [0.008, 0.008, 0.009, 0.8, 0, 0, 0],
  gap: [0.006, 0.006, 0.006, 0.9, 0, 0, 0],
  chrome: [0.78, 0.79, 0.8, 0.08, 1, 0, 0],
  steel: [0.42, 0.43, 0.44, 0.3, 1, 0, 0],
  alloy: [0.55, 0.56, 0.58, 0.28, 1, 0, 0],
  dark: [0.05, 0.05, 0.055, 0.35, 0.6, 0, 0],
  gold: [0.62, 0.42, 0.13, 0.3, 1, 0, 0],
  bronze: [0.32, 0.2, 0.1, 0.35, 1, 0, 0],
  white: [0.78, 0.78, 0.76, 0.3, 0, 0, 0],
  rubber: [0.014, 0.014, 0.014, 0.85, 0, 0, 0],
  letter: [0.6, 0.6, 0.57, 0.8, 0, 0, 0],
  disc: [0.25, 0.25, 0.26, 0.35, 0.9, 0, 0],
  lamp: [0.09, 0.095, 0.1, 0.05, 0, 0, 2],
  bulb: [0.95, 0.95, 0.9, 0.05, 0.6, 0, 2],
  red: [0.3, 0.004, 0.006, 0.08, 0, 0, 3],
  amber: [0.75, 0.2, 0.01, 0.1, 0, 0, 0],
  redpaint: [0.55, 0.012, 0.012, 0.3, 0, 0, 0],
  yellow: [0.85, 0.5, 0.01, 0.3, 0, 0, 0],
  blue: [0.02, 0.16, 0.6, 0.25, 0, 0, 0],
  plate: [0.62, 0.63, 0.62, 0.4, 0, 0, 0],
};

const BARE = [1, 1, 1, 0.46, 1, 1, 0]; // brushed steel instead of paint

// a line through points, smooth, but never past them; [x, y, 1] is a corner
export function curve(list) {
  if (typeof list === 'number') return () => list;
  const n = list.length;
  const d = list.slice(1).map((p, i) => (p[1] - list[i][1]) / (p[0] - list[i][0]));
  const side = (i, k) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (list[i][2]) return d[k];
    return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  };
  return (x) => {
    if (x <= list[0][0]) return list[0][1];
    if (x >= list[n - 1][0]) return list[n - 1][1];
    let i = 0;
    while (x > list[i + 1][0]) i++;
    const h = list[i + 1][0] - list[i][0];
    const t = (x - list[i][0]) / h;
    const [a, b] = [side(i, i) * h, side(i + 1, i) * h];
    const [p, q] = [list[i][1], list[i + 1][1]];
    return p + t * (a + t * (3 * (q - p) - 2 * a - b + t * (a + b - 2 * (q - p))));
  };
}

// ---------- shapes cut into the skin ----------
// distance to a closed outline, negative inside
function outline(p, r = 0) {
  const n = p.length;
  return (x, y) => {
    let best = 1e9;
    let odd = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = p[j];
      const [bx, by] = p[i];
      const [ex, ey, wx, wy] = [bx - ax, by - ay, x - ax, y - ay];
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1);
      best = min(best, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
    }
    return (odd ? -1 : 1) * sqrt(best) - r;
  };
}
const stroke = (p, w) => (x, y) => {
  let best = 1e9;
  for (let i = 1; i < p.length; i++) {
    const [[ax, ay], [bx, by]] = [p[i - 1], p[i]];
    const [ex, ey, wx, wy] = [bx - ax, by - ay, x - ax, y - ay];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1);
    best = min(best, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
  }
  return sqrt(best) - w / 2;
};
// a circle, or with a higher power a square with ever tighter corners
const round_ = (x, y, p) => (p ? (abs(x) ** p + abs(y) ** p) ** (1 / p) : hypot(x, y));
const HEAD = { side: [0, 1], front: [2, 1], rear: [2, 1], top: [0, 2], roof: [0, 2], flank: [0, 1] };
// "nose" and "stern" run round the corner of the car: [z + way back from the end, y]
const seen = (c, L) => {
  if (c.v === 'roof') return (v) => v.uv;
  if (c.v === 'nose') return (v) => [v.p[2] + v.p[0], v.p[1]];
  if (c.v === 'stern') return (v) => [v.p[2] + L - v.p[0], v.p[1]];
  const [i, j] = HEAD[c.v];
  return (v) => [v.p[i], v.p[j]];
};
// one cut: v view, m finish, p outline | c circle [a, b, r] | l line of width w; d depth
function cutter(f) {
  const r = f.r ?? 0;
  const shape = f.c ? (x, y) => round_(x - f.c[0], (y - f.c[1]) / (f.c[3] ?? 1), f.pow) - f.c[2] : f.l ? stroke(f.l, f.w) : outline(f.p, r);
  const pts = f.c ? [[f.c[0] - f.c[2], f.c[1] - f.c[2]], [f.c[0] + f.c[2], f.c[1] + f.c[2]]] : (f.p ?? f.l);
  const pad = f.c ? 0 : f.l ? f.w / 2 : r;
  const [xs, ys] = [pts.map((q) => q[0]), pts.map((q) => q[1])];
  return { ...f, shape, box: [min(...xs) - pad, max(...xs) + pad, min(...ys) - pad, max(...ys) + pad] };
}

class Soup {
  constructor(car) {
    this.car = car;
    this.half = car.L / 2;
    Object.assign(this, { pos: [], nor: [], col: [], look: [] });
  }
  finish(m) {
    if (Array.isArray(m)) return m;
    const f = m === 'paint' && this.car.bare ? BARE : LOOK[m];
    if (!f) throw new Error('no finish ' + m);
    return m === 'second' ? [...this.car.second, ...f.slice(3)] : f;
  }
  // corners and normals in authoring axes; both sides unless alone
  tri(m, a, b, c, na, nb = na, nc = na, alone = false) {
    const f = this.finish(m);
    const g = cross(sub(b, a), sub(c, a));
    if (dot(g, g) < 1e-13) return;
    [na, nb, nc] = [na, nb, nc].map((n) => unit(dot(n, n) < 1e-9 ? g : n));
    const flip = dot(g, na) + dot(g, nb) + dot(g, nc) < 0;
    for (const e of alone ? [1] : [1, -1]) {
      // s runs backwards in the finished car, which turns the winding once
      const turn = flip === e > 0;
      for (const [p, n] of turn ? [[a, na], [b, nb], [c, nc]] : [[a, na], [c, nc], [b, nb]]) {
        this.pos.push(this.half - p[0], p[1], p[2] * e);
        this.nor.push(round(-n[0] * 127), round(n[1] * 127), round(n[2] * e * 127), 0);
        this.col.push(round(sqrt(f[0]) * 255), round(sqrt(f[1]) * 255), round(sqrt(f[2]) * 255), 255);
        this.look.push(round(f[3] * 255), round(f[4] * 255), round(f[5] * 255), f[6]);
      }
    }
  }
  quad(m, a, b, c, d, n, alone) {
    const k = n ?? unit(cross(sub(b, a), sub(d, a)));
    this.tri(m, a, b, c, k, k, k, alone);
    this.tri(m, a, c, d, k, k, k, alone);
  }
  // a solid from sections: rings of equally many points, closed round
  skin(m, rings, { alone = false, caps = true, flat = false } = {}) {
    const n = rings[0].length;
    const mid = (r) => r.reduce((q, p) => [q[0] + p[0] / n, q[1] + p[1] / n, q[2] + p[2] / n], [0, 0, 0]);
    const mids = rings.map(mid);
    const out = rings.map((r, i) => {
      const along = unit(sub(mids[min(i + 1, rings.length - 1)], mids[max(i - 1, 0)]));
      return r.map((p, k) => {
        const t = sub(r[(k + 1) % n], r[(k + n - 1) % n]);
        let q = unit(cross(along, t));
        if (dot(q, sub(p, mids[i])) < 0) q = q.map((v) => -v);
        return q;
      });
    });
    for (let i = 1; i < rings.length; i++)
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n;
        const [a, b, c, d] = [rings[i - 1][k], rings[i - 1][j], rings[i][j], rings[i][k]];
        if (flat) {
          let q = unit(cross(sub(b, a), sub(d, a)));
          if (dot(q, sub(lerp(a, c, 0.5), lerp(mids[i - 1], mids[i], 0.5))) < 0) q = q.map((v) => -v);
          this.quad(m, a, b, c, d, q, alone);
        } else {
          this.tri(m, a, b, c, out[i - 1][k], out[i - 1][j], out[i][j], alone);
          this.tri(m, a, c, d, out[i - 1][k], out[i][j], out[i][k], alone);
        }
      }
    if (caps)
      for (const [i, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
        const q = unit(sub(mids[i], mids[o]));
        for (let k = 0; k < n; k++) this.tri(m, mids[i], rings[i][k], rings[i][(k + 1) % n], q, q, q, alone);
      }
  }
  // box from corner to corner; lean shifts the upper face along s
  box(m, [s0, y0, z0], [s1, y1, z1], { alone = false, lean = 0, pinch = 0 } = {}) {
    const p = (y, l, q) => [[s0 + l + q, y, z0 + q], [s1 + l - q, y, z0 + q], [s1 + l - q, y, z1 - q], [s0 + l + q, y, z1 - q]];
    this.skin(m, [p(y0, 0, 0), p(y1, lean, pinch)], { alone, flat: true });
  }
  rod(m, a, b, r, { sides = 10, alone = false, r2 = r, caps = true } = {}) {
    const d = unit(sub(b, a));
    const u = unit(cross(d, abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const w = cross(d, u);
    const ring = (c, q) => Array.from({ length: sides }, (_, k) => c.map((v, i) => v + (u[i] * cos((k / sides) * 2 * PI) + w[i] * sin((k / sides) * 2 * PI)) * q));
    this.skin(m, [ring(a, r), ring(b, r2)], { alone, caps });
  }
  // exhaust: a pipe one can look into, pointing backwards
  pipe(s, y, z, r, m = 'chrome', long = 0.16) {
    const ring = (x, q) => Array.from({ length: 14 }, (_, k) => [x, y + sin((k / 14) * 2 * PI) * q, z + cos((k / 14) * 2 * PI) * q]);
    this.skin(m, [ring(s - long, r), ring(s, r)], { caps: false, alone: !z });
    this.skin('gap', [ring(s - 0.03, r * 0.99), ring(s - 0.02, r * 0.88)], { alone: !z });
    for (let k = 0; k < 14; k++) this.quad(m, ring(s, r)[k], ring(s, r)[(k + 1) % 14], ring(s - 0.02, r * 0.87)[(k + 1) % 14], ring(s - 0.02, r * 0.87)[k], [1, 0, 0], !z);
  }
  ball(m, [s, y, z], [a, b, c], { alone = false, n = 10 } = {}) {
    const ring = (t) => Array.from({ length: n }, (_, k) => [s + cos(t) * a, y + sin(t) * sin((k / n) * 2 * PI) * b, z + sin(t) * cos((k / n) * 2 * PI) * c]);
    this.skin(m, Array.from({ length: 7 }, (_, i) => ring(0.12 + (i / 6) * (PI - 0.24))), { alone });
  }
  // rear wing: a blade across the car; line: [z, s, y] from the middle outwards
  wing(m, line, chord, thick = 0.03, tilt = 0.12) {
    const shape = [[0, 0.3], [0.12, 0.85], [0.4, 1], [0.75, 0.62], [1, 0.12], [0.75, -0.1], [0.3, -0.3], [0.06, -0.25]];
    const at = ([z, s, y, k = 1]) => shape.map(([a, b]) => [s + a * chord * k, y + b * thick + a * chord * k * tilt, z]);
    this.skin(m, line.map(at));
  }
  // a wheel hung on the tail
  spare(s, y, R, wide, m = 'alloy') {
    const o = { alone: true };
    this.rod('rubber', [s, y, 0], [s + wide * 0.86, y, 0], R, { sides: 32, ...o });
    this.rod('rubber', [s + wide * 0.86, y, 0], [s + wide, y, 0], R, { sides: 32, r2: R * 0.9, ...o });
    this.rod(m, [s + wide, y, 0], [s + wide + 0.012, y, 0], R * 0.66, { sides: 28, ...o });
    for (let k = 0; k < 6; k++) this.rod('gap', [s + wide + 0.01, y + sin(k * 1.047) * R * 0.42, cos(k * 1.047) * R * 0.42], [s + wide + 0.016, y + sin(k * 1.047) * R * 0.42, cos(k * 1.047) * R * 0.42], R * 0.13, { sides: 8, ...o });
  }
  // equal corners are stored once
  data() {
    const n = this.pos.length / 3;
    const size = 2 ** Math.ceil(Math.log2(n * 1.6 + 16));
    const slots = new Int32Array(size).fill(-1);
    const ints = this.pos.map((v) => round(v * 20000));
    const index = new Uint32Array(n);
    const keep = [];
    const { nor, col, look } = this;
    for (let i = 0; i < n; i++) {
      const [a, b] = [i * 3, i * 4];
      let h = (Math.imul(ints[a], 73856093) ^ Math.imul(ints[a + 1], 19349663) ^ Math.imul(ints[a + 2], 83492791) ^ Math.imul(nor[b] + nor[b + 1] * 257 + nor[b + 2] * 65537, 40503) ^ Math.imul(col[b] + look[b] * 256, 2654435)) >>> 0;
      for (h %= size; ; h = (h + 1) % size) {
        const j = slots[h];
        if (j < 0) {
          slots[h] = i;
          index[i] = keep.length;
          keep.push(i);
          break;
        }
        const [c, d] = [j * 3, j * 4];
        if (ints[a] === ints[c] && ints[a + 1] === ints[c + 1] && ints[a + 2] === ints[c + 2] && [0, 1, 2].every((k) => nor[b + k] === nor[d + k] && col[b + k] === col[d + k]) && [0, 1, 2, 3].every((k) => look[b + k] === look[d + k])) {
          index[i] = index[j];
          break;
        }
      }
    }
    const take = (Kind, list, k) => {
      const out = new Kind(keep.length * k);
      keep.forEach((i, j) => {
        for (let q = 0; q < k; q++) out[j * k + q] = list[i * k + q];
      });
      return out;
    };
    return { position: take(Float32Array, this.pos, 3), normal: take(Int8Array, nor, 4), tone: take(Uint8Array, col, 4), look: take(Uint8Array, look, 4), index: keep.length < 65536 ? new Uint16Array(index) : index };
  }
}

// a skin as triangles that can be cut and stood upon
class Panel {
  constructor() {
    Object.assign(this, { p: [], uv: [], part: [], t: [], n: [] });
  }
  point(p, uv = null) {
    this.p.push(p);
    this.uv.push(uv);
    return this.p.length - 1;
  }
  face(a, b, c, part = 0) {
    this.t.push([a, b, c]);
    this.part.push(part);
  }
  // normals, pointing away from the given middle line
  settle(inside) {
    this.n = this.p.map(() => [0, 0, 0]);
    for (const t of this.t) {
      const [a, b, c] = t.map((i) => this.p[i]);
      let g = cross(sub(b, a), sub(c, a));
      const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
      if (dot(g, sub(m, inside(m))) < 0) g = g.map((v) => -v);
      for (const i of t) for (let k = 0; k < 3; k++) this.n[i][k] += g[k];
    }
    this.n = this.n.map((v, i) => unit(this.p[i][2] < 1e-4 ? [v[0], v[1], 0] : v));
    this.bins = {};
  }
  // where a view line meets the skin: [point, normal]
  drop(view, a, b) {
    const [i, j] = HEAD[view];
    const SIZE = 0.12;
    if (!this.bins[view]) {
      const m = (this.bins[view] = new Map());
      this.t.forEach((t, k) => {
        if (!facing(view, t.map((q) => this.n[q]), this.part[k])) return;
        const [xs, ys] = [t.map((q) => this.p[q][i]), t.map((q) => this.p[q][j])];
        for (let x = Math.floor(min(...xs) / SIZE); x <= max(...xs) / SIZE; x++)
          for (let y = Math.floor(min(...ys) / SIZE); y <= max(...ys) / SIZE; y++) {
            const key = x + ',' + y;
            if (!m.has(key)) m.set(key, []);
            m.get(key).push(k);
          }
      });
    }
    let best = null;
    const near = { side: (p) => p[2], flank: (p) => p[2], front: (p) => -p[0], rear: (p) => p[0], top: (p) => p[1], roof: (p) => p[1] }[view];
    for (const k of this.bins[view].get(Math.floor(a / SIZE) + ',' + Math.floor(b / SIZE)) ?? []) {
      const [A, B, C] = this.t[k].map((q) => this.p[q]);
      const d = (B[j] - C[j]) * (A[i] - C[i]) + (C[i] - B[i]) * (A[j] - C[j]);
      if (abs(d) < 1e-9) continue;
      const u = ((B[j] - C[j]) * (a - C[i]) + (C[i] - B[i]) * (b - C[j])) / d;
      const v = ((C[j] - A[j]) * (a - C[i]) + (A[i] - C[i]) * (b - C[j])) / d;
      if (u < -0.01 || v < -0.01 || u + v > 1.01) continue;
      const w = 1 - u - v;
      const at = (q, r, s) => [0, 1, 2].map((e) => q[e] * u + r[e] * v + s[e] * w);
      const p = at(A, B, C);
      if (!best || near(p) > near(best[0])) best = [p, unit(at(...this.t[k].map((q) => this.n[q])))];
    }
    return best;
  }
  // everything into the soup, cut by the features
  carve(soup, features, base, fine) {
    const cuts = features.map(cutter);
    for (const c of cuts) c.at = seen(c, soup.car.L);
    const emit = (tri, m, f) => {
      if (m === 'cut') return;
      if (f?.d) {
        const [i, k] = INTO[f.v];
        const q = tri.map(({ p }) => {
          const e = p.slice();
          e[i] += k * f.d;
          return e;
        });
        const g = unit(cross(sub(q[1], q[0]), sub(q[2], q[0])));
        const n = dot(g, tri[0].n) < 0 ? g.map((v) => -v) : g;
        soup.tri(m, ...q, n);
      } else soup.tri(m, tri[0].p, tri[1].p, tri[2].p, tri[0].n, tri[1].n, tri[2].n);
    };
    const vert = (p, n, uv) => ({ p, n, uv });
    const half = (a, b, t) => vert(lerp(a.p, b.p, t), unit(lerp(a.n, b.n, t)), a.uv && [mix(a.uv[0], b.uv[0], t), mix(a.uv[1], b.uv[1], t)]);
    const work = (tri, k, list, m, f, deep) => {
      if (k === list.length) return emit(tri, m, f);
      const c = list[k];
      const { at } = c;
      const grain = c.l ? min(fine, c.w * 0.9) : fine; // narrow strips need smaller pieces
      const level = c.level ?? 0;
      const d = tri.map((v) => c.shape(...at(v)) - level);
      const e = [0, 1, 2].map((i) => hypot(...sub(tri[i].p, tri[(i + 1) % 3].p)));
      const long = max(...e);
      // halve it while the outline bends within it
      const i = e.indexOf(long);
      const [A, B, C] = [tri[i], tri[(i + 1) % 3], tri[(i + 2) % 3]];
      const M = half(A, B, 0.5);
      const bend = () => max(abs(c.shape(...at(M)) - level - (d[i] + d[(i + 1) % 3]) / 2), ...[[B, C, 1, 2], [C, A, 2, 0]].map(([a, b, j, k]) => abs(c.shape(...at(half(a, b, 0.5))) - level - (d[(i + j) % 3] + d[(i + k) % 3]) / 2)));
      if (deep < 12 && long > grain && min(...d.map(abs)) < long && (bend() > fine * 0.045 || (c.l && min(...d) < c.w && long > grain * 1.5))) {
        work([A, M, C], k, list, m, f, deep + 1);
        work([M, B, C], k, list, m, f, deep + 1);
        return;
      }
      const inside = d.filter((v) => v < 0).length;
      if (inside === 0) return work(tri, k + 1, list, m, f, 0);
      if (inside === 3) return work(tri, k + 1, list, c.m, c, 0);
      const one = inside === 1 ? d.findIndex((v) => v < 0) : d.findIndex((v) => v >= 0);
      const [D, E, F] = [tri[one], tri[(one + 1) % 3], tri[(one + 2) % 3]];
      const [a, b, q] = [d[one], d[(one + 1) % 3], d[(one + 2) % 3]];
      const [P, Q] = [half(D, E, a / (a - b)), half(D, F, a / (a - q))];
      const [x, y] = inside === 1 ? [[c.m, c], [m, f]] : [[m, f], [c.m, c]];
      work([D, P, Q], k + 1, list, ...x, 0);
      work([P, E, F], k + 1, list, ...y, 0);
      work([P, F, Q], k + 1, list, ...y, 0);
      if (c.d && c.m !== 'cut') {
        // the wall round a hollow
        const [ix, s] = INTO[c.v];
        const down = (v) => v.p.map((o, j) => (j === ix ? o + s * c.d : o));
        const h = sub(D.p, P.p).map((o) => (inside === 1 ? o : -o));
        const w = unit(cross(sub(Q.p, P.p), [0, 1, 2].map((j) => (j === ix ? s : 0))));
        const g = dot(w, h) < 0 ? w.map((o) => -o) : w;
        soup.quad(c.m, P.p, Q.p, down(Q), down(P), g);
      }
    };
    this.t.forEach((t, i) => {
      const tri = t.map((q) => vert(this.p[q], this.n[q], this.uv[q]));
      const list = cuts.filter((c) => {
        if (!facing(c.v, tri.map((v) => v.n), this.part[i], c.wrap)) return false;
        const at = tri.map(c.at);
        const [x, y] = [at.map((q) => q[0]), at.map((q) => q[1])];
        if (c.from && max(...tri.map((v) => v.p[0])) < c.from) return false;
        if (c.far && min(...tri.map((v) => v.p[0])) > c.far) return false;
        return max(...x) > c.box[0] && min(...x) < c.box[1] && max(...y) > c.box[2] && min(...y) < c.box[3];
      });
      work(tri, 0, list, base, null, 0);
    });
  }
  // a narrow line lying on the skin
  ribbon(soup, m, view, line, w, lift = 0.0015) {
    const pts = [];
    for (let i = 1; i < line.length; i++) {
      const n = max(1, Math.ceil(hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) / 0.04));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) pts.push([mix(line[i - 1][0], line[i][0], k / n), mix(line[i - 1][1], line[i][1], k / n)]);
    }
    const on = pts.map((p) => this.drop(view, ...p));
    let last = null;
    on.forEach((q, i) => {
      const next = on[i + 1] ?? q;
      const prev = on[i - 1] ?? q;
      if (!q || !next || !prev) return (last = null);
      const along = unit(sub(next[0], prev[0]));
      const across = unit(cross(along, q[1]));
      const [a, b] = [-1, 1].map((e) => q[0].map((v, k) => v + across[k] * e * w * 0.5 + q[1][k] * lift));
      if (last && hypot(...sub(q[0], last[3])) < 0.2) soup.quad(m, last[0], last[1], b, a, q[1]);
      last = [a, b, q[1], q[0]];
    });
  }
}
const INTO = { nose: [0, 1], stern: [0, -1], side: [2, -1], flank: [2, -1], front: [0, 1], rear: [0, -1], top: [1, -1], roof: [1, -1] };
function facing(view, n, part, wrap = 0.14) {
  const mean = (k) => (n[0][k] + n[1][k] + n[2][k]) / 3;
  if (view === 'roof' || view === 'flank') return part === view;
  if (part === 'roof' || part === 'flank') return false;
  if (view === 'nose') return mean(0) < 0.05 && mean(1) < 0.93;
  if (view === 'stern') return mean(0) > -0.05 && mean(1) < 0.93;
  return view === 'side' ? mean(2) > wrap : view === 'top' ? mean(1) > wrap : view === 'front' ? mean(0) < -wrap : mean(0) > wrap;
}

// ---------- the two big skins ----------
function bodyOf(c, step) {
  const { L } = c;
  const [T, C, W, Y, S, Z] = ['top', 'crest', 'wide', 'waist', 'sill', 'crestZ'].map((k) => curve(c[k] ?? 0.76));
  const tuck = curve(c.tuck ?? 0.06);
  const soft = 1 - (c.sharp ?? 0.2);
  const wide = c.W / 2;
  const ends = [{ bow: 0.25, pow: 2.4, d: 0.8, r: 0.08, rake: [[0, 0]], ...c.nose }, { bow: 0.12, pow: 3, d: 0.6, r: 0.06, rake: [[0, 0]], ...c.tail }].map((e) => ({ ...e, rake: curve(e.rake.length > 1 ? e.rake : 0) }));
  const shift = (s, y, z) => {
    const f = ends.map((e, i) => {
      const q = i ? L - s : s;
      return q < e.d ? (1 - q / e.d) ** 2 * (e.bow * (abs(z) / wide) ** e.pow + e.rake(y)) : 0;
    });
    return s + f[0] - f[1];
  };
  const N = step < 0.05 ? [5, 5, 8] : step < 0.1 ? [3, 3, 5] : [2, 2, 3];
  const section = (s) => {
    let o = 0;
    ends.forEach((e, i) => {
      const q = i ? L - s : s;
      if (q < e.r) o = e.r * (1 - sqrt(max(0, 1 - (1 - q / e.r) ** 2)));
    });
    const w = W(s) - o;
    const [t, k] = [T(s) - o, C(s) - o];
    const lo = S(s) + o * 0.5;
    const y = clamp(Y(s), lo + 0.06, k - 0.03);
    const cz = Z(s) * w;
    const u = tuck(s);
    const q = [[0, t], [cz * 0.55, mix(t, k, c.dish ?? 0.42)], [cz, k], [w, y], [w - u * 0.35, mix(y, lo, 0.5)], [w - u, lo]];
    const out = [];
    const tan = (i) => {
      const a = q[i - 1] ?? [-q[1][0], q[1][1]];
      const b = q[i + 1] ?? q[i];
      return [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2];
    };
    [N[0], N[1], N[2], N[0], N[1]].forEach((n, i) => {
      const [a, b, ta, tb] = [q[i], q[i + 1], tan(i), tan(i + 1)];
      const line = [b[0] - a[0], b[1] - a[1]];
      const len = hypot(...line);
      const m = (v) => {
        const l = hypot(...v) || 1;
        const k = min(1, len / l);
        return [mix(line[0], v[0] * k, soft), mix(line[1], v[1] * k, soft)];
      };
      const [p, r] = [m(ta), m(tb)];
      for (let j = 0; j < n; j++) {
        const t = j / n;
        const h = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, 3 * t * t - 2 * t ** 3, t ** 3 - t * t];
        out.push([0, 1].map((x) => a[x] * h[0] + p[x] * h[1] + b[x] * h[2] + r[x] * h[3]));
      }
    });
    for (let j = 0; j <= N[2]; j++) out.push([mix(w - u, 0, (j / N[2]) ** 0.7), lo - 0.005 * min(1, j)]);
    return out;
  };
  const list = [];
  const [r0, r1] = [ends[0].r, ends[1].r];
  const m = step < 0.05 ? 5 : 3;
  for (let i = 0; i < m; i++) list.push(r0 * (1 - cos(((i / m) * PI) / 2)));
  const n = Math.ceil((L - r0 - r1) / step);
  for (let i = 0; i <= n; i++) list.push(r0 + ((L - r0 - r1) * i) / n);
  for (let i = m - 1; i >= 0; i--) list.push(L - r1 * (1 - cos(((i / m) * PI) / 2)));
  const body = new Panel();
  const rows = list.map((s) => section(s).map(([z, y]) => body.point([shift(s, y, z), y, z])));
  const K = rows[0].length - 1;
  for (let i = 1; i < rows.length; i++)
    for (let k = 0; k < K; k++) {
      const [a, b, d, e] = [rows[i - 1][k], rows[i][k], rows[i][k + 1], rows[i - 1][k + 1]];
      body.face(a, b, d);
      body.face(a, d, e);
    }
  // both ends, closed by upright strips that keep the same bow
  for (const [row, s] of [[rows[0], 0], [rows.at(-1), L]]) {
    const J = step < 0.05 ? 14 : step < 0.1 ? 7 : 4;
    let before = null;
    for (let k = 0; k <= K / 2; k++) {
      const [a, b] = [body.p[row[k]], body.p[row[K - k]]];
      const col = Array.from({ length: J + 1 }, (_, j) => {
        if (j === 0) return row[k];
        if (j === J) return row[K - k];
        if (k === K / 2) return row[k];
        const [z, y] = [mix(a[2], b[2], j / J), mix(a[1], b[1], j / J)];
        return body.point([shift(s, y, z), y, z]);
      });
      if (before) for (let j = 0; j < J; j++) {
        body.face(before[j], col[j], col[j + 1]);
        body.face(before[j], col[j + 1], before[j + 1]);
      }
      before = col;
    }
  }
  body.settle((p) => [clamp(p[0], 0.55, L - 0.55), clamp(p[1], 0.36, 0.5), min(p[2] * 0.5, 0.45)]);
  return body;
}
function cabinOf(c, step) {
  const q = c.cabin;
  const top = curve(q.roof);
  const [base, edge, foot] = [curve(q.base), curve(q.edge), curve(q.foot)];
  const [s0, s1] = [q.roof[0][0], q.roof.at(-1)[0]];
  const high = max(...q.roof.map((p) => p[1]));
  const crown = q.crown ?? 0.05;
  const n = Math.ceil((s1 - s0) / step);
  const [A, B] = step < 0.05 ? [9, 7] : step < 0.1 ? [5, 3] : [3, 2];
  const cab = new Panel();
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const s = mix(s0, s1, i / n);
    const y = top(s);
    const lo = foot(s);
    const k = clamp((y - lo) / (high - lo), 0, 1);
    const e = mix(base(s), edge(s), k);
    const bow = (z) => {
      const f = clamp(1 - (s - s0) / (q.fade ?? 1), 0, 1) ** 1.5;
      const g = clamp(1 - (s1 - s) / (q.fade2 ?? 1), 0, 1) ** 1.5;
      return s + (f * (q.bow ?? 0.22) - g * (q.bow2 ?? 0.1)) * (z / base(s)) ** 2;
    };
    const drop = crown * k ** 0.5;
    const out = [];
    for (let j = 0; j <= A; j++) {
      const t = j / A;
      const z = e * t;
      out.push(cab.point([bow(z), y - drop * t ** 2.6, z], [s, t * 0.7]));
    }
    // the side starts with its own points: a clear edge along the roof
    for (let j = 0; j <= B; j++) {
      const t = j / B;
      const z = mix(e, base(s), t) + (q.swell ?? 0.02) * k * sin(t * PI);
      out.push(cab.point([bow(z), mix(y - drop, lo, t), z], [s, 0]));
    }
    return out;
  });
  for (let i = 1; i <= n; i++)
    for (let k = 0; k < A + B + 1; k++) {
      if (k === A) continue;
      const part = k < A ? 'roof' : 'flank';
      const [a, b, d, e] = [rows[i - 1][k], rows[i][k], rows[i][k + 1], rows[i - 1][k + 1]];
      cab.face(a, b, d, part);
      cab.face(a, d, e, part);
    }
  cab.settle((p) => [clamp(p[0], s0 + 0.9, s1 - 0.9), 0.6, 0]);
  // a rounded edge: both sides of the seam share half of each other's light
  for (const r of rows) {
    const [a, b] = [cab.n[r[A]], cab.n[r[A + 1]]];
    const m = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
    cab.n[r[A]] = unit(lerp(a, m, 0.6));
    cab.n[r[A + 1]] = unit(lerp(b, m, 0.6));
  }
  return cab;
}

// ---------- wheels ----------
// rim: { n spokes, w width at the hub and at the rim, twin: gap angle, m finish, lip, deep, kind }
function wheel(soup, s, out, R, wide, rim, fine) {
  const N = fine > 1 ? 40 : fine ? 20 : 12;
  const at = (r, a, z) => [s + cos(a) * r, R + sin(a) * r, z];
  const lathe = (m, rows, inward = false) => {
    for (let i = 1; i < rows.length; i++) {
      const [[r0, z0], [r1, z1]] = [rows[i - 1], rows[i]];
      const l = hypot(r1 - r0, z1 - z0) || 1;
      let [nr, nz] = [-(z1 - z0) / l, (r1 - r0) / l];
      if (inward ? nr > 0 : nr < 0 || (nr === 0 && nz < 0)) [nr, nz] = [-nr, -nz];
      for (let k = 0; k < N; k++) {
        const [a, b] = [(k / N) * 2 * PI, ((k + 1) / N) * 2 * PI];
        const [na, nb] = [a, b].map((q) => [cos(q) * nr, sin(q) * nr, nz]);
        soup.tri(m, at(r0, a, z0), at(r0, b, z0), at(r1, b, z1), na, nb, nb);
        soup.tri(m, at(r0, a, z0), at(r1, b, z1), at(r1, a, z1), na, nb, na);
      }
    }
  };
  const r = R * (rim.size ?? 0.74);
  const inn = out - wide;
  const face = (m, r0, r1, z) => {
    for (let k = 0; k < N; k++) {
      const [a, b] = [(k / N) * 2 * PI, ((k + 1) / N) * 2 * PI];
      soup.quad(m, at(r0, a, z), at(r1, a, z), at(r1, b, z), at(r0, b, z), [0, 0, 1]);
    }
  };
  lathe('rubber', [[R * 0.93, inn], [R, inn + 0.03], [R, out - 0.03], [R * 0.965, out - 0.008], [(R + r) / 2, out], [r, out - 0.01]]);
  // the side towards the middle of the car
  for (let k = 0; k < N; k++) soup.tri('rubber', at(0, 0, inn + 0.02), at(R * 0.93, (k / N) * 2 * PI, inn), at(R * 0.93, ((k + 1) / N) * 2 * PI, inn), [0, 0, -1]);
  if (rim.band && fine) face(rim.band, r + (R - r) * 0.3, r + (R - r) * 0.55, out + 0.002);
  if (!fine) {
    face(rim.m, 0, r, out - 0.015);
    return;
  }
  const lip = rim.lip ?? rim.m;
  const deep = rim.deep ?? 0.05;
  lathe(lip, [[r, out - 0.01], [r * 0.955, out - 0.008]]);
  lathe(rim.barrel ?? lip, [[r * 0.955, out - 0.008], [r * 0.9, out - 0.16]], true);
  face('gap', 0, r * 0.9, out - 0.15);
  if (fine > 1) {
    face('disc', r * 0.3, r * 0.8, out - 0.12);
    // brake caliper, towards the middle of the car
    const c0 = s < soup.car.L / 2 ? 0 : PI;
    for (let k = 0; k < 5; k++) {
      const [a, b] = [k, k + 1].map((q) => c0 - 0.5 + (q / 5) * 1);
      soup.quad(rim.caliper ?? 'dark', at(r * 0.55, a, out - 0.1), at(r * 0.86, a, out - 0.1), at(r * 0.86, b, out - 0.1), at(r * 0.55, b, out - 0.1), [0, 0, 1]);
    }
  }
  const z0 = out - deep;
  if (rim.kind === 'dish') {
    // a pressed disc with round holes
    face(rim.m, r * 0.18, r * 0.42, z0);
    lathe(rim.m, [[r * 0.42, z0], [r * 0.86, z0 - 0.012], [r * 0.955, out - 0.014]]);
    for (let i = 0; i < rim.n; i++) {
      const a = (i / rim.n) * 2 * PI + PI / 2;
      const hole = r * (rim.hole ?? 0.2);
      const c = r * 0.62;
      for (let k = 0; k < 12; k++) {
        const p = (q) => at(0, 0, 0).map((_, j) => [s + cos(a) * c + cos(q) * hole, R + sin(a) * c + sin(q) * hole, z0 + 0.008][j]);
        soup.tri('gap', [s + cos(a) * c, R + sin(a) * c, z0 + 0.008], p((k / 12) * 2 * PI), p(((k + 1) / 12) * 2 * PI), [0, 0, 1]);
      }
    }
  } else {
    const [w0, w1] = rim.w ?? [0.05, 0.035];
    const spoke = (a, b, u, v, thick) => {
      // from angle a at the hub to angle b at the rim
      const rows = [[r * 0.14, u, z0], [r * 0.5, mix(u, v, 0.55), z0 - (rim.bend ?? 0.012)], [r * 0.93, v, out - 0.02]];
      const rings = rows.map(([q, w, z], i) => {
        const d = [a, mix(a, b, 0.5), b][i];
        const [c, t] = [cos(d), sin(d)];
        return [[-1, -thick], [-0.7, 0], [0.7, 0], [1, -thick]].map(([e, dz]) => [s + c * q - t * e * w * 0.5, R + t * q + c * e * w * 0.5, z + dz]);
      });
      soup.skin(rim.m, rings, { caps: false, flat: true });
    };
    const wire = rim.kind === 'wire';
    for (let i = 0; i < rim.n; i++) {
      const a = (i / rim.n) * 2 * PI + (rim.turn ?? PI / 2);
      if (wire) spoke(a, a + (i % 2 ? 0.35 : -0.35), 0.006, 0.006, 0.004);
      else if (rim.twin) for (const e of [-1, 1]) spoke(a + (e * rim.twin * (rim.fork ? 0.15 : 0.9)) / 1, a + e * rim.twin, w0 * (rim.fork ? 0.7 : 1), w1, 0.03);
      else spoke(a, a + (rim.sweep ?? 0), w0, w1, 0.03);
    }
  }
  const hub = r * (rim.hub ?? 0.17);
  lathe(rim.cap ?? rim.m, [[hub, z0 - 0.02], [hub, z0 + 0.006], [hub * 0.7, z0 + (rim.nut ?? 0.012)]]);
  face(rim.cap ?? rim.m, 0, hub * 0.7, z0 + (rim.nut ?? 0.012));
}

// fine: 2 close by, 1 some way off, 0 far; returns plain arrays
export function buildCar(c, fine = 2) {
  const step = [0.26, 0.09, 0.055][fine];
  const cell = [0.24, 0.055, 0.03][fine];
  const soup = new Soup(c);
  const body = bodyOf(c, step);
  const axles = [[c.axle, c.rf, c.archF ?? c.rf + 0.045, c.tf ?? 0.25, 0], [c.axle + c.wb, c.rr, c.archR ?? c.rr + 0.045, c.tr ?? 0.29, 1]];
  const keep = (f) => fine === 2 || (fine === 1 ? !f.small : f.big || f.m === 'glass' || (!f.small && !f.d));
  const arches = axles.map(([s, r, a, , i]) => ({ v: 'side', m: 'cut', c: [s, r, a, i ? c.archY : undefined], pow: c.archPow, wrap: c.open ? 0.3 : -0.9 }));
  // plastic round the arches
  const clad = c.clad ? axles.map(([s, r, a, , i]) => ({ v: 'side', m: c.cladM ?? 'matt', c: [s, r, a + c.clad, i ? c.archY : undefined], pow: c.archPow })) : [];
  body.carve(soup, [...(c.cuts ?? []).filter((f) => f.v !== 'roof' && f.v !== 'flank' && keep(f)).map((f) => (f.v === 'rear' || f.v === 'stern' ? { from: c.L - 1.4, ...f } : f.v === 'nose' ? { far: 1.3, ...f } : f)), ...clad, ...arches], 'paint', cell);
  // inside of the arches
  for (const [s, r, a, , i] of axles) {
    const n = [10, 18, 36][fine];
    const k = i ? (c.archY ?? 1) : 1;
    let last = null;
    for (let j = 0; j <= n; j++) {
      const t = -0.35 + (j / n) * (PI + 0.7);
      const e = 2 / (c.archPow ?? 2);
      const [x, y] = [s + Math.sign(cos(t)) * abs(cos(t)) ** e * a, r + Math.sign(sin(t)) * abs(sin(t)) ** e * a * k];
      const on = body.drop('side', x + (x > s ? 0.004 : -0.004), y + 0.006);
      const z = on ? on[0][2] : (last?.[1][2] ?? null);
      if (z === null) continue;
      const now = [[x, y, z - 0.45], [x, y, z - 0.03], [x, y, z]];
      if (last) {
        const q = [-cos(t), -sin(t), 0];
        soup.quad('gap', last[0], last[1], now[1], now[0], q);
        soup.quad(c.lip ?? 'paint', last[1], last[2], now[2], now[1], q);
      }
      last = now;
    }
    const z = c.W / 2 - 0.42;
    const y = curve(c.sill)(s) + 0.02;
    soup.quad('gap', [s - a, y, z], [s + a, y, z], [s + a, r + a * 0.95, z], [s - a, r + a * 0.95, z], [0, 0, 1]);
  }
  const cab = cabinOf(c, step);
  cab.carve(soup, (c.cuts ?? []).filter((f) => (f.v === 'roof' || f.v === 'flank') && keep(f)), c.cabin.m ?? 'paint', cell);
  const on = { side: body, front: body, rear: body, top: body, roof: cab, flank: cab };
  for (const l of c.lines ?? []) {
    if (fine === 2 || (fine === 1 && l.w > 0.012)) (on[l.v] ?? body).ribbon(soup, l.m ?? 'gap', l.v, l.l, l.w ?? 0.008, l.lift);
  }
  for (const [s, r, , t, i] of axles) {
    const z = (i ? c.trackR : c.trackF) ?? c.W / 2 - 0.03;
    wheel(soup, s, z, r, t, i ? (c.rimR ?? c.rim) : c.rim, fine);
  }
  c.more?.(soup, { body, cab, fine });
  return soup.data();
}
