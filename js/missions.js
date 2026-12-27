import { car as kitCar, roundBar } from './kit.js';
import { gateCloth } from './world.js';
import { standingFir } from './foliage.js';
import { GateGuide, gateSide, wrongWay } from './gateguide.js';
import { noseCheck, noseStart, noseTargets } from './observer.js';
import { Controls, zero } from './controls.js';
import * as THREE from '../vendor/three.module.js';
import { Drone, MODES } from './physics.js';
import { craft } from './craft.js';
import { TRAINING } from './world.js';
import { F1, NTU, OHIO } from './place.js';
import { avenueVenue, canyonVenue, eightVenue, meadowVenue, yardVenue } from './venues.js';

// Training missions. Each one gets a ctx from main.js:
//   ctx.drone, ctx.world, ctx.scene, ctx.fpvCam (the drone's own camera,
//   even in chase view), ctx.simTime(), ctx.flash(text, ms),
//   ctx.showResult(result), ctx.reposition(pos, yaw), ctx.settings
// and implements any of:
//   activate() deactivate() step(dt, sticks) hud() pointer() mapMarks()
//   onCrash() onRewind() onReset() save() load(state)

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hs = (v) => Math.hypot(v.x, v.z);
const FACE_PLUS_X = -Math.PI / 2; // yaw that points the nose along +x

function topSpeed(drone) {
  return drone.vmax || 12;
}

function textSprite(text, color = '#fff', bg = 'rgba(0,0,0,0.55)', scale = 1.6) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = color;
  g.font = 'bold 40px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 34, 120);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
  s.scale.set(scale, scale / 2, 1);
  return s;
}

function groundStrip(len, width, color, x, z, rotY = 0, y = 0.02) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(len, width),
    new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rotY;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

function bestKey(id, mode) {
  return `neoSimBest:${id}:${mode}`;
}

class Mission {
  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.visible = false;
    ctx.scene.add(this.group);
  }
  activate() {
    this.group.visible = true;
  }
  deactivate() {
    this.group.visible = false;
  }
  result(title, score, items, extra = {}) {
    const mode = this.ctx.drone.mode;
    const key =
      bestKey(this.id, mode) +
      (craft.id === 'neo2' ? '' : ':' + craft.id) +
      (F1 && this.id === 'follow' ? ':' + this.ctx.settings.raceSpeed : '') +
      ':v2:' +
      (mode === 'S' ? this.ctx.drone.sportMul : 1) +
      ':' +
      (this.ctx.settings.brakeHint && this.id === 'brake' ? 'guided' : 'solo');
    const prev = Number(localStorage.getItem(key)) || null;
    const s = Math.round(score);
    const isBest = prev == null || s > prev;
    if (isBest) localStorage.setItem(key, String(s));
    this.ctx.showResult({
      title,
      score: s,
      best: isBest ? s : prev,
      isBest,
      items,
      mode: MODES[mode].label,
      ...extra,
    });
  }
}

// ---------------------------------------------------------------- free
export class FreeFlight extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'free';
    this.name = 'Free flight';
    this.desc = 'Fly anywhere and get to know the area.';
  }
  hud() {
    return { title: 'Free flight' };
  }
}

// ---------------------------------------------------------------- gates
export class GateRace extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'gates';
    this.name = 'Gates Lv2 · Easy';
    this.desc = 'Easy course: fly through 8 gates in order. The green one is next. The clock starts at gate 1.';
    this.onReset();
    this.lastLap = null;
  }
  activate() {
    super.activate();
    this.guide ??= new GateGuide(this.ctx.world.scene);
    this.ctx.world.setGateHighlight(this.next, true);
    this.guide.setGate(this.guideGate());
  }
  deactivate() {
    super.deactivate();
    this.ctx.world.setGateHighlight(0, false);
    this.guide?.setGate(null);
  }
  guideGate(i = this.next) {
    const { world } = this.ctx;
    return { ...world.gates[i], w: world.gateSize.w, h: world.gateSize.h };
  }
  onReset() {
    this.next = 0;
    this.running = false;
    this.valid = true;
    this.start = 0;
    this.crashes = 0;
    if (this.group.visible) this.ctx.world.setGateHighlight(0, true);
    if (this.guide?.gate) this.guide.setGate(this.guideGate());
  }
  save() {
    return { next: this.next, running: this.running, start: this.start, valid: this.valid };
  }
  load(s) {
    Object.assign(this, s);
    this.ctx.world.setGateHighlight(this.next, true);
    this.guide?.setGate(this.guideGate());
  }
  onRewind() {
    if (this.running) {
      this.valid = false;
      this.ctx.flash('Rewound: this lap is practice and does not count', 2000);
    }
  }
  onCrash() {
    this.crashes++;
  }
  step() {
    const { drone, world } = this.ctx;
    const g = world.gates[this.next];
    this.guide?.update(this.ctx.simTime(), drone.pos);
    if (wrongWay(this.guideGate(), drone.prevPos, drone.pos)) this.ctx.flash('Wrong way! Go through from the green side', 1800);
    if (!world.passedGate(g, drone.prevPos, drone.pos)) return;
    const t = this.ctx.simTime();
    if (this.next === 0 && !this.running) {
      this.running = true;
      this.valid = true;
      this.start = t;
      this.crashes = 0;
      this.ctx.flash('Clock started!', 900);
    } else if (this.next === world.gates.length - 1 && this.running) {
      const lap = t - this.start;
      this.running = false;
      this.lastLap = lap;
      if (this.valid) {
        const par = 260 / (0.6 * topSpeed(drone));
        const score = 100 * clamp01(par / lap);
        this.result('Gates Lv2 · Easy', score, [
          ['Lap time', `${lap.toFixed(2)} s`],
          ['Target time', `${par.toFixed(1)} s`],
        ]);
      } else this.ctx.flash(`Lap done in ${lap.toFixed(2)} s (practice)`, 2000);
    }
    this.next = (this.next + 1) % world.gates.length;
    world.setGateHighlight(this.next, true);
    this.guide?.setGate(this.guideGate());
  }
  hud() {
    const t = this.running ? this.ctx.simTime() - this.start : null;
    return {
      title: 'Gates Lv2 · Easy' + (this.running && !this.valid ? ' (practice)' : ''),
      big: this.running ? `${t.toFixed(2)} s` : 'Go through gate 1 to start',
      sub: `Next gate ${this.next + 1} / ${this.ctx.world.gates.length} · last lap ${this.lastLap ? this.lastLap.toFixed(2) + ' s' : '--'}`,
    };
  }
  pointer() {
    const g = this.ctx.world.gates[this.next];
    const wrong = gateSide(g, this.ctx.drone.pos) < 0;
    return {
      pos: g.center,
      wrong,
      label: `Gate ${this.next + 1} · ${this.ctx.drone.pos.distanceTo(g.center).toFixed(0)}m` + (wrong ? ' · go around to the green side' : ''),
    };
  }
  mapMarks() {
    return this.ctx.world.gates.map((g) => ({
      x: g.center.x,
      z: g.center.z,
      color: g.index === this.next ? '#19e36b' : '#ff7a1a',
      r: g.index === this.next ? 4 : 2.5,
    }));
  }
}

// ---------------------------------------------------------------- spot
// C/N/S: precision approach — fly to the target and stop on it.
// A/M:   manual hover — stay inside the sphere for 10 s.
export class SpotLanding extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'spot';
    this.name = 'Hold position';
    this.desc = 'C/N/S: fly to the target and stop on it. Scored on position error, time and overshoot. A/M: hover by hand inside the ball for 10 seconds.';
    const mat = new THREE.MeshBasicMaterial({
      color: '#00e0ff',
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), mat);
    this.core = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#00e0ff' }),
    );
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: '#00e0ff', side: THREE.DoubleSide }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 1, 6),
      new THREE.MeshBasicMaterial({ color: '#00e0ff' }),
    );
    this.group.add(this.ball, this.core, this.ring, this.pole);
    this.rand = Math.random;
    this.target = new THREE.Vector3();
    this.done = 0;
  }
  get manual() {
    return this.ctx.drone.isAcro;
  }
  activate() {
    super.activate();
    this.spawn();
  }
  onReset() {
    this.spawn();
  }
  onRewind() {
    this.resetAttempt();
  }
  onCrash() {
    this.resetAttempt();
  }
  spawn() {
    const { drone, world } = this.ctx;
    const from = drone.pos;
    for (let i = 0; i < 200; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 25 + Math.random() * 30;
      const x = from.x + Math.cos(a) * d;
      const z = from.z + Math.sin(a) * d;
      const base = world.ground(x, z);
      const y = base + (this.manual ? 2 + Math.random() * 4 : 2 + Math.random() * 8);
      if (Math.hypot(x, z) > 110) continue;
      if (world.blocked(x, z, 2)) continue;
      if (world.collides(new THREE.Vector3(x, y, z), 2)) continue;
      this.target.set(x, y, z);
      break;
    }
    this.ball.position.copy(this.target);
    this.core.position.copy(this.target);
    const base = world.ground(this.target.x, this.target.z);
    this.ring.position.set(this.target.x, base + 0.03, this.target.z);
    this.pole.scale.y = this.target.y - base;
    this.pole.position.set(this.target.x, (this.target.y + base) / 2, this.target.z);
    this.resetAttempt();
  }
  resetAttempt() {
    this.started = false;
    this.hold = 0;
    this.held = 0;
    this.errSum = 0;
    this.errN = 0;
    this.maxOver = 0;
  }
  step(dt) {
    const { drone } = this.ctx;
    if (!drone.armed || drone.onGround) return;
    if (!this.started) {
      this.started = true;
      this.t0 = this.ctx.simTime();
      this.d0 = drone.pos.distanceTo(this.target);
      this.dir = new THREE.Vector3(this.target.x - drone.pos.x, 0, this.target.z - drone.pos.z).normalize();
    }
    const d = drone.pos.distanceTo(this.target);
    if (this.manual) {
      if (d < 1.5) {
        this.held += dt;
        this.errSum += d;
        this.errN++;
      } else this.held = Math.max(0, this.held - dt * 2);
      if (this.held >= 10) {
        const avg = this.errSum / Math.max(1, this.errN);
        this.result('Manual hover', 100 * clamp01(1 - avg / 1.5), [
          ['Average error', `${avg.toFixed(2)} m`],
          ['Time', `${(this.ctx.simTime() - this.t0).toFixed(1)} s`],
        ]);
        this.done++;
        this.spawn();
      }
      return;
    }
    // overshoot: how far past the target along the approach direction
    const along = (drone.pos.x - this.target.x) * this.dir.x + (drone.pos.z - this.target.z) * this.dir.z;
    this.maxOver = Math.max(this.maxOver, along);
    const herr = Math.hypot(drone.pos.x - this.target.x, drone.pos.z - this.target.z);
    const inside = herr <= 1.5 && Math.abs(drone.pos.y - this.target.y) <= 1.0;
    const still = hs(drone.vel) < 0.3 && Math.abs(drone.vel.y) < 0.3;
    if (inside && still) this.hold += dt;
    else this.hold = 0;
    if (this.hold >= 1.0) {
      const time = this.ctx.simTime() - this.t0;
      const par = this.d0 / (0.7 * topSpeed(drone)) + 4;
      const over = Math.max(0, this.maxOver - 0.5);
      const score = 50 * clamp01(1 - d / 1.5) + 30 * clamp01(par / time) + 20 * clamp01(1 - over / 3);
      this.result('Precision approach', score, [
        ['Stopping error', `${d.toFixed(2)} m`],
        ['Time', `${time.toFixed(1)} s (target ${par.toFixed(1)})`],
        ['Overshoot', over > 0.05 ? `${over.toFixed(1)} m` : 'None'],
      ]);
      this.done++;
      this.spawn();
    }
  }
  hud() {
    const d = this.ctx.drone.pos.distanceTo(this.target);
    if (this.manual) {
      return {
        title: 'Manual hover',
        big: `${this.held.toFixed(1)} / 10 s`,
        sub: `Stay inside the blue ball (radius 1.5 m) · distance ${d.toFixed(1)} m · completed ${this.done}`,
      };
    }
    return {
      title: 'Precision approach',
      big: this.hold > 0 ? `Holding ${this.hold.toFixed(1)} / 1.0 s` : `${d.toFixed(1)} m`,
      sub: `Fly to the blue ball and stop (height ${this.target.y.toFixed(0)} m) · completed ${this.done}`,
    };
  }
  pointer() {
    return { pos: this.target, label: `Target ${this.ctx.drone.pos.distanceTo(this.target).toFixed(0)}m` };
  }
  mapMarks() {
    return [{ x: this.target.x, z: this.target.z, color: '#00e0ff', r: 4 }];
  }
}

