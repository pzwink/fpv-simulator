// A trampoline on a back lawn with two children on it. One is an ordinary
// child who waves at drones. The other one has horns.
import * as THREE from '../vendor/three.module.js';
import { MAT, melt } from './kid.js';
import { groundAt } from './place.js';

export const SPOT = [-480.9, 706.7]; // on the lawn, clear of trees
const TOP = 0.86; // height of the mat
const [MAT_R, RIM] = [1.72, 2.05];
const DOWN = 0.28; // share of a jump spent on the mat
const G = 9.81;
const TAU = Math.PI * 2;
export const JUMPERS = [
  { beat: 1.3, u: -0.78, v: 0.12, late: 0 },
  { beat: 1.62, u: 0.78, v: -0.12, late: 0.5, demon: true },
];

// height of the feet above the mat at rest: below it while they sink in
export function jump(t, beat) {
  const p = (((t / beat) % 1) + 1) % 1;
  if (p < DOWN) return -0.34 * Math.sin((p / DOWN) * Math.PI);
  const q = (p - DOWN) / (1 - DOWN);
  return ((G * (beat * (1 - DOWN)) ** 2) / 8) * 4 * q * (1 - q);
}
const air = (t, beat) => Math.max(0, ((((t / beat) % 1) + 1) % 1) - DOWN) / (1 - DOWN);
const smooth = (x) => x * x * (3 - 2 * x);

