// A kid on the school's football field, strolling along with the nose in a book.
// When a drone comes close the book drops, the papers fly, and off he runs:
// always faster than the drone, now and then looking back in panic. Left alone
// for a while he catches his breath, fetches the book and strolls on.
import * as THREE from '../vendor/three.module.js';
import { groundAt } from './place.js';

const [C, S] = [0.998, 0.062]; // the field lies a little askew
const toField = (x, z) => [x * C + z * S, z * C - x * S];
const fromField = (u, v) => [u * C - v * S, u * S + v * C];
// he stays on the field and the bends behind it: so far from the line down the middle
const REACH = 34;
const LONG = 46;
const outside = (u, v) => Math.hypot(u, v - Math.max(-LONG, Math.min(LONG, v))) - REACH;
const POSTS = [[0, 56.9], [0, -56.9]];
const PATH = [7.5, 8.5]; // half axes of his stroll
const AHEAD = 25; // its middle, in view from the launch pad
const NEAR = 1.7; // the drone never gets closer than this
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// where he is and what he does, without any drawing. In the axes of the field.
export class Runner {
  constructor(random = Math.random) {
    this.random = random;
    this.state = 'walk';
    this.round = 1.15;
    [this.u, this.v] = this.along(this.round);
    this.yaw = 0; // 0 looks along -v, grows to the left
    this.speed = 0;
    this.time = 0; // in this state
    this.book = null; // where it lies
    this.calm = 0;
    this.look = 0; // 1: looking back
    this.next = 0.5;
    this.stride = 0;
  }
  along(a) {
    return [Math.cos(a) * PATH[0], AHEAD + Math.sin(a) * PATH[1]];
  }
  go(state) {
    this.state = state;
    this.time = 0;
  }
  // drone: {u, v, h: height above his feet, du, dv, flying}
  step(dt, drone) {
    this.time += dt;
    const [du, dv] = [this.u - drone.u, this.v - drone.v];
    const flat = Math.hypot(du, dv);
    const away = Math.hypot(flat, Math.max(0, drone.h - 1.4));
    const fast = Math.hypot(drone.du, drone.dv);
    const threat = drone.flying && away < 6.5 + fast * 0.25;
    let dropped = false;
    if (threat && this.state !== 'run') {
      if (!this.book && this.state !== 'lift') {
        this.book = [this.u - Math.sin(this.yaw) * 0.5, this.v - Math.cos(this.yaw) * 0.5];
        dropped = true;
      }
      this.go('run');
      this.calm = 0;
      this.look = 1; // the first look is at the drone
      this.next = 0.45;
    }
    if (this.state === 'run') this.run(dt, drone, flat, away, fast);
    else if (this.state === 'pant') {
      this.speed = 0;
      if (this.time > 3) this.go('fetch');
    } else if (this.state === 'fetch') {
      if (this.walkTo(dt, ...this.book, 2.1) < 0.45) this.go('lift');
    } else if (this.state === 'lift') {
      this.speed = 0;
      if (this.time > 1.3) {
        this.book = null;
        // on from the nearest place of his round
        this.round = Math.atan2((this.v - AHEAD) / PATH[1], this.u / PATH[0]);
        this.go('walk');
      }
    } else {
      const [u, v] = this.along(this.round + 0.25);
      if (this.walkTo(dt, u, v, 1.15) < 2.4) this.round += (1.15 * dt) / Math.hypot(Math.sin(this.round) * PATH[0], Math.cos(this.round) * PATH[1]);
    }
    if (this.state !== 'run') this.look = 0;
    this.stride += (this.speed / (this.speed > 3 ? 1.9 : 1.05)) * Math.PI * dt;
    return dropped;
  }
  walkTo(dt, u, v, speed) {
    const [a, b] = [u - this.u, v - this.v];
    const far = Math.hypot(a, b);
    this.yaw += Math.max(-3 * dt, Math.min(3 * dt, turnTo(this.yaw, Math.atan2(-a, -b))));
    this.speed = Math.min(speed, far * 3);
    if (far > 1e-3) {
      this.u += (a / far) * this.speed * dt;
      this.v += (b / far) * this.speed * dt;
    }
    return far;
  }
  run(dt, drone, flat, away, fast) {
    // looks back every now and then
    this.next -= dt;
    if (this.next < 0) {
      this.look = this.look ? 0 : 1;
      this.next = this.look ? 0.55 + this.random() * 0.35 : 1.1 + this.random() * 1.9;
    }
    // lets the drone come close behind him, but the closer it is, the faster he gets
    const want = Math.max(4.8, fast * 1.04 + (5 - flat) * 2);
    this.speed += (want - this.speed) * Math.min(1, dt * 7);
    // the way that leaves the drone furthest behind, without leaving the field
    let [best, way] = [-1e9, this.yaw];
    for (let k = 0; k < 40; k++) {
      const a = this.yaw + (k / 40) * Math.PI * 2;
      let score = -Math.abs(turnTo(this.yaw, a)) * (0.5 + this.speed * 0.05);
      for (const t of [0.2, 0.5, 1]) {
        const [u, v] = [this.u - Math.sin(a) * this.speed * t, this.v - Math.cos(a) * this.speed * t];
        const gap = Math.hypot(u - drone.u - drone.du * t, v - drone.v - drone.dv * t);
        score += Math.min(gap, 22) - Math.max(0, outside(u, v)) * 4 - Math.max(0, 4 - gap) * 6;
        for (const [pu, pv] of POSTS) score -= Math.max(0, 1.5 - Math.hypot(u - pu, v - pv)) * 8;
      }
      if (score > best) [best, way] = [score, a];
    }
    const quick = (8 + this.speed * 0.25) * dt;
    this.yaw += Math.max(-quick, Math.min(quick, turnTo(this.yaw, way)));
    this.u -= Math.sin(this.yaw) * this.speed * dt;
    this.v -= Math.cos(this.yaw) * this.speed * dt;
    // a last leap aside
    if (drone.h < 3.5) {
      const [a, b] = [this.u - drone.u, this.v - drone.v];
      const d = Math.hypot(a, b);
      if (d < NEAR) [this.u, this.v] = d > 1e-3 ? [drone.u + (a / d) * NEAR, drone.v + (b / d) * NEAR] : [drone.u + NEAR, drone.v];
    }
    this.calm = drone.flying && away < 24 ? 0 : this.calm + dt;
    if (this.calm > 2.5) this.go('pant');
  }
}