// Shared flow for runway-style drills: fly to (or get moved to) the start,
// face +x, then run. After each attempt the drone is moved back to the start.
class RunwayMission extends Mission {
  constructor(ctx, start) {
    super(ctx);
    this.start = start; // Vector3 hover point
    this.state = 'toStart';
  }
  activate() {
    super.activate();
    this.toStart();
  }
  toStart() {
    this.state = 'ready';
    this.ctx.reposition(this.start, FACE_PLUS_X);
    this.prepare();
  }
  onReset() {
    this.toStart();
  }
  onRewind() {
    this.toStart();
  }
  onCrash() {
    this.state = 'ready';
  }
  finishAttempt() {
    this.state = 'done';
    this.doneAt = this.ctx.simTime();
  }
  step(dt) {
    if (this.state === 'done' && this.ctx.simTime() - this.doneAt > 2.5) this.toStart();
  }
}

// ---------------------------------------------------------------- S01 brake
export class BrakeDrill extends RunwayMission {
  constructor(ctx) {
    const Z = TRAINING.brakeZ;
    super(ctx, new THREE.Vector3(-62, 3, Z));
    this.id = 'brake';
    this.name = 'Precision braking';
    this.desc = 'Accelerate down the runway, reach the required speed by the yellow line, then pick your braking point and stop on the red line.';
    this.Z = Z;
    this.gateX = -25;
    const g = this.group;
    g.add(groundStrip(140, 8, '#45484d', 0, Z));
    for (const dz of [-3.9, 3.9]) g.add(groundStrip(140, 0.15, '#eeeeee', 0, Z + dz, 0, 0.025));
    for (let x = -60; x <= 70; x += 10) {
      g.add(groundStrip(0.12, 8, '#9aa0a6', x, Z, 0, 0.024));
      const s = textSprite(`${x + 60}`, '#fff');
      s.position.set(x, 1.0, Z - 5.2);
      g.add(s);
    }
    g.add(groundStrip(3, 8, '#19a35a', -62, Z, 0, 0.026)); // start box
    this.gateLine = groundStrip(0.6, 8, '#ffd23f', this.gateX, Z, 0, 0.027);
    g.add(this.gateLine);
    const gs = textSprite('SPEED', '#111', '#ffd23f', 2.4);
    gs.position.set(this.gateX, 2.2, Z + 5);
    g.add(gs);
    this.target = new THREE.Group();
    for (let k = 0; k < 8; k++)
      this.target.add(groundStrip(0.7, 1, k % 2 ? '#ffffff' : '#e53935', 0, -3.5 + k, 0, 0.03));
    const flag = textSprite('STOP', '#fff', '#e53935', 1.6);
    flag.position.set(0, 2.2, 5);
    this.target.add(flag);
    this.target.position.z = Z;
    g.add(this.target);
    // predicted stop point (hint)
    this.predict = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 1.2, 4),
      new THREE.MeshBasicMaterial({ color: '#00e0ff' }),
    );
    this.predict.rotation.x = Math.PI;
    g.add(this.predict);
    this.sim = new Drone();
    this.sim.environment = ctx.world;
    this.commands = new Controls();
  }
  prepare() {
    this.targetX = 10 + Math.round(Math.random() * 40);
    this.target.position.x = this.targetX;
    this.gateSpeed = null;
    this.peak = 0;
    this.forecastAt = -1;
    this.release = null;
    this.overshoot = 0;
    this.required = 0.85 * topSpeed(this.ctx.drone);
  }
  step(dt) {
    super.step(dt);
    const { drone } = this.ctx;
    const p = drone.pos;
    this.predict.visible = false;
    if (this.state === 'ready' && p.x > -58 && drone.vel.x > 1) this.state = 'run';
    if (this.state !== 'run') return;
    const v = hs(drone.vel);
    this.peak = Math.max(this.peak, v);
    if (this.gateSpeed == null && drone.prevPos.x < this.gateX && p.x >= this.gateX) this.gateSpeed = v;
    if (Math.abs(p.z - this.Z) > 6) {
      this.ctx.flash('Off the runway, starting again', 1800);
      return this.finishAttempt();
    }
    if (p.x > 72) {
      this.result('Precision braking', 0, [['Result', 'Overran the runway']]);
      return this.finishAttempt();
    }
    // hint: where would we stop if the sticks were released now?
    if (this.ctx.settings.brakeHint && !drone.isAcro && this.gateSpeed != null) {
      const t = this.ctx.simTime();
      if (t >= this.forecastAt) {
        this.forecastAt = t + 0.05;
        this.sim.handling = drone.handling;
        this.sim.sportMul = drone.sportMul;
        this.sim.restore(drone.snapshot());
        this.commands.copyFrom(this.ctx.controls);
        for (let i = 1; i <= 720; i++) {
          this.sim.step(1 / 120, this.commands.step(zero, drone.handling, false, t + i / 120, 1 / 120), null);
          if (i > 60 && hs(this.sim.vel) < 0.05) break;
        }
        this.predict.position.set(this.sim.pos.x, 0.7, this.sim.pos.z);
      }
      this.predict.visible = true;
    }
    if (this.gateSpeed != null) {
      if (!this.release && this.ctx.controls.filtered.pitch < 0.05)
        this.release = { x: p.x, t: this.ctx.simTime(), v };
      this.overshoot = Math.max(this.overshoot, p.x - this.targetX);
    }
    if (this.gateSpeed != null && v < 0.2) {
      const err = p.x - this.targetX;
      const speedOk = clamp01(this.gateSpeed / this.required);
      const score = 70 * clamp01(1 - Math.max(this.overshoot, Math.abs(err)) / 5) + 30 * speedOk;
      this.result('Precision braking', score, [
        ['Speed at yellow line', `${this.gateSpeed.toFixed(1)} m/s (required ${this.required.toFixed(1)})`],
        ['Stopping position', `${Math.abs(err).toFixed(2)} m ${err > 0.05 ? 'too far' : err < -0.05 ? 'short' : 'just right'}`],
        ['Speed when released', this.release ? this.release.v.toFixed(1) + ' m/s' : 'Not centred'],
        [
          'Release to full stop',
          this.release
            ? (p.x - this.release.x).toFixed(2) +
              ' m · ' +
              (this.ctx.simTime() - this.release.t).toFixed(2) +
              ' s'
            : '—',
        ],
        ['Max overshoot', this.overshoot.toFixed(2) + ' m'],
      ]);
      this.finishAttempt();
    }
  }
  hud() {
    const d = this.ctx.drone;
    const v = hs(d.vel);
    if (this.state === 'run' || this.state === 'ready') {
      return {
        title: `Precision braking · red line at ${this.targetX + 60} m`,
        big: `${v.toFixed(1)} m/s`,
        sub:
          this.gateSpeed == null
            ? `Reach at least ${this.required.toFixed(1)} m/s before the yellow line`
            : `Yellow line at ${this.gateSpeed.toFixed(1)} m/s · to red line ${(this.targetX - d.pos.x).toFixed(1)} m`,
      };
    }
    return { title: 'Precision braking', big: '…', sub: 'Getting the next one ready' };
  }
  pointer() {
    return { pos: new THREE.Vector3(this.targetX, 1, this.Z), label: 'Stop' };
  }
  mapMarks() {
    return [
      { x: this.targetX, z: this.Z, color: '#e53935', r: 3 },
      { x: -62, z: this.Z, color: '#19a35a', r: 3 },
    ];
  }
}