function figure(parent, demon, mat) {
  const ball = new THREE.SphereGeometry(1, 16, 12);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const cone = new THREE.ConeGeometry(1, 1, 10);
  const limb = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
  const [SKIN, SHADE, HAIR, SHIRT, SHORTS, SOCK] = demon ? ['#b3170f', '#7d0d09', '#120808', '#1b1716', '#2a1c1c', '#5d0b08'] : ['#e3ab88', '#cf8f6e', '#8a5a2b', '#19a59a', '#3a4f8f', '#f4f4f0'];
  const node = (up, parts, x = 0, y = 0, z = 0) => {
    const o = parts ? new THREE.Mesh(melt(parts), mat) : new THREE.Group();
    o.position.set(x, y, z);
    o.userData.moving = o.userData.noBake = true;
    o.castShadow = o.receiveShadow = !!parts;
    up.add(o);
    return o;
  };
  const f = { demon };
  f.root = node(parent);
  f.hips = node(f.root, [[ball, SHORTS, 0, 0.02, 0, [0.128, 0.105, 0.1]]], 0, 0.665, 0);
  f.chest = node(f.hips, [
    [limb(0.12, 0.2), SHIRT, 0, 0.24, 0, [1.08, 1, 0.82]],
    [limb(0.045, 0.06), SKIN, 0, 0.43, 0],
    ...(demon ? [[cube, '#d8461c', 0, 0.27, -0.098, [0.035, 0.12, 0.01], [0, 0, 0.7]], [cube, '#d8461c', 0, 0.27, -0.098, [0.035, 0.12, 0.01], [0, 0, -0.7]]] : [[ball, '#ffe14d', 0, 0.27, -0.088, [0.055, 0.055, 0.02]]]),
  ]);
  f.head = node(f.chest, [
    [ball, SKIN, 0, 0.13, 0, [0.125, 0.145, 0.13]],
    [ball, SHADE, 0, 0.105, -0.132, [0.017, 0.018, 0.02]],
    ...(demon
      ? [
          ...[-1, 1].flatMap((e) => [
            // horns, bent backwards, and pointed ears
            [cone, '#e8dcc0', e * 0.072, 0.29, -0.035, [0.03, 0.11, 0.03], [0.25, 0, e * -0.35]],
            [cone, '#cdbb95', e * 0.1, 0.375, -0.005, [0.017, 0.1, 0.017], [0.75, 0, e * -0.1]],
            [cone, SKIN, e * 0.16, 0.165, 0.02, [0.03, 0.13, 0.018], [0, 0, e * -1.15]],
            [cube, HAIR, e * 0.05, 0.186, -0.118, [0.06, 0.013, 0.014], [0, 0, e * 0.5]],
          ]),
          [ball, HAIR, 0, 0.2, 0.045, [0.122, 0.1, 0.112]],
          [cone, HAIR, 0, 0.27, 0.0, [0.045, 0.1, 0.05], [-0.5, 0, 0]],
          [cube, '#1c0303', 0, 0.056, -0.114, [0.098, 0.03, 0.022]],
          ...[-0.036, -0.018, 0, 0.018, 0.036].map((x) => [cone, '#fff6dd', x, 0.062, -0.126, [0.0085, 0.022, 0.006], [Math.PI, 0, 0]]),
          [cone, SKIN, 0, -0.035, -0.07, [0.03, 0.07, 0.03], [Math.PI, 0, 0]],
        ]
      : [
          [ball, HAIR, 0, 0.175, 0.022, [0.137, 0.118, 0.133]],
          [ball, HAIR, 0, 0.17, 0.165, [0.05, 0.05, 0.05]],
          [limb(0.034, 0.12), HAIR, 0, 0.09, 0.185, [1, 1, 1], [-0.25, 0, 0]],
          ...[-1, 1].flatMap((e) => [
            [ball, SKIN, e * 0.126, 0.12, 0.005, [0.018, 0.034, 0.026]],
            [ball, '#ffffff', e * 0.046, 0.142, -0.108, [0.024, 0.024, 0.018]],
            [ball, '#15110f', e * 0.046, 0.142, -0.122, [0.012, 0.013, 0.008]],
          ]),
          [ball, '#7a1f1c', 0, 0.058, -0.112, [0.04, 0.022, 0.018]],
          [cube, '#ffffff', 0, 0.069, -0.126, [0.045, 0.01, 0.008]],
        ]),
  ], 0, 0.46, 0);
  if (demon) {
    f.eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.7, 0.15) });
    f.eyeMat.userData.raw = true;
    f.eyes = [-1, 1].map((e) => {
      const o = new THREE.Mesh(ball, f.eyeMat);
      o.position.set(e * 0.048, 0.142, -0.112);
      o.scale.set(0.027, 0.015, 0.018);
      o.rotation.z = e * 0.4;
      o.userData.moving = o.userData.noBake = true;
      f.head.add(o);
      return o;
    });
    // small bat wings
    f.wings = [-1, 1].map((e) => {
      const g = new THREE.BufferGeometry();
      const P = [[0, 0, 0], [e * 0.2, 0.2, 0.05], [e * 0.44, 0.1, 0.06], [e * 0.34, -0.03, 0.05], [e * 0.22, -0.05, 0.04], [e * 0.1, -0.12, 0.02]];
      g.setAttribute('position', new THREE.Float32BufferAttribute([1, 2, 3, 4].flatMap((i) => [...P[0], ...P[i], ...P[i + 1]]), 3));
      g.computeVertexNormals();
      return node(f.chest, [[g, SHADE], [limb(0.011, 0.25), '#3a0605', e * 0.1, 0.1, 0.025, [1, 1, 1], [0, 0, e * -0.78]]], e * 0.05, 0.3, 0.1);
    });
    f.tail = [];
    let up = f.hips;
    for (let i = 0; i < 6; i++) {
      up = node(up, [[limb(0.022 - i * 0.0022, 0.1), SKIN, 0, -0.06, 0], ...(i === 5 ? [[cone, SHADE, 0, -0.16, 0, [0.055, 0.1, 0.02], [Math.PI, 0, 0]]] : [])], 0, i ? -0.11 : 0, i ? 0 : 0.09);
      f.tail.push(up);
    }
  }
  f.legs = [-1, 1].map((e) => {
    const hip = node(f.hips, [[limb(0.06, 0.2), SHORTS, 0, -0.13, 0], [limb(0.047, 0.08), SKIN, 0, -0.26, 0]], e * 0.068, 0, 0);
    const knee = node(hip, [[limb(0.043, 0.2), SKIN, 0, -0.13, 0], [cube, SOCK, 0, -0.26, 0, [0.075, 0.07, 0.075]], [ball, SOCK, 0, -0.305, -0.035, [0.046, 0.034, 0.1]]], 0, -0.32, 0);
    return { hip, knee, e };
  });
  f.arms = [-1, 1].map((e) => {
    const shoulder = node(f.chest, [[limb(0.045, 0.14), SHIRT, 0, -0.09, 0]], e * 0.165, 0.37, 0);
    const claws = demon ? [-1, 0, 1].map((k) => [cone, '#e8dcc0', k * 0.018, -0.268, 0, [0.007, 0.035, 0.007], [Math.PI, 0, 0]]) : [];
    const elbow = node(shoulder, [[limb(0.032, 0.15), SKIN, 0, -0.09, 0], [ball, SKIN, 0, -0.215, 0, [0.036, 0.045, 0.028]], ...claws], 0, -0.2, 0);
    return { shoulder, elbow, e };
  });
  return f;
}

