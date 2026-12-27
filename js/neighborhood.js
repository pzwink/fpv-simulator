// A leafy residential neighbourhood in Ohio at full size, on its real ground.
// Streets, drives and house outlines come from OpenStreetMap; roof shapes,
// chimneys, porches, trees, parked cars and overhead lines from public laser scans; wall
// materials and roof colours from public records (art/neighborhood.py). Paint,
// windows, doors and porch posts of the fronts were noted down by eye from public
// photographs; the sides and the back are modelled freely, as in the 1920s.
import * as THREE from '../vendor/three.module.js';
import { CampusWorld, NO_RACE, Shell, canvas, lambert, pairs, parked, toLine, within } from './campus.js';
import { known as painted, landmarks, pavement, replaced, taken } from './landmarks.js';
import { Cavern, touch } from './cavern.js';
import { Kid } from './kid.js';
import { BOUNDS, FIELD, HOLE, groundAt, hood, standAt } from './place.js';
import { shared, surface } from './surfaces.js';
import { Grass, Nature, chance } from './foliage.js';
import { Scatter } from './kit.js';
import { addSky, HAZE } from './landscape.js';
import { watery } from './scenery.js';

const HASH = 24; // as in campus.js
const [FLAT, ALONG, ACROSS, HIP, BARN, BARN2, SHED] = [0, 1, 2, 3, 4, 5, 6];
const WHITE = [0.66, 0.655, 0.63];

// ---------- one wing of a house: a rectangle with a roof ----------
// u runs along the house, v across; heights are metres above its own ground.
export function wing([kind, x, z, a, b, lo, hi, off, tone = -1, open], yaw) {
  return { kind, x: x / 10, z: z / 10, a: a / 10, b: b / 10, lo: lo / 10, hi: hi / 10, off: off / 100, tone, open, c: Math.cos(yaw), s: Math.sin(yaw) };
}
const barn = (t) => (t < 0.32 ? (t / 0.32) * 0.62 : 0.62 + ((t - 0.32) / 0.68) * 0.38);
export function roofAt(w, u, v) {
  const { kind, a, b, lo, hi, off } = w;
  if (kind === FLAT) return hi;
  const wide = 1 + Math.abs(off);
  let t;
  if (kind === ALONG) t = 1 - Math.abs(v / b - off) / wide;
  else if (kind === ACROSS) t = 1 - Math.abs(u / a - off) / wide;
  else if (kind === HIP) t = Math.min(1, Math.min(a - Math.abs(u), b - Math.abs(v)) / (Math.min(a, b) * (1 - off))); // off: cut flat on top
  else if (kind === BARN) t = barn(1 - Math.abs(v) / b);
  else if (kind === BARN2) t = barn(1 - Math.abs(u) / a);
  else t = (1 + [u / a, v / b, -u / a, -v / b][kind - SHED]) / 2;
  return lo + (hi - lo) * t;
}
const local = (w, x, z) => [(x - w.x) * w.c + (z - w.z) * w.s, -(x - w.x) * w.s + (z - w.z) * w.c];
const world = (w, u, v) => [w.x + u * w.c - v * w.s, w.z + u * w.s + v * w.c];

// ---------- windows and doors, eight to a picture ----------
function openings() {
  return canvas(1024, 512, (g) => {
    g.fillStyle = '#e9e7e0';
    g.fillRect(0, 0, 1024, 512);
    const pane = (x, y, w, h, seed) => {
      const r = g.createLinearGradient(x, y, x + w * 0.4, y + h);
      const k = 30 + 26 * chance(seed, 1);
      r.addColorStop(0, `rgb(${k + 44},${k + 58},${k + 70})`);
      r.addColorStop(0.55, `rgb(${k + 8},${k + 14},${k + 20})`);
      r.addColorStop(1, `rgb(${k},${k + 5},${k + 8})`);
      g.fillStyle = r;
      g.fillRect(x, y, w, h);
    };
    // four double-hung windows: plain, over-and-under bars, blind, curtains
    for (let i = 0; i < 4; i++) {
      const x = i * 256;
      g.fillStyle = '#c9c6bd';
      g.fillRect(x + 14, 14, 228, 228);
      pane(x + 26, 24, 204, 98, i + 3);
      pane(x + 26, 134, 204, 98, i + 9);
      if (i === 2) {
        g.fillStyle = '#cfc9b8';
        g.fillRect(x + 26, 24, 204, 74);
        g.fillStyle = 'rgba(0,0,0,.10)';
        for (let y = 24; y < 98; y += 8) g.fillRect(x + 26, y, 204, 2);
      }
      if (i === 3) {
        g.fillStyle = 'rgba(214,206,190,.72)';
        for (const o of [26, 178]) g.fillRect(x + o, 24, 52, 208);
      }
      g.fillStyle = '#e4e1d8';
      g.fillRect(x + 20, 120, 216, 14);
      if (i === 1) for (const o of [92, 158]) g.fillRect(x + o, 24, 6, 98);
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fillRect(x + 26, 24, 204, 7);
      g.fillRect(x + 6, 246, 244, 5);
    }
    // two front doors
    ['#dddddd', '#27394a'].forEach((color, i) => {
      const x = i * 256;
      g.fillStyle = color;
      g.fillRect(x + 28, 270, 200, 242);
      g.fillStyle = 'rgba(0,0,0,.28)';
      for (const [u, v, w, h] of [[52, 402, 64, 90], [140, 402, 64, 90]]) g.fillRect(x + u, v, w, h);
      pane(x + 52, 290, 152, 88, i + 20);
      g.fillStyle = color;
      for (const u of [100, 150]) g.fillRect(x + u, 290, 6, 88);
      g.fillStyle = '#c9a24e';
      g.fillRect(x + 208, 396, 9, 16);
    });
    // two garage doors
    for (let i = 0; i < 2; i++) {
      const x = 512 + i * 256;
      g.fillStyle = i ? '#cfc8b8' : '#dedcd5';
      g.fillRect(x + 10, 266, 236, 246);
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 4; k++) {
          const [u, v] = [x + 18 + k * 57, 274 + r * 60];
          if (i && r === 0) pane(u, v + 4, 48, 42, k);
          else {
            g.fillStyle = 'rgba(0,0,0,.16)';
            g.fillRect(u, v, 48, 48);
            g.fillStyle = i ? '#d8d1c1' : '#e8e6df';
            g.fillRect(u + 4, v + 4, 44, 44);
          }
        }
    }
  });
}

// the football field: u across it, v down it, metres from its middle
const onField = (u, v) => [u * 0.998 - v * 0.062, u * 0.062 + v * 0.998];
const TURF = [[-31, -57.5], [32, -57.5], [32, 57.5], [-31, 57.5]];
const TRACK = [32.7, 39.3]; // radius of the bends, inner and outer edge
const STRAIGHT = 47.9; // half the length of the straights
// what stands round it, measured in the scan
const STANDS = [
  [-48.6, -2.9, 40, 12, 0.55, 0.32, -1, 0],
  [42.6, 2.3, 33, 6, 0.1, 0.26, 1, 0],
  [43.8, -22, 10, 5, 0.1, 0.26, 1, 0],
  [5, -74, 18, 8, 0.1, 0.26, 0, -1],
];
const PRESS = [-55.7, -2.9, 3.4, 13, 5.2, 8.7]; // x, z, width, length, floor, roof
const MASTS = [[-42, -35, 29.5], [-50, 31.6, 31], [43.8, -32.5, 27], [39.8, 34, 24.5]];
const BOARD = [1.5, -100.7, 8, 2.6, 6.2]; // x, z, width, lower and upper edge
const CELLS = { window: [0, 0.5], door: [0, 0], garage: [0.5, 0] }; // left, bottom

// what the notes on a front say: [wall below, its colour, wall above, its colour,
// trim, shutters, front door, kind of porch, its posts, its rail, ground floor, upper floor]
// colours 0xrrggbb or -1 (of bricks and stones: against the picture of bricks);
// kind of the wall above + 10: only the gable; the openings from left to right as seen from the street
// (0 blank, 1 to 3 windows side by side, then bay window, door, garage door, dormer, brick chimney)
const [, SIDING, BRICK, STUCCO, STONE] = [0, 1, 2, 3, 4];
const [NO_PORCH, STOOP, FULL, HALF, CLOSED] = [0, 1, 2, 3, 4];
const [PIERS, PILLARS, COLUMNS, SQUARE, ROCKS, IRON] = [1, 2, 3, 4, 5, 6];
const [BLANK, SINGLE, PAIR, TRIPLE, BAY, DOOR, GARAGE, DORMER, FLUE] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const dyed = (c, k = 0.8) => {
  const rgb = [c >> 16, (c >> 8) & 255, c & 255];
  if (k === 4) return rgb.map((q) => Math.max(0.022, (q / 255) ** 2 * k));
  // paint outdoors looks a little greyer, and never quite black
  const t = rgb.map((q) => (q / 255) ** 1.75);
  const grey = (t[0] + t[1] + t[2]) / 3;
  return t.map((q) => 0.014 + (q * 0.84 + grey * 0.16) * k * 0.98);
};

// a roof colour as seen from the air, in the light of the simulator
const seen = (tone) => {
  const [r, g, b] = [tone >> 16, (tone >> 8) & 255, tone & 255];
  // the trees tint grey shingles green in the pictures; a roof that is green stays so
  const own = g > 1.25 * Math.max(r, b) ? g : Math.min(g, ((r + b) / 2) * 1.01);
  return [r, own, b].map((q) => Math.max(0.018, (q / 255) ** 2.2 * 0.62));
};

export class NeighborhoodWorld extends CampusWorld {
  _build() {
    const s = this.scene;
    this.race = NO_RACE;
    this.nature = new Nature();
    this._light(0.00098);
    this.hemi.color.set('#bccde4');
    this.hemi.groundColor.set('#7b765c');
    this.hemi.intensity *= 1.3; // pale walls stay pale on the side away from the sun
    this.cells = new Map();
    this.shell = new Shell();
    this.grass = new Grass(s);
    this._pad();
    this._materials();
    this._ground();
    this._houses();
    landmarks(this);
    this._stadium();
    this._pools();
    this._railway();
    this._lines();
    this._trees();
    this._cars();
    this._outskirts();
    this.shell.build(s);
    this._buildHoverTarget();
    this.kid = new Kid(s);
    this.cavern = new Cavern(s);
    this._updateScenery = addSky(s);
  }

  ground(x, z, h) {
    return standAt(x, z, h);
  }

