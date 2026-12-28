// A hole in the lawn south of the school, and far below it a cavern as in old
// tales: a river of fire with a bridge, tall carved pillars, and a heap of gold
// with somebody asleep on it (js/dragon.js). All of it is made up.
// Axes: x and z from the middle of the hole, y as everywhere.
import * as THREE from '../vendor/three.module.js';
import { HOLE, deep, groundAt } from './place.js';
import { Dragon } from './dragon.js';

const { x: X0, z: Z0, r: MOUTH } = HOLE;
export const FLOOR = -60;
export const LAVA = -71;
export const HOARD = [0, 78];
const [MID, LONG, WIDE] = [44, 80, 54]; // middle and half axes of the cavern
const [LOW, HIGH] = [-74, 60];
const RIVER = 34;
const PILLARS = [-14, 10, 57, 97].flatMap((z) => [[-26, z], [26, z]]);
const TAU = Math.PI * 2;
const soft = (a, b, x) => ((t) => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (x - a) / (b - a))));
const hash = (i, j) => ((v) => v - Math.floor(v))(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
const noise = (x, y) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
};
// 0 in the middle, 1 at the wall
const reach = (x, z) => {
  const [a, b] = [x / WIDE, (z - MID) / LONG];
  const t = Math.atan2(b, a);
  return Math.hypot(a, b) / (1 + 0.05 * Math.sin(3 * t + 1) + 0.035 * Math.sin(7 * t) + 0.02 * Math.sin(13 * t + 2));
};
// ---------- the shape: roof and floor over every place ----------
export const roofAt = (x, z) => {
  const d = reach(x, z);
  if (d >= 1) return LOW;
  const rough = (noise(x * 0.11, z * 0.11) - 0.5) * 6 + (noise(x * 0.4, z * 0.4) - 0.5) * 1.6;
  return LOW + HIGH * Math.sqrt(1 - d ** 3) + rough * (1 - d ** 4);
};
const river = (x, z) => Math.abs(z - RIVER - 3 * Math.sin(x * 0.07));
export const floorAt = (x, z) => {
  const mound = 4.6 * Math.exp(-((((x - HOARD[0]) ** 2 + (z - HOARD[1]) ** 2) / 260) ** 1.5));
  const y = FLOOR + noise(x * 0.16, z * 0.16) * 1.1 + 4 * reach(x, z) ** 8 + mound;
  return y + (LAVA - y) * soft(9.2, 7.6, river(x, z));
};
// the way down: wider the deeper
const shaft = (y) => MOUTH + Math.min(3, Math.max(0, -1 - y) * 0.2);
const BRIDGE = { half: 2.6, from: RIVER - 13, to: RIVER + 13 };
export const deckAt = (z) => FLOOR + 1.1 + 2.6 * Math.cos(((z - RIVER) / 13) * (Math.PI / 2));
const onBridge = (x, z, m = 0) => Math.abs(x) < BRIDGE.half + m && z > BRIDGE.from - m && z < BRIDGE.to + m;

// stone hanging from the roof and standing on the floor: [x, z, foot, length, radius, up]
const SPIKES = [];
for (let i = 0; i < 260 && SPIKES.length < 120; i++) {
  const up = i % 3 === 0;
  const [x, z] = [(hash(i, 1) * 2 - 1) * WIDE, MID + (hash(i, 2) * 2 - 1) * LONG];
  const d = reach(x, z);
  if (d > 0.93 || Math.hypot(x, z) < 15 || PILLARS.some(([a, b]) => Math.hypot(x - a, z - b) < 6)) continue;
  if (up && (d < 0.5 || Math.abs(x) < 20 || river(x, z) < 11 || Math.hypot(x - HOARD[0], z - HOARD[1]) < 24)) continue;
  if (!up && Math.hypot(x - HOARD[0], z - HOARD[1]) < 20 && hash(i, 5) < 0.6) continue;
  const r = 0.5 + hash(i, 3) ** 2 * 1.7;
  const len = r * (3.2 + hash(i, 4) * 3);
  SPIKES.push([x, z, up ? floorAt(x, z) - 0.5 : roofAt(x, z) + 0.8, len, r, up]);
}