// ---------------------------------------------------------------- S02 slalom
export class SlalomDrill extends RunwayMission {
  constructor(ctx) {
    const Z = TRAINING.slalomZ;
    super(ctx, new THREE.Vector3(-64, 3, Z));
    this.id = 'slalom';
    this.name = 'Tree slalom';
    this.desc = 'Weave left and right around 7 trees, passing on the blue-dot side, as fast as you can. Each missed tree adds 2 seconds.';
    this.Z = Z;
    this.poles = [];
    const g = this.group;
    for (let i = 0; i < 7; i++) {
      const x = -45 + 15 * i;
      const tree = standingFir(i, 8.5, 1.45);
      tree.position.set(x, 0, Z);
      g.add(tree);
      const side = i % 2 === 0 ? 1 : -1; // pass on +z for even trees
      const dot = new THREE.Mesh(
        new THREE.CircleGeometry(0.8, 20),
        new THREE.MeshBasicMaterial({ color: '#2e86de' }),
      );
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(x, 0.03, Z + side * 4);
      g.add(dot);
      this.poles.push({ x, side });
    }
    for (const x of [-52, 52]) g.add(groundStrip(0.5, 24, '#ffffff', x, Z, 0, 0.03));
    g.add(groundStrip(3, 6, '#19a35a', -64, Z, 0, 0.03));
    this.colliders = [];
  }
  activate() {
    // trees are solid only while this drill is active
    const w = this.ctx.world;
    if (!this.colliders.length) {
      for (const p of this.poles) {
        this.colliders.push({ x: p.x, z: this.Z, r: 0.3, y0: 0, y1: 2.5 });
        for (let k = 0; k < 3; k++) {
          const y0 = 2.5 + k * 2;
          this.colliders.push({ x: p.x, z: this.Z, r: 1.4 * (1 - (k + 0.5) / 3) * 0.9, y0, y1: y0 + 2 });
        }
      }
    }
    w.cylinders.push(...this.colliders);
    super.activate();
  }
  deactivate() {
    const w = this.ctx.world;
    w.cylinders = w.cylinders.filter((c) => !this.colliders.includes(c));
    super.deactivate();
  }
  prepare() {
    this.t0 = null;
    this.misses = 0;
    this.minClear = Infinity;
    this.passed = 0;
  }
  step(dt) {
    super.step(dt);
    const { drone } = this.ctx;
    const p = drone.pos;
    const prev = drone.prevPos;
    if (this.state === 'ready' && prev.x < -52 && p.x >= -52) {
      this.state = 'run';
      this.t0 = this.ctx.simTime();
    }
    if (this.state !== 'run') return;
    for (const pole of this.poles) {
      this.minClear = Math.min(this.minClear, Math.hypot(p.x - pole.x, p.z - this.Z));
      if (prev.x < pole.x && p.x >= pole.x) {
        this.passed++;
        if (Math.sign(p.z - this.Z) !== pole.side) {
          this.misses++;
          this.ctx.flash(`Missed tree ${this.passed} (+2 s)`, 1200);
        }
      }
    }
    if (Math.abs(p.z - this.Z) > 12) {
      this.ctx.flash('Off course, starting again', 1800);
      return this.finishAttempt();
    }
    if (prev.x < 52 && p.x >= 52) {
      const raw = this.ctx.simTime() - this.t0;
      const time = raw + 2 * this.misses;
      const par = 104 / (0.55 * topSpeed(drone));
      const c = this.minClear;
      const clearScore = c < 0.6 ? 0 : c < 1.5 ? (c - 0.6) / 0.9 : c <= 4 ? 1 : clamp01(1 - (c - 4) / 4);
      const score = 50 * clamp01(par / time) + 30 * (1 - this.misses / 7) + 20 * clearScore;
      this.result('Tree slalom', score, [
        [
          'Time',
          `${time.toFixed(2)} s${this.misses ? ` (includes ${this.misses} missed, +${2 * this.misses})` : ''}`,
        ],
        ['Target time', `${par.toFixed(1)} s`],
        ['Closest to a trunk', `${c.toFixed(1)} m`],
      ]);
      this.finishAttempt();
    }
  }
  hud() {
    if (this.state === 'run') {
      return {
        title: 'Tree slalom',
        big: `${(this.ctx.simTime() - this.t0).toFixed(2)} s`,
        sub: `Tree ${this.passed} / 7 · missed ${this.misses}`,
      };
    }
    if (this.state === 'ready')
      return { title: 'Tree slalom', big: 'Cross the white line to start', sub: 'Alternate left and right, passing each tree on the blue-dot side' };
    return { title: 'Tree slalom', big: '…', sub: 'Getting the next one ready' };
  }
  pointer() {
    const next = this.poles[Math.min(this.passed, 6)];
    return { pos: new THREE.Vector3(next.x, 2, this.Z + next.side * 4), label: 'Go around' };
  }
  mapMarks() {
    return this.poles.map((p) => ({ x: p.x, z: this.Z, color: '#2f6b2a', r: 2.5 }));
  }
}

// ---------------------------------------------------------------- orbit
export class OrbitShot extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'orbit';
    this.name = 'Orbit shot';
    this.desc = 'Fly a full circle around the red car (radius 6–18 m). Tilt the camera with the wheel to keep the car centred.';
    const { x, z } = TRAINING.orbit;
    this.center = new THREE.Vector3(x, 0.8, z);
    const car = kitCar('suv', '#9e1f1c').g;
    car.position.set(x, 0, z);
    car.rotation.y = 0.5;
    this.group.add(car);
    const ringIn = new THREE.Mesh(
      new THREE.RingGeometry(5.9, 6.1, 64),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      }),
    );
    const ringOut = new THREE.Mesh(
      new THREE.RingGeometry(17.9, 18.1, 96),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      }),
    );
    for (const r of [ringIn, ringOut]) {
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, 0.03, z);
      this.group.add(r);
    }
    this.box = { min: new THREE.Vector3(x - 2.4, 0, z - 2.4), max: new THREE.Vector3(x + 2.4, 2, z + 2.4) };
    this.v = new THREE.Vector3();
    this.resetRun();
  }
  activate() {
    this.ctx.world.boxes.push(this.box);
    super.activate();
    this.ctx.reposition(...this.startPose());
    this.resetRun();
  }
  // start 12 m south of the car, facing it
  startPose() {
    return [new THREE.Vector3(this.center.x, 3, this.center.z + 12), 0];
  }
  deactivate() {
    this.ctx.world.boxes = this.ctx.world.boxes.filter((b) => b !== this.box);
    super.deactivate();
  }
  onReset() {
    this.resetRun();
  }
  onRewind() {
    this.resetRun();
  }
  onCrash() {
    this.resetRun();
  }
  resetRun() {
    this.running = false;
    this.swept = 0;
    this.lastAng = null;
    this.errs = [];
    this.radii = [];
    this.rates = [];
    this.lost = 0;
    this.live = 0;
  }
  framing() {
    const cam = this.ctx.fpvCam;
    this.v.copy(this.center).project(cam);
    const inFront = this.v.z < 1;
    const err = Math.hypot(this.v.x, this.v.y);
    return { inFront, err, visible: inFront && Math.abs(this.v.x) < 1 && Math.abs(this.v.y) < 1 };
  }
  step(dt) {
    const { drone } = this.ctx;
    if (!drone.armed || drone.onGround) return;
    const dx = drone.pos.x - this.center.x;
    const dz = drone.pos.z - this.center.z;
    const r = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    const f = this.framing();
    this.live = f.visible ? Math.max(0, 1 - f.err) : 0;
    if (r < 5 || r > 20) {
      if (this.running) this.ctx.flash('Radius outside 5–20 m, restarting the circle', 1600);
      this.resetRun();
      return;
    }
    if (this.lastAng == null) {
      this.lastAng = ang;
      return;
    }
    let da = ang - this.lastAng;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    this.lastAng = ang;
    const rate = Math.abs(da) / dt;
    if (!this.running) {
      if (rate > (3 * Math.PI) / 180) {
        this.running = true;
        this.t0 = this.ctx.simTime();
      } else return;
    }
    this.swept += da;
    this.radii.push(r);
    this.rates.push(rate);
    if (f.visible) this.errs.push(Math.min(1, f.err));
    else {
      this.lost += dt;
      this.errs.push(1);
    }
    if (this.lost > 3) {
      this.ctx.flash('The car was out of frame too long, starting again', 1800);
      this.resetRun();
      return;
    }
    if (Math.abs(this.swept) >= 2 * Math.PI) {
      const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
      const std = (a) => {
        const m = mean(a);
        return Math.sqrt(mean(a.map((v) => (v - m) ** 2)));
      };
      const avgErr = mean(this.errs);
      const rStd = std(this.radii);
      const cv = std(this.rates) / Math.max(1e-6, mean(this.rates));
      const score = 50 * clamp01(1 - avgErr / 0.5) + 25 * clamp01(1 - rStd / 3) + 25 * clamp01(1 - cv / 0.6);
      this.result('Orbit shot', score, [
        ['Subject centring', `${Math.round(100 * (1 - avgErr))}%`],
        ['Radius', `${mean(this.radii).toFixed(1)} ± ${rStd.toFixed(1)} m`],
        ['Speed smoothness', `${Math.round(100 * clamp01(1 - cv))}%`],
        ['Subject lost', `${this.lost.toFixed(1)} s`],
        ['Time', `${(this.ctx.simTime() - this.t0).toFixed(1)} s`],
      ]);
      this.resetRun();
    }
  }
  hud() {
    const r = Math.hypot(this.ctx.drone.pos.x - this.center.x, this.ctx.drone.pos.z - this.center.z);
    return {
      title: 'Orbit shot',
      big: this.running ? `${Math.round((Math.abs(this.swept) * 180) / Math.PI)}° / 360°` : 'Start circling',
      sub: `Radius ${r.toFixed(1)} m (6–18) · centred ${Math.round(this.live * 100)}%`,
    };
  }
  pointer() {
    return { pos: this.center, label: 'Subject' };
  }
  mapMarks() {
    return [{ x: this.center.x, z: this.center.z, color: '#d64541', r: 4 }];
  }
}