  // ---------- solid things ----------
  // a round bar between two points
  solidBar(a, b, thick) {
    const m = thick + 0.05;
    this._file({ bar: [a, b], thick }, Math.min(a[0], b[0]) - m, Math.max(a[0], b[0]) + m, Math.min(a[2], b[2]) - m, Math.max(a[2], b[2]) + m);
  }
  _touch(p, r, bulky = false) {
    const rock = this.cavern ? touch(p.x, p.y, p.z, r) : null;
    if (rock !== null) return rock;
    for (const q of this.cells.get(Math.floor(p.x / HASH) * 4096 + Math.floor(p.z / HASH)) ?? []) {
      if (q.wing) {
        const [u, v] = local(q.wing, p.x, p.z);
        const cu = Math.max(-q.wing.a, Math.min(q.wing.a, u));
        const cv = Math.max(-q.wing.b, Math.min(q.wing.b, v));
        const d = Math.hypot(u - cu, v - cv);
        if (d >= r || p.y < q.y0 - r) continue;
        const over = (p.y - q.base - roofAt(q.wing, cu, cv)) * 0.86; // roofs lean
        if (q.thick && over < -q.thick - r) continue; // a roof with a room below it
        if (over <= 0) return over > -0.8 ? 'Hit a roof' : 'Hit a building';
        if (d * d + over * over < r * r) return 'Hit a roof';
      } else if (q.ball) {
        if (!bulky && (p.x - q.x) ** 2 + ((p.y - q.y) / q.tall) ** 2 + (p.z - q.z) ** 2 < (q.ball + r) ** 2) return 'Hit a tree';
      } else if (q.bar) {
        const [a, b] = q.bar;
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const e = [p.x - a[0], p.y - a[1], p.z - a[2]];
        const t = Math.max(0, Math.min(1, (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
        if (Math.hypot(e[0] - t * d[0], e[1] - t * d[1], e[2] - t * d[2]) < r + q.thick) return 'Hit an obstacle';
      } else if (q.wire) {
        if (bulky) continue;
        const [a, b] = q.wire;
        const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
        const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[2]) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * (b[1] - a[1]), p.z - a[2] - t * dz) < r + 0.03) return 'Hit a power line';
      } else {
        const v = Math.max(0, q.y0 - p.y, p.y - q.y1);
        if (v >= r) continue;
        if (q.p) {
          const d = within(p.x, p.z, q.p) ? 0 : q.p.reduce((m, b, i) => Math.min(m, toLine(p.x, p.z, q.p.at(i - 1), b)), 1e9);
          if (d * d + v * v < r * r) return 'Hit an obstacle';
        } else if (!bulky && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < (q.r + r) ** 2) return 'Hit an obstacle';
      }
    }
    return false;
  }
  blocked(x, z, margin = 0) {
    if (Math.hypot(x, z) < 10 + margin || Math.hypot(x - HOLE.x, z - HOLE.z) < HOLE.r + 3 + margin) return true;
    return !!this._touch({ x, y: groundAt(x, z) + 1, z }, 2 + margin);
  }
  // a turned box that may be hit
  _block(mat, x, y0, z, w, h, d, color, yaw = 0, hard = true) {
    this.shell.box(mat, x, y0 + h / 2, z, w, h, d, color, yaw);
    if (!hard) return;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const at = (i, k) => [x + (i * w * c) / 2 + (k * d * s) / 2, z - (i * w * s) / 2 + (k * d * c) / 2];
    this.solidPoly([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], [], y0, y0 + h);
  }