// the shut gate at the far end lets a drone through after all, to a quiet street
export const DOOR = { half: 3.4, top: FLOOR + 9.6, z: 112.2 };
export const STREET = { x: -521.7, z: 700.0, yaw: -Math.PI / 2 - 0.038, up: 2.3 };
const inDoor = (x, y, z, r = 0) => Math.abs(x) < DOOR.half - r && y < DOOR.top - r && y > FLOOR - 2 && z > 109 && z < 118;
// is a ball at this place touching rock? null: above the ground, not our business
export const touch = (px, y, pz, r) => {
  const [x, z] = [px - X0, pz - Z0];
  if (Math.abs(x) > WIDE + 12 || Math.abs(z - MID) > LONG + 12) return null;
  if (y > groundAt(px, pz) - 0.25) return null;
  if (inDoor(x, y, z, r)) return false;
  const mid = Math.hypot(x, z);
  const roof = roofAt(x, z);
  if (y > roof - r) {
    if (mid + r > shaft(y)) return 'Hit the rock';
    return false;
  }
  for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    if (y > roofAt(x + a, z + b) && Math.hypot(x + a, z + b) > shaft(y)) return 'Hit the rock';
  }
  if (river(x, z) < 8.6 && y < LAVA + r + 0.15) return 'Fell into the lava';
  if (onBridge(x, z, r)) {
    const top = deckAt(z);
    if (Math.abs(x) > BRIDGE.half - 0.4 - r && y < top + 0.8 && y > top - 1.4 - r) return 'Hit the bridge';
    if (y < top - 0.12 && y > top - 1.4 - r) return 'Hit the bridge';
  }
  if (floorAt(x, z) > y + 0.3) return 'Hit the rock';
  for (const [a, b] of PILLARS) {
    const d = Math.hypot(x - a, z - b);
    if (d < 2.5 + r || (d < 3.6 + r && y < FLOOR + 3.4 + r)) return 'Hit a pillar';
  }
  for (const [a, b, foot, len, wide, up] of SPIKES) {
    const t = 1 - (up ? y - foot : foot - y) / len;
    if (t > 0 && t < 1.2 && Math.hypot(x - a, z - b) < wide * t + r) return 'Hit the rock';
  }
  if (z > 111.5 - r && Math.abs(x) < 13) return 'Hit the rock';
  return false;
};
// the floor below a drone at height h; null: the ground as usual
export const under = (px, pz, h) => {
  const [x, z] = [px - X0, pz - Z0];
  const mouth = Math.hypot(x, z) < MOUTH;
  if (!mouth && (h > groundAt(px, pz) - 0.8 || reach(x, z) > 1.1)) return null;
  if (!mouth && h === -Infinity) return null;
  if (onBridge(x, z) && h > deckAt(z) - 0.1) return deckAt(z);
  const y = floorAt(x, z);
  return y - h > 1.2 && h > -1e6 ? h - 5 : y; // a steep bank is a wall, not a floor
};

// ---------- light: worked out once for every corner, warm and flickering apart ----------
const LAMPS = [
  [0, -24, 0, 11, [1.5, 1.75, 2.1]], [0, -40, 2, 8, [0.6, 0.75, 1]], [0, -56, 2, 7, [1, 1.2, 1.45]],
  [0, -47, 78, 17, [0.62, 0.42, 0.16]], [0, -52, 106, 9, [0.12, 0.5, 0.75]],
];
const FIRES = [-44, -29, -14, 0, 14, 29, 44].map((x) => [x, LAVA + 2.5, RIVER + 3 * Math.sin(x * 0.07), 8, [2.6, 0.62, 0.09]]);
const BOWLS = PILLARS.map(([x, z]) => [x - Math.sign(x) * 4.6, z]);
for (const [x, z] of BOWLS) FIRES.push([x, FLOOR + 5.2, z, 6.5, [2.1, 0.9, 0.24]]);
const CRYSTALS = [[-38, 20], [-35, 74], [39, 70], [37, 6], [-22, 108], [23, 109], [-30, -8]].filter(([x, z]) => reach(x, z) < 0.92);
CRYSTALS.forEach(([x, z], i) => LAMPS.push([x, floorAt(x, z) + 2.5, z, 6, i % 2 ? [0.15, 0.75, 0.95] : [0.5, 0.25, 1.05]]));
const lightAt = (p, n) => {
  const sum = (list, o) => {
    for (const [x, y, z, k, c] of list) {
      const d = [x - p[0], y - p[1], z - p[2]];
      const l = Math.hypot(...d) + 0.01;
      const f = (0.25 + 0.75 * Math.max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / l)) / (1 + (l / k) ** 2.5);
      for (let q = 0; q < 3; q++) o[q] += c[q] * f;
    }
    return o;
  };
  return [sum(LAMPS, [0.014, 0.02, 0.036]), sum(FIRES, [0, 0, 0])];
};