// Follow shot: keep the red race car framed from behind while it laps the track.
export class FollowCar extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'follow';
    this.name = 'Chase the race car';
    this.desc =
      F1
        ? 'Eight formula cars lap the 1:1 Interlagos circuit at the speed set in “Race car speed”. “Match drone” keeps their top speed just below that of your flight mode so you can keep up. On “Real” you cannot catch them, so wait for them or cut the corners. Get 6–18 m behind the red car (no. 7) and follow it for 40 seconds, keeping it centred. The track rises and falls about 43 m: descend and climb with it, or the car leaves the frame or you hit the ground.'
        : 'Five race cars start from the grid and overtake each other. Get 6–18 m behind the red car (no. 7) and follow it for 40 seconds, keeping it centred. The track has a long straight and a run of hairpins: cars reach about 50 km/h on the straight and brake hard to about 30 km/h for the corners. That is faster than S mode’s top speed (43 km/h), so cut the corners to catch up, and slow down when the brake lights come on.';
    this.duration = 40;
    this.v = new THREE.Vector3();
    this.resetRun();
  }
  get car() {
    return this.ctx.world.race.cars[0];
  }
  activate() {
    super.activate();
    this.ctx.world.race.start(); // cars only exist while this practice is on
    this.ctx.reposition(...this.startPose());
    this.resetRun();
  }
  deactivate() {
    super.deactivate();
    this.ctx.world.race.stop();
  }
  // 15 m behind the red car, 4 m up, facing along the track
  startPose() {
    const race = this.ctx.world.race;
    const car = this.car;
    const p = race.at(car.s - 15, 0);
    p.y += 4;
    const ahead = race.at(car.s - 13, 0);
    return [p, Math.atan2(-(ahead.x - p.x), -(ahead.z - p.z))];
  }
  onReset() {
    // a fresh start from the grid each attempt
    if (this.ctx.world.race.active) this.ctx.world.race.start();
    this.resetRun();
  }
  onRewind() {
    this.resetRun();
  }
  onCrash() {
    this.resetRun();
  }
  resetRun() {
    this.running = false;
    this.t = 0;
    this.errs = [];
    this.dists = [];
    this.behind = 0;
    this.lost = 0;
    this.live = { d: 0, err: 1, visible: false, behind: false };
  }
  measure() {
    const { drone, fpvCam } = this.ctx;
    const car = this.car;
    const target = this.v.copy(car.pos);
    target.y += 0.8;
    const d = Math.hypot(drone.pos.x - car.pos.x, drone.pos.z - car.pos.z);
    target.project(fpvCam);
    const visible = target.z < 1 && Math.abs(target.x) < 1 && Math.abs(target.y) < 1;
    const err = visible ? Math.min(1, Math.hypot(target.x, target.y)) : 1;
    // behind = the drone sits within 60° of straight behind the car
    const bx = car.pos.x - drone.pos.x;
    const bz = car.pos.z - drone.pos.z;
    const behind = (bx * car.dir.x + bz * car.dir.z) / Math.max(1e-6, Math.hypot(bx, bz)) > 0.5;
    return { d, err, visible, behind };
  }
  step(dt) {
    const { drone } = this.ctx;
    if (!drone.armed || drone.onGround) return;
    const m = (this.live = this.measure());
    if (!this.running) {
      if (m.visible && m.d < 22 && m.behind) {
        this.running = true;
        this.ctx.flash('Chase started!', 900);
      } else return;
    }
    this.t += dt;
    this.errs.push(m.err);
    this.dists.push(m.d);
    if (m.behind) this.behind += dt;
    if (!m.visible) this.lost += dt;
    if (this.lost > 3 || m.d > 45) {
      this.ctx.flash(m.d > 45 ? 'Lost the car (over 45 m away), starting again' : 'The car was out of frame too long, starting again', 1800);
      this.resetRun();
      return;
    }
    if (this.t >= this.duration) {
      const mean = (a) => a.reduce((x, v) => x + v, 0) / a.length;
      const std = (a) => {
        const k = mean(a);
        return Math.sqrt(mean(a.map((v) => (v - k) ** 2)));
      };
      const avgErr = mean(this.errs);
      const inBand = this.dists.filter((d) => d >= 6 && d <= 18).length / this.dists.length;
      const dStd = std(this.dists);
      const behindRatio = this.behind / this.t;
      const score =
        45 * clamp01(1 - avgErr / 0.5) + 20 * inBand + 15 * clamp01(1 - dStd / 5) + 20 * behindRatio;
      this.result('Chase the race car', score, [
        ['Subject centring', `${Math.round(100 * (1 - avgErr))}%`],
        ['Distance within 6–18 m', `${Math.round(100 * inBand)}%`],
        ['Distance', `${mean(this.dists).toFixed(1)} ± ${dStd.toFixed(1)} m`],
        ['Filmed from behind', `${Math.round(100 * behindRatio)}%`],
        ['Subject lost', `${this.lost.toFixed(1)} s`],
      ]);
      this.resetRun();
    }
  }
  hud() {
    const m = this.live;
    const dist = m.d < 6 ? 'too close' : m.d > 18 ? 'too far' : 'just right';
    return {
      title: `Chase the race car · red car P${this.ctx.world.race.order().indexOf(this.car) + 1} · ${Math.round(this.car.v * 3.6)} km/h ${this.car.braking > 0 ? 'braking' : this.car.acc > 0.8 ? 'accelerating' : ''}`,
      big: this.running ? `${Math.max(0, this.duration - this.t).toFixed(1)} s` : 'Fly behind the red car to start',
      sub: `Distance ${m.d.toFixed(0)} m, ${dist} (6–18) · centred ${m.visible ? Math.round((1 - m.err) * 100) : 0}% · ${m.behind ? 'behind it' : 'not behind it'}`,
    };
  }
  pointer() {
    const p = this.car.pos.clone();
    p.y += 1;
    return { pos: p, label: `Red car ${this.live.d.toFixed(0)}m` };
  }
  mapMarks() {
    return this.ctx.world.race.cars.map((c, i) => ({ x: c.pos.x, z: c.pos.z, color: c.color, r: i ? 2.5 : 4 }));
  }
}

// Lateral stations are named from the observer's perspective. The controller
// stays body-relative, including when the pilot switches views mid-exercise.
export class NoseIn extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'nose';
    this.name = 'Nose-in practice';
    this.desc =
      'Watch from the ground with the nose facing you. Use the roll stick to fly left, centre, right, centre, holding each for 1 second. With the nose towards you, pushing right moves the drone to your left. R restarts.';
    this.markers = [-2.35, 0, 2.35].map((x) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.61, 0.66, 64),
        new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.position.copy(noseStart);
      ring.position.x = x;
      this.group.add(ring);
      return ring;
    });
    this.onReset();
  }
  onReset() {
    this.index = 0;
    this.held = 0;
    this.laps = 0;
    if (this.group.visible) this.start();
  }
  activate() {
    super.activate();
    this.start();
  }
  start() {
    this.ctx.reposition(noseStart, Math.PI);
    this.highlight();
  }
  highlight() {
    for (const ring of this.markers) {
      const active = ring.position.x === noseTargets[this.index];
      ring.material.color.set(active ? 0xffd34b : 0xffffff);
      ring.material.opacity = active ? 1 : 0.32;
    }
  }
  step(dt) {
    const check = noseCheck(this.ctx.drone, this.index);
    this.held = check.ready ? this.held + dt : 0;
    if (this.held + 1e-8 < 1) return;
    this.held = 0;
    this.index = (this.index + 1) % noseTargets.length;
    if (!this.index) this.laps++;
    this.highlight();
  }
  save() {
    return { index: this.index, held: this.held, laps: this.laps };
  }
  load(state) {
    Object.assign(this, state);
    this.highlight();
  }
  hud() {
    const c = noseCheck(this.ctx.drone, this.index);
    const target = ['Left', 'Centre', 'Right', 'Centre'][this.index];
    let sub;
    if (!this.ctx.settings.noseHints && !c.ready) sub = 'Line up with the yellow ring and hold for 1 second';
    else if (!c.aligned) sub = 'Turn the nose so the blue camera faces you';
    else if (c.ready) sub = 'Holding ' + this.held.toFixed(1) + ' / 1.0 s';
    else if (c.inside) sub = 'Ease off and stay inside the yellow ring';
    else if (Math.abs(c.dz) > 0.45) sub = c.dz > 0 ? 'Come closer to you' : 'Fly away from you';
    else if (Math.abs(c.dy) > 0.45) sub = c.dy > 0 ? 'Climb' : 'Descend';
    else sub = c.dx < 0 ? 'Roll stick right → moves to your left' : 'Roll stick left → moves to your right';
    return { title: 'Nose-in practice · ' + this.laps + ' sets', big: target + ' ' + (this.index + 1) + '/4', sub };
  }
}

// ---------------------------------------------------------------- helpers
// A translucent checkpoint ball with a number above it.
function checkpoint(group, label, color = '#ffd34b', r = 2.5) {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(r, 20, 12),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  const tag = textSprite(label, '#fff', 'rgba(0,0,0,0.55)', 1.8);
  tag.position.y = r + 0.9;
  ball.add(tag);
  group.add(ball);
  return ball;
}

function paint(balls, next) {
  balls.forEach((b, i) => {
    b.material.color.set(i === next ? '#19e36b' : '#ffd34b');
    b.material.opacity = i === next ? 0.35 : 0.14;
  });
}