// ---------- the figure ----------
export const MAT = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
// several shapes of one colour each, as one: [shape, colour, x, y, z, stretch, turn]
export function melt(parts) {
  const [pos, nor, col] = [[], [], []];
  const e = new THREE.Vector3();
  for (const [shape, color, x = 0, y = 0, z = 0, size = [1, 1, 1], turn = [0, 0, 0]] of parts) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size));
    const q = shape.index ? shape.toNonIndexed() : shape;
    const n = new THREE.Matrix3().getNormalMatrix(m);
    const c = new THREE.Color(color);
    for (let i = 0; i < q.attributes.position.count; i++) {
      pos.push(...e.fromBufferAttribute(q.attributes.position, i).applyMatrix4(m).toArray());
      nor.push(...e.fromBufferAttribute(q.attributes.normal, i).applyMatrix3(n).normalize().toArray());
      col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, list] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list, 3));
  return g;
}

const SHEETS = 28;
export class Kid {
  constructor(scene) {
    this.mind = new Runner();
    this.mat = MAT();
    const ball = new THREE.SphereGeometry(1, 14, 10);
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const limb = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
    const [SKIN, HAIR, SHIRT, JEANS, SHOE, PACK, WHITE, BLACK] = ['#e0a884', '#4a2c17', '#e8b21e', '#2f4a78', '#f1f1ee', '#c0322b', '#ffffff', '#15110f'];
    const node = (parent, parts, x = 0, y = 0, z = 0) => {
      const o = parts ? new THREE.Mesh(melt(parts), this.mat) : new THREE.Group();
      o.position.set(x, y, z);
      o.userData.moving = true;
      o.castShadow = o.receiveShadow = !!parts;
      parent.add(o);
      return o;
    };
    this.root = node(scene);
    // hips, 0.66 above the ground; everything hangs on them
    this.hips = node(this.root, [[ball, JEANS, 0, 0.02, 0, [0.125, 0.1, 0.095]]], 0, 0.66, 0);
    this.chest = node(this.hips, [
      [limb(0.12, 0.2), SHIRT, 0, 0.24, 0, [1.08, 1, 0.82]],
      [new THREE.CylinderGeometry(0.133, 0.133, 0.055, 24, 1, true), '#1d2c4d', 0, 0.24, 0, [1.02, 1, 0.79]],
      [limb(0.045, 0.06), SKIN, 0, 0.43, 0],
      [cube, PACK, 0, 0.25, 0.145, [0.22, 0.28, 0.11]],
      [cube, '#8f211c', 0, 0.19, 0.21, [0.15, 0.12, 0.03]],
      [cube, PACK, -0.075, 0.28, -0.088, [0.03, 0.24, 0.02]],
      [cube, PACK, 0.075, 0.28, -0.088, [0.03, 0.24, 0.02]],
    ]);
    this.head = node(this.chest, [
      [ball, SKIN, 0, 0.13, 0, [0.125, 0.145, 0.13]],
      [ball, HAIR, 0, 0.175, 0.022, [0.137, 0.118, 0.133]],
      [ball, HAIR, 0.03, 0.25, -0.075, [0.08, 0.035, 0.06], [0.4, 0, 0.3]],
      [ball, HAIR, -0.05, 0.245, -0.065, [0.06, 0.03, 0.055], [0.3, 0, -0.4]],
      [ball, SKIN, 0.126, 0.12, 0.005, [0.018, 0.034, 0.026]],
      [ball, SKIN, -0.126, 0.12, 0.005, [0.018, 0.034, 0.026]],
      [ball, '#d6977a', 0, 0.105, -0.132, [0.017, 0.018, 0.02]],
    ], 0, 0.46, 0);
    const eyes = (r, lid) => [-1, 1].flatMap((e) => [
      [ball, WHITE, e * 0.046, 0.142, -0.108, [r, r * lid, 0.018]],
      [ball, BLACK, e * 0.046, 0.142 - (lid < 1 ? 0.006 : 0), -0.122, [0.011, 0.011, 0.008]],
    ]);
    this.quiet = node(this.head, [...eyes(0.022, 0.75), [cube, HAIR, -0.046, 0.176, -0.12, [0.042, 0.009, 0.01]], [cube, HAIR, 0.046, 0.176, -0.12, [0.042, 0.009, 0.01]], [cube, '#a4574a', 0, 0.062, -0.118, [0.045, 0.008, 0.01]]]);
    this.panic = node(this.head, [...eyes(0.034, 1.1), [cube, HAIR, -0.05, 0.196, -0.117, [0.045, 0.01, 0.012], [0, 0, 0.4]], [cube, HAIR, 0.05, 0.196, -0.117, [0.045, 0.01, 0.012], [0, 0, -0.4]], [ball, '#5a1714', 0, 0.055, -0.108, [0.032, 0.04, 0.018]], [cube, WHITE, 0, 0.082, -0.121, [0.036, 0.01, 0.008]]]);
    this.legs = [-1, 1].map((e) => {
      const hip = node(this.hips, [[limb(0.058, 0.23), JEANS, 0, -0.15, 0]], e * 0.068, 0, 0);
      const knee = node(hip, [
        [limb(0.046, 0.2), JEANS, 0, -0.13, 0],
        [cube, WHITE, 0, -0.255, 0, [0.075, 0.05, 0.075]],
        [ball, SHOE, 0, -0.295, -0.04, [0.05, 0.04, 0.11]],
        [ball, '#c0322b', 0, -0.318, -0.04, [0.052, 0.018, 0.112]],
      ], 0, -0.32, 0);
      return { hip, knee };
    });
    this.arms = [-1, 1].map((e) => {
      const shoulder = node(this.chest, [[limb(0.045, 0.14), SHIRT, 0, -0.09, 0]], e * 0.165, 0.37, 0);
      const elbow = node(shoulder, [[limb(0.032, 0.15), SKIN, 0, -0.09, 0], [ball, SKIN, 0, -0.215, 0, [0.036, 0.045, 0.028]]], 0, -0.2, 0);
      return { shoulder, elbow, e };
    });
    // the open book: cover, pages, lines of print
    const half = (e) => [
      [cube, '#1f6b4a', e * 0.085, 0.004, 0, [0.17, 0.01, 0.24], [0, 0, e * 0.22]],
      [cube, '#f5f0e0', e * 0.08, 0.021, 0, [0.15, 0.022, 0.22], [0, 0, e * 0.22]],
      ...Array.from({ length: 7 }, (_, i) => [cube, '#8d8a82', e * 0.08, 0.0335, -0.08 + i * 0.026, [0.115, 0.002, 0.006], [0, 0, e * 0.22]]),
    ];
    this.book = node(scene, [...half(-1), ...half(1)]);
    this.book.rotation.order = 'YXZ';
    // loose papers
    this.paper = new THREE.InstancedMesh(
      melt([[new THREE.PlaneGeometry(0.21, 0.29), '#fbfaf4'], ...Array.from({ length: 8 }, (_, i) => [new THREE.PlaneGeometry(0.15, 0.007), '#8a93a8', 0, 0.1 - i * 0.027, i % 2 ? 0.002 : -0.002])]),
      this.mat,
      SHEETS,
    );
    Object.assign(this.paper, { castShadow: true, frustumCulled: false, visible: false }).userData.moving = true;
    scene.add(this.paper);
    this.sheets = [];
    this.fall = null;
    this.time = 0;
    this.pose = {};
    this.update(1 / 60, null);
  }
  place() {
    const [x, z] = fromField(this.mind.u, this.mind.v);
    return [x, groundAt(x, z), z];
  }
  drop() {
    const [x, y, z] = this.place();
    const r = () => Math.random() * 2 - 1;
    const f = this.mind.yaw - S;
    const hand = [x - Math.sin(f) * 0.35, y + 0.95, z - Math.cos(f) * 0.35];
    this.fall = { x: hand[0], y: hand[1], z: hand[2], up: 1.6, spin: 0 };
    this.sheets = Array.from({ length: SHEETS }, () => ({
      p: [...hand], v: [r() * 2.6, 2.2 + Math.random() * 3.6, r() * 2.6],
      a: [r() * 3, r() * 3, r() * 3], w: [r() * 9, r() * 7, r() * 9], q: Math.random() * 9, still: false,
    }));
    this.paper.visible = true;
  }
  update(dt, drone) {
    const m = this.mind;
    const [, y0] = this.place();
    let seen = { u: 1e3, v: 0, h: 0, du: 0, dv: 0, flying: false };
    if (drone) {
      const [u, v] = toField(drone.pos.x, drone.pos.z);
      const [du, dv] = toField(drone.vel.x, drone.vel.z);
      seen = { u, v, du, dv, h: drone.pos.y - y0, flying: drone.armed && !drone.onGround };
    }
    const n = Math.ceil(dt / 0.0125);
    for (let i = 0; i < n; i++) if (m.step(dt / n, seen)) this.drop();
    this.time += dt;
    this.figure(dt, seen);
    if (dt) this.papers(dt, drone);
  }
  // ease one angle of the pose towards where it should be
  ease(key, to, dt, rate = 12) {
    const from = this.pose[key] ?? to;
    return (this.pose[key] = from + (to - from) * Math.min(1, dt * rate));
  }
  figure(dt, drone) {
    const m = this.mind;
    const [x, y, z] = this.place();
    const run = m.state === 'run';
    const [s, c] = [Math.sin(m.stride), Math.cos(m.stride)];
    const big = run ? 1.05 : Math.min(0.42, m.speed * 0.36);
    const bow = m.state === 'pant' ? 0.75 : m.state === 'lift' ? 1.1 * Math.sin(Math.min(1, m.time / 1.3) * Math.PI) : 0;
    this.root.position.set(x, y, z);
    this.root.rotation.y = m.yaw - S;
    this.hips.position.y = 0.665 - (run ? 0.05 : 0.012) + Math.abs(c) * (run ? 0.075 : 0.018) - bow * 0.1;
    this.hips.rotation.x = this.ease('lean', run ? -0.3 : -bow, dt);
    this.legs.forEach(({ hip, knee }, i) => {
      const q = i ? s : -s;
      const f = i ? c : -c;
      hip.rotation.x = q * big + (run ? 0.45 : bow * 1.25);
      knee.rotation.x = -(run ? 0.35 + 1.25 * Math.max(0, f) : big * 0.9 * Math.max(0, f) + bow * 0.5);
    });
    // turns round to the drone, shoulders first, then the head
    const back = run ? turnTo(m.yaw, Math.atan2(m.u - drone.u, m.v - drone.v)) : 0;
    const side = this.ease('back', m.look ? Math.max(-2.4, Math.min(2.4, back)) : 0, dt, 14);
    this.chest.rotation.y = side * 0.36 - (run ? s * 0.16 : s * big * 0.12);
    this.chest.rotation.x = m.state === 'pant' ? Math.sin(this.time * 9) * 0.05 : 0;
    this.head.rotation.set(this.ease('nod', m.state === 'walk' ? -0.5 : run ? 0.3 : 0.1, dt), side * 0.62, 0);
    this.quiet.visible = !run && m.state !== 'pant';
    this.panic.visible = !this.quiet.visible;
    const reading = m.state === 'walk';
    for (const { shoulder, elbow, e } of this.arms) {
      const q = e > 0 ? -s : s;
      // reading: both hands on the book; running: pumping, thrown up at the sight of the drone
      const up = run && m.look;
      const flail = Math.sin(this.time * 17 + e) * 0.35;
      shoulder.rotation.x = this.ease('sx' + e, reading ? 0.55 : up ? 2.35 + flail : run ? q * 1.15 : m.state === 'pant' ? 0.95 : m.state === 'lift' ? 1.2 : q * big, dt, 16);
      shoulder.rotation.z = this.ease('sz' + e, reading ? e * -0.2 : up ? e * 0.55 : e * 0.1, dt, 16);
      elbow.rotation.x = this.ease('el' + e, reading ? 1.25 : up ? 0.5 : run ? 1.5 : m.state === 'pant' ? 0.25 : 0.3, dt, 16);
    }
    // the book: in his hands, falling, or on the grass
    const b = this.book;
    if (!m.book) {
      const f = m.yaw - S;
      b.position.set(x - Math.sin(f) * 0.31, y + 0.955 + Math.abs(c) * 0.015, z - Math.cos(f) * 0.31);
      b.rotation.set(0.6, f, 0);
      this.fall = null;
    } else if (this.fall) {
      const q = this.fall;
      q.up -= 9.8 * dt;
      q.y += q.up * dt;
      q.spin += dt;
      const low = groundAt(q.x, q.z) + 0.06;
      if (q.y < low) {
        [q.y, q.up] = [low, q.up < -1.5 ? -q.up * 0.25 : 0];
        b.rotation.set(0.04, b.rotation.y, 0.05);
      } else if (q.up) b.rotation.set(q.spin * 5, b.rotation.y + dt * 3, q.spin * 3);
      b.position.set(q.x, q.y, q.z);
    }
  }
  papers(dt, drone) {
    if (!this.mind.book) {
      this.paper.visible = false;
      return;
    }
    const o = (this.dummy ??= new THREE.Object3D());
    this.sheets.forEach((q, i) => {
      if (!q.still) {
        q.q += dt;
        const slow = Math.exp(-2.2 * dt);
        q.v = [q.v[0] * slow + Math.sin(q.q * 3.1) * 1.6 * dt, q.v[1] * slow - 2.1 * dt, q.v[2] * slow + Math.cos(q.q * 2.7) * 1.6 * dt];
        // the air under the propellers blows them about
        if (drone?.armed) {
          const d = [q.p[0] - drone.pos.x, q.p[1] - drone.pos.y, q.p[2] - drone.pos.z];
          const far = Math.hypot(...d);
          if (far < 2.5) for (let k = 0; k < 3; k += 2) q.v[k] += (d[k] / (far + 0.2)) * (2.5 - far) * 9 * dt;
        }
        for (let k = 0; k < 3; k++) {
          q.p[k] += q.v[k] * dt;
          q.a[k] += q.w[k] * dt;
        }
        const low = groundAt(q.p[0], q.p[2]) + 0.05 + i * 0.0006;
        if (q.p[1] < low) {
          q.p[1] = low;
          q.still = true;
          q.a = [-Math.PI / 2 + Math.sin(i) * 0.08, 0, q.a[2]];
        }
      }
      o.position.set(...q.p);
      o.rotation.set(...q.a);
      o.updateMatrix();
      this.paper.setMatrixAt(i, o.matrix);
    });
    this.paper.instanceMatrix.needsUpdate = true;
  }
}