const GLSL = `
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const clock = { value: 0 };
const skin = (body, more = {}) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { t: clock },
    vertexShader: `attribute vec3 tint, lit, hot; attribute float gild; varying vec3 vT, vL, vH, vP; varying float vG;
      void main(){ vT = tint; vL = lit; vH = hot; vG = gild; vec4 w = modelMatrix * vec4(position, 1.); vP = position; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vT, vL, vH, vP; varying float vG; uniform float t; ${GLSL}
      void main(){
        float flick = .86 + .14 * sin(t * 7. + vP.x * .3) * sin(t * 4.3 + vP.z * .2);
        vec3 light = vL + vH * flick, c = vT;
        ${body}
      }`,
    ...more,
  });

// collects corners with colour and light, flat or smooth
class Heap {
  constructor() {
    this.pos = [];
    this.tint = [];
    this.lit = [];
    this.hot = [];
    this.gild = [];
    this.idx = [];
  }
  corner(p, n, tint, gild = 0) {
    const [a, b] = lightAt(p, n);
    this.pos.push(...p);
    this.tint.push(...tint);
    this.lit.push(...a);
    this.hot.push(...b);
    this.gild.push(gild);
    return this.pos.length / 3 - 1;
  }
  face(points, tint, toward) {
    const [a, b, c] = points;
    const [u, v] = [b, c].map((q) => q.map((w, i) => w - a[i]));
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((q) => q / l);
    if (toward && n.reduce((s, q, i) => s + q * (toward[i] - a[i]), 0) > 0) n = n.map((q) => -q);
    const k = points.map((p) => this.corner(p, n, tint));
    for (let i = 2; i < k.length; i++) this.idx.push(k[0], k[i - 1], k[i]);
  }
  // rings [y, radius] round (x, z), n sided; every stretch cut so that light falls well
  turned(x, z, rings, n, tint, spin = 0) {
    for (let i = 1; i < rings.length; i++) {
      const [[y0, r0], [y1, r1]] = [rings[i - 1], rings[i]];
      const cuts = Math.max(1, Math.round(Math.abs(y1 - y0) / 3));
      for (let q = 0; q < cuts; q++) for (let k = 0; k < n; k++) {
        const at = (j, f) => ((a, r) => [x + Math.cos(a) * r, y0 + (y1 - y0) * f, z + Math.sin(a) * r])((j / n) * TAU + spin, r0 + (r1 - r0) * f);
        this.face([at(k, q / cuts), at(k + 1, q / cuts), at(k + 1, (q + 1) / cuts), at(k, (q + 1) / cuts)], tint, [x, (y0 + y1) / 2, z]);
      }
    }
  }
  box(x0, x1, y0, y1, z0, z1, tint) {
    const m = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    for (const f of [[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]]) this.face(f.map((q) => P(...q)), tint, m);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    for (const [k, list, n] of [['position', this.pos, 3], ['tint', this.tint, 3], ['lit', this.lit, 3], ['hot', this.hot, 3], ['gild', this.gild, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list, n));
    g.setIndex(this.idx);
    const m = new THREE.Mesh(g, mat);
    m.userData.noBake = m.userData.moving = true;
    return m;
  }
}

export class Cavern {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.position.set(X0, 0, Z0);
    this.group.userData.noBake = this.group.userData.moving = true;
    scene.add(this.group);
    const rock = skin(`
      float d = n3(vP * .55) * .5 + n3(vP * 1.7) * .3 + n3(vP * 6.) * .2;
      float big = n3(vP * vec3(.22, .5, .22) + 9.), ledge = abs(n3(vP * vec3(.5, 1.6, .5) + 2.) * .7 + n3(vP * 2.6) * .3 - .5);
      c *= pow(d * 1.35, 1.7) * (.35 + 1.1 * big) * mix(.5, 1., smoothstep(.0, .12, ledge));
      c = mix(c, c * vec3(.75, .95, 1.15), smoothstep(.45, .7, n3(vP * .12)));
      float g = smoothstep(.42, .58, vG + (n3(vP * 1.3) - .5) * .5);
      vec3 q = floor(vP * 7.);
      float glint = h3(q);
      vec3 gold = vec3(1.0, .56, .1) * (.45 + .75 * n3(vP * 8.)) + vec3(1.6, 1.2, .5) * pow(glint, 26.) * (.6 + .6 * sin(t * 2.4 + glint * 900.));
      c = mix(c, gold, g);
      gl_FragColor = vec4(c * light, 1.);`);
    const roofRock = skin(rock.fragmentShader.split('c = vT;')[1].replace(/\}\s*$/, '').replace('float d =', `if (length(vP.xz) < ${shaft(-30).toFixed(1)}) discard; float d =`));
    const carved = skin(`
      float d = n3(vP * 1.1) * .5 + n3(vP * 5.) * .5;
      float a = atan(vP.z, vP.x);
      vec2 b = vec2(fract((vP.x + vP.z) * .28), fract(vP.y * .42));
      float joint = smoothstep(.0, .03, b.y) * smoothstep(1., .97, b.y);
      gl_FragColor = vec4(c * (.6 + .7 * d) * mix(.5, 1., joint) * light, 1.);`);
    const glow = skin('gl_FragColor = vec4(c * (.8 + .2 * sin(t * 1.4 + vP.y * .8 + vP.x)), 1.);');

    // ---------- roof and walls ----------
    const roof = new Heap();
    const STONE = [0.27, 0.235, 0.225];
    const slope = (f, x, z, up) => {
      const e = 0.6;
      const n = [f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)];
      const l = Math.hypot(...n) * (up ? 1 : -1);
      return n.map((q) => q / l);
    };
    const [RINGS, ROUND] = [46, 132];
    for (let i = 0; i <= RINGS; i++)
      for (let k = 0; k <= ROUND; k++) {
        const a = (k / ROUND) * TAU;
        const want = 1 - (1 - i / RINGS) ** 2.2;
        // out along this line until the wall is as near as wanted
        const s = want / reach(Math.cos(a) * WIDE, MID + Math.sin(a) * LONG);
        const [x, z] = [Math.cos(a) * WIDE * s, MID + Math.sin(a) * LONG * s];
        const n = i > RINGS - 5 ? [-Math.cos(a), 0, -Math.sin(a)] : slope(roofAt, x, z, false);
        const p = [x, roofAt(x, z), z];
        roof.corner(p, n, STONE.map((q) => q * (0.8 + 0.5 * noise(x * 0.2, z * 0.2 + p[1] * 0.2))));
        if (i && k) {
          const q = i * (ROUND + 1) + k;
          roof.idx.push(q, q - 1, q - ROUND - 1, q - 1, q - ROUND - 2, q - ROUND - 1);
        }
      }
    this.group.add(roof.mesh(roofRock));

    // ---------- the way down, and torn earth round its mouth ----------
    const hole = new Heap();
    const top = groundAt(X0, Z0);
    const N = 56;
    for (let i = 0; i <= 16; i++)
      for (let k = 0; k <= N; k++) {
        const a = ((k % N) / N) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const low = roofAt(c * 9, s * 9) - 0.3;
        const y = top + 0.12 + (low - top) * (i / 16);
        const r = shaft(y) + (i ? (noise(k % N, i * 0.9) - 0.35) * 0.9 : 0.25);
        const p = [c * r, y, s * r];
        const day = Math.max(0, 1 - i / 13) ** 2;
        const q = hole.corner(p, [-c, 0, -s], i < 2 ? [0.2, 0.13, 0.075] : i < 4 ? [0.25, 0.17, 0.11] : [0.28, 0.26, 0.26]);
        [1.25, 1.35, 1.5].forEach((w, j) => (hole.lit[q * 3 + j] += w * day));
        if (i && k) hole.idx.push(q, q - 1, q - N - 1, q - 1, q - N - 2, q - N - 1);
      }
    // a lip of earth and stones on the grass
    for (let k = 0; k < 34; k++) {
      const a = (k / 34) * TAU + hash(k, 9) * 0.1;
      const r = MOUTH + 0.55 + hash(k, 8) * 0.9;
      const size = 0.25 + hash(k, 7) * 0.55;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const y = groundAt(X0 + x, Z0 + z);
      const from = hole.pos.length / 3;
      hole.turned(x, z, [[y - 0.2, size], [y + size * 0.35, size * 0.9], [y + size * 0.62, size * 0.35], [y + size * 0.64, 0]], 6, k % 3 ? [0.33, 0.31, 0.29] : [0.24, 0.16, 0.09], k);
      for (let q = from; q < hole.pos.length / 3; q++) [1.6, 1.55, 1.5].forEach((w, j) => (hole.lit[q * 3 + j] = w * (0.4 + 0.9 * Math.max(0, hole.pos[q * 3 + 1] - y))));
    }
    this.group.add(hole.mesh(rock));

    // ---------- floor, with the hoard ----------
    const floor = new Heap();
    const step = 1.4;
    const [nx, nz] = [Math.ceil((WIDE * 2.24) / step), Math.ceil((LONG * 2.24) / step)];
    const at = new Map();
    const corner = (i, k) => {
      const key = i * 1000 + k;
      if (!at.has(key)) {
        const [x, z] = [(i - nx / 2) * step, MID + (k - nz / 2) * step];
        const y = floorAt(x, z);
        const g = 1 - Math.hypot(x - HOARD[0], z - HOARD[1]) / 36;
        at.set(key, floor.corner([x, y, z], slope(floorAt, x, z, true), STONE.map((q) => q * (0.75 + 0.45 * noise(x * 0.3, z * 0.3))), g));
      }
      return at.get(key);
    };
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        if (reach((i + 0.5 - nx / 2) * step, MID + (k + 0.5 - nz / 2) * step) > 1.04) continue;
        const [a, b, c, d] = [corner(i, k), corner(i + 1, k), corner(i + 1, k + 1), corner(i, k + 1)];
        floor.idx.push(a, d, b, b, d, c);
      }
    for (const [x, z, foot, len, r, up] of SPIKES) floor.turned(x, z, [0, 0.35, 0.7, 1].map((f) => [foot + (up ? 1 : -1) * len * f, r * (1 - f) * (1 + 0.15 * hash(x, f)) + 0.02]), 7, STONE, x);
    this.group.add(floor.mesh(rock));

    // ---------- what hands have made: pillars, bridge, a gate at the far end ----------
    const made = new Heap();
    const signs = new Heap();
    const PALE = [0.27, 0.235, 0.21];
    PILLARS.forEach(([x, z], j) => {
      const y1 = roofAt(x, z) + 2;
      const y0 = floorAt(x, z) - 1;
      made.turned(x, z, [[y0, 3.6], [FLOOR + 2.2, 3.6], [FLOOR + 3.4, 2.6], [FLOOR + 3.4, 2.3], [y1 - 9, 2.05], [y1 - 9, 2.5], [y1 - 7.6, 2.5], [y1 - 5, 3.6], [y1, 4.6]], 8, PALE, Math.PI / 8);
      made.turned(x, z, [[FLOOR + 9, 2.2], [FLOOR + 9, 2.42], [FLOOR + 11, 2.42], [FLOOR + 11, 2.2]], 8, PALE, Math.PI / 8);
      // signs that glow on every side: strokes, no known letters
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const P = (u, y) => [x + c * 2.27 - s * u, y, z + s * 2.27 + c * u];
        for (let q = 0; q < 4; q++) {
          const [u0, y2, u1, y3] = [(hash(k + j, q) - 0.5) * 0.9, FLOOR + 9.3 + hash(q, k + j) * 1.4, (hash(k * 3 + j, q + 5) - 0.5) * 0.9, FLOOR + 9.3 + hash(q + 7, k + j) * 1.4];
          const [du, dy] = [(y3 - y2) * 0.06 + 0.03, (u0 - u1) * 0.06 + 0.03];
          signs.face([P(u0 - du, y2 - dy), P(u0 + du, y2 + dy), P(u1 + du, y3 + dy), P(u1 - du, y3 - dy)], [0.25, 1.5, 2.1]);
        }
      }
    });
    for (let k = 0; k < 26; k++) {
      const [z0, z1] = [BRIDGE.from + k, BRIDGE.from + k + 1];
      const [a, b] = [deckAt(z0), deckAt(z1)];
      const under0 = (z) => deckAt(z) - 1.2 - 5 * Math.abs((z - RIVER) / 13) ** 3;
      const [H, m] = [BRIDGE.half, [0, a - 0.6, z0 + 0.5]];
      made.face([[-H, a, z0], [H, a, z0], [H, b, z1], [-H, b, z1]], PALE.map((q) => q * (k % 2 ? 1 : 0.86)), m);
      made.face([[-H, under0(z0), z0], [H, under0(z0), z0], [H, under0(z1), z1], [-H, under0(z1), z1]], PALE, m);
      for (const e of [-1, 1]) {
        made.face([[e * H, under0(z0), z0], [e * H, under0(z1), z1], [e * H, b + 0.55, z1], [e * H, a + 0.55, z0]], PALE, m);
        made.face([[e * (H - 0.35), a, z0], [e * (H - 0.35), b, z1], [e * (H - 0.35), b + 0.55, z1], [e * (H - 0.35), a + 0.55, z0]], PALE, [e * 9, a, z0]);
        made.face([[e * (H - 0.35), a + 0.55, z0], [e * (H - 0.35), b + 0.55, z1], [e * H, b + 0.55, z1], [e * H, a + 0.55, z0]], PALE, m);
      }
    }
    // the gate: steps back from frame to frame, shut for ages
    for (const [w, h, z] of [[13, 17, 113], [9.6, 14.4, 112.3], [6.4, 12, 111.7]]) {
      for (const e of [-1, 1]) made.box(Math.min(e * w, e * (w - 3)), Math.max(e * w, e * (w - 3)), FLOOR - 2, FLOOR + h, z, 118, PALE);
      made.box(-w, w, FLOOR + h - 2.4, FLOOR + h, z, 118, PALE);
    }
    made.box(-4, 4, FLOOR - 2, FLOOR + 10, 112.6, 118, [0.16, 0.16, 0.18]);
    const BLUE = [0.2, 1.3, 1.9];
    const line = (x0, y0, x1, y1, w = 0.07) => {
      const l = Math.hypot(x1 - x0, y1 - y0);
      const [a, b] = [((y1 - y0) / l) * w, (-(x1 - x0) / l) * w];
      signs.face([[x0 - a, y0 - b, 112.55], [x0 + a, y0 + b, 112.55], [x1 + a, y1 + b, 112.55], [x1 - a, y1 - b, 112.55]], BLUE);
    };
    line(0, FLOOR, 0, FLOOR + 9.4, 0.05);
    for (let k = 0; k < 14; k++) {
      const p = (i) => [Math.cos((i / 14) * Math.PI) * 3.1, FLOOR + 6 + Math.sin((i / 14) * Math.PI) * 3.1];
      line(...p(k), ...p(k + 1));
      const c = (i) => [Math.cos((i / 14) * TAU) * 0.9, FLOOR + 6 + Math.sin((i / 14) * TAU) * 0.9];
      line(...c(k), ...c(k + 1), 0.05);
    }
    for (const e of [-1, 1]) line(e * 3.1, FLOOR, e * 3.1, FLOOR + 6);
    // a thin veil of light over the shut leaves: there is more to this door
    const veil = new Heap();
    for (let i = 0; i < 12; i++) for (let j = 0; j < 20; j++) {
      const P = (a, b) => [-3.3 + a * 0.55, FLOOR + b * 0.48, 112.5];
      veil.face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], [1, 1, 1]);
    }
    const shine = veil.mesh(skin(`
      vec2 q = vP.xy - vec2(0., ${(FLOOR + 5).toFixed(1)});
      float d = length(q * vec2(1., .72));
      float rings = pow(.5 + .5 * sin(d * 5. - t * 2.6 + n3(vec3(q * .9, t * .4)) * 5.), 3.);
      float f = smoothstep(3.7, .4, d) * (.12 + .5 * rings);
      gl_FragColor = vec4(vec3(.25, 1.3, 2.2) * f, 1.);`));
    Object.assign(shine.material, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.group.add(shine);
    // bowls of fire at the pillars
    const flames = new Heap();
    for (const [x, z] of BOWLS) {
      const y = floorAt(x, z);
      made.turned(x, z, [[y - 0.2, 0.9], [y + 0.3, 0.9], [y + 0.5, 0.35], [y + 2.6, 0.3], [y + 3.1, 1.3], [y + 3.5, 1.45], [y + 3.3, 1.2]], 8, [0.2, 0.17, 0.15]);
      for (let k = 0; k < 5; k++) flames.turned(x + Math.cos(k * 1.3) * 0.5 * (k ? 1 : 0), z + Math.sin(k * 1.3) * 0.5 * (k ? 1 : 0), [[y + 3.2, 0.5], [y + 3.8, 0.42], [y + 4.7 + hash(x, k), 0]], 6, k ? [3.2, 1.0, 0.12] : [4.5, 2.3, 0.5], k);
    }
    for (const [i, [x, z]] of CRYSTALS.entries()) {
      const y = floorAt(x, z) - 0.4;
      for (let k = 0; k < 7; k++) {
        const [a, d, h] = [k * 0.9 + i, k ? 1.1 + hash(i, k) : 0, (k ? 1.6 : 4.2) + hash(k, i) * 2];
        const r = 0.2 + h * 0.1;
        signs.turned(x + Math.cos(a) * d, z + Math.sin(a) * d, [[y, r], [y + h * 0.75, r * 0.9], [y + h, 0]], 5, i % 2 ? [0.1, 0.85, 1.15] : [0.5, 0.22, 1.25], a);
      }
    }
    this.group.add(made.mesh(carved), signs.mesh(glow));
    const fire = skin('float f = n3(vec3(vP.x * 2., vP.y * 1.6 - t * 4., vP.z * 2.)); gl_FragColor = vec4(c * (.35 + 1.3 * f), 1.);');
    this.group.add(flames.mesh(fire));

    // ---------- the river of fire ----------
    const lava = new Heap();
    for (let i = -22; i < 22; i++) {
      const [x0, x1] = [i * 3, (i + 1) * 3];
      const m = (x) => RIVER + 3 * Math.sin(x * 0.07);
      lava.face([[x0, LAVA, m(x0) - 10], [x0, LAVA, m(x0) + 10], [x1, LAVA, m(x1) + 10], [x1, LAVA, m(x1) - 10]], [1, 1, 1]);
    }
    this.group.add(lava.mesh(skin(`
      vec3 q = vec3(vP.x * .3 - t * .28, t * .12, vP.z * .3);
      float a = n3(q + n3(q * 2.) * 1.4), b = n3(q * 3.1);
      float crust = smoothstep(.36, .64, a * .72 + b * .28);
      gl_FragColor = vec4(mix(vec3(3.6, 1.0, .1), vec3(.16, .03, .015), crust) + vec3(2., 1.1, .2) * pow(1. - crust, 5.), 1.);`)));

    // ---------- daylight falling in, and sparks over the river ----------
    const ray = new THREE.Mesh(
      new THREE.CylinderGeometry(MOUTH * 0.9, 11, 58, 40, 1, true),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: clock },
        vertexShader: 'varying vec3 vP, vN, vE; void main(){ vP = position; vec4 e = modelViewMatrix * vec4(position, 1.); vE = -e.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * e; }',
        fragmentShader: `varying vec3 vP, vN, vE; uniform float t; ${GLSL}
          void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vE))), 2.); float dust = .6 + .6 * n3(vec3(vP.x * .3, vP.y * .12 + t * .15, vP.z * .3));
          gl_FragColor = vec4(vec3(.62, .74, .9) * edge * dust * .13 * smoothstep(-29., 24., vP.y) * smoothstep(1., 9., length(vE)), 1.); }`,
      }),
    );
    ray.position.set(0, -31, 1.5);
    this.group.add(ray);
    const sparks = new THREE.BufferGeometry();
    sparks.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 260 }, (_, i) => [(hash(i, 21) * 2 - 1) * 44, hash(i, 22) * 26, RIVER + (hash(i, 23) * 2 - 1) * 9]).flat(), 3));
    const dots = new THREE.Points(sparks, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: clock },
      vertexShader: `uniform float t; varying float f; void main(){ float h = mod(position.y + t * (1.2 + fract(position.x) * 1.6), 26.); f = 1. - h / 26.;
        vec3 p = vec3(position.x + sin(h * .5 + position.y) * 1.4, ${LAVA.toFixed(1)} + h, position.z + cos(h * .4 + position.x) * 1.4);
        vec4 e = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp(90. / -e.z, 1.5, 9.); }`,
      fragmentShader: 'varying float f; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vec3(3., 1., .15) * f * (1. - d * 2.), 1.); }',
    }));
    dots.frustumCulled = false;
    this.group.add(dots);

    this.dragon = new Dragon(this.group, { floorAt, hoard: HOARD, clock });
    this.group.traverse((o) => Object.assign(o.userData, { noBake: true, moving: true }));
    deep.at = under;
    this.group.visible = false;
    this.lights = null;
  }
  // through the gate: true once the drone hangs over the street
  leap(drone) {
    const [x, y, z] = [drone.pos.x - X0, drone.pos.y, drone.pos.z - Z0];
    if (z < DOOR.z || !inDoor(x, y, z) || drone.crashed) return false;
    drone.landing = false;
    drone.trick = null;
    // into the gate means towards the house; the way it leant stays the same
    const by = STREET.yaw - Math.PI;
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), by);
    drone.quat.premultiply(turn);
    drone.vel.applyQuaternion(turn);
    drone.vel.y = Math.max(-0.5, Math.min(1, drone.vel.y));
    const flat = Math.hypot(drone.vel.x, drone.vel.z);
    if (flat > 5) drone.vel.multiplyScalar(5 / flat);
    drone.yaw += by;
    drone.pos.set(STREET.x, groundAt(STREET.x, STREET.z) + STREET.up, STREET.z);
    drone.prevPos.copy(drone.pos);
    Object.assign(drone.motion, { hold: false, x: drone.pos.x, z: drone.pos.z });
    drone.onGround = false;
    // a flash of blue light, fading
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:4;pointer-events:none;background:radial-gradient(circle,#fff,#9fe8ff 45%,#1577c9);opacity:1;transition:opacity 1.1s ease-out';
    document.body.append(d);
    setTimeout(() => (d.style.opacity = 0), 60);
    setTimeout(() => d.remove(), 1400);
    return true;
  }
  update(dt, drone, cam, scene, loud) {
    const p = cam.position;
    const below = p.y < groundAt(p.x, p.z) - 5 && p.y > -150;
    this.group.visible = below || Math.hypot(p.x - X0, p.z - Z0) < 160;
    const [x, y, z] = [drone.pos.x - X0, drone.pos.y, drone.pos.z - Z0];
    const inside = y < -14 && reach(x, z) < 1.1;
    if (this.group.visible || inside || this.dragon.mind.state !== 'sleep') {
      clock.value += dt;
      this.dragon.update(dt, drone, { x, y, z, inside }, loud && below);
    }
    // no sun down here: a drone in the dark, touched by firelight
    if (below !== !!this.lights) {
      if (below) {
        this.lights = [scene.sun.intensity, scene.hemi.intensity, scene.hemi.color.clone(), scene.hemi.groundColor.clone()];
        scene.sun.intensity = 0;
        scene.hemi.intensity = 1.1;
        scene.hemi.color.set('#8fa6c8');
        scene.hemi.groundColor.set('#ff8a3c');
      } else {
        const [a, b, c, d] = this.lights;
        [scene.sun.intensity, scene.hemi.intensity] = [a, b];
        scene.hemi.color.copy(c);
        scene.hemi.groundColor.copy(d);
        this.lights = null;
      }
    }
  }
}