// ---------------------------------------------------------------- route
// Waypoint patrol: a fixed route over the whole field at changing heights,
// like flying a survey or inspection route by eye.
const ROUTE = [
  [-40, 8, -38],
  [-95, 14, -20],
  [-120, 6, 45],
  [-60, 18, 110],
  [40, 10, 120],
  [110, 6, 62],
  [140, 16, -40],
  [60, 9, -95],
];
export class WaypointRoute extends Mission {
  constructor(ctx, own = {}) {
    super(ctx);
    this.id = own.id ?? 'route';
    this.name = own.name ?? 'Waypoint patrol';
    this.desc = own.desc ?? 'Fly through 8 waypoints in order, each at a different height. The green one is next, and the clock starts at no. 1. Trains judging direction, distance and height over long range.';
    this.places = own.places;
    this.points = (own.route ?? ROUTE).map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.balls = this.points.map((p, i) => {
      const b = checkpoint(this.group, String(i + 1));
      b.position.copy(p);
      return b;
    });
    this.length = this.points.reduce((sum, p, i) => (i ? sum + p.distanceTo(this.points[i - 1]) : 0), 0);
    this.onReset();
  }
  activate() {
    super.activate();
    // lift any point that ended up inside a tree or a building
    for (const [i, p] of this.points.entries()) {
      while (this.ctx.world.collides(p, 2.5) && p.y < 40) p.y += 2;
      this.balls[i].position.copy(p);
    }
    paint(this.balls, this.next);
  }
  onReset() {
    this.next = 0;
    this.running = false;
    this.valid = true;
    paint(this.balls, 0);
  }
  onRewind() {
    if (this.running) {
      this.valid = false;
      this.ctx.flash('Rewound: this run is practice and does not count', 2000);
    }
  }
  save() {
    return { next: this.next, running: this.running, valid: this.valid, t0: this.t0 };
  }
  load(s) {
    Object.assign(this, s);
    paint(this.balls, this.next);
  }
  step() {
    const { drone } = this.ctx;
    if (drone.pos.distanceTo(this.points[this.next]) > 2.5) return;
    const t = this.ctx.simTime();
    if (this.next === 0) {
      this.running = true;
      this.valid = true;
      this.t0 = t;
      this.ctx.flash('Clock started!', 900);
    } else if (this.next === this.points.length - 1 && this.running) {
      const time = t - this.t0;
      this.running = false;
      if (this.valid) {
        const par = this.length / (0.75 * topSpeed(drone)) + this.points.length * 1.5;
        this.result(this.name, 100 * clamp01(par / time), [
          ['Time', `${time.toFixed(1)} s`],
          ['Target time', `${par.toFixed(1)} s`],
          ['Route length', `${this.length.toFixed(0)} m`],
        ]);
      } else this.ctx.flash(`Done in ${time.toFixed(1)} s (practice)`, 2000);
    }
    this.next = (this.next + 1) % this.points.length;
    paint(this.balls, this.next);
  }
  hud() {
    const p = this.points[this.next];
    const dy = p.y - this.ctx.drone.pos.y;
    return {
      title: this.name + (this.places ? ' · ' + this.places[this.next] : '') + (this.running && !this.valid ? ' (practice)' : ''),
      big: this.running ? `${(this.ctx.simTime() - this.t0).toFixed(1)} s` : 'Fly to no. 1 to start',
      sub: `Next ${this.next + 1} / ${this.points.length} · height ${p.y.toFixed(0)} m (${dy > 1 ? 'climb' : dy < -1 ? 'descend' : 'just right'})`,
    };
  }
  pointer() {
    const p = this.points[this.next];
    return { pos: p, label: `${this.places?.[this.next] ?? 'No. ' + (this.next + 1)} ${this.ctx.drone.pos.distanceTo(p).toFixed(0)}m` };
  }
  mapMarks() {
    return this.points.map((p, i) => ({
      x: p.x,
      z: p.z,
      color: i === this.next ? '#19e36b' : '#ffd34b',
      r: i === this.next ? 4 : 2.5,
    }));
  }
}

// ---------------------------------------------------------------- eight
// Figure eight around two pylons: two laps, holding 3–10 m. A classic
// drone-pilot exercise that needs coordinated yaw and roll in both directions.
export class FigureEight extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'eight';
    this.name = 'Figure eight';
    this.desc = 'Fly a figure eight around two poles, passing 8 checkpoints in order, for 2 laps. Stay between 3 and 10 m high. Trains smooth turns both ways.';
    const { x, z } = TRAINING.eight;
    this.poles = [-16, 16].map((dx) => ({ x: x + dx, z, r: 0.35, y0: 0, y1: 12 }));
    for (const p of this.poles) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(p.r, p.r, p.y1, 12),
        new THREE.MeshLambertMaterial({ color: '#ff7a1a' }),
      );
      pole.position.set(p.x, p.y1 / 2, p.z);
      pole.castShadow = true;
      this.group.add(pole);
    }
    // the eight: centre, around the right pole, centre, around the left pole
    const path = [
      [0, 0],
      [16, -12],
      [28, 0],
      [16, 12],
      [0, 0],
      [-16, -12],
      [-28, 0],
      [-16, 12],
    ];
    this.points = path.map(([dx, dz]) => new THREE.Vector3(x + dx, 6, z + dz));
    this.balls = this.points.map((p, i) => {
      const b = checkpoint(this.group, i === 0 || i === 4 ? 'MID' : String(i < 4 ? i : i - 1), '#ffd34b', 3);
      b.position.copy(p);
      return b;
    });
    eightVenue(ctx.world, this.points, this.poles);
    this.laps = 2;
    this.start = new THREE.Vector3(x - 12, 6, z + 9);
    this.startYaw = Math.atan2(-0.8, 0.6); // nose toward the centre checkpoint
    this.onReset();
  }
  activate() {
    super.activate();
    this.ctx.world.cylinders.push(...this.poles);
    this.toStart();
  }
  deactivate() {
    super.deactivate();
    const c = this.ctx.world.cylinders;
    for (const p of this.poles) c.splice(c.indexOf(p), 1);
  }
  toStart() {
    this.ctx.reposition(...this.startPose());
    this.onReset();
  }
  startPose() {
    return [this.start, this.startYaw];
  }
  onReset() {
    this.index = 0;
    this.running = false;
    this.outside = 0;
    paint(this.balls, 0);
  }
  onRewind() {
    this.toStart();
  }
  onCrash() {
    this.running = false;
  }
  save() {
    return { index: this.index, running: this.running, outside: this.outside, t0: this.t0 };
  }
  load(s) {
    Object.assign(this, s);
    paint(this.balls, this.index % 8);
  }
  step(dt) {
    const { drone } = this.ctx;
    if (this.running && (drone.pos.y < 3 || drone.pos.y > 10)) this.outside += dt;
    const p = this.points[this.index % 8];
    const flat = Math.hypot(drone.pos.x - p.x, drone.pos.z - p.z);
    if (flat > 3.5 || Math.abs(drone.pos.y - p.y) > 4) return;
    const t = this.ctx.simTime();
    if (this.index === 0) {
      this.running = true;
      this.t0 = t;
      this.outside = 0;
      this.ctx.flash('Clock started! Go around to the right first', 1200);
    }
    this.index++;
    if (this.index > this.laps * 8) {
      const time = t - this.t0;
      const par = (this.laps * 190) / (0.55 * topSpeed(drone));
      const share = this.outside / time;
      this.result('Figure eight', 70 * clamp01(par / time) + 30 * clamp01(1 - share * 3), [
        ['Time', `${time.toFixed(1)} s (target ${par.toFixed(1)})`],
        ['Outside height range', `${this.outside.toFixed(1)} s`],
      ]);
      this.onReset();
      return;
    }
    paint(this.balls, this.index % 8);
  }
  hud() {
    const lap = Math.min(this.laps, Math.floor(Math.max(0, this.index - 1) / 8) + 1);
    const y = this.ctx.drone.pos.y;
    return {
      title: `Figure eight · lap ${lap} / ${this.laps}`,
      big: this.running ? `${(this.ctx.simTime() - this.t0).toFixed(1)} s` : 'Fly to MID to start',
      sub: `Height ${y.toFixed(1)} m ${y < 3 ? 'too low' : y > 10 ? 'too high' : '✓'} · out of range ${this.outside.toFixed(1)} s`,
    };
  }
  pointer() {
    const p = this.points[this.index % 8];
    return { pos: p, label: `${this.ctx.drone.pos.distanceTo(p).toFixed(0)}m` };
  }
  mapMarks() {
    return [
      ...this.poles.map((p) => ({ x: p.x, z: p.z, color: '#ff7a1a', r: 2 })),
      ...this.points.map((p, i) => ({
        x: p.x,
        z: p.z,
        color: i === this.index % 8 ? '#19e36b' : '#ffd34b',
        r: i === this.index % 8 ? 3.5 : 1.8,
      })),
    ];
  }
}