export class Trampoline {
  constructor(world, scene) {
    const [x, z] = SPOT;
    this.y = Math.max(...[0, 1, 2, 3].map((k) => groundAt(x + Math.cos(k * 1.57) * RIM, z + Math.sin(k * 1.57) * RIM)));
    const g = (this.group = new THREE.Group());
    g.position.set(x, this.y, z);
    g.userData.moving = g.userData.noBake = true;
    scene.add(g);
    const mat = MAT();
    const add = (geometry, material) => {
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = m.receiveShadow = true;
      m.userData.moving = m.userData.noBake = true;
      g.add(m);
      return m;
    };
    // frame, legs, springs and the blue pad round the edge
    const bar = (l, r) => new THREE.CylinderGeometry(r, r, l, 8);
    const parts = [
      [new THREE.TorusGeometry(RIM, 0.032, 8, 48), '#b9bfc4', 0, TOP - 0.03, 0, [1, 1, 1], [Math.PI / 2, 0, 0]],
      [new THREE.RingGeometry(MAT_R + 0.02, RIM + 0.05, 48), '#1c5fb8', 0, TOP + 0.03, 0, [1, 1, 1], [-Math.PI / 2, 0, 0]],
      [new THREE.TorusGeometry(RIM + 0.04, 0.028, 8, 48), '#164a92', 0, TOP + 0.012, 0, [1, 1, 1], [Math.PI / 2, 0, 0]],
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      for (const d of [-0.16, 0.16]) parts.push([bar(1.15, 0.022), '#aeb4b9', Math.cos(a + d) * (RIM - 0.02), TOP - 0.6, Math.sin(a + d) * (RIM - 0.02)]);
      parts.push([bar(0.7, 0.022), '#aeb4b9', Math.cos(a) * (RIM - 0.03), 0.06, Math.sin(a) * (RIM - 0.03), [1, 1, 1], [0, -a, 0].map((v, k) => (k === 0 ? Math.PI / 2 : k === 2 ? 0 : v))]);
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      parts.push([new THREE.BoxGeometry(0.34, 0.016, 0.02), '#8d9398', Math.cos(a) * 1.87, TOP - 0.01, Math.sin(a) * 1.87, [1, 1, 1], [0, -a, 0]]);
    }
    add(melt(parts), mat);
    const sheet = new THREE.RingGeometry(0.001, MAT_R, 48, 16);
    sheet.rotateX(-Math.PI / 2);
    // woven dark grey, with a pale ring to jump in
    const tone = Array.from({ length: sheet.attributes.position.count }, (_, i) => (Math.floor(i / 49) === 9 ? 0.4 : Math.floor(i / 49) % 2 ? 0.05 : 0.062));
    sheet.setAttribute('color', new THREE.Float32BufferAttribute(tone.flatMap((c) => [c, c, c * 1.08]), 3));
    this.sheet = add(sheet, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.sheet.position.y = TOP;
    this.sheet.castShadow = false;
    this.kids = JUMPERS.map((j) => ({ ...j, ...figure(g, j.demon, mat), turn: j.demon ? 1.9 : -1.2, look: 0, nod: 0 }));
    this.time = 0;
    world.solidPoly(Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * TAU) * (RIM + 0.03), z + Math.sin((i / 12) * TAU) * (RIM + 0.03)]), [], this.y + TOP - 0.12, this.y + TOP + 0.02);
    this.update(0, null);
  }
  // a drone among the children
  hit(p, r) {
    const [x, y, z] = [p.x - SPOT[0], p.y - this.y - TOP, p.z - SPOT[1]];
    if (Math.abs(x) > 2 || Math.abs(z) > 2 || y > 4 || y < 0) return false;
    for (const k of this.kids) {
      const h = Math.max(0.25, Math.min(1.2, y - k.up));
      if (Math.hypot(x - k.u, y - k.up - h, z - k.v) < 0.2 + r) return k.demon ? 'The little demon got you' : 'Bumped into a jumping child';
    }
    return false;
  }
  update(dt, drone) {
    const far = drone ? Math.hypot(drone.pos.x - SPOT[0], drone.pos.z - SPOT[1]) : 0;
    this.time += dt;
    const near = drone && far < 14;
    for (const k of this.kids) {
      const t = this.time + k.late * k.beat;
      const n = Math.floor(t / k.beat);
      const q = air(t, k.beat);
      const s = Math.sin(q * Math.PI); // 0 on the mat, 1 at the top
      k.up = jump(t, k.beat);
      const trick = n % 4;
      const flip = k.demon ? trick === 1 : false;
      const spin = trick === 3;
      k.root.position.set(k.u, TOP + k.up, k.v);
      k.root.rotation.y = k.turn + (n - (n % 4)) * 0.35 + (spin ? smooth(q) * TAU * (k.demon ? 2 : 1) : 0);
      const roll = flip ? smooth(Math.max(0, Math.min(1, (q - 0.08) / 0.84))) * TAU : 0;
      // turning over about the hips, not about the feet
      k.hips.rotation.x = roll;
      const sink = k.up < 0 ? -k.up / 0.34 : 0;
      k.hips.position.y = 0.665 - sink * 0.09 + (flip ? s * 0.1 : 0);
      const star = trick === 2; // arms and legs apart
      const tuck = flip ? s * 1.9 : trick === 0 ? s * 0.9 : 0;
      for (const { hip, knee, e } of k.legs) {
        hip.rotation.set(tuck + sink * 0.55 + (star ? s * 0.25 : 0), 0, star ? e * s * 0.95 : e * 0.05);
        knee.rotation.x = -(tuck * 1.25 + sink * 1.0);
      }
      const flap = Math.sin(this.time * 9 + k.beat);
      for (const { shoulder, elbow, e } of k.arms) {
        const wave = near && !k.demon && e > 0 && !flip;
        if (wave) {
          shoulder.rotation.set(0.15, 0, 2.6);
          elbow.rotation.set(0, 0, 0.35 + Math.sin(this.time * 11) * 0.45);
        } else {
          shoulder.rotation.set(flip ? s * 1.3 : 0.3 + s * (k.demon ? 1.1 : 0.5), 0, e * (0.35 + s * (star ? 1.5 : 1.9) + flap * 0.08));
          elbow.rotation.set(flip ? s * 1.4 : 0.5, 0, 0);
        }
      }
      // both watch the drone; the one with the horns can turn his head all the way round
      let [look, nod] = [0, 0];
      if (near && !flip) {
        const [dx, dz] = [drone.pos.x - SPOT[0] - k.u, drone.pos.z - SPOT[1] - k.v];
        const a = Math.atan2(-dx, -dz) - k.root.rotation.y;
        look = Math.atan2(Math.sin(a), Math.cos(a));
        if (!k.demon) look = Math.max(-1.3, Math.min(1.3, look));
        nod = Math.max(-0.7, Math.min(0.9, Math.atan2(drone.pos.y - this.y - TOP - k.up - 1.25, Math.hypot(dx, dz))));
      }
      const ease = dt ? Math.min(1, dt * 9) : 1;
      k.look += Math.atan2(Math.sin(look - k.look), Math.cos(look - k.look)) * ease;
      k.nod += (nod - k.nod) * ease;
      k.head.rotation.set(k.nod, k.look, 0, 'YXZ');
      if (!k.demon) continue;
      const hot = near ? 1.6 + Math.sin(this.time * 13) * 0.5 : 1;
      k.eyeMat.color.setRGB(5 * hot, 1.7 * hot, 0.15);
      k.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.25 + Math.sin(this.time * 16) * 0.55 * (0.3 + s))));
      k.tail.forEach((o, i) => {
        o.rotation.x = i ? 0.28 + Math.sin(this.time * 4 - i * 0.6) * 0.16 : -0.95 - k.up * 0.25;
        o.rotation.z = Math.sin(this.time * 5.2 - i * 0.7) * 0.22;
      });
    }
    if (far > 90) return;
    // the mat gives way under their feet
    const p = this.sheet.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      const edge = 1 - (x * x + z * z) / MAT_R ** 2;
      let y = 0;
      for (const k of this.kids) {
        if (k.up >= 0) continue;
        const d = (x - k.u) ** 2 + (z - k.v) ** 2;
        y += k.up * Math.min(1, edge / 0.75) * (0.35 * Math.exp(-d / 0.05) + 0.65 * Math.exp(-d / 0.8));
      }
      p.setY(i, Math.max(-0.45, y));
    }
    p.needsUpdate = true;
    this.sheet.geometry.computeVertexNormals();
  }
}