  _materials() {
    this.siding = lambert('#ffffff', 'siding');
    this.brick = lambert('#ffffff', 'brick');
    this.stucco = lambert('#ffffff', 'plaster');
    this.trim = lambert('#ffffff', 'plain');
    this.stone = lambert('#ffffff', 'concrete');
    this.wood = lambert('#ffffff', 'planks');
    this.metal = lambert('#ffffff', 'metal');
    this.shingle = lambert('#ffffff', 'slate', { side: THREE.DoubleSide });
    this.open = lambert('#ffffff', 'plain', { map: openings(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.line = lambert('#ffffff', 'asphalt', { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    this.line.userData.flat = true;
    this.paint = lambert('#ffffff', 'plain', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.paint.userData.flat = true;
  }

  // ---------- ground: real heights, and one map that says what lies where ----------
  _ground() {
    const { side, cell, mid, high } = hood;
    const half = new Uint16Array(high.length);
    high.forEach((q, i) => (half[i] = THREE.DataUtils.toHalfFloat(q / 100)));
    const h = new THREE.DataTexture(half, side, side, THREE.RedFormat, THREE.HalfFloatType);
    h.minFilter = h.magFilter = THREE.LinearFilter;
    h.needsUpdate = true;
    shared.uHigh.value = h;

    const size = 4096;
    const k = size / FIELD;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#0f0';
    g.fillRect(0, 0, size, size);
    g.setTransform(k, 0, 0, k, size / 2 - BOUNDS.x * k, size / 2 - BOUNDS.z * k);
    g.lineJoin = g.lineCap = 'round';
    const stroke = (v, w, color) => {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      for (const q of pairs(v)) g.lineTo(...q);
      g.stroke();
    };
    const fill = (v, color) => {
      g.fillStyle = color;
      g.beginPath();
      for (const q of pairs(v)) g.lineTo(...q);
      g.fill();
    };
    // black = concrete, red = asphalt, green = lawn, blue = gravel, red + blue = court
    for (const v of hood.rails) stroke(v, 4.6, '#00f');
    for (const v of hood.courts) fill(v, '#f0f');
    for (const v of hood.pools) stroke([...v, v[0], v[1]], 3, '#000');
    for (const v of hood.lots) fill(v, '#f00');
    for (const v of pavement()) fill(v, '#000');
    for (const wanted of ['walk', 'drive', 'lane', 'road'])
      for (const [kind, w, v] of hood.roads) {
        if ((kind === 'main' ? 'road' : kind) !== wanted) continue;
        if (wanted === 'road') stroke(v, w / 10 + 0.7, '#000'); // concrete kerb and gutter
        else stroke(v, w / 10, wanted === 'walk' || (wanted === 'drive' && chance(v[0], v[1]) < 0.62) ? '#000' : '#f00');
      }
    for (const [kind, w, v] of hood.roads) if (kind === 'main' || kind === 'road') stroke(v, w / 10, '#f00');
    g.save(); // the running track and what lies inside it
    g.transform(0.998, 0.062, -0.062, 0.998, 0, 0);
    g.fillStyle = '#f00';
    g.beginPath();
    g.arc(0.6, STRAIGHT, TRACK[1], 0, Math.PI);
    g.arc(0.6, -STRAIGHT, TRACK[1], Math.PI, 0);
    g.fill();
    g.fillRect(0.6 - TRACK[1], -76, TRACK[1] - TRACK[0], 138);
    g.restore();
    fill(TURF.flatMap(([u, v]) => onField(u, v).map((q) => q * 10)), '#f0f');
    // bare earth round the hole in the lawn
    g.fillStyle = '#00f';
    g.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = HOLE.r + 1.6 + 1.3 * chance(i, 3);
      g.lineTo(HOLE.x + Math.cos(a) * r, HOLE.z + Math.sin(a) * r);
    }
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.anisotropy = 8;
    shared.uPlan.value = t;

    const turf = surface(new THREE.MeshLambertMaterial(), 'ground');
    const make = (n, step, sink) => {
      const pos = new Float32Array(n * n * 3);
      const idx = [];
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const x = mid[0] + (i - (n - 1) / 2) * step;
          const z = mid[1] + (j - (n - 1) / 2) * step;
          pos.set([x, groundAt(x, z) - sink, z], (j * n + i) * 3);
          if (!i || !j) continue;
          // the coarse ground stops just inside the edge of the fine one
          if (sink && Math.max(Math.abs(x - step / 2 - mid[0]), Math.abs(z - step / 2 - mid[1])) < FIELD / 2 - step) continue;
          const q = j * n + i;
          idx.push(q - n - 1, q - 1, q - n, q - n, q - 1, q);
        }
      const o = new THREE.BufferGeometry();
      o.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      o.setIndex(idx);
      o.computeVertexNormals();
      const m = new THREE.Mesh(o, turf);
      m.receiveShadow = true;
      m.userData.noBake = m.userData.whole = true;
      this.scene.add(m);
    };
    make(side, cell, 0);
    make(89, 52, 0.4);
    // double yellow line down the main street
    for (const [kind, , v] of hood.roads) {
      if (kind !== 'main') continue;
      const p = pairs(v);
      for (let i = 1; i < p.length; i++) {
        const [a, b] = [p[i - 1], p[i]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        const n = Math.ceil((l - 14) / 4);
        for (let j = 0; j < n; j++)
          for (const o of [-0.13, 0.13]) {
            const at = (u, w) => {
              const [x, z] = [a[0] + dx * u - dz * w, a[1] + dz * u + dx * w];
              return [x, groundAt(x, z) + 0.035, z];
            };
            const [f, e] = [7 + ((l - 14) * j) / n, 7 + ((l - 14) * (j + 1)) / n];
            this.shell.quad(this.line, at(f, o + 0.05), at(e, o + 0.05), at(e, o - 0.05), at(f, o - 0.05), [0.6, 0.41, 0.07]);
          }
      }
    }
  }

  // ---------- houses ----------
  // walls of a rectangle [u0, u1, v0, v1] up to the roof of wing w
  _walls(w, base, foot, [u0, u1, v0, v1], mat, color, lower) {
    const cuts = (lo, hi, own, off, half) => {
      const t = [lo, hi];
      if (own) for (const q of w.kind === ALONG || w.kind === ACROSS ? [off * half] : [0, -0.68 * half, 0.68 * half]) if (q > lo && q < hi) t.push(q);
      return t.sort((p, q) => p - q);
    };
    const us = cuts(u0, u1, w.kind === ACROSS || w.kind === BARN2, w.off, w.a);
    const vs = cuts(v0, v1, w.kind === ALONG || w.kind === BARN, w.off, w.b);
    const run = (list, at, flip) => {
      for (let i = 1; i < list.length; i++) {
        const [p, q] = flip ? [list[i], list[i - 1]] : [list[i - 1], list[i]];
        const [a, b] = [at(p), at(q)];
        const [A, B] = [world(w, ...a), world(w, ...b)];
        const face = (m, l0, l1, h0, h1, k) => this.shell.quad(m, [A[0], l0, A[1]], [B[0], l1, B[1]], [B[0], h1, B[1]], [A[0], h0, A[1]], k);
        const [h0, h1] = [base + roofAt(w, ...a), base + roofAt(w, ...b)];
        const mark = lower ? Math.min(h0, h1, base + lower.y) : foot;
        if (lower) face(lower.mat, foot, foot, mark, mark, lower.color);
        face(mat, mark, mark, h0, h1, color);
      }
    };
    run(us, (u) => [u, v1], false);
    run(us, (u) => [u, v0], true);
    run(vs, (v) => [u1, v], true);
    run(vs, (v) => [u0, v], false);
  }
  _roof(w, base, color, edge = WHITE) {
    const { shell } = this;
    const { kind, a, b, lo, hi, off } = w;
    const small = Math.min(a, b) < 2.2;
    const o = small ? 0.22 : 0.45; // the eaves stand out
    const P = (u, v, y) => {
      const [x, z] = world(w, u, v);
      return [x, base + y + 0.05, z];
    };
    const up = (m, p, q, r, s, k) => ((q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0 ? shell.quad(m, p, q, r, s, k) : shell.quad(m, s, r, q, p, k));
    const board = (p, q, h = 0.2) => {
      // a white board along the edge, seen from both sides
      const [d, e] = [[p[0], p[1] - h, p[2]], [q[0], q[1] - h, q[2]]];
      shell.quad(this.trim, d, e, q, p, edge);
      shell.quad(this.trim, e, d, p, q, edge);
    };
    if (kind === FLAT) {
      const big = a * b > 60;
      const e = big ? 0 : 0.2;
      const c = [P(-a - e, -b - e, hi), P(a + e, -b - e, hi), P(a + e, b + e, hi), P(-a - e, b + e, hi)];
      up(big ? this.stone : this.shingle, ...c, color);
      c.forEach((p, i) => board(p, c[(i + 1) % 4], big ? 0.45 : 0.22));
      return;
    }
    if (kind === HIP) {
      const r = Math.min(a, b) * (1 - off);
      const y = lo - ((hi - lo) / r) * o;
      const c = [P(-a - o, -b - o, y), P(a + o, -b - o, y), P(a + o, b + o, y), P(-a - o, b + o, y)];
      // a ridge, a point or a flat top
      const t = [P(r - a, r - b, hi), P(a - r, r - b, hi), P(a - r, b - r, hi), P(r - a, b - r, hi)];
      const tri = (p, q, e) => ((q[2] - p[2]) * (e[0] - p[0]) - (q[0] - p[0]) * (e[2] - p[2]) > 0 ? shell.tri(this.shingle, p, q, e, color) : shell.tri(this.shingle, q, p, e, color));
      for (let i = 0; i < 4; i++) {
        const [k, wide] = [(i + 1) % 4, i % 2 ? b - r : a - r];
        if (wide > 0.02) up(this.shingle, c[i], c[k], t[k], t[i], color);
        else tri(c[i], c[k], t[i]);
      }
      if (off > 0) up(this.shingle, ...t, color);
      c.forEach((p, i) => board(p, c[(i + 1) % 4]));
      return;
    }
    if (kind >= SHED) {
      const c = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => P(u * (1 + o / a), v * (1 + o / b), roofAt(w, u, v)));
      up(this.shingle, ...c, color);
      c.forEach((p, i) => board(p, c[(i + 1) % 4]));
      return;
    }
    // gables and barn roofs: a profile across, drawn out along the ridge
    const along = kind === ALONG || kind === BARN;
    const [long, wide] = along ? [a, b] : [b, a];
    const H = (t) => (along ? roofAt(w, 0, t * wide) : roofAt(w, t * wide, 0));
    const ts = kind === ALONG || kind === ACROSS ? [-1, off, 1] : [-1, -0.68, 0, 0.68, 1];
    const line = ts.map((t) => [t * wide, H(t)]);
    for (const [i, j] of [[0, 1], [line.length - 1, line.length - 2]]) {
      const k = (line[i][1] - line[j][1]) / (line[i][0] - line[j][0]);
      const d = Math.sign(line[i][0]) * o;
      line[i] = [line[i][0] + d, line[i][1] + k * d];
    }
    const Q = (e, [t, y]) => (along ? P(e, t, y) : P(t, e, y));
    const end = long + (small ? 0.15 : 0.32);
    for (let i = 1; i < line.length; i++) {
      const [p, q, r, s] = [Q(-end, line[i - 1]), Q(end, line[i - 1]), Q(end, line[i]), Q(-end, line[i])];
      up(this.shingle, p, q, r, s, color);
      board(p, s);
      board(q, r);
      if (i === 1) board(p, q, 0.16);
      if (i === line.length - 1) board(s, r, 0.16);
    }
  }
  // a square column, wider below than above
  _tapered(w, x, y, z, low, high, h, color) {
    const at = (i, k, half, up) => [x + (i * w.c - k * w.s) * half, y + up, z + (i * w.s + k * w.c) * half];
    for (const [i, k, e, f] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) this.shell.quad(this.trim, at(i, k, low, 0), at(e, f, low, 0), at(e, f, high, h), at(i, k, high, h), color);
  }
  // a small gabled dormer on the front slope of a roof
  _dormer(w, base, face, m, mat, color, top, edging) {
    const deep = face % 2 ? w.b : w.a;
    const foot = this._on(w, face, m, deep * 0.72);
    const y = roofAt(w, ...foot);
    if (y > w.hi - 0.5) return;
    const back = deep * 0.72 - 2.4;
    const size = (a, d) => (face % 2 ? [a, d] : [d, a]);
    const yaw = Math.atan2(w.s, w.c);
    const h = Math.min(1.35, w.hi - y + 0.2);
    const [x, z] = world(w, ...this._on(w, face, m, (deep * 0.72 + back) / 2));
    const [sx, sz] = size(1.35, 2.4);
    this.shell.box(mat, x, base + y + h / 2 - 0.15, z, sx, h + 0.3, sz, color, -yaw);
    this._picture(w, base, face, deep * 0.72, m, y + 0.2, 0.85, h - 0.25, 'window', 1);
    // its roof: two slopes and a gable
    const P = (a, d, up) => {
      const [px, pz] = world(w, ...this._on(w, face, m + a, d));
      return [px, base + y + up, pz];
    };
    const [d0, d1] = [deep * 0.72 + 0.2, back];
    for (const e of [-1, 1]) {
      const q = [P(e * 0.85, d0, h - 0.1), P(0, d0, h + 0.55), P(0, d1, h + 0.55), P(e * 0.85, d1, h - 0.1)];
      const [a, b, c] = q;
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
      this.shell.quad(this.shingle, ...(up ? q : q.reverse()), top);
    }
    const g = [P(-0.72, deep * 0.72 + 0.02, h - 0.05), P(0.72, deep * 0.72 + 0.02, h - 0.05), P(0, deep * 0.72 + 0.02, h + 0.5)];
    this.shell.tri(this.trim, ...g, edging);
    this.shell.tri(this.trim, ...g.reverse(), edging);
  }
  // the spot m along side `face` of a wing, so far from its middle, in its own axes
  _on(w, face, m, deep = null) {
    const n = [[1, 0], [0, 1], [-1, 0], [0, -1]][face];
    const d = deep ?? (face % 2 ? w.b : w.a) - 0.05;
    return face % 2 ? [m, n[1] * d] : [n[0] * d, m];
  }
  // a picture (window, door ...) on a wall: middle at m along the side, y above the ground
  _picture(w, base, side, plane, m, y, wide, tall, what, pick, tint = [1, 1, 1]) {
    // looking at the wall from outside, r points right
    const n = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
    const r = [n[1], -n[0]];
    const at = (k, h) => {
      const [u, v] = [n[0] * (plane + 0.035) + (side % 2 ? m : 0) + r[0] * k, n[1] * (plane + 0.035) + (side % 2 ? 0 : m) + r[1] * k];
      const [x, z] = world(w, u, v);
      return [x, base + h, z];
    };
    const [x0, y0] = CELLS[what];
    const e = 0.004;
    const [u0, u1] = [x0 + pick * 0.25 + e, x0 + (pick + 1) * 0.25 - e];
    this.shell.quad(this.open, at(-wide / 2, y), at(wide / 2, y), at(wide / 2, y + tall), at(-wide / 2, y + tall), tint, [u0, y0 + e, u1, y0 + e, u1, y0 + 0.5 - e, u0, y0 + 0.5 - e]);
  }
  _houses() {
    const paints = [[0.62, 0.61, 0.57], [0.62, 0.61, 0.57], [0.55, 0.5, 0.38], [0.3, 0.33, 0.35], [0.2, 0.27, 0.32], [0.3, 0.34, 0.25], [0.47, 0.42, 0.33], [0.55, 0.47, 0.26], [0.38, 0.37, 0.35], [0.25, 0.1, 0.075]];
    const bricks = [[1.15, 1.0, 0.95], [0.95, 0.85, 0.85], [1.35, 1.35, 1.25], [0.8, 0.68, 0.66]];
    const roofs = [[0.075, 0.074, 0.076], [0.1, 0.097, 0.094], [0.055, 0.056, 0.06], [0.105, 0.083, 0.066], [0.085, 0.066, 0.055], [0.13, 0.125, 0.115]];
    for (const [i, [type, yaw4, face, base10, foot10, list, tone, wall, stacks, kin, age = 0, homes = 1, notes = null]] of hood.buildings.entries()) {
      if (replaced(list[0][1] / 10, list[0][2] / 10)) continue; // built by hand
      const yaw = yaw4 / 1e4;
      const base = base10 / 10;
      const foot = foot10 / 10 - 0.5;
      const wings = list.map((q) => wing(q, yaw));
      const [low, lowTone, highKind = 0, highTone, trimTone, shutterTone, doorTone, porchKind, postKind, railKind, ground, upper] = notes ?? [];
      const high1 = highKind % 10;
      const edging = notes && trimTone >= 0 ? dyed(trimTone) : WHITE;
      if (notes) for (const w of wings) if (w.open !== undefined) w.open = !porchKind || porchKind === CLOSED ? 0 : porchKind === FULL || porchKind === HALF ? 1 : w.open;
      const luck = (k) => chance(kin, k); // attached houses match
      const pick = (from, k) => from[Math.floor(luck(k) * from.length)];
      const v = 0.88 + 0.24 * luck(3);
      const told = painted(wings[0].x, wings[0].z);
      const known = told ? told[3] : wall > 10 ? 'mixed' : [null, 'siding', 'brick', 'stucco', 'stone'][wall];
      const look = known ?? (type === 'big' ? 'brick' : type === 'house' ? (luck(1) < 0.36 ? 'brick' : luck(1) < 0.46 ? 'stucco' : luck(1) < 0.6 ? 'mixed' : 'siding') : luck(1) < 0.12 ? 'brick' : 'siding');
      const paint = (look === 'stucco' ? [0.56, 0.51, 0.42] : pick(paints, 2)).map((q) => q * v);
      const fabric = (k) => (k === BRICK || k === STONE ? this.brick : k === STUCCO ? this.stucco : this.siding);
      const hue = (k, c) => (k === BRICK || k === STONE ? dyed(c, 4) : dyed(c));
      const mat = notes ? fabric(high1) : look === 'brick' || look === 'stone' ? this.brick : look === 'stucco' ? this.stucco : this.siding;
      const color = told?.[4] ?? (notes ? hue(high1, highTone) : look === 'brick' ? pick(bricks, 4).map((q) => q * v) : look === 'stone' ? [1.05 * v, 1.25 * v, 1.3 * v] : paint);
      const lower = notes ? (low === high1 && lowTone === highTone ? null : { mat: fabric(low), color: hue(low, lowTone), y: wings[0].lo > 4.2 && highKind < 10 ? 3.15 : wings[0].lo }) : look === 'mixed' ? { mat: this.brick, color: pick(bricks, 5), y: wall > 10 ? Math.max(1, (wings[0].lo * (wall - 10)) / 6 + 0.3) : 3 } : null; // so much of the wall is brick
      const top = tone < 0 ? pick(roofs, 6).map((q) => q * (0.85 + 0.3 * luck(7))) : seen(tone);
      const main = wings[0];
      const n = [[1, 0], [0, 1], [-1, 0], [0, -1]][face];
      const span = face % 2 ? main.a : main.b; // half the width of the front
      const deep = face % 2 ? main.b : main.a; // from the middle to the front
      const frontAt = (m, d) => (face % 2 ? [m, n[1] * d] : [n[0] * d, m]);
      const lie = (w) => {
        // how far a wing lies towards the street, half its depth and half its width
        const [cu, cv] = local(main, w.x, w.z);
        return { ahead: cu * n[0] + cv * n[1], thick: face % 2 ? w.b : w.a, width: face % 2 ? w.a : w.b, along: face % 2 ? cu : cv };
      };
      // depth of a porch under the roof of this wing
      const openDepth = (w) => {
        if (type !== 'house' && !(type === 'big' && porchKind > STOOP && w.open)) return 0;
        const { ahead, thick } = lie(w);
        // the scan saw the floor under this roof, or did not
        if (w.open !== undefined) return !w.open ? 0 : w === main ? 2.2 : Math.min(ahead + thick - deep, thick * 2);
        if (main.open) return 0;
        if (w !== main) return ahead + thick > deep + 1 && ahead - thick > deep - 3 && w.hi < 5.2 && ahead + thick - deep < 4.2 ? ahead + thick - deep : 0;
        // the big roof sweeps down over the porch
        return roofAt(w, n[0] * w.a, n[1] * w.b) < 3.7 && w.hi > 4.6 && thick > 4 && [ALONG, ACROSS].includes(w.kind) && (w.kind === ALONG) === (face % 2 === 1) ? 2.2 : 0;
      };
      const porches = wings.filter((w) => openDepth(w) > 0);
      const porch = porches.length > 0;
      // the door: behind the porch, else in a closed front room, else in the
      // middle; in whichever wall stands furthest out there
      const lead = porches.at(-1) ?? wings.find((w) => w !== main && w.open === 0) ?? main;
      let doorAt = lead === main ? 0 : lie(lead).along; // along the front
      const reach = (w) => lie(w).ahead + lie(w).thick - openDepth(w);
      let entry = wings.reduce((best, w) => (w !== main && w.open !== 1 && w.lo > 1.9 && Math.abs(doorAt - lie(w).along) < lie(w).width - 0.6 && reach(w) > reach(best) + 0.02 ? w : best), main);
      let doorDeep = reach(entry);
      const lived = type === 'house' || homes > 1 || (type === 'big' && main.kind > 0 && main.a * main.b < 80); // people live here: lower storeys, smaller windows
      // two families have a door at either end, a row of flats one every few windows
      const twin = homes === 2 && lie(entry).width > 3.6;
      const row = type === 'big' && homes > 3 && lie(entry).width > 6 && entry.hi < 11;
      const doorway = (j, bays, middle) => (twin ? j === 0 || j === bays - 1 : row ? j % 3 === 1 : j === middle);
      const shutters = notes ? (shutterTone < 0 ? null : dyed(shutterTone, 0.4)) : type === 'house' && age === 2 && luck(17) < 0.55 ? pick([[0.012, 0.012, 0.014], [0.015, 0.035, 0.02], [0.02, 0.028, 0.05], [0.09, 0.02, 0.018]], 18) : null;
      const frame = notes ? (trimTone >= 0 && Math.max(...dyed(trimTone, 1)) < 0.12 ? [0.3, 0.3, 0.32] : undefined) : age === 3 && luck(19) < 0.6 ? [0.34, 0.34, 0.36] : undefined; // dark windows in new houses
      // is this spot on a wall of wing w hidden by another wing? Of two walls
      // in line the outer one shows, of two in one plane the first
      const hidden = (w, side, u, q, y, floor) => {
        const [x, z] = world(w, u, q);
        const out = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
        return wings.some((o) => {
          if (o === w) return false;
          const [a, b] = local(o, x, z);
          const [on, across, half, wide] = side % 2 ? [b * out[1], a, o.b, o.a] : [a * out[0], b, o.a, o.b];
          const open = side === face ? openDepth(o) : 0;
          if (Math.abs(across) > wide + 0.1 || on < -half - 0.1) return false;
          if (y > roofAt(o, Math.max(-o.a, Math.min(o.a, a)), Math.max(-o.b, Math.min(o.b, b))) + 0.1) return false;
          if (open && floor === 0 && on > half - open - 0.3) return false; // under a porch roof
          const ahead = half - (floor === 0 ? open : 0) - on;
          return ahead > 0.02 || (ahead > -0.02 && wings.indexOf(o) < wings.indexOf(w));
        });
      };
      // ---------- the front as noted down ----------
      const right = face === 1 || face === 2 ? 1 : -1; // which way "right" is along the front
      const drawn = [false, false];
      const panes = []; // where the upper windows are
      // did the scan find the dormers? If not they were taken for chimneys
      const dormers = !!notes && upper.includes(DORMER);
      const lifted = dormers && wings.some((w) => w !== main && lie(w).width < 2.6 && lie(w).thick < 3 && w.lo > main.lo + 0.6);
      if (notes && type !== 'garage') {
        const fronts = wings.filter((w) => w === main || (w.lo > 1.9 && reach(w) > reach(main) - 3.2 && !(openDepth(w) && openDepth(w) > lie(w).thick * 2 - 0.6)));
        const least = Math.min(...fronts.map((w) => lie(w).along - lie(w).width));
        const most = Math.max(...fronts.map((w) => lie(w).along + lie(w).width));
        const lift = Math.max(0.1, Math.min(0.75, main.lo - 2.2));
        const outer = (m, y) => fronts.filter((w) => Math.abs(m - lie(w).along) < lie(w).width - 0.35 && roofAt(w, ...this._on(w, face, m - lie(w).along)) > y).reduce((b, w) => (!b || reach(w) > reach(b) + 0.02 ? w : b), null);
        const decks = []; // upstairs doors
        // two storeys under a low roof: flats that lie half below the lawn
        const front0 = roofAt(main, ...this._on(main, face, 0));
        const sunk = ground.length > 1 && upper.length > 1 && !dormers && front0 > 3.5 && front0 < 4.75 && !wings.some((w) => w !== main && w.lo > main.lo + 0.7);
        [ground, upper].forEach((row, f) => {
          if (!row?.length) return;
          drawn[f] = true;
          const y = sunk ? (f ? front0 - 1.55 : 0.4) : lift + 0.55 + f * 2.85;
          row.forEach((what, k) => {
            if (what === BLANK) return;
            if (what === DORMER) {
              const t1 = (k + 0.5) / row.length - 0.5;
              if (!lifted) this._dormer(main, base, face, right * t1 * lie(main).width * 1.7, mat, color, top, edging);
              return;
            }
            const n = row.length;
            const t = (k + 0.5) / n - 0.5;
            if (what === FLUE) {
              // a brick chimney up the middle of the front, narrower above the eaves
              const m = (least + most) / 2 + right * t * (most - least);
              const w = outer(m, 4) ?? outer(m, 2.4) ?? main;
              const c = Math.max(-lie(w).width + 0.8, Math.min(lie(w).width - 0.8, m - lie(w).along));
              const plane = lie(w).thick - openDepth(w);
              const peak = roofAt(w, ...this._on(w, face, c, lie(w).thick - 0.4));
              // behind a porch or over the door only its upper part shows
              const from = porchKind > STOOP || lie(w).ahead + lie(w).thick < reach(outer(m, 2.4) ?? w) - 0.3 || (ground[(ground.length - 1) / 2] === DOOR && Math.abs(t) < 0.1) ? Math.min(3, w.lo) : -0.6;
              const size = (a, d) => (face % 2 ? [a, d] : [d, a]);
              for (const [y0, y1, a, d] of [[from, Math.max(from + 0.5, peak - 1.6), 1.35, 0.5], [Math.max(from + 0.5, peak - 1.6), peak + 1, 0.95, 0.5]]) {
                const [x, z] = world(w, ...this._on(w, face, c, plane + d / 2 - 0.05));
                const [sx, sz] = size(a, d);
                this._block(this.brick, x, base + y0, z, sx, y1 - y0, sz, [0.9, 0.8, 0.78], -yaw);
              }
              const [x, z] = world(w, ...this._on(w, face, c, plane + 0.2));
              const [sx, sz] = size(1.1, 0.64);
              this.shell.box(this.stone, x, base + peak + 1.05, z, sx, 0.12, sz, [0.4, 0.39, 0.37], -yaw);
              panes.push([w, c, 0.7, 0, peak + 1]);
              return;
            }
            const wide = what === SINGLE ? 0.95 : what === PAIR ? 1.75 : what === DOOR ? 1.1 : what === GARAGE ? 2.45 : 2.5;
            for (const [squeeze, drop, tall] of [[1, 0, 1.5], [0.8, 0, 1.5], [0.6, 0.15, 1.3], [0.42, 0.35, 1.15], [0.25, 0.5, 1]]) {
              if (squeeze < 1 && !f && what !== DOOR) break;
              const m = (least + most) / 2 + right * t * (most - least) * squeeze;
              const [y0, h] = what === DOOR ? [f ? y - 0.5 : Math.min(0.45, lift), f ? 2 : Math.min(2.15, main.lo - 0.15 - Math.min(0.45, lift))] : what === GARAGE ? [0.02, 2.15] : [y - drop, sunk ? 1.15 : tall];
              const w = outer(m, y0 + (f ? h : 1));
              if (!w) continue;
              const l = lie(w);
              const slot = (most - least) / n;
              const fit = Math.min(what === DOOR || what === GARAGE ? wide : Math.min(wide, Math.max(0.7, slot * 0.82)), l.width * 2 - 0.3);
              if (f && what === DOOR && sunk) continue;
              const c = Math.max(-l.width + fit / 2 + 0.12, Math.min(l.width - fit / 2 - 0.12, m - l.along));
              if (f && Math.min(...[-1, 1].map((e) => roofAt(w, ...this._on(w, face, c + (e * fit) / 2)))) < y0 + h + 0.05) continue;
              if (f) panes.push([w, c, fit / 2, y0, y0 + h]);
              if (f && what === DOOR) decks.push([w, c]);
              const plane = l.thick - openDepth(w);
              const draw = (at, y1, a, b, kind, pick, tint) => this._picture(w, base, face, plane, at, y1, a, b, kind, pick, tint);
              if (what === DOOR) {
                draw(c, y0, 1.12, h, 'door', 0, doorTone >= 0 ? dyed(doorTone, 1.25) : [0.95, 0.95, 0.95]);
                if (!f && !row.slice(0, k).includes(DOOR)) [doorAt, entry, doorDeep] = [c + l.along, w, reach(w)];
              } else if (what === GARAGE) draw(c, y0, fit, h, 'garage', luck(9) < 0.6 ? 0 : 1);
              else {
                const parts = what === SINGLE ? 1 : what === PAIR ? 2 : 3;
                if (what === BAY) {
                  // stands out a little, with a roof of its own
                  const mid = (d) => world(w, ...this._on(w, face, c, plane + d));
                  const [bx, bz] = mid(0.22);
                  const size = (a, d) => (face % 2 ? [a, d] : [d, a]);
                  const [sx, sz] = size(fit + 0.2, 0.44);
                  this.shell.box(lower && !f ? lower.mat : mat, bx, base + y0 + h / 2 - 0.2, bz, sx, h + 0.7, sz, lower && !f ? lower.color : color, -yaw);
                  const [tx, tz] = size(fit + 0.4, 0.62);
                  this.shell.box(this.shingle, bx, base + y0 + h + 0.2, bz, tx, 0.12, tz, top, -yaw);
                }
                const out = what === BAY ? 0.45 : 0;
                for (let q = 0; q < parts; q++) this._picture(w, base, face, plane + out, c + ((q + 0.5) / parts - 0.5) * fit, y0, fit / parts, h, 'window', Math.floor(chance(i + k * 3, f * 5 + (parts > 1 ? 0 : 1)) * 4), frame);
                if (shutters && what !== BAY && slot > fit + 0.8)
                  for (const e of [-1, 1]) {
                    const [x, z] = world(w, ...this._on(w, face, c + e * (fit / 2 + 0.2), plane));
                    this.shell.box(this.trim, x, base + y0 + h / 2, z, face % 2 ? 0.34 : 0.1, h, face % 2 ? 0.1 : 0.34, shutters, -yaw);
                  }
              }
              break;
            }
          });
        });
        // a balcony outside the upstairs doors
        if (decks.length) {
          const w = decks[0][0];
          const wide = lie(w).width - 0.1;
          const [m0, m1] = porchKind === FULL ? [-wide, wide] : [Math.max(-wide, Math.min(...decks.map((q) => q[1])) - 1.3), Math.min(wide, Math.max(...decks.map((q) => q[1])) + 1.3)];
          const [c, half] = [(m0 + m1) / 2, (m1 - m0) / 2];
          const plane = lie(w).thick - openDepth(w);
          const y = lift + 0.55 + 2.85 - 0.6;
          const spot = (m, d) => world(w, ...this._on(w, face, m, plane + d));
          const size = (a, d) => (face % 2 ? [a, d] : [d, a]);
          const put = (material, m, d, up, a, h, e, tint) => {
            const [x, z] = spot(m, d);
            const [sx, sz] = size(a, e);
            this.shell.box(material, x, base + up, z, sx, h, sz, tint, -yaw);
          };
          put(this.trim, c, 0.8, y, half * 2, 0.2, 1.6, edging);
          for (const e of [-1, 1]) put(this.trim, c + e * (half - 0.12), 1.48, y / 2 - 0.1, 0.18, y + 0.2, 0.18, edging);
          for (const up of [0.25, 0.95]) {
            put(this.trim, c, 1.55, y + up, half * 2, 0.06, 0.06, edging);
            for (const e of [-1, 1]) put(this.trim, c + e * (half - 0.03), 0.8, y + up, 0.06, 0.06, 1.5, edging);
          }
          for (let q = 0.2; q < half * 2; q += 0.3) put(this.trim, c - half + q, 1.55, y + 0.6, 0.04, 0.7, 0.04, edging);
          this.solidPoly([spot(c - half, 0), spot(c + half, 0), spot(c + half, 1.6), spot(c - half, 1.6)], [], base + y - 0.1, base + y + 1);
        }
        // timber framing on a plastered upper floor with dark trim
        if (high1 === STUCCO && low !== STUCCO && trimTone >= 0 && Math.max(...dyed(trimTone, 1)) < 0.16)
          for (const w of fronts) {
            const l = lie(w);
            const plane = l.thick - (w === main ? 0 : openDepth(w));
            const from = lower ? lower.y : 3.15;
            const bar = (m, y0, y1, wide) => {
              const [x, z] = world(w, ...this._on(w, face, m, plane));
              this.shell.box(this.trim, x, base + (y0 + y1) / 2, z, face % 2 ? wide : 0.08, y1 - y0, face % 2 ? 0.08 : wide, edging, -yaw);
            };
            const n = Math.round((l.width * 2) / 1.05);
            let any = false;
            for (let k = 0; k <= n; k++) {
              const m = -l.width + 0.1 + ((l.width * 2 - 0.2) * k) / n;
              const y = roofAt(w, ...this._on(w, face, m)) - 0.12;
              if (y < from + 1 || (k && k < n && outer(m + l.along, from + 0.5) !== w)) continue;
              any = true;
              if (!panes.some(([o, c, half]) => o === w && Math.abs(c - m) < half + 0.12)) bar(m, from, y, 0.15);
            }
            if (any) bar(0, from - 0.1, from + 0.1, l.width * 2);
          }
        // a small roof over the door, too small for the scan
        if (porchKind === STOOP && !porch && (!drawn[0] || ground.includes(DOOR))) {
          const at = (m, d) => world(main, ...frontAt(m, d));
          const [x, z] = at(doorAt, doorDeep + 0.65);
          const size = (a, d) => (face % 2 ? [a, d] : [d, a]);
          const y = Math.min(2.85, main.lo - 0.25);
          const [sx, sz] = size(2.1, 1.3);
          this.shell.box(this.trim, x, base + y, z, sx, 0.22, sz, edging, -yaw);
          if (postKind || luck(21) < 0.4) {
            // a gable towards the street
            const [a, b] = size(1.05, 0.65);
            this._roof({ ...main, kind: face % 2 ? ACROSS : ALONG, x, z, a, b, lo: y + 0.1, hi: y + 0.72, off: 0 }, base, top, edging);
            const q = [[-1.05, 0.1], [1.05, 0.1], [0, 0.72]].map(([m, up]) => ((p) => [p[0], base + y + up, p[1]])(at(doorAt + m, doorDeep + 1.28)));
            this.shell.tri(this.trim, ...q, edging);
            this.shell.tri(this.trim, ...q.reverse(), edging);
          } else {
            const [ox, oz] = size(2.3, 1.45);
            this.shell.box(this.shingle, x, base + y + 0.17, z, ox, 0.12, oz, top, -yaw);
          }
          for (const e of postKind ? [-1, 1] : []) {
            const [px, pz] = at(doorAt + e * 0.92, doorDeep + 1.18);
            const wide = postKind === PILLARS || postKind === ROCKS ? 0.32 : postKind === IRON ? 0.06 : 0.14;
            this.shell.box(postKind === PILLARS ? this.brick : this.trim, px, base + 0.4 + (y - 0.5) / 2, pz, wide, y - 0.5, wide, postKind === PILLARS ? color : postKind === IRON ? [0.03, 0.03, 0.03] : edging, -yaw);
          }
          this.solidPoly([at(doorAt - 1.05, doorDeep), at(doorAt + 1.05, doorDeep), at(doorAt + 1.05, doorDeep + 1.3), at(doorAt - 1.05, doorDeep + 1.3)], [], base + y - 0.1, base + y + 0.25);
        }
      }
      for (const w of wings) {
        this._roof(w, base, (w.kind && told?.[5]) || (w.tone < 0 ? top : seen(w.tone)), edging);
        const { thick, width } = lie(w);
        const room = [-w.a, w.a, -w.b, w.b];
        const openFront = openDepth(w);
        const loose = openFront && w !== main && openFront > thick * 2 - 0.6; // a roof on posts only
        // a gable or a second roof on a wider porch has no posts of its own
        const upon = loose && porches.some((p) => p !== w && lie(p).width > width + 0.3 && Math.abs(lie(p).along - lie(w).along) < lie(p).width && Math.abs(lie(p).ahead + lie(p).thick - lie(w).ahead - thick) < 2.5);
        if (openFront && w !== main && w.hi < 5.6 && (w.kind === ALONG || w.kind === ACROSS) && (w.kind === ALONG) === (face % 2 === 0)) {
          // the gable over a porch is boarded up
          const corner = (m, y) => ((p) => [p[0], base + y, p[1]])(world(w, ...this._on(w, face, m, thick - 0.12)));
          const q = [corner(-width, w.lo - 0.05), corner(width, w.lo - 0.05), corner(w.off * width, w.hi)];
          const [m1, c1] = mat === this.brick ? [this.trim, edging] : [mat, color];
          this.shell.tri(m1, ...q, c1);
          this.shell.tri(m1, ...q.reverse(), c1);
        }
        if (upon) this._solidWing(w, [-w.a, w.a, -w.b, w.b], base + w.lo - 0.2, base + w.hi);
        else if (openFront) {
          const k = face === 0 ? 1 : face === 2 ? 0 : face === 1 ? 3 : 2;
          room[k] -= Math.sign(room[k]) * openFront;
          const edge = thick - 0.25;
          const eaveAt = (m) => roofAt(w, ...(face % 2 ? [m, n[1] * edge] : [n[0] * edge, m]));
          const eave = Math.min(eaveAt(0), eaveAt(-width + 0.25), eaveAt(width - 0.25));
          const spot = (m, d) => world(w, ...(face % 2 ? [m, n[1] * d] : [n[0] * d, m]));
          const [fx, fz] = spot(0, thick - openFront / 2);
          const size = face % 2 ? [width * 2, openFront] : [openFront, width * 2];
          const sole = Math.min(foot, ...[-width, 0, width].map((m) => groundAt(...spot(m, thick)) - 0.3)); // down to the lawn
          this._block(this.stone, fx, sole, fz, size[0], base + 0.45 - sole, size[1], [0.4, 0.385, 0.36], -yaw);
          const style = notes && postKind ? postKind : luck(8) < 0.5 ? PIERS : COLUMNS;
          const sturdy = style === PILLARS || style === ROCKS;
          const posts = sturdy || style === PIERS ? Math.max(2, Math.round(width / 2.6) * 2) : Math.max(2, Math.round(width / 2.2) * 2); // an even number: the way in is in the middle
          const rail = notes ? railKind : 1; // 0 open, 1 rails, 2 a wall
          const masonry = notes ? (low === BRICK || low === STONE ? hue(low, lowTone) : pick(bricks, 4)) : pick(bricks, 4);
          const l = (width * 2 - 0.5) / (posts - 1);
          // the way in is where the door is, if the front was noted down
          const way = notes ? Math.max(0, Math.min(posts - 2, Math.floor((doorAt - lie(w).along + width - 0.25) / l))) + 1 : posts / 2;
          {
            // the beam on the posts
            const [x, z] = spot(0, edge);
            this.shell.box(this.trim, x, base + eave - 0.12, z, face % 2 ? width * 2 - 0.3 : 0.2, 0.26, face % 2 ? 0.2 : width * 2 - 0.3, edging, -yaw);
          }
          if (notes) {
            // steps down to the lawn
            const m = -width + 0.25 + l * (way - 0.5);
            const rise = base + 0.45 - groundAt(...spot(m, thick + 0.8));
            const n = Math.min(7, Math.ceil(rise / 0.17) - 1);
            const span = Math.min(1.8, l - 0.4);
            for (let q = 0; q < n; q++) {
              const [x, z] = spot(m, thick + 0.15 + q * 0.3);
              const high = rise * (1 - (q + 1) / (n + 1));
              this._block(this.stone, x, base + 0.15 - rise, z, face % 2 ? span : 0.3, high + 0.3, face % 2 ? 0.3 : span, [0.42, 0.4, 0.37], -yaw);
            }
          }
          for (let j = 0; j < posts; j++) {
            const m = -width + 0.25 + l * j;
            const [x, z] = spot(m, edge);
            const h = eaveAt(m) - 0.45;
            const thin = style === PIERS ? 0.26 : style === SQUARE ? 0.24 : style === IRON ? 0.07 : 0.17;
            if (style === PIERS) this.shell.box(this.brick, x, base + 0.95, z, 0.5, 1, 0.5, masonry, -yaw);
            if (sturdy) this.shell.box(this.brick, x, base + 0.45 + h / 2, z, 0.5, h, 0.5, style === ROCKS ? [1.1, 1.2, 1.2] : masonry, -yaw);
            else if (style === PIERS) this._tapered(w, x, base + 1.45, z, 0.2, 0.13, h - 1, edging);
            else this.shell.box(this.trim, x, base + 0.45 + h / 2, z, thin, h, thin, style === IRON ? [0.05, 0.05, 0.05] : edging, -yaw);
            if (style === COLUMNS || style === PIERS) this.shell.box(this.trim, x, base + 0.4 + h, z, 0.34, 0.1, 0.34, edging, -yaw);
            this.solidRound(x, z, sturdy || style === PIERS ? 0.25 : 0.12, base, base + h + 0.45);
            // railing or a low wall between the posts, open at the way in
            if (j && j !== way && rail) {
              const [rx, rz] = spot(m - l / 2, edge);
              if (rail === 2) {
                const solid = style === PIERS || sturdy;
                this.shell.box(solid ? this.brick : mat, rx, base + 0.8, rz, face % 2 ? l : 0.2, 0.8, face % 2 ? 0.2 : l, solid ? masonry : color, -yaw);
                this.shell.box(this.stone, rx, base + 1.23, rz, face % 2 ? l : 0.3, 0.07, face % 2 ? 0.3 : l, [0.42, 0.41, 0.38], -yaw);
                continue;
              }
              const paint = style === IRON ? [0.05, 0.05, 0.05] : edging;
              for (const y of [0.62, 1.32]) this.shell.box(this.trim, rx, base + y, rz, face % 2 ? l : 0.07, 0.07, face % 2 ? 0.07 : l, paint, -yaw);
              for (let q = 1; q < l / 0.32; q++) {
                const [bx, bz] = spot(m - q * 0.32, edge);
                this.shell.box(this.trim, bx, base + 0.97, bz, 0.04, 0.66, 0.04, paint, -yaw);
              }
            }
          }
          // solid: the house behind, and the roof over the porch
          this._solidWing(w, room, base, foot);
          const under = base + Math.max(2, Math.min(eave, w.lo) - 0.3); // no hollow attic behind a gable
          this._solidWing(w, [-w.a, w.a, -w.b, w.b], base, under);
        } else this._solidWing(w, room, base, foot);
        if (!loose) this._walls(w, base, foot, room, mat, color, lower);

        // windows, storey by storey
        const garage = type === 'garage' || type === 'shed';
        const high = type === 'big' && !lived ? 3.5 : 2.85;
        for (let side = 0; side < 4; side++) {
          const [plane, from, to] = [[room[1], room[2], room[3]], [room[3], room[0], room[1]], [-room[0], room[2], room[3]], [-room[2], room[0], room[1]]][side];
          const l = to - from;
          const front = side === face;
          if (l < (w !== main && w.lo > main.lo + 0.6 ? 1.15 : 1.8) || loose) continue; // the front of a small dormer counts too
          const at = (m) => (side % 2 ? [m, (side === 1 ? 1 : -1) * plane] : [(side === 0 ? 1 : -1) * plane, m]);
          // does a window here meet one that was noted down?
          const meets = (m, half, y0, y1) => front && panes.some(([o, c, wide, q0, q1]) => Math.abs(c + lie(o).along - m - lie(w).along) < wide + half + 0.1 && y0 < q1 + 0.1 && y1 > q0 - 0.1);
          const clear = (m, y, floor = 1) => !hidden(w, side, ...at(m), y, floor);
          if (garage) {
            if (front && w === main && type === 'garage') {
              const doors = l > 5.4 ? 2 : 1;
              for (let j = 0; j < doors; j++) this._picture(w, base, side, plane, (from + to) / 2 + (doors === 2 ? (j - 0.5) * 2.75 : 0), 0.02, 2.45, 2.15, 'garage', luck(9) < 0.6 ? 0 : 1);
            } else if (l > 3 && luck(side + 20) < 0.4) this._picture(w, base, side, plane, (from + to) / 2, 1.1, 0.7, 0.9, 'window', 0);
            continue;
          }
          const bays = Math.max(1, Math.round(l / (type === 'big' && !lived ? 3.4 : front ? 2.7 : 3.1)));
          const step = l / bays;
          const middle = Math.max(0, Math.min(bays - 1, Math.floor((doorAt - lie(w).along - from) / step)));
          let seen = 0;
          const lift = garage ? 0.75 : Math.max(0.1, Math.min(0.75, w.lo - 2.2)); // ground floor above the lawn
          for (let f = 0; f < 30; f++) {
            const y = lift + f * high + 0.55;
            let any = false;
            for (let j = 0; j < bays; j++) {
              const m = from + (j + 0.5) * step;
              if (front && f > 1 && drawn[1] && (type === 'house' || lived) && y + 1.6 > w.lo) break; // the window in the gable is enough
              if (y + 1.6 > Math.min(roofAt(w, ...at(m - 0.5)), roofAt(w, ...at(m + 0.5))) - 0.05) continue;
              any = true;
              if (front && drawn[f] !== undefined && drawn[f]) continue; // as noted down
              const door = front && w === entry && f === 0 && doorway(j, bays, middle);
              if (!clear(m, y, f) && !door) continue;
              if (door) {
                this._picture(w, base, side, plane, m, Math.min(0.45, lift), 1.15, Math.min(2.2, w.lo - 0.1 - Math.min(0.45, lift)), 'door', luck(10) < 0.5 ? 0 : 1, luck(10) < 0.5 ? [0.14, 0.022, 0.018] : undefined);
                continue;
              }
              seen++;
              if (type === 'house' && !front && chance(i * 7 + j, side, f) < 0.2) continue;
              const wide = type === 'big' && !lived ? 1.9 : front && f === 0 ? (age === 2 ? 2 : 1.5) : 0.98;
              this._picture(w, base, side, plane, m, y, wide, 1.5, 'window', Math.floor(chance(i + j * 3, f + side * 5) * 4), frame);
              if (shutters && front)
                for (const e of [-1, 1]) {
                  const [u, q] = at(m + e * (wide / 2 + 0.2));
                  const [x, z] = world(w, u, q);
                  this.shell.box(this.trim, x, base + y + 0.75, z, side % 2 ? 0.34 : 0.1, 1.5, side % 2 ? 0.1 : 0.34, shutters, -yaw);
                }
            }
            if (!any) break;
          }
          // a small window high in the gable
          const m = (from + to) / 2;
          const peak = roofAt(w, ...at(m));
          const eave = Math.min(roofAt(w, ...at(from)), roofAt(w, ...at(to)));
          const y = Math.max(eave + 0.35, 0.75 + Math.round(eave / high) * high + 0.2);
          // the window of a dormer, just above the big roof
          if (!seen && !(front && drawn[0] && w.lo < 4.6) && !meets(m, 0.6, eave - 1.2, eave - 0.2) && w !== main && type === 'house' && l < 7 && clear(m, eave - 1.15) && clear(m, eave - 0.5)) this._picture(w, base, side, plane, m, eave - 1.2, Math.min(1.7, l * 0.62), 1, 'window', 1);
          if (!(front && drawn[1] && w.lo < 4) && !meets(m, 0.4, y, y + 1.15) && peak - eave > 1.9 && y + 1.3 < peak - 0.5 && clear(m, y)) this._picture(w, base, side, plane, m, y, 0.8, 1.15, 'window', 1);
        }
      }
      if (!lived || type === 'garage' || type === 'shed') continue;
      // steps to the door
      {
        const { along, width } = lie(entry);
        const bays = Math.max(1, Math.round((width * 2) / 2.7));
        const step = (width * 2) / bays;
        const middle = Math.max(0, Math.min(bays - 1, Math.floor((doorAt - along + width) / step)));
        for (let j = 0; j < bays && !porch; j++) {
          if (!(drawn[0] ? j === 0 && ground.includes(DOOR) : doorway(j, bays, middle))) continue;
          const [x, z] = world(main, ...frontAt(drawn[0] ? doorAt : along + (j + 0.5) * step - width, doorDeep + 0.6));
          const g = Math.min(base, groundAt(x, z));
          this._block(this.stone, x, g - 0.3, z, face % 2 ? 1.9 : 1.2, base + 0.42 - g + 0.3, face % 2 ? 1.2 : 1.9, [0.42, 0.4, 0.37], -yaw);
        }
      }
      // planting along the front
      for (let k = 0; k < 2 + Math.floor(luck(13) * 4); k++) {
        const m = (chance(i, k, 14) * 2 - 1) * span;
        if (Math.abs(m - doorAt) < 1.4) continue;
        const [x, z] = world(main, ...frontAt(m, porch ? deep + 3 : doorDeep + 0.9));
        if (!wings.some((w) => ((p) => Math.abs(p[0]) < w.a + 0.3 && Math.abs(p[1]) < w.b + 0.3)(local(w, x, z)))) this.nature.shrub(x, z, 0.8 + 0.5 * chance(i, k, 15), chance(i, k, 16));
      }
      // brick chimneys, where the scan found them
      for (const [x10, z10, a10, b10, y10] of stacks) {
        const [x, z] = [x10 / 10, z10 / 10];
        const y = wings.reduce((m, w) => ((p) => (Math.abs(p[0]) < w.a && Math.abs(p[1]) < w.b ? Math.max(m, roofAt(w, ...p)) : m))(local(w, x, z)), 0);
        if (dormers && y10 / 10 < main.hi + 0.5) continue; // drawn as dormers
        // one that stands out through a wall goes down to the ground
        const outside = type === 'house' && [[-1, -1], [1, -1], [1, 1], [-1, 1]].some(([e, f]) => {
          const [u, v] = [(e * a10) / 20, (f * b10) / 20];
          const [cx, cz] = [x + u * Math.cos(yaw) - v * Math.sin(yaw), z + u * Math.sin(yaw) + v * Math.cos(yaw)];
          return !wings.some((w) => (w === main || !openDepth(w)) && ((p) => Math.abs(p[0]) < w.a + 0.05 && Math.abs(p[1]) < w.b + 0.05 && w.lo > 1.9)(local(w, cx, cz)));
        });
        // on a front that was looked at, such a thing is the roof over the door
        if (notes && outside) {
          const [u, v] = local(main, x, z);
          const n = [[1, 0], [0, 1], [-1, 0], [0, -1]][face];
          if (u * n[0] + v * n[1] + Math.max(a10, b10) / 20 > reach(main)) continue;
        }
        const from = outside ? foot - base : y - 0.8;
        const machine = type === 'big' && !lived;
        this._block(machine ? this.metal : this.brick, x, base + from, z, a10 / 10, y10 / 10 - from, b10 / 10, machine ? [0.4, 0.41, 0.42] : [0.9, 0.8, 0.78], -yaw);
        if (machine) continue; // a machine, not a chimney
        this.shell.box(this.stone, x, base + y10 / 10 + 0.05, z, a10 / 10 + 0.13, 0.12, b10 / 10 + 0.13, [0.4, 0.39, 0.37], -yaw);
      }
    }
  }

  // ---------- the school's football field, running track and stands ----------
  _stadium() {
    const { shell } = this;
    const yaw = -0.062;
    const level = (x, z) => groundAt(x, z);
    const navy = [0.008, 0.02, 0.055];
    const chalk = [0.62, 0.62, 0.6];
    // a strip on the ground from one place to another
    const strip = (a, b, w, color, up = 0.045) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [ox, oz] = [((b[1] - a[1]) / l) * (w / 2), (-(b[0] - a[0]) / l) * (w / 2)];
      const at = ([x, z], s) => [x + ox * s, level(x, z) + up, z + oz * s];
      shell.quad(this.line, at(a, 1), at(a, -1), at(b, -1), at(b, 1), color);
    };
    const mark = (u0, v0, u1, v1, w, color = chalk, up) => {
      const n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 8); // short pieces follow the ground
      for (let k = 0; k < n; k++) strip(onField(u0 + ((u1 - u0) * k) / n, v0 + ((v1 - v0) * k) / n), onField(u0 + ((u1 - u0) * (k + 1)) / n, v0 + ((v1 - v0) * (k + 1)) / n), w, color, up);
    };
    // a painted field from u0 to u1, so deep, round v
    const paint = (u0, v, u1, deep) => {
      const at = (u, d) => ((p) => [p[0], level(...p) + 0.03, p[1]])(onField(u, v + d));
      shell.quad(this.paint, at(u0, deep / 2), at(u1, deep / 2), at(u1, -deep / 2), at(u0, -deep / 2), navy);
    };
    const YARD = 0.9144;
    const half = 24.38;
    for (const e of [-1, 1]) {
      for (let q = -half; q < half - 0.1; q += half / 4) paint(q, e * 50.3, q + half / 4, 9.1);
      for (let v = -20; v < 20; v += 5) paint(e * 25.6 - 0.9, v + 2.5, e * 25.6 + 0.9, 5);
      mark(-half, e * 60 * YARD, half, e * 60 * YARD, 0.12);
      mark(e * half, -60 * YARD, e * half, 60 * YARD, 0.12);
    }
    for (let y = -50; y <= 50; y++) {
      const v = y * YARD;
      if (y % 5 === 0) mark(-half, v, half, v, 0.1);
      else for (const u of [-half + 0.6, -8.13, 8.13, half - 0.6]) mark(u - 0.3, v, u + 0.3, v, 0.1);
    }
    // the yards in figures, to be read from the side lines
    const digits = lambert('#ffffff', 'plain', {
      polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, transparent: true, alphaTest: 0.4,
      map: canvas(1280, 128, (g) => {
        g.clearRect(0, 0, 1280, 128);
        g.fillStyle = '#ccccc6';
        g.font = 'bold 128px Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (let k = 1; k <= 5; k++) g.fillText(`${k} 0`, k * 256 - 128, 70);
      }),
    });
    digits.userData.flat = true;
    for (let k = -4; k <= 4; k++)
      for (const e of [-1, 1]) {
        const n = 4 - Math.abs(k);
        const v = k * 10 * YARD;
        const at = (a, b) => {
          const [x, z] = onField(e * (half - 7.4 - b), v - e * a);
          return [x, level(x, z) + 0.05, z];
        };
        shell.quad(digits, at(-2, -0.95), at(2, -0.95), at(2, 0.95), at(-2, 0.95), [1, 1, 1], [n / 5, 0, (n + 1) / 5, 0, (n + 1) / 5, 1, n / 5, 1]);
      }
    // six lanes round the field: two straights and two half circles, 400 m
    const N = 48;
    const oval = (r) => Array.from({ length: 2 * N + 2 }, (_, k) => {
      const south = k <= N;
      const a = (south ? k : k - N - 1) * (Math.PI / N) + (south ? 0 : Math.PI);
      return onField(0.6 + Math.cos(a) * r, (south ? 1 : -1) * STRAIGHT + Math.sin(a) * r);
    });
    const area = (a, b, color) => {
      const at = ([x, z]) => [x, level(x, z) + 0.02, z];
      a.forEach((p, k) => shell.quad(this.paint, at(p), at(a[(k + 1) % a.length]), at(b[(k + 1) % a.length]), at(b[k]), color));
    };
    const tar = [0.016, 0.018, 0.024];
    area(oval(TRACK[0]), oval(TRACK[1]), tar);
    for (const e of [-1, 1]) for (let q = -1; q <= 1; q += 0.25) for (let v = 57.5; v < STRAIGHT + TRACK[0]; v += 4) {
      // the half moons behind the end zones
      const reach = (d) => Math.sqrt(Math.max(0, TRACK[0] ** 2 - Math.max(0, d - STRAIGHT) ** 2));
      if (q === 1) continue;
      const [v1, a, b] = [Math.min(v + 4, STRAIGHT + TRACK[0]), reach(v), reach(Math.min(v + 4, STRAIGHT + TRACK[0]))];
      const at = (u, d) => ((p) => [p[0], level(...p) + 0.02, p[1]])(onField(0.6 + u, e * d));
      const p = [at(q * a, v), at((q + 0.25) * a, v), at((q + 0.25) * b, v1), at(q * b, v1)];
      shell.quad(this.paint, ...(e > 0 ? p.reverse() : p), tar);
    }
    // the sprint straight runs on at both ends
    const west = 0.6 - (TRACK[0] + TRACK[1]) / 2;
    mark(west, -76, west, -STRAIGHT, TRACK[1] - TRACK[0], tar, 0.02);
    mark(west, STRAIGHT, west, 62, TRACK[1] - TRACK[0], tar, 0.02);
    for (let lane = 0; lane <= 6; lane++) {
      const r = TRACK[0] + 0.1 + lane * 1.07;
      const ring = oval(r);
      ring.forEach((p, k) => strip(p, ring[(k + 1) % ring.length], 0.06, chalk));
      mark(0.6 - r, -76, 0.6 - r, -STRAIGHT, 0.06);
      mark(0.6 - r, STRAIGHT, 0.6 - r, 62, 0.06);
    }
    // goal posts
    const gold = [0.62, 0.47, 0.03];
    const post = (pts, r, color, mat = this.trim) => shell.tube(mat, pts, r, color, 8);
    for (const e of [-1, 1]) {
      const at = (u, v, y) => {
        const [x, z] = onField(u, e * v);
        return [x, level(x, z) + y, z];
      };
      post([at(0, 56.9, 0), at(0, 56.9, 2.6), at(0, 56.4, 3), at(0, 54.9, 3.05)], 0.08, gold);
      post([at(-3.56, 54.9, 3.05), at(3.56, 54.9, 3.05)], 0.06, gold);
      this.solidRound(...onField(0, e * 56.9), 0.12, level(...onField(0, e * 56.9)), 3);
      for (const u of [-3.56, 3.56]) {
        post([at(u, 54.9, 3.05), at(u, 54.9, 9.1)], 0.045, gold);
        const [x, z] = onField(u, e * 54.9);
        this.solidRound(x, z, 0.08, level(x, z) + 3, level(x, z) + 9.1);
      }
      for (let k = 0; k < 6; k++) {
        const [x, z] = onField(-3.56 + (k + 0.5) * 1.187, e * 54.9);
        this.solidRound(x, z, 0.5, level(x, z) + 2.98, level(x, z) + 3.12);
      }
    }
    // stands of bare aluminium: [middle x, z, width of a row, rows, lowest, step up, which way they climb]
    const alu = [0.5, 0.51, 0.52];
    for (const [cx, cz, wide, rows, low, up, dx, dz] of STANDS) {
      for (let k = 0; k < rows; k++) {
        const d = (k - (rows - 1) / 2) * 0.76;
        const [x, z] = [cx + dx * d, cz + dz * d];
        const y = level(cx, cz);
        const h = low + k * up;
        const size = (deep, len) => (dx ? [deep, len] : [len, deep]);
        const [w, l] = size(0.3, wide);
        shell.box(this.metal, x, y + h + 0.42, z, w, 0.05, l, alu, yaw); // seat
        const [w2, l2] = size(0.5, wide);
        shell.box(this.metal, x - dx * 0.38, y + h, z - dz * 0.38, w2, 0.05, l2, alu.map((q) => q * 0.8), yaw); // foot board
        for (let q = -wide / 2 + 0.4; q <= wide / 2; q += 2.4) {
          const [px, pz] = dx ? [x - 0.062 * q, z + q] : [x + q, z + 0.062 * q];
          shell.box(this.metal, px, y + h / 2, pz, 0.07, h, 0.07, alu.map((v) => v * 0.6), yaw);
        }
        const [hw, hl] = size(0.76, wide).map((q) => q / 2);
        this.solidPoly([[x - hw, z - hl], [x + hw, z - hl], [x + hw, z + hl], [x - hw, z + hl]], [], y, y + h + 0.45);
      }
      // rail behind the last row
      const d = ((rows + 0.4) / 2) * 0.76;
      const y = level(cx, cz) + low + rows * up;
      const end = (s) => (dx ? [cx + dx * d - 0.062 * s, cz + s] : [cx + s, cz + dz * d + 0.062 * s]);
      for (const r of [0.5, 1]) post([[...end(-wide / 2)], [...end(wide / 2)]].map(([x, z]) => [x, y + r, z]), 0.03, alu, this.metal);
    }
    // the box for the announcers above the main stand
    const [bx, bz, bw, bl, b0, b1] = PRESS;
    const by = level(bx, bz);
    this._block(this.metal, bx, by + b0, bz, bw, b1 - b0, bl, [0.03, 0.04, 0.09], yaw);
    for (let k = 0; k < 5; k++) shell.box(this.trim, bx + bw / 2 + 0.02 - 0.062 * (k - 2) * (bl / 5), by + b1 - 1.1, bz + (k - 2) * (bl / 5), 0.04, 0.9, bl / 5 - 0.35, [0.06, 0.08, 0.1], yaw);
    for (const s of [-1, 0, 1]) shell.box(this.metal, bx, by + b0 / 2, bz + (s * bl) / 2.3, 0.2, b0, 0.2, alu.map((v) => v * 0.5), yaw);
    // floodlights
    for (const [x, z, h] of MASTS) {
      const y = level(x, z);
      shell.turned(this.metal, x, z, [[y - 0.3, 0.3], [y + h, 0.14], [y + h + 0.02, 0]], [0.3, 0.31, 0.32], 10);
      this.solidRound(x, z, 0.3, y, y + h);
      const turn = Math.atan2(-z, x); // towards the middle of the field
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      for (const [r, n] of [[0, 5], [1.2, 5], [2.4, 4]]) {
        shell.box(this.metal, x, y + h - r, z, 0.12, 0.12, n * 0.95, [0.25, 0.25, 0.26], turn);
        for (let k = 0; k < n; k++) {
          const o = (k - (n - 1) / 2) * 0.95;
          const [lx, lz] = [x - c * 0.3 + s * o, z + s * 0.3 + c * o];
          shell.box(this.trim, lx, y + h - r + 0.05, lz, 0.4, 0.55, 0.6, [0.55, 0.56, 0.57], turn);
        }
      }
      this._block(this.metal, x, y + h - 2.8, z, 0.7, 3.2, 4.7, [0, 0, 0], turn);
    }
    // scoreboard
    {
      const [x, z, w, y0, y1] = BOARD;
      const y = level(x, z);
      for (const e of [-1, 1]) this._block(this.metal, x + (e * w) / 3, y - 0.3, z, 0.3, y1 + 0.3, 0.3, [0.1, 0.1, 0.11], yaw);
      this._block(this.metal, x, y + y0, z + 0.25, w, y1 - y0, 0.3, navy, yaw);
      for (const [u, h, a, b] of [[-w * 0.3, 0.55, 1.4, 0.8], [w * 0.3, 0.55, 1.4, 0.8], [0, 0.62, 2, 0.7], [-w * 0.18, 0.22, 0.8, 0.5], [w * 0.18, 0.22, 0.8, 0.5]]) shell.box(this.trim, x + u, y + y0 + (y1 - y0) * h, z + 0.42, a, b, 0.05, [0.01, 0.01, 0.01], yaw);
    }
  }
  _solidWing(w, [u0, u1, v0, v1], base, y0) {
    // a part of a wing keeps the roof of the whole
    const part = { ...w };
    if (u1 - u0 < w.a * 2 - 0.01 || v1 - v0 < w.b * 2 - 0.01) {
      const p = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => world(w, u, v));
      this.solidPoly(p, [], y0, base + Math.min(roofAt(w, u0, v0), roofAt(w, u1, v1), roofAt(w, u0, v1), roofAt(w, u1, v0)));
      return;
    }
    const r = Math.hypot(w.a, w.b);
    this._file({ wing: part, base, y0 }, w.x - r, w.x + r, w.z - r, w.z + r);
  }

  // ---------- garden pools ----------
  _pools() {
    const mat = watery(new THREE.MeshLambertMaterial({ color: '#3f97a8', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    mat.userData.raw = true;
    for (const v of hood.pools) {
      const p = pairs(v);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)))), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = Math.max(...p.map((q) => groundAt(...q))) + 0.08;
      m.receiveShadow = true;
      m.userData.whole = true;
      this.scene.add(m);
    }
  }

  // ---------- the disused railway under the bluff ----------
  _railway() {
    const inside = (x, z) => Math.max(Math.abs(x - BOUNDS.x), Math.abs(z - BOUNDS.z)) < FIELD / 2 - 4;
    for (const v of hood.rails) {
      const p = pairs(v);
      for (let i = 1; i < p.length; i++) {
        const [a, b] = [p[i - 1], p[i]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        const yaw = Math.atan2(-dz, dx);
        const at = (u, o, y) => {
          const [x, z] = [a[0] + dx * u - dz * o, a[1] + dz * u + dx * o];
          return [x, groundAt(a[0] + dx * u, a[1] + dz * u) + y, z];
        };
        for (let u = 0; u < l; u += 0.9) {
          const q = at(u, 0, 0.05);
          if (inside(q[0], q[2])) this.shell.box(this.wood, ...q, 0.22, 0.16, 2.5, [0.09, 0.075, 0.06], yaw);
        }
        for (let u = 0; u < l; u += 6) {
          const e = Math.min(l, u + 6);
          if (!inside(...[0, 2].map((k) => at(u, 0, 0)[k]))) continue;
          for (const o of [-0.72, 0.72]) this.shell.tube(this.metal, [at(u, o, 0.19), at(e, o, 0.19)], 0.05, [0.16, 0.1, 0.07], 4);
        }
      }
    }
  }

  // ---------- wooden poles and overhead lines ----------
  _lines() {
    const { shell } = this;
    const wood = [0.14, 0.11, 0.085];
    const black = [0.02, 0.02, 0.022];
    for (const [ax, az, bx, bz, y10] of hood.wires) {
      const [a, b] = [[ax / 10, az / 10], [bx / 10, bz / 10]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const yaw = Math.atan2(-dz, dx);
      const n = Math.max(1, Math.round(l / 38));
      const high = Math.max(8.4, y10 / 10 + 0.9);
      const poles = [];
      for (let k = 0; k <= n; k++) {
        const u = (l * k) / n;
        // a pole does not stand in a house or a drive: slide it along a little
        const s = [0, 2, -2, 4, -4, 6, -6].map((d) => [a[0] + dx * (u + d), a[1] + dz * (u + d)]).find(([x, z]) => !this._touch({ x, y: groundAt(x, z) + 1.5, z }, 0.7)) ?? [a[0] + dx * u, a[1] + dz * u];
        poles.push([s[0], groundAt(...s), s[1]]);
      }
      poles.forEach(([x, y, z], k) => {
        shell.turned(this.wood, x, z, [[y - 0.3, 0.17], [y + high + 0.5, 0.11], [y + high + 0.52, 0]], wood, 8);
        shell.box(this.wood, x, y + high, z, 0.11, 0.13, 2.2, wood, yaw);
        this.solidRound(x, z, 0.16, y, y + high + 0.5);
        if (chance(x, z) < 0.35) {
          const [tx, tz] = [x - dz * 0.42, z + dx * 0.42];
          shell.turned(this.metal, tx, tz, [[y + high - 1.9, 0], [y + high - 1.9, 0.24], [y + high - 1, 0.24], [y + high - 0.95, 0]], [0.33, 0.35, 0.36], 10);
          this.solidRound(tx, tz, 0.26, y + high - 1.9, y + high - 0.95);
        }
        if (!k) return;
        const [px, py, pz] = poles[k - 1];
        // two power lines on the arm, a thicker telephone cable below
        for (const [o, h, r] of [[-0.95, 0.12, 0.014], [0.95, 0.12, 0.014], [0.1, -2.4, 0.028]]) {
          const pts = [];
          for (let j = 0; j <= 8; j++) {
            const t = j / 8;
            pts.push([px + (x - px) * t - dz * o, py + (y - py) * t + high + h - 0.75 * 4 * t * (1 - t), pz + (z - pz) * t + dx * o]);
          }
          shell.tube(this.trim, pts, r, black, 3);
          for (let j = 1; j < pts.length; j++) {
            const [p, q] = [pts[j - 1], pts[j]];
            this._file({ wire: [p, q] }, Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[2], q[2]), Math.max(p[2], q[2]));
          }
        }
      });
    }
  }

  // ---------- trees: height and reach as measured ----------
  _trees() {
    const tint = new THREE.Color();
    hood.trees.forEach(([kind, x10, z10, h10, r10], i) => {
      const x = x10 / 10;
      const z = z10 / 10;
      const h = h10 / 10;
      const r = r10 / 10;
      if (taken(this, x, z)) return;
      const y = groundAt(x, z);
      const pick = chance(i, 4);
      if (kind === 1) {
        this.nature.fir(x, z, h, Math.max(r, h * 0.16), pick);
        this.solidRound(x, z, r * 0.6, y, y + h * 0.45);
        this.solidRound(x, z, r * 0.3, y + h * 0.45, y + h * 0.85);
        return;
      }
      tint.setHSL(0.2 + 0.075 * chance(i, 5), 0.34, 0.34 + 0.24 * chance(i, 12));
      const deep = Math.min(r * 0.95, h * 0.42); // half the height of the crown
      const mid = h - deep * 1.02;
      // small ones are left out of the far distance
      this.nature[r < 2.2 ? 'bough' : 'broadleaf'](x, mid, z, r * 1.02, pick, tint, deep / r);
      if (h > 4) this.nature.trunk(x, z, mid, Math.min(h * 0.5, 9), pick);
      this.solidRound(x, z, 0.12 + h * 0.012, y, y + mid);
      this._file({ x, y: y + mid, z, ball: r * 0.78, tall: deep / r }, x - r, x + r, z - r, z + r);
      if (h > 11 && r > 3) {
        // big trees: a lower bough to one side
        const e = chance(i, 13) * 6.283;
        this.nature.bough(x + Math.cos(e) * r * 0.55, mid - deep * 0.62, z + Math.sin(e) * r * 0.55, r * 0.55, 1 - pick, tint, 0.8);
      }
    });
  }

  // ---------- parked cars, where the scan found some ----------
  _cars() {
    const body = new THREE.MeshLambertMaterial({ vertexColors: true });
    body.userData.raw = true;
    const kinds = { s: parked(body, body, false), h: parked(body, body, true) };
    this.parked = new Scatter(['s', 'h'], [{ to: 60, parts: (k) => kinds[k] }, { to: 200, parts: (k) => kinds[k].map((p) => ({ ...p, shadow: false })) }]);
    const paints = ['#c9cbc9', '#e2e2de', '#8d9296', '#8d9296', '#1f2225', '#1f2225', '#3c4247', '#6b1d1f', '#23344c', '#2c4a7a'].map((c) => new THREE.Color(c));
    for (const [x10, z10, deg, h10] of hood.cars) {
      const [x, z] = [x10 / 10, z10 / 10];
      const a = ((deg + (chance(x, z) < 0.5 ? 180 : 0)) * Math.PI) / 180;
      const tall = h10 > 15; // sports utility, van, pickup
      const s = tall ? 1.1 : 1;
      this.parked.add(tall ? 'h' : 's', x, 0, z, s * (tall ? 1.05 : 1), tall ? Math.min(1.3, h10 / 15) : 1, s, a, paints[Math.floor(chance(x, z, 2) * 10)]);
      const at = (u, v) => [x + Math.cos(a) * u + Math.sin(a) * v, z - Math.sin(a) * u + Math.cos(a) * v];
      const y = groundAt(x, z);
      this.solidPoly([at(-2.2, -0.92), at(2.2, -0.92), at(2.2, 0.92), at(-2.2, 0.92)], [], y, y + (tall ? 1.8 : 1.45));
    }
    this.nature.wild.push(this.parked);
  }

  // ---------- beyond the map: more roofs and treetops, the city far off ----------
  _outskirts() {
    const half = FIELD / 2;
    const blob = new THREE.IcosahedronGeometry(1, 1);
    const spots = [];
    for (let i = -62; i <= 62; i++)
      for (let j = -62; j <= 62; j++) {
        const x = BOUNDS.x + (i + 0.8 * chance(i, j) - 0.4) * 25;
        const z = BOUNDS.z + (j + 0.8 * chance(i, j, 1) - 0.4) * 25;
        const out = Math.max(Math.abs(x - BOUNDS.x), Math.abs(z - BOUNDS.z)) - half;
        const far = Math.hypot(x - BOUNDS.x, z - BOUNDS.z);
        if (out < 9 || far > 1450) continue;
        const y = groundAt(x, z) - 0.4;
        const low = z > BOUNDS.z + half; // the river flats
        if (chance(i, j, 2) < (low ? 0.4 : 0.72)) spots.push([x, y, z, 5 + 5 * chance(i, j, 3), 9 + 9 * chance(i, j, 4)]);
        else if (!low && out > 14) {
          const w = { kind: chance(i, j, 5) < 0.5 ? ALONG : ACROSS, x, z, a: 4.5 + 2 * chance(i, j, 6), b: 4 + 2 * chance(i, j, 7), lo: 5.4, hi: 8.6, off: 0, c: 1, s: 0 };
          const k = 0.35 + 0.25 * chance(i, j, 8);
          this._walls(w, y, y - 1, [-w.a, w.a, -w.b, w.b], this.trim, [k, k * 0.95, k * 0.86]);
          this._roof(w, y, [0.09, 0.085, 0.08]);
        }
      }
    const leaves = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    leaves.userData.surface = 'hedge';
    const m = new THREE.InstancedMesh(blob, leaves, spots.length);
    const q = new THREE.Matrix4();
    const c = new THREE.Color();
    spots.forEach(([x, y, z, r, h], i) => {
      q.makeScale(r, h * 0.5, r).setPosition(x, y + h * 0.5, z);
      m.setMatrixAt(i, q);
      m.setColorAt(i, c.setHSL(0.23 + 0.05 * chance(i, 1), 0.42, 0.13 + 0.07 * chance(i, 2)));
    });
    m.userData.noBake = m.userData.whole = true;
    m.frustumCulled = false;
    this.scene.add(m);
    // the towers of the city centre in their true direction, drawn nearer and
    // smaller by the same share
    const own = new Shell();
    const haze = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5f7484').lerp(HAZE, 0.62), fog: false });
    const [ux, uz] = [0.91, 0.414];
    for (let k = 0; k < 26; k++) {
      const o = (chance(k, 1) - 0.5) * 520;
      const d = 1720 + 180 * chance(k, 2);
      const h = (30 + 60 * chance(k, 3) ** 2) * (1.25 - Math.abs(o) / 300);
      const w = 13 + 12 * chance(k, 4);
      own.box(haze, BOUNDS.x + ux * d - uz * o, h / 2 - 12, BOUNDS.z + uz * d + ux * o, w, h + 24, w, [1, 1, 1], 0.2);
    }
    own.build(this.scene);
    for (const o of this.scene.children) if (o.material === haze) Object.assign(o, { castShadow: false, receiveShadow: false }).userData.noBake = true;
  }

  // the small map
  sketch(g, at, scale) {
    const trace = (p, close) => {
      g.beginPath();
      p.forEach(([x, z]) => g.lineTo(...at(x, z)));
      if (close) g.closePath();
    };
    g.fillStyle = '#2f5d52';
    for (const [, x, z, , r] of hood.trees) {
      g.beginPath();
      g.arc(...at(x / 10, z / 10), (r / 10) * scale, 0, 7);
      g.fill();
    }
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#69818a';
    g.fillStyle = '#69818a';
    for (const v of hood.lots) {
      trace(pairs(v), true);
      g.fill();
    }
    for (const [kind, w, v] of hood.roads) {
      if (kind === 'walk') continue;
      g.lineWidth = (w / 10) * scale;
      trace(pairs(v));
      g.stroke();
    }
    g.fillStyle = '#3289bc';
    for (const v of hood.pools) {
      trace(pairs(v), true);
      g.fill();
    }
    g.fillStyle = '#abc5ca';
    for (const [, yaw, , , , list] of hood.buildings)
      for (const q of list) {
        const w = wing(q, yaw / 1e4);
        trace([[-w.a, -w.b], [w.a, -w.b], [w.a, w.b], [-w.a, w.b]].map((p) => world(w, ...p)), true);
        g.fill();
      }
  }
}