// ---------------------------------------------------------------- land
// Precision landing on a pad 25–50 m away: how close to the H, how soft.
export class PadLanding extends Mission {
  constructor(ctx) {
    super(ctx);
    this.id = 'land';
    this.name = 'Precision landing';
    this.desc = 'Take off, fly to the pad and land in the middle of the H. Scored on position error and touchdown speed (below 0.7 m/s is advised for a real drone). Take off again and the next pad appears.';
    const pad = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 40),
      new THREE.MeshLambertMaterial({ color: '#2b2f36' }),
    );
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.5, 40),
      new THREE.MeshBasicMaterial({ color: '#ffd34b' }),
    );
    const bull = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.5, 32),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    rim.position.z = bull.position.z = 0.003;
    pad.add(base, rim, bull);
    for (const [w, h, x] of [
      [0.12, 0.6, -0.2],
      [0.12, 0.6, 0.2],
      [0.4, 0.1, 0],
    ]) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      bar.position.set(x, 0, 0.004);
      pad.add(bar);
    }
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.025;
    this.pad = pad;
    this.group.add(pad);
    this.target = new THREE.Vector3();
    this.done = 0;
  }
  activate() {
    super.activate();
    this.spawn();
  }
  onReset() {
    this.spawn();
  }
  onCrash() {
    this.armed = false;
  }
  onRewind() {
    this.armed = false;
  }
  spawn() {
    const { drone, world } = this.ctx;
    for (let i = 0; i < 300; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 25 + Math.random() * 25;
      const x = drone.pos.x + Math.cos(a) * d;
      const z = drone.pos.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > 150 || world.blocked(x, z, 3)) continue;
      if (world.collides(new THREE.Vector3(x, 1, z), 2.5) || world.collides(new THREE.Vector3(x, 6, z), 2.5)) continue;
      this.target.set(x, 0, z);
      break;
    }
    this.pad.position.x = this.target.x;
    this.pad.position.z = this.target.z;
    this.armed = false; // becomes true once airborne
    this.t0 = null;
  }
  step() {
    const { drone } = this.ctx;
    if (!drone.armed) return;
    if (!drone.onGround) {
      if (drone.pos.y > 1.5 && !this.armed) {
        this.armed = true;
        this.t0 = this.ctx.simTime();
        this.d0 = Math.hypot(drone.pos.x - this.target.x, drone.pos.z - this.target.z);
      }
      this.lastVy = drone.vel.y;
      this.lastVh = hs(drone.vel);
      return;
    }
    if (!this.armed) return;
    // touchdown
    this.armed = false;
    const err = Math.hypot(drone.pos.x - this.target.x, drone.pos.z - this.target.z);
    if (err > 6) {
      this.ctx.flash(`Landed ${err.toFixed(1)} m off the pad. Take off and try again`, 2200);
      return;
    }
    const vy = Math.abs(this.lastVy || 0);
    const vh = this.lastVh || 0;
    const time = this.ctx.simTime() - this.t0;
    const par = this.d0 / (0.6 * topSpeed(drone)) + 8;
    const score =
      55 * clamp01(1 - err / 1.5) + 25 * clamp01(1 - Math.max(0, vy - 0.4) / 1.2) + 10 * clamp01(1 - vh / 1) + 10 * clamp01(par / time);
    this.result('Precision landing', score, [
      ['Position error', `${err.toFixed(2)} m${err < 0.5 ? ' (on the H)' : err < 1.5 ? ' (on the pad)' : ' (off the pad)'}`],
      ['Touchdown vertical speed', `${vy.toFixed(2)} m/s${vy < 0.7 ? '' : ' (too hard)'}`],
      ['Touchdown horizontal speed', `${vh.toFixed(2)} m/s${vh < 0.3 ? '' : ' (still sliding)'}`],
      ['Time', `${time.toFixed(1)} s (target ${par.toFixed(1)})`],
    ]);
    this.done++;
    this.spawn();
  }
  hud() {
    const { drone } = this.ctx;
    const err = Math.hypot(drone.pos.x - this.target.x, drone.pos.z - this.target.z);
    return {
      title: 'Precision landing',
      big: err < 1.5 ? `Off by ${err.toFixed(2)} m · height ${drone.pos.y.toFixed(1)} m` : `${err.toFixed(0)} m`,
      sub: this.armed ? 'Fly above the pad, hold steady, then descend slowly' : `Take off to start · completed ${this.done}`,
    };
  }
  pointer() {
    return { pos: this.target, label: `Pad ${this.ctx.drone.pos.distanceTo(this.target).toFixed(0)}m` };
  }
  mapMarks() {
    return [{ x: this.target.x, z: this.target.z, color: '#ffd34b', r: 4 }];
  }
}

// ---------------------------------------------------------------- dolly
// Reverse dolly ("pull-back reveal"): fly straight backwards 36 m at an even
// speed without drifting sideways, climbing or turning. A core aerial-video move.
export class ReverseDolly extends RunwayMission {
  constructor(ctx) {
    const Z = TRAINING.dollyZ;
    super(ctx, new THREE.Vector3(20, 5, Z));
    this.id = 'dolly';
    this.name = 'Pull-back reveal';
    this.desc = 'Keep the nose forward and use only the back stick to fly 36 m backwards along the white line. Hold a steady speed (2–5 m/s is good) without drifting, climbing, sinking or turning. This is the classic aerial reveal shot.';
    this.Z = Z;
    avenueVenue(ctx.world, Z, 20, -18);
    this.group.add(groundStrip(46, 0.15, '#ffffff', 0, Z));
    for (const side of [-1.5, 1.5]) this.group.add(groundStrip(46, 0.08, '#ffd34b', 0, Z + side));
    for (const [x, text] of [
      [18, 'START'],
      [-18, 'END'],
    ]) {
      this.group.add(groundStrip(0.2, 3.4, '#19e36b', x, this.Z));
      const s = textSprite(text, '#fff', 'rgba(0,0,0,0.55)', 1.6);
      s.position.set(x, 2.2, this.Z - 2.6);
      this.group.add(s);
    }
  }
  prepare() {
    this.samples = [];
    this.maxLat = 0;
    this.maxAlt = 0;
    this.maxYaw = 0;
  }
  step(dt) {
    super.step(dt);
    const { drone } = this.ctx;
    if (this.state === 'ready' && drone.pos.x < 18) this.state = 'run';
    if (this.state !== 'run') return;
    const back = -drone.vel.x; // nose points +x, so backwards is -x
    this.samples.push(back);
    this.maxLat = Math.max(this.maxLat, Math.abs(drone.pos.z - this.Z));
    this.maxAlt = Math.max(this.maxAlt, Math.abs(drone.pos.y - this.start.y));
    let dyaw = drone.yaw - FACE_PLUS_X;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    this.maxYaw = Math.max(this.maxYaw, Math.abs(dyaw) * 57.3);
    if (drone.pos.x > 18.5) {
      this.ctx.flash('You flew forward. Use the back stick', 1800);
      this.toStart();
      return;
    }
    if (drone.pos.x > -18) return;
    // skip the first 20 % (getting up to speed)
    const v = this.samples.slice(Math.floor(this.samples.length * 0.2));
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
    const cv = sd / Math.max(0.1, mean);
    const time = this.samples.length * dt;
    const score =
      40 * clamp01(1 - (cv - 0.04) / 0.3) +
      25 * clamp01(1 - (this.maxLat - 0.3) / 1.5) +
      20 * clamp01(1 - (this.maxAlt - 0.3) / 1.5) +
      15 * clamp01(1 - (this.maxYaw - 2) / 15);
    this.result('Pull-back reveal', mean < 1 ? score * 0.5 : score, [
      ['Average speed', `${mean.toFixed(1)} m/s${mean < 1 ? ' (too slow, score halved)' : ''}`],
      ['Speed variation', `±${sd.toFixed(2)} m/s (${(cv * 100).toFixed(0)}%)`],
      ['Max sideways drift', `${this.maxLat.toFixed(2)} m`],
      ['Max height change', `${this.maxAlt.toFixed(2)} m`],
      ['Max turn', `${this.maxYaw.toFixed(1)}°`],
      ['Time', `${time.toFixed(1)} s`],
    ]);
    this.finishAttempt();
  }
  hud() {
    const { drone } = this.ctx;
    const back = -drone.vel.x;
    if (this.state === 'run')
      return {
        title: 'Pull-back reveal',
        big: `${back.toFixed(1)} m/s`,
        sub: `${Math.max(0, drone.pos.x + 18).toFixed(0)} m left · drift ${(drone.pos.z - this.Z).toFixed(1)} m · height change ${(drone.pos.y - this.start.y).toFixed(1)} m`,
      };
    return { title: 'Pull-back reveal', big: this.state === 'done' ? 'Done' : 'Pull back to start', sub: 'Back stick only, do not turn' };
  }
  mapMarks() {
    return [
      { x: 18, z: this.Z, color: '#19e36b', r: 3 },
      { x: -18, z: this.Z, color: '#ffd34b', r: 3 },
    ];
  }
}

// ---------------------------------------------------------------- courses
// Harder gate courses with their own gates. Each entry is a square gate
// {x, z, y, w, h} (y = centre height) or a horizontal dive hoop
// {hoop: true, x, z, y, r} that has to be passed going down.
const COURSES = {
  west: {
    id: 'gates2',
    name: 'Gates Lv3 · Intermediate',
    color: '#2f8cff',
    desc: 'Intermediate course (west): 11 gates, smaller than Easy. It has height changes, a flat hoop to dive through, a low gate and a hairpin. N or S mode recommended.',
    gates: [
      { x: -120, z: -35, y: 2.0 },
      { x: -140, z: -41, y: 4.0 },
      { x: -160, z: -31, y: 7.0 },
      { hoop: true, x: -170, z: -12, y: 3.5, r: 1.7 },
      { x: -166, z: 8, y: 1.0, h: 1.4 },
      { x: -152, z: 25, y: 3.0 },
      { x: -134, z: 37, y: 6.0 },
      { x: -116, z: 28, y: 2.5 },
      { x: -128, z: 12, y: 2.0 },
      { x: -146, z: 0, y: 3.5 },
      { x: -126, z: -15, y: 2.0 },
    ],
    size: { w: 2.6, h: 2.1 },
    venue: canyonVenue,
    start: { x: -112, z: -20, y: 2, yaw: Math.atan2(-0.4, 1) },
  },
  east: {
    id: 'gates3',
    name: 'Gates Lv6 · Expert',
    color: '#e8304a',
    desc: 'Expert course (east): 14 small gates (2.0 × 1.6 m). Climb to 9 m and dive through a hoop, skim a low gate, switch left and right, then dive again from a 10 m tower. You need S or M mode to go fast.',
    gates: [
      { x: 130, z: -45, y: 2.0 },
      { x: 150, z: -52, y: 3.0 },
      { x: 168, z: -42, y: 9.0 },
      { hoop: true, x: 174, z: -24, y: 4.0, r: 1.4 },
      { x: 166, z: -9, y: 0.8, h: 1.1 },
      { x: 151, z: -4, y: 2.5 },
      { x: 145, z: 5, y: 4.5 },
      { x: 159, z: 13, y: 2.0 },
      { x: 172, z: 22, y: 6.0 },
      { x: 158, z: 36, y: 3.0 },
      { x: 140, z: 32, y: 1.5 },
      { x: 128, z: 18, y: 10.0 },
      { hoop: true, x: 134, z: 0, y: 4.5, r: 1.4 },
      { x: 130, z: -22, y: 2.0 },
    ],
    size: { w: 2.0, h: 1.6 },
    venue: yardVenue,
    start: { x: 126, z: -34, y: 2, yaw: Math.atan2(-0.6, 1) },
  },
  meadow: {
    id: 'gates0',
    name: 'Gates Lv1 · Beginner',
    color: '#19b3a6',
    desc: 'The easiest course (north-west meadow): 6 big gates (3.6 × 2.8 m) at similar heights around an oval. Practise lining up steadily and turning without losing height.',
    gates: [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return { x: -72 + Math.cos(a) * 20, z: 147 + Math.sin(a) * 17, y: i % 2 ? 3.0 : 2.5 };
    }),
    size: { w: 3.6, h: 2.8 },
    venue: (world, gates) => meadowVenue(world, gates, { color: '#19b3a6', seed: 3, trees: 18 }),
  },
  low: {
    id: 'gates4',
    name: 'Gates Lv4 · Low level',
    color: '#f2c230',
    desc: 'Fast and low (long field to the south): 8 low gates only about 1.5 m up, with a hairpin at each end. Trains low flying, height control and sharp turns.',
    gates: [
      { x: 50, z: -170, y: 0.9 },
      { x: 64, z: -174, y: 1.0 },
      { x: 78, z: -170, y: 0.8 },
      { x: 92, z: -174, y: 1.0 },
      { x: 96, z: -183, y: 1.2 },
      { x: 82, z: -185, y: 0.9 },
      { x: 68, z: -181, y: 1.1 },
      { x: 54, z: -185, y: 0.8 },
    ],
    size: { w: 3.0, h: 1.4 },
    venue: (world, gates) => meadowVenue(world, gates, { color: '#f2c230', seed: 4, trees: 8, cones: '#ff6a13' }),
  },
  tech: {
    id: 'gates5',
    name: 'Gates Lv5 · Technical',
    color: '#8a4fd1',
    desc: 'Technical course (north-east): 10 narrow gates (1.7 × 1.4 m). It opens with S-bends, has a low gate 0.3 m off the ground, and ends with a “ladder”: two gates stacked in one spot. Take the lower one, circle round, then the upper. Accuracy matters more than speed.',
    gates: [
      { x: 100, z: 108, y: 1.8 },
      { x: 110, z: 116, y: 1.2 },
      { x: 100, z: 124, y: 2.2 },
      { x: 110, z: 132, y: 1.2 },
      { x: 124, z: 137, y: 3.0 },
      { x: 138, z: 132, y: 1.0 },
      { x: 146, z: 120, y: 2.0 },
      { x: 136, z: 112, y: 1.4 },
      { x: 136, z: 112, y: 4.4 },
      { x: 124, z: 104, y: 2.0 },
    ],
    size: { w: 1.7, h: 1.4 },
    venue: (world, gates) => meadowVenue(world, gates, { color: '#8a4fd1', seed: 5, trees: 14 }),
  },
  tower: {
    id: 'gates7',
    name: 'Gates Lv7 · Sky tower',
    color: '#ff4fa3',
    desc: 'The hardest course (south-east): 9 gates between 1 m and 20 m high, with two high flat hoops to dive through and a low gate near the ground. The whole lap is big climbs and dives, so plan when to cut the throttle and when to pull up. M mode recommended.',
    gates: [
      { x: 92, z: -100, y: 3.0 },
      { x: 110, z: -98, y: 9.0 },
      { x: 130, z: -106, y: 16.0 },
      { hoop: true, x: 134, z: -122, y: 10.0, r: 1.6 },
      { x: 122, z: -138, y: 20.0 },
      { hoop: true, x: 104, z: -144, y: 13.0, r: 1.5 },
      { x: 90, z: -132, y: 5.0 },
      { x: 100, z: -120, y: 0.9, h: 1.3 },
      { x: 122, z: -112, y: 12.0 },
    ],
    size: { w: 2.2, h: 1.8 },
    venue: (world, gates) => meadowVenue(world, gates, { color: '#ff4fa3', seed: 7, trees: 12 }),
  },
};

// indoors, in the practice hall of the Ohio school (js/hall.js): [u, v, height
// above the floor, the way to fly], in the axes of the school
const inHall = (u, v) => [-10.2 + u * Math.cos(0.0548) - v * Math.sin(0.0548), 141.9 + u * Math.sin(0.0548) + v * Math.cos(0.0548)];
const hallGate = ([u, v, h, du, dv]) => {
  const [[x, z], [x1, z1]] = [inHall(u, v), inHall(u + du, v + dv)];
  return { x, z, y: 0.3 + h, dir: [x1 - x, z1 - z] };
};
const HALL_COURSE = {
  id: 'hall',
  name: 'School hall course',
  color: '#ff7a1a',
  desc: 'Indoors: 8 gates through the practice hall of the school. Left lane: five hoops. Round the back, then the raised tunnel and the long one, the slalom poles, and home over and under the bars. The clock starts at gate 1. N mode recommended.',
  gates: [[9.6, 10.6, 1.8, 0, 1], [9.6, 31, 2, 0, 1], [0, 35.4, 2, -1, 0], [-9.8, 31.4, 2.25, 0, -1], [-9.8, 10.2, 1.2, 0, -1], [0, 11, 1.5, 0, 1], [4.9, 30.7, 1.9, 0, -1], [4.9, 10.4, 1.8, 0, -1]].map(hallGate),
  size: { w: 2, h: 1.6 },
  venue: () => {},
  start: (([x, z]) => ({ x, z, y: 1.7, yaw: Math.PI - 0.0548 }))(inHall(0, 1)),
};

// and in the tall church (js/nave.js), in its axes, from the doors to the altar
const inNave = (u, v) => [360 + u * Math.cos(0.0551) - v * Math.sin(0.0551), -68 + u * Math.sin(0.0551) + v * Math.cos(0.0551)];
const NAVE_FLOOR = -1.31;
const naveGate = ([u, v, h, du, dv, more = {}]) => {
  const [[x, z], [x1, z1]] = [inNave(u, v), inNave(u + du, v + dv)];
  return { x, z, y: NAVE_FLOOR + h, dir: [x1 - x, z1 - z], foot: NAVE_FLOOR + (more.up ? h - 1.12 : 0), ...more };
};
const NAVE_COURSE = {
  id: 'nave',
  name: 'Church course',
  color: '#ff7a1a',
  desc: 'Indoors: 8 gates through the tall church. Slalom up the middle, round behind the altar screen, climb through the hoops, turn over the balcony, fly above the beams, dive through the ring of lamps, and home along the low aisle. The clock starts at gate 1. N mode recommended.',
  gates: [[-9.8, 0, 1.5, 1, 0], [10.8, 0, 1.7, 1, 0], [17.9, 0, 1.9, 0, -1, { w: 1.6 }], [-11.2, -3.4, 5.2, -1, 0, { up: true, w: 1.8 }], [-11.2, 0, 8.8, 1, 0, { up: true }], [12.2, 0, 5.1, 1, 0, { hoop: true, r: 1.2, hung: true }], [13.4, 9.7, 1.5, -1, 0, { w: 1.8 }], [-12, 9.7, 1.5, -1, 0, { w: 1.8 }]].map(naveGate),
  size: { w: 2, h: 1.6 },
  venue: () => {},
  start: (([x, z]) => ({ x, z, y: NAVE_FLOOR + 1.4, yaw: -Math.PI / 2 - 0.0551 }))(inNave(-13, 0)),
};

class GateCourse extends Mission {
  constructor(ctx, cfg) {
    super(ctx);
    this.cfg = cfg;
    this.id = cfg.id;
    this.name = cfg.name;
    this.desc = cfg.desc;
    this.spheres = [];
    this.cylinders = [];
    const n = cfg.gates.length;
    this.gates = cfg.gates.map((g, i) => {
      const prev = cfg.gates[(i - 1 + n) % n];
      const next = cfg.gates[(i + 1) % n];
      const dir = (g.dir ? new THREE.Vector3(g.dir[0], 0, g.dir[1]) : new THREE.Vector3(next.x - prev.x, 0, next.z - prev.z)).normalize();
      const gate = { ...g, index: i, center: new THREE.Vector3(g.x, g.y, g.z), dir };
      gate.mat = gateCloth(cfg.color);
      if (g.hoop) this.buildHoop(gate);
      else this.buildGate(gate, g.w || cfg.size.w, g.h || cfg.size.h);
      return gate;
    });
    this.length = this.gates.reduce((sum, g, i) => sum + g.center.distanceTo(this.gates[(i + 1) % n].center), 0);
    cfg.venue(ctx.world, this.gates, cfg.start);
    this.onReset();
    this.lastLap = null;
  }
  // collision: posts are cylinders, bars and hoops are chains of small spheres
  chain(a, b, r = 0.1) {
    const steps = Math.max(1, Math.ceil(a.distanceTo(b) / 0.14));
    for (let k = 0; k <= steps; k++) {
      const p = a.clone().lerp(b, k / steps);
      this.spheres.push({ x: p.x, y: p.y, z: p.z, r });
    }
  }
  buildGate(g, w, h) {
    const t = 0.16;
    const group = new THREE.Group();
    group.position.set(g.x, 0, g.z);
    group.rotation.y = Math.atan2(-g.dir.x, -g.dir.z);
    const top = g.y + h / 2;
    const bottom = g.y - h / 2;
    const foot = g.foot ?? 0; // indoors the floor is not at 0, or the gate hangs
    const bars = [
      [-(w / 2 + t / 2), (top + foot) / 2, t, top - foot],
      [w / 2 + t / 2, (top + foot) / 2, t, top - foot],
      [0, top + t / 2, w + 2 * t, t],
    ];
    if (bottom > foot + 0.3) bars.push([0, bottom - t / 2, w + 2 * t, t]);
    for (const [cx, cy, sx, sy] of bars) {
      const m = new THREE.Mesh(roundBar(sx, sy, t), g.mat);
      m.position.set(cx, cy, 0);
      m.castShadow = true;
      group.add(m);
    }
    const plate = textSprite(String(g.index + 1), '#fff', 'rgba(0,0,0,0.6)', 1.2);
    plate.position.set(0, top + 0.6, 0);
    group.add(plate);
    this.group.add(group);
    group.updateMatrixWorld(true);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), group.rotation.y);
    g.right = right;
    g.w = w;
    g.h = h;
    g.group = group;
    for (const sx of [-1, 1]) {
      const p = g.center.clone().addScaledVector(right, sx * (w / 2 + t / 2));
      this.cylinders.push({ x: p.x, z: p.z, r: t / 2, y0: foot, y1: top + t });
    }
    const L = g.center.clone().addScaledVector(right, -w / 2);
    const R = g.center.clone().addScaledVector(right, w / 2);
    this.chain(L.clone().setY(top + t / 2), R.clone().setY(top + t / 2));
    if (bottom > foot + 0.3) this.chain(L.clone().setY(bottom - t / 2), R.clone().setY(bottom - t / 2));
  }
  buildHoop(g) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(g.r, 0.09, 10, 48), g.mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(g.center);
    ring.castShadow = true;
    // support pole beside the hoop
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, g.y, 8), g.mat);
    pole.position.set(g.x + g.r + 0.12, g.y / 2, g.z);
    const plate = textSprite(String(g.index + 1) + '↓', '#fff', 'rgba(0,0,0,0.6)', 1.2);
    plate.position.set(g.x, g.y + 1.2, g.z);
    this.group.add(ring, plate);
    g.group = ring;
    if (!g.hung) {
      this.group.add(pole);
      this.cylinders.push({ x: g.x + g.r + 0.12, z: g.z, r: 0.06, y0: 0, y1: g.y });
    }
    const steps = 44;
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      this.spheres.push({ x: g.x + Math.cos(a) * g.r, y: g.y, z: g.z + Math.sin(a) * g.r, r: 0.09 });
    }
  }
  passed(g, a, b) {
    if (g.hoop) {
      if (!(a.y > g.y && b.y <= g.y)) return false;
      return Math.hypot(b.x - g.x, b.z - g.z) < g.r - 0.05;
    }
    const da = (a.x - g.x) * g.dir.x + (a.z - g.z) * g.dir.z;
    const db = (b.x - g.x) * g.dir.x + (b.z - g.z) * g.dir.z;
    if (!(da < 0 && db >= 0)) return false;
    const lateral = (b.x - g.x) * g.right.x + (b.z - g.z) * g.right.z;
    return Math.abs(lateral) < g.w / 2 && Math.abs(b.y - g.y) < g.h / 2;
  }
  highlight() {
    for (const g of this.gates) {
      const on = g.index === this.next;
      g.mat.color.set(on ? '#19e36b' : this.cfg.color);
      g.mat.emissive.set(on ? '#0a6b2f' : '#000000');
    }
    if (this.active) this.guide?.setGate(this.gates[this.next]);
  }
  activate() {
    super.activate();
    this.active = true;
    this.guide ??= new GateGuide(this.ctx.world.scene);
    this.ctx.world.spheres.push(...this.spheres);
    this.ctx.world.cylinders.push(...this.cylinders);
    this.ctx.reposition(...this.startPose());
    this.onReset();
  }
  // where a reset (crash → Restart, R key, restart) puts the drone
  startPose() {
    let s = this.cfg.start;
    if (!s) {
      // 14 m before gate 1, facing it
      const g = this.gates[0];
      s = { x: g.x - g.dir.x * 14, z: g.z - g.dir.z * 14, y: Math.max(2, g.y), yaw: Math.atan2(-g.dir.x, -g.dir.z) };
    }
    return [new THREE.Vector3(s.x, s.y, s.z), s.yaw];
  }
  deactivate() {
    super.deactivate();
    this.active = false;
    this.guide?.setGate(null);
    const w = this.ctx.world;
    for (const [list, mine] of [
      [w.spheres, this.spheres],
      [w.cylinders, this.cylinders],
    ])
      for (const x of mine) {
        const i = list.indexOf(x);
        if (i >= 0) list.splice(i, 1);
      }
  }
  onReset() {
    this.next = 0;
    this.running = false;
    this.valid = true;
    this.highlight();
  }
  onRewind() {
    if (this.running) {
      this.valid = false;
      this.ctx.flash('Rewound: this lap is practice and does not count', 2000);
    }
  }
  save() {
    return { next: this.next, running: this.running, start: this.start, valid: this.valid };
  }
  load(s) {
    Object.assign(this, s);
    this.highlight();
  }
  step() {
    const { drone } = this.ctx;
    const g = this.gates[this.next];
    this.guide?.update(this.ctx.simTime(), drone.pos);
    if (wrongWay(g, drone.prevPos, drone.pos))
      this.ctx.flash(g.hoop ? 'Wrong way! Dive through the flat hoop from above' : 'Wrong way! Go through from the green side', 1800);
    if (!this.passed(g, drone.prevPos, drone.pos)) return;
    const t = this.ctx.simTime();
    if (this.next === 0 && !this.running) {
      this.running = true;
      this.valid = true;
      this.start = t;
      this.ctx.flash('Clock started!', 900);
    } else if (this.next === this.gates.length - 1 && this.running) {
      const lap = t - this.start;
      this.running = false;
      this.lastLap = lap;
      if (this.valid) {
        const hoops = this.gates.filter((x) => x.hoop).length;
        const par = this.length / (0.5 * topSpeed(drone)) + hoops * 1.5;
        this.result(this.name, 100 * clamp01(par / lap), [
          ['Lap time', `${lap.toFixed(2)} s`],
          ['Target time', `${par.toFixed(1)} s`],
          ['Course length', `${this.length.toFixed(0)} m`],
        ]);
      } else this.ctx.flash(`Lap done in ${lap.toFixed(2)} s (practice)`, 2000);
    }
    this.next = (this.next + 1) % this.gates.length;
    this.highlight();
  }
  hud() {
    const g = this.gates[this.next];
    const t = this.running ? this.ctx.simTime() - this.start : null;
    const kind = g.hoop ? 'flat hoop: dive from above' : g.y - g.h / 2 < 0.3 && g.h < 1.5 ? 'low gate: stay near the ground' : `gate height ${g.y.toFixed(1)} m`;
    return {
      title: this.name + (this.running && !this.valid ? ' (practice)' : ''),
      big: this.running ? `${t.toFixed(2)} s` : 'Go through gate 1 to start',
      sub: `Next gate ${this.next + 1} / ${this.gates.length} · ${kind} · last lap ${this.lastLap ? this.lastLap.toFixed(2) + ' s' : '--'}`,
    };
  }
  pointer() {
    const g = this.gates[this.next];
    const wrong = gateSide(g, this.ctx.drone.pos) < 0;
    return {
      pos: g.center,
      wrong,
      label:
        `Gate ${this.next + 1} · ${this.ctx.drone.pos.distanceTo(g.center).toFixed(0)}m` +
        (wrong ? (g.hoop ? ' · get above the hoop first' : ' · go around to the green side') : ''),
    };
  }
  mapMarks() {
    return this.gates.map((g) => ({
      x: g.x,
      z: g.z,
      color: g.index === this.next ? '#19e36b' : this.cfg.color,
      r: g.index === this.next ? 4 : 2.5,
    }));
  }
}
export class HallCourse extends GateCourse {
  constructor(ctx) {
    super(ctx, HALL_COURSE);
  }
}
export class NaveCourse extends GateCourse {
  constructor(ctx) {
    super(ctx, NAVE_COURSE);
  }
}
export class GateCourseMeadow extends GateCourse {
  constructor(ctx) {
    super(ctx, COURSES.meadow);
  }
}
export class GateCourseLow extends GateCourse {
  constructor(ctx) {
    super(ctx, COURSES.low);
  }
}
export class GateCourseTech extends GateCourse {
  constructor(ctx) {
    super(ctx, COURSES.tech);
  }
}
export class GateCourseTower extends GateCourse {
  constructor(ctx) {
    super(ctx, COURSES.tower);
  }
}
export class GateCourseWest extends GateCourse {
  constructor(ctx) {
    super(ctx, COURSES.west);
  }
}
export class GateCourseEast extends GateCourse {
  constructor(ctx) {
    super(ctx, COURSES.east);
  }
}

// a flight round National Taiwan University
export class CampusTour extends WaypointRoute {
  constructor(ctx) {
    super(ctx, {
      id: 'tour',
      name: 'Campus tour',
      desc: 'Follow Royal Palm Boulevard to the Fu Bell and the main gate, then on to Drunken Moon Lake, and finish at the Main Library. The green point is next, and the clock starts at point 1.',
      places: ['Royal Palm Boulevard', 'Fu Bell', 'Main Gate', 'Old Main Library', 'Drunken Moon Lake', 'Lake Pavilion', 'Above campus', 'Main Library'],
      route: [
        [-70, 7, 7],
        [-232, 9, 9],
        [-490, 14, 13],
        [-385, 28, -24], // over the old trees and the roofs
        [-205, 18, -285],
        [-157, 13, -312],
        [-60, 36, -150],
        [60, 14, 3],
      ],
    });
  }
}
const HERE = [
  FreeFlight,
  NoseIn,
  SpotLanding,
  PadLanding,
  GateCourseMeadow,
  GateRace,
  GateCourseWest,
  GateCourseLow,
  GateCourseTech,
  GateCourseEast,
  GateCourseTower,
  WaypointRoute,
  FigureEight,
  BrakeDrill,
  SlalomDrill,
  ReverseDolly,
  OrbitShot,
  FollowCar,
];
// the F1 circuit has only the drills that do not need their own ground
export const MISSION_TYPES = F1 ? [FreeFlight, FollowCar, SpotLanding, NoseIn] : NTU ? [FreeFlight, CampusTour, SpotLanding, NoseIn] : OHIO ? [FreeFlight, HallCourse, NaveCourse, SpotLanding, NoseIn] : HERE;
