// The dragon in the cavern below the school lawn (js/cavern.js), freely invented.
// Asleep it breathes and smokes from its nose. Bump into it and it wakes, roars
// and strikes at the drone with its claws, its jaws and its tail, and misses,
// every time. Left alone for a while it curls up again on its gold.
import * as THREE from '../vendor/three.module.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => ((l) => [a[0] / l, a[1] / l, a[2] / l])(len(a) || 1);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => ((q) => q * q * (3 - 2 * q))(clamp(t, 0, 1));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// the line of the body, from the tip of the tail to the back of the head
const GIRTH = [0.12, 0.4, 0.78, 1.2, 1.85, 3, 3.5, 3.35, 2.15, 1.65, 1.4, 1.2];
// asleep, curled round its own nose: [across, above the gold, towards the river]
const CURL = [[9, 0.4, 12.6], [12.6, 0.5, 8.6], [14, 0.75, 2.6], [12.8, 1.2, -4.6], [8.2, 1.8, -8.8], [2.4, 2.7, -7], [-2.4, 3.1, -2], [-5.4, 2.9, 3.4], [-7, 2.1, 8.6], [-5.9, 1.65, 12.2], [-3.1, 1.4, 14.2], [0, 1.3, 14.7]];
const SAFE = { paw: 3.3, jaw: 8.2, tail: 3.4, neck: 3.6 }; // what always stays between it and the drone
const STRIKE = { claw: 1.25, bite: 1.35, tail: 1.5 }; // seconds

// what it does and where its parts are, without any drawing
export class Beast {
  constructor({ floorAt = () => 0, hoard = [0, 0], random = Math.random } = {}) {
    Object.assign(this, { floorAt, hoard, random });
    this.state = 'sleep';
    this.time = 0;
    this.awake = 0; // 0 curled up, 1 on its feet
    this.turn = 0; // where the front looks; 0: to the river, grows to the right
    this.strike = null; // {kind, side, t, aim}
    this.rest = 1;
    this.alone = 0;
    this.clock = 0;
    this.misses = 0;
    this.events = [];
    const ground = this.lie([0, 0, 0]);
    this.drone = add(ground, [0, 40, -60]);
    this.near = false;
    this.paws = [-1, 1].map((e) => this.lie(e < 0 ? [-10.6, 0.3, 9.6] : [-1.2, 0.3, 9.8]));
    this.line = CURL.map((p) => this.lie(p));
    this.look = [1, 0, -0.1];
    this.jaw = 0;
    this.pose(0);
  }
  lie([a, y, b]) {
    const [x, z] = [this.hoard[0] + a, this.hoard[1] - b];
    return [x, this.floorAt(x, z) + y, z];
  }
  go(state) {
    this.state = state;
    this.time = 0;
  }
  // drone: {p: [x, y, z], here: it is in the cavern and in the air}
  step(dt, { p, here }) {
    this.time += dt;
    this.clock += dt;
    this.drone = p;
    this.near = here;
    const hit = here ? this.touching(p) : null;
    if (hit && (this.state === 'sleep' || this.state === 'settle')) {
      this.go('wake');
      this.events.push('wake');
    }
    if (this.state === 'wake') {
      this.awake = Math.min(1, this.awake + dt / 2.4);
      if (this.time > 0.7 && this.time - dt <= 0.7) this.events.push('roar');
      if (this.time > 2.9) this.go('hunt');
      this.rest = 0.3;
    } else if (this.state === 'hunt') {
      this.awake = Math.min(1, this.awake + dt / 2.4);
      this.alone = here ? 0 : this.alone + dt;
      if (this.alone > 7 && !this.strike) this.go('settle');
      this.hunt(dt);
    } else if (this.state === 'settle') {
      this.awake = Math.max(0, this.awake - dt / 5);
      if (!this.awake) this.go('sleep');
    }
    if (this.state !== 'hunt') this.strike = null;
    this.pose(dt);
    return hit;
  }
  hunt(dt) {
    const to = sub(this.drone, this.line[7]);
    const flat = Math.hypot(to[0], to[2]);
    if (this.near && flat > 2) this.turn += clamp(wrap(Math.atan2(to[0], -to[2]) - this.turn), -1.3 * dt, 1.3 * dt);
    if (this.strike) {
      const s = this.strike;
      s.t += dt / STRIKE[s.kind];
      if (s.t < 0.36) s.aim = [...this.drone]; // from here on it cannot change its mind
      if (!s.heard && s.t > 0.34) {
        s.heard = true;
        this.events.push('whoosh');
      }
      if (s.t >= 1) {
        this.strike = null;
        this.misses++;
        this.rest = 0.25 + this.random() * 0.8;
        if (this.misses % 5 === 0) this.events.push('roar');
      }
    } else if (this.near) {
      this.rest -= dt;
      if (this.rest < 0 && len(to) < 34) {
        const off = wrap(Math.atan2(to[0], -to[2]) - this.turn);
        const r = this.random();
        const kind = Math.abs(off) > 1.5 ? 'tail' : len(to) > 21 ? 'bite' : r < 0.68 ? 'claw' : r < 0.88 ? 'bite' : 'tail';
        this.strike = { kind, side: off > 0.15 ? 1 : off < -0.15 ? 0 : this.random() < 0.5 ? 0 : 1, t: 0, aim: [...this.drone] };
      } else if (this.rest < 0) this.rest = 0.3;
    }
  }
  // never nearer to the drone than this
  keep(p, far) {
    if (!this.near) return p;
    const d = sub(p, this.drone);
    const l = len(d);
    return l >= far ? p : l > 1e-3 ? add(this.drone, d, far / l) : add(this.drone, [0, far, 0]);
  }
  frame() {
    const [s, c] = [Math.sin(this.turn), Math.cos(this.turn)];
    return { f: [s, 0, -c], r: [c, 0, s] };
  }
  pose(dt) {
    const { f, r } = this.frame();
    const w = ease(this.awake);
    const t = this.clock;
    const breath = Math.sin(t * (w ? 2.2 : 1.05));
    const s = this.strike;
    const D = this.drone;
    // ---------- on its feet ----------
    const hips = add(this.lie([0, 4.8, -5]), f, -1);
    const lean = this.near ? clamp((len(sub(D, hips)) - 14) * 0.25, 0, 3) : 0;
    const chest = add(add(hips, f, 8 + lean), [0, 2.3 + breath * 0.12, 0]);
    const toD = unit(sub(D, chest));
    const look = this.near ? toD : f;
    let head = add(add(add(chest, f, 5.5), [0, 9 + breath * 0.25, 0]), look, this.near ? clamp(len(sub(D, chest)) - 13, 0, 6) : 0);
    // it bends down to look the drone in the eye
    if (this.near) head[1] += (clamp(D[1] + 3 + breath * 0.25, chest[1] + 2.5, chest[1] + 11) - head[1]) * ease(this.awake * 3 - 2);
    let jaw = this.state === 'wake' ? ease((this.time - 0.6) * 3) * ease((2.9 - this.time) * 2) : 0.12 + 0.06 * breath;
    if (s?.kind === 'bite') {
      const q = s.t < 0.36 ? -0.25 * ease(s.t / 0.36) : ease((s.t - 0.36) / 0.2) - ease((s.t - 0.62) / 0.38);
      const go = sub(s.aim, head);
      head = add(head, unit(go), q > 0 ? q * clamp(len(go) - SAFE.jaw, 0, 11) : q * 6);
      jaw = s.t < 0.56 ? ease(s.t / 0.3) : 1 - ease((s.t - 0.56) / 0.05);
    }
    head = this.keep(head, SAFE.jaw);
    const back = [hips, add(add(hips, f, 4 + lean * 0.5), [0, 1 + breath * 0.1, 0]), chest];
    const bow = add(add(chest, [0, clamp(head[1] - chest[1] + 1.5, 5, 7.5), 0]), f, 1.2);
    const neck = [0.3, 0.6, 0.85].map((q) => this.keep(mix(mix(chest, bow, q), mix(bow, head, q), q), SAFE.neck));
    // the tail lies behind and sways; for a blow it comes round
    const tail = [23, 18.5, 14, 9.5, 5].map((d, i) => {
      const loose = (5 - i) / 5;
      let a = Math.sin(t * 1.1 - loose * 2.6) * 0.3 * loose;
      let up = 0.5 + (4 - i ? 0 : 1.2) + (i === 3 ? 0.4 : 0);
      if (s?.kind === 'tail') {
        const at = sub(s.aim, hips);
        const want = wrap(Math.atan2(at[0], -at[2]) - this.turn - Math.PI);
        const e = want < 0 ? -1 : 1;
        const swing = s.t < 0.36 ? -0.5 * ease(s.t / 0.36) : -0.5 + 1.75 * ease((s.t - 0.36) / 0.3);
        const hold = s.t < 0.7 ? 1 : 1 - ease((s.t - 0.7) / 0.3);
        a += (Math.min(2.5, Math.abs(want)) * swing * e * hold) * (0.45 + 0.55 * loose);
        up += clamp(s.aim[1] - this.floorAt(s.aim[0], s.aim[2]), 0, 11) * loose ** 1.3 * hold * ease(s.t / 0.36);
      }
      const b = this.turn + Math.PI + a;
      const [x, z] = [hips[0] + Math.sin(b) * d, hips[2] - Math.cos(b) * d];
      return this.keep([x, this.floorAt(x, z) + up + GIRTH[i] * 0.6, z], SAFE.tail + GIRTH[i]);
    });
    const stand = [...tail, ...back, ...neck, head];
    // ---------- between the two ----------
    const doze = CURL.map((p, i) => {
      const q = this.lie(p);
      if (i >= 5 && i <= 7) q[1] += breath * 0.13;
      if (i < 2) q[1] += Math.max(0, Math.sin(t * 0.37 + i * 0.5) - 0.93) * 6; // a twitch now and then
      return q;
    });
    this.line = stand.map((p, i) => (w < 1 ? add(mix(doze[i], p, w), [0, Math.sin(w * Math.PI) * 1.2, 0]) : p));
    this.girth = GIRTH.map((g, i) => (i === 6 || i === 7 ? g * (1 + breath * 0.025) : g));
    const aim = this.near ? unit(sub(D, this.line[11])) : add(f, [0, -0.15, 0]);
    this.look = unit(mix(unit(mix([1, 0, -0.12], aim, w)), this.look, Math.exp(-dt * 9)));
    this.jaw = jaw * w;
    // ---------- claws ----------
    const at = this.line[7];
    this.shoulders = [-1, 1].map((e) => add(add(at, r, e * 2.9 * w + e * 1.9 * (1 - w)), [0, -0.5, 0]));
    this.paws = this.paws.map((old, i) => {
      const e = i ? 1 : -1;
      const plant = add(add(at, r, e * 5), f, 3);
      plant[1] = this.floorAt(plant[0], plant[2]) + 0.45;
      const nap = this.lie(e < 0 ? [-10.6, 0.35, 9.6] : [-1.2, 0.35, 9.8]);
      let p = mix(nap, plant, w);
      if (s?.kind === 'claw' && s.side === i) return this.keep(this.swat(s, i, p), SAFE.paw);
      p = mix(p, old, Math.exp(-dt * 7)); // comes back softly
      return w > 0.3 ? this.keep(p, SAFE.paw) : p;
    });
    const hip = this.line[5];
    this.hips = [-1, 1].map((e) => add(hip, r, e * 2.3));
    this.feet = [-1, 1].map((e) => {
      const p = add(add(hips, r, e * 5.4), f, 1.4);
      p[1] = this.floorAt(p[0], p[2]) + 0.45;
      return mix(this.lie(e < 0 ? [-1.6, 0.4, -11.4] : [7.4, 0.4, -2]), p, w);
    });
    this.wings = this.spread(w, t, s);
  }
  // back, round in front of the drone (a little short of it) and through
  swat(s, i, home) {
    const e = i ? 1 : -1;
    const from = this.shoulders[i];
    const to = sub(s.aim, from);
    const d = unit(to);
    let side = cross([0, 1, 0], d);
    side = len(side) > 0.1 ? unit(side) : [1, 0, 0];
    if (dot(side, this.frame().r) < 0) side = side.map((q) => -q);
    const far = clamp(len(to) - SAFE.paw - 0.5, 3, 16);
    const arc = (q) => add(add(add(from, d, far - q * q * 3), side, -e * q * 7), [0, 2.4 * q * q - (q > 0 ? 3 * q : 0), 0]);
    const raised = add(arc(-1), [0, 3.5, 0]);
    let p;
    if (s.t < 0.36) p = mix(home, raised, ease(s.t / 0.36));
    else if (s.t < 0.62) {
      const q = ease((s.t - 0.36) / 0.26);
      p = mix(raised, arc(-1 + 2 * q), Math.min(1, q * 3));
    } else p = mix(arc(1), home, ease((s.t - 0.62) / 0.38));
    // the drone may have come nearer since: the arm never gets past it
    const now = sub(this.drone, from);
    const n = unit(now);
    const along = dot(sub(p, from), n);
    const past = along - (len(now) - SAFE.paw);
    if (past > 0 && len(sub(sub(p, from), n.map((q) => q * along))) < SAFE.paw + 1) p = add(p, n, -past);
    p[1] = Math.max(p[1], this.floorAt(p[0], p[2]) + 0.45);
    return p;
  }
  spread(w, t, s) {
    const at = mix(this.line[6], this.line[7], 0.7);
    const f = unit(mix(unit(sub(this.line[7], this.line[5])), this.frame().f, w));
    const r = unit(cross(f, [0, 1, 0]));
    const flap = Math.sin(t * 1.6) * 0.6 + (this.state === 'wake' ? Math.sin(t * 7) * 1.6 : s ? Math.sin(s.t * 9) * 1.2 : 0);
    const FOLD = [[2.6, 2.2, 0], [4, 3.2, -4.5], [4.1, 2.6, 2.4], [4.6, 0.2, -5.5], [4.5, 0.9, -8.5], [3.9, 1.8, -10.2], [3, 2.4, -8.6]];
    const OPEN = [[1.9, 2, 0], [5.5, 6.5 + flap * 0.5, -1.5], [9, 11 + flap, 1], [18.5, 13 + flap * 2.2, -4], [17, 8 + flap * 1.6, -8.5], [12.5, 4.4 + flap, -10.5], [6.5, 2.6 + flap * 0.4, -9.5]];
    return [-1, 1].map((e) => FOLD.map((p, i) => {
      const [a, y, b] = mix(p, OPEN[i], w);
      const q = add(add(add(at, r, a * e), [0, y, 0]), f, b);
      return w > 0.3 && i > 1 ? this.keep(q, 3) : q;
    }));
  }
  // the place on its skin that the drone has run into: {n: away from it, deep}
  touching(p) {
    let best = null;
    const ball = (c, r) => {
      const d = sub(p, c);
      const l = len(d);
      if (l < r && (!best || r - l > best.deep)) best = { n: l > 1e-3 ? d.map((q) => q / l) : [0, 1, 0], deep: r - l };
    };
    for (let i = 1; i < 12; i++) for (let k = 0; k < 5; k++) ball(mix(this.line[i - 1], this.line[i], k / 5), GIRTH[i - 1] + (GIRTH[i] - GIRTH[i - 1]) * (k / 5) + 0.2);
    for (const [d, r] of [[0.6, 1.4], [2.4, 1.2], [4.4, 0.9]]) ball(add(this.line[11], this.look, d), r);
    return best;
  }
}

// ---------- the look of it ----------
const SKIN = `
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 lights(vec3 p, vec3 n, float t){
  vec3 s = vec3(.03, .036, .06) + vec3(.03, .03, .03) * (n.y * .5 + .5);
  float fl = .88 + .12 * sin(t * 7.) * sin(t * 4.1);
  vec3 d;
  #define LAMP(P, K, C) d = P - p; s += C * (.2 + .8 * max(0., dot(normalize(d), n))) / (1. + pow(length(d) / K, 2.));
  LAMP(vec3(0., -30., 20.), 18., vec3(.7, .85, 1.1))
  LAMP(vec3(-16., -64., 38.), 20., vec3(1.9, .5, .08) * fl)
  LAMP(vec3(16., -64., 38.), 20., vec3(1.9, .5, .08) * fl)
  LAMP(vec3(-21., -54., 57.), 9., vec3(1.9, .85, .25) * fl)
  LAMP(vec3(21., -54., 57.), 9., vec3(1.9, .85, .25) * fl)
  LAMP(vec3(0., -46., 104.), 13., vec3(.16, .6, .9))
  LAMP(vec3(0., -57., 78.), 9., vec3(.34, .22, .07))
  return s;
}`;
const coat = (clock, body, more = {}) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { t: clock },
    vertexShader: `attribute vec2 way; attribute vec3 tint; varying vec2 vW; varying vec3 vP, vN, vC, vE; uniform mat4 cave;
      void main(){ vec4 p = vec4(position, 1.); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vW = way; vC = tint; vec4 w = modelMatrix * p; vP = w.xyz - vec3(HX, 0., HZ); vN = mat3(modelMatrix) * n; vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vW; varying vec3 vP, vN, vC, vE; uniform float t; ${SKIN}
      void main(){ vec3 n = normalize(vN), e = normalize(vE); if (dot(n, e) < 0.) n = -n; vec3 c = vC; float shine = .25; ${body}
      vec3 metal = shine > 1.5 ? c * 2.2 : vec3(1.);
      vec3 l = lights(vP, n, t); vec3 rim = lights(vP, reflect(-e, n), t) * pow(1. - max(0., dot(n, e)), 3.) * shine;
      gl_FragColor = vec4(c * l + (rim + lights(vP, reflect(-e, n), t) * shine * .12) * metal, 1.); }`,
    ...more,
  });
// scales in staggered rows; way: along the body in metres, round it in turns
const SCALES = `
  if (vW.x > -50.) {
    float size = .34;
    vec2 q = vec2(vW.x / size, vW.y * 30.);
    q.y += .5 * mod(floor(q.x), 2.);
    vec2 g = fract(q) - .5; vec2 id = floor(q);
    float edge = length(vec2(g.x * .9 + .18, g.y));
    float fine = 1. - smoothstep(18., 60., length(vE));
    c *= mix(1., (.72 + .5 * hh(id)) * mix(.35, 1.1, smoothstep(.56, .3, edge)), .35 + .65 * fine);
    n = normalize(n + (vec3(g.x, .12, g.y) * .35) * fine);
    float belly = 1. - smoothstep(.14, .19, abs(vW.y - .5));
    float plate = smoothstep(.02, .12, fract(vW.x * 1.1)) ;
    c = mix(c, vec3(.44, .25, .11) * mix(.35, 1., plate), belly);
  }`;

// tubes along a moving line
class Tube {
  constructor(rings, sides, color, crest = 0) {
    Object.assign(this, { rings, sides, crest });
    const n = (rings + 1) * (sides + 1) + (crest ? rings * 3 : 0);
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    this.way = new Float32Array(n * 2);
    const tint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.set(i < (rings + 1) * (sides + 1) ? color : [0.09, 0.1, 0.12], i * 3);
    const idx = [];
    for (let i = 1; i <= rings; i++) for (let k = 1; k <= sides; k++) {
      const q = i * (sides + 1) + k;
      idx.push(q, q - 1, q - sides - 1, q - 1, q - sides - 2, q - sides - 1);
    }
    if (crest) for (let i = 0; i < rings; i++) idx.push(...[0, 1, 2].map((k) => (rings + 1) * (sides + 1) + i * 3 + k));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute('way', new THREE.BufferAttribute(this.way, 2));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
    g.setIndex(idx);
    this.geometry = g;
  }
  // points: corners of the line; thick: radius at each
  set(points, thick, squash = 1) {
    const { rings, sides, pos, nor, way, crest } = this;
    const m = points.length - 1;
    const P = (i) => points[clamp(i, 0, m)];
    const R = (i) => thick[clamp(i, 0, m)];
    const line = [];
    for (let i = 0; i <= rings; i++) {
      const u = (i / rings) * m;
      const k = Math.min(m - 1, Math.floor(u));
      const t = u - k;
      const [a, b, c, d] = [P(k - 1), P(k), P(k + 1), P(k + 2)];
      line.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
    let up = [0, 1, 0];
    let s = 0;
    const spikes = (rings + 1) * (sides + 1);
    let last = null;
    for (let i = 0; i <= rings; i++) {
      const T = unit(sub(line[Math.min(rings, i + 1)], line[Math.max(0, i - 1)]));
      // the back stays up, unless the line itself climbs
      up = unit(add(up, [0, 1, 0], 0.25 * (1 - Math.abs(T[1]))));
      up = unit(add(up, T, -dot(up, T)));
      const side = cross(T, up);
      if (i) s += len(sub(line[i], line[i - 1]));
      const u = (i / rings) * m;
      const k = Math.min(m - 1, Math.floor(u));
      const r = R(k) + (R(k + 1) - R(k)) * ease(u - k);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * 2 * Math.PI;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const q = i * (sides + 1) + j;
        const high = c > 0 ? c * 1.08 : c * squash;
        for (let x = 0; x < 3; x++) {
          nor[q * 3 + x] = up[x] * c + side[x] * d;
          pos[q * 3 + x] = line[i][x] + (up[x] * high + side[x] * d) * r;
        }
        way[q * 2] = s;
        way[q * 2 + 1] = j / sides;
      }
      if (crest) {
        const root = add(line[i], up, r * 1.02);
        if (last) {
          const h = i % 3 ? 0 : crest * (0.25 + r * 0.42);
          const [low, high] = h ? [add(last, T, -r * 0.12), add(root, T, r * 0.12)] : [last, root];
          const tip = add(add(mix(last, root, 0.2), up, h), T, -h * 0.8);
          const q = spikes + (i - 1) * 3;
          [low, high, tip].forEach((p, x) => {
            pos.set(p, (q + x) * 3);
            nor.set(side, (q + x) * 3);
            way.set([-99, 0], (q + x) * 2);
          });
        }
        last = root;
      }
    }
    for (const k of ['position', 'normal', 'way']) this.geometry.attributes[k].needsUpdate = true;
  }
}
// rigid parts: [shape, colour, place, stretch, turn, scales?]
function carve(parts) {
  const [pos, nor, tint, way] = [[], [], [], []];
  const e = new THREE.Vector3();
  for (const [shape, color, at = [0, 0, 0], size = [1, 1, 1], turn = [0, 0, 0], scaly = false] of parts) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size));
    const n = new THREE.Matrix3().getNormalMatrix(m);
    const q = shape.index ? shape.toNonIndexed() : shape;
    for (let i = 0; i < q.attributes.position.count; i++) {
      const p = e.fromBufferAttribute(q.attributes.position, i).applyMatrix4(m).toArray();
      pos.push(...p);
      nor.push(...e.fromBufferAttribute(q.attributes.normal, i).applyMatrix3(n).normalize().toArray());
      tint.push(...color);
      way.push(...(scaly ? [p[2], Math.atan2(p[0], p[1] + 0.3) * 0.045 * Math.PI] : [-99, 0]));
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [k, l, n] of [['position', pos, 3], ['normal', nor, 3], ['tint', tint, 3], ['way', way, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, n));
  return g;
}
// a body from cross sections: [how far forward, half width, top, bottom]
function loft(list) {
  const [n, pos, idx] = [16, [], []];
  list.forEach(([z, w, a, b], i) => {
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * Math.PI * 2;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      pos.push(Math.sign(s) * Math.abs(s) ** 0.8 * w, (a + b) / 2 + (Math.sign(c) * Math.abs(c) ** 0.8 * (a - b)) / 2, z);
      if (i && k) {
        const q = i * (n + 1) + k;
        idx.push(q, q - n - 1, q - 1, q - 1, q - n - 1, q - n - 2);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const BACK = [0.035, 0.17, 0.165];
const DARK = [0.03, 0.09, 0.1];
const HORN = [0.5, 0.42, 0.3];
const BONE = [0.85, 0.78, 0.62];

export class Dragon {
  constructor(group, { floorAt, hoard, clock }) {
    this.group = group;
    this.mind = new Beast({ floorAt, hoard });
    const at = group.position;
    const place = (m) => {
      m.vertexShader = m.vertexShader.replace('HX', at.x.toFixed(2)).replace('HZ', at.z.toFixed(2)).replace(' uniform mat4 cave;', '');
      return m;
    };
    const hide = place(coat(clock, SCALES));
    const put = (g, mat = hide, parent = group) => {
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
    this.body = new Tube(110, 24, BACK, 1.1);
    this.arms = [0, 1].map(() => new Tube(16, 10, BACK));
    this.legs = [0, 1].map(() => new Tube(16, 10, BACK));
    this.bones = [0, 1].map(() => Array.from({ length: 5 }, () => new Tube(9, 6, DARK)));
    for (const q of [this.body, ...this.arms, ...this.legs, ...this.bones.flat()]) put(q.geometry);
    // ---------- wings: skin between the fingers ----------
    this.STEPS = 7;
    const n = 4 * (this.STEPS + 1) * 2 * 2;
    this.skinPos = new Float32Array(n * 3);
    this.skinNor = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.skinPos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.skinNor, 3));
    g.setAttribute('way', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [-99, (i % 4) / 4]).flat(), 2));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0.24, 0.085, 0.06]).flat(), 3));
    const idx = [];
    for (let w = 0; w < 8; w++) for (let k = 0; k < this.STEPS; k++) {
      const q = (w * (this.STEPS + 1) + k) * 2;
      idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    g.setIndex(idx);
    this.skin = put(g, place(coat(clock, 'shine = .5; c *= .75 + .25 * sin(vP.x * 2.1 + sin(vP.y * 1.7)) * sin(vP.z * 1.9 + sin(vP.x)); c += vec3(.12, .03, .01) * pow(1. - abs(dot(n, e)), 2.);')));
    // ---------- the head: forward is +z ----------
    const ball = new THREE.SphereGeometry(1, 16, 12);
    const spike = new THREE.ConeGeometry(1, 1, 7);
    const curve = (list, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p))), 14, r, 8);
    const taper = (geo, k = 1) => {
      // horns run out into a point
      const p = geo.attributes.position;
      const path = geo.parameters.path;
      const c = new THREE.Vector3();
      for (let i = 0; i <= 14; i++) {
        path.getPointAt(i / 14, c);
        for (let j = 0; j <= 8; j++) {
          const q = i * 9 + j;
          const s = 1 - (i / 14) ** 1.4 * k;
          p.setXYZ(q, c.x + (p.getX(q) - c.x) * s, c.y + (p.getY(q) - c.y) * s, c.z + (p.getZ(q) - c.z) * s);
        }
      }
      return geo;
    };
    this.head = new THREE.Group();
    this.head.scale.setScalar(1.22);
    group.add(this.head);
    const both = (f) => [-1, 1].flatMap(f);
    const teeth = (y, down, list) => both((e) => list.map(([z, x, h]) => [spike, BONE, [e * x, y + (down ? -h / 2 : h / 2), z], [h * 0.24, h, h * 0.24], [down ? Math.PI : 0, 0, 0]]));
    put(carve([
      [loft([[-1.1, 0.75, 0.75, -0.6], [-0.4, 1.05, 1, -0.62], [0.6, 1.16, 1.08, -0.5], [1.5, 0.98, 0.86, -0.42], [2.2, 0.72, 0.58, -0.34], [3.1, 0.6, 0.46, -0.3], [3.9, 0.56, 0.48, -0.3], [4.35, 0.42, 0.38, -0.24], [4.6, 0.1, 0.08, -0.08]]), BACK, [0, 0, 0], [1, 1, 1], [0, 0, 0], true],
      ...both((e) => [
        [taper(curve([[e * 0.65, 0.75, 0], [e * 1.05, 1.5, -1.1], [e * 1.35, 1.9, -2.5], [e * 1.3, 2.5, -4]], 0.33)), HORN],
        [taper(curve([[e * 1, 0.1, -0.2], [e * 1.55, 0.2, -1], [e * 1.75, 0.55, -2]], 0.2)), HORN],
        [taper(curve([[e * 0.85, -0.35, 0.1], [e * 1.2, -0.6, -0.6], [e * 1.35, -0.6, -1.3]], 0.13)), HORN],
        [ball, DARK, [e * 0.72, 0.83, 1.25], [0.3, 0.17, 0.62], [0.25, e * 0.25, e * -0.35]],
        [ball, DARK, [e * 0.3, 0.45, 4.1], [0.17, 0.13, 0.24]],
        [ball, [0.01, 0.01, 0.01], [e * 0.34, 0.5, 4.27], [0.09, 0.07, 0.09]],
      ]),
      ...[0.2, 1, 1.8, 2.5, 3.1].map((z, i) => [spike, DARK, [0, 1.15 - i * 0.14, z - 0.2], [0.11, 0.5 - i * 0.06, 0.2], [-0.7, 0, 0]]),
      ...teeth(-0.26, true, [[4.15, 0.24, 0.34], [3.85, 0.44, 0.62], [3.4, 0.5, 0.36], [3, 0.53, 0.42], [2.6, 0.58, 0.32], [2.2, 0.64, 0.4], [1.8, 0.74, 0.28]]),
    ]), hide, this.head);
    this.chin = new THREE.Group();
    this.chin.position.set(0, -0.42, 0.1);
    this.head.add(this.chin);
    put(carve([
      [loft([[-0.5, 0.7, 0.05, -0.3], [0.2, 0.95, 0.12, -0.5], [1.3, 0.78, 0.06, -0.46], [2.4, 0.55, 0.04, -0.34], [3.4, 0.46, 0.04, -0.3], [4, 0.32, 0.03, -0.22], [4.2, 0.05, 0, -0.05]]), [0.3, 0.17, 0.08]],
      [ball, [0.5, 0.07, 0.06], [0, 0.1, 2], [0.36, 0.1, 1.5]],
      ...teeth(0.02, false, [[3.85, 0.22, 0.4], [3.5, 0.36, 0.5], [3, 0.42, 0.3], [2.5, 0.46, 0.36], [2, 0.54, 0.28]]),
    ]), hide, this.chin);
    // eyes, with lids of their own
    this.iris = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.5, 0.12), fog: false });
    const black = new THREE.MeshBasicMaterial({ color: '#000', fog: false });
    this.lids = [-1, 1].map((e) => {
      const eye = new THREE.Group();
      eye.position.set(e * 0.88, 0.52, 1.35);
      eye.rotation.y = e * 1.12;
      this.head.add(eye);
      const [a, b] = [new THREE.Mesh(ball, this.iris), new THREE.Mesh(ball, black)];
      a.scale.set(0.27, 0.25, 0.14);
      b.scale.set(0.035, 0.21, 0.05);
      b.position.z = 0.115;
      const lid = put(carve([[ball, BACK, [0, 0, 0], [0.31, 0.29, 0.21]]]), hide, eye);
      eye.add(a, b);
      return lid;
    });
    // ---------- claws ----------
    const paw = carve([
      [ball, BACK, [0, 0, 0], [0.85, 0.55, 0.95]],
      ...[-0.62, -0.22, 0.22, 0.62].flatMap((x, i) => {
        const long = i % 3 ? 1.25 : 1;
        return [[ball, BACK, [x * 1.1, -0.05, 0.95 * long], [0.27, 0.27, 0.7], [0.12, x * 0.5, 0]], [spike, HORN, [x * 1.5, -0.2, 1.95 * long], [0.17, 0.95, 0.17], [Math.PI / 2 + 0.45, 0, -x * 0.4]]];
      }),
      [ball, BACK, [0, -0.05, -0.8], [0.24, 0.24, 0.5]], [spike, HORN, [0, -0.2, -1.45], [0.14, 0.7, 0.14], [-Math.PI / 2 - 0.45, 0, 0]],
    ]);
    this.paws = [0, 1, 2, 3].map(() => put(paw));
    // ---------- treasure: coins, cups and stones all over the heap ----------
    const gold = place(coat(clock, 'shine = 2.; c *= .32 + .5 * hh(floor(vP.xz * 9.));'));
    const heap = (g, count, reach, lift, sizes) => {
      const m = new THREE.InstancedMesh(g, gold, count);
      m.frustumCulled = false;
      const o = new THREE.Object3D();
      const R = (i, k) => ((v) => v - Math.floor(v))(Math.sin(i * 91.7 + k * 47.3) * 9631.7);
      for (let i = 0; i < count; i++) {
        const [a, d] = [R(i, 1) * 6.2832, Math.sqrt(R(i, 2)) * reach];
        const [x, z] = [hoard[0] + Math.cos(a) * d, hoard[1] + Math.sin(a) * d];
        o.position.set(x, floorAt(x, z) + lift * R(i, 6), z);
        o.rotation.set((R(i, 3) - 0.5) * 1.5, R(i, 4) * 6, (R(i, 5) - 0.5) * 1.5);
        o.scale.setScalar(sizes[0] + R(i, 7) * sizes[1]);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      group.add(m);
    };
    const YELLOW = [1, 0.52, 0.07];
    heap(carve([[new THREE.CylinderGeometry(0.24, 0.24, 0.045, 12), YELLOW]]), 2600, 20, 0.12, [0.7, 0.8]);
    heap(carve([[new THREE.CylinderGeometry(0.3, 0.1, 0.4, 12, 1, true), YELLOW, [0, 0.55, 0]], [new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8), YELLOW, [0, 0.2, 0]], [new THREE.CylinderGeometry(0.2, 0.24, 0.06, 12), YELLOW]]), 60, 18, 0.2, [0.8, 1]);
    heap(carve([[new THREE.OctahedronGeometry(0.22), [0.9, 0.05, 0.08]]]), 50, 18, 0.25, [0.6, 1]);
    heap(carve([[new THREE.OctahedronGeometry(0.22), [0.05, 0.75, 0.35]]]), 50, 18.5, 0.25, [0.6, 1]);
    // ---------- smoke from the nose ----------
    this.puffs = Array.from({ length: 36 }, () => ({ p: [0, -999, 0], v: [0, 0, 0], a: 9 }));
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36 * 3), 3));
    sg.setAttribute('age', new THREE.BufferAttribute(new Float32Array(36), 1));
    this.smoke = new THREE.Points(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute float age; varying float a; void main(){ a = age; vec4 e = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * e; gl_PointSize = clamp((60. + 420. * age) / -e.z, 1., 260.); }',
      fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.3, .27, .26), max(0., 1. - d) * .3 * max(0., 1. - a)); }',
    }));
    this.smoke.frustumCulled = false;
    group.add(this.smoke);
    this.puff = 0;
    this.draw(0);
  }
  update(dt, drone, { x, y, z, inside }, loud) {
    const m = this.mind;
    let hit = null;
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.017)); i < n; i++) hit = m.step(dt / n, { p: [x, y, z], here: inside && drone.armed && !drone.crashed && !drone.onGround }) ?? hit;
    if (hit && dt) {
      // its skin only gives the drone a push
      const { n, deep } = hit;
      const v = drone.vel;
      const into = v.x * n[0] + v.y * n[1] + v.z * n[2];
      const k = Math.max(0, 2.2 - into);
      [v.x, v.y, v.z] = [v.x + n[0] * k, v.y + n[1] * k, v.z + n[2] * k];
      drone.pos.set(drone.pos.x + n[0] * Math.min(0.4, deep), drone.pos.y + Math.max(0, n[1]) * Math.min(0.4, deep), drone.pos.z + n[2] * Math.min(0.4, deep));
    }
    for (const e of m.events.splice(0)) if (loud) this.sound(e, Math.hypot(...sub([x, y, z], m.line[11])));
    if (this.group.visible) this.draw(dt);
  }
  draw(dt) {
    const m = this.mind;
    this.body.set(m.line, m.girth, 0.86);
    const V = (p) => new THREE.Vector3(...p);
    const limb = (tube, a, b, bend, thick, foot, forward) => {
      const d = sub(b, a);
      const l = len(d);
      const part = Math.max(4.6, l * 0.53);
      const out = Math.sqrt(Math.max(0, part * part - (l * l) / 4));
      let h = add(bend, unit(d), -dot(bend, unit(d)));
      h = unit(h);
      const elbow = add(mix(a, b, 0.5), h, out);
      tube.set([a, mix(a, elbow, 0.5), elbow, mix(elbow, b, 0.5), b], thick);
      foot.position.set(...b);
      foot.up.set(0, 1, 0);
      foot.lookAt(V(add(add(b, [this.group.position.x, 0, this.group.position.z]), forward)));
    };
    const { f, r } = m.frame();
    const w = ease(m.awake);
    [0, 1].forEach((i) => {
      const e = i ? 1 : -1;
      const s = m.strike;
      const on = s?.kind === 'claw' && s.side === i;
      const ahead = on ? unit(add(unit(sub(m.paws[i], m.shoulders[i])), r, -e * 0.7)) : unit(mix([0.3, 0, -1], f, w));
      limb(this.arms[i], m.shoulders[i], m.paws[i], add(add(mix([0, 0.8, 0], [0, 0.5, 0], w), r, e * 0.8), f, -0.7), [1.75, 1.5, 1.05, 0.85, 0.75], this.paws[i], ahead);
      limb(this.legs[i], m.hips[i], m.feet[i], add(add([0, 0.6, 0], r, e * 0.7), f, 0.8), [2.4, 2.1, 1.25, 0.95, 0.82], this.paws[i + 2], unit(mix([e * 0.3, 0, -1], f, w)));
      // wings
      const W = m.wings[i];
      const [S, E, H, ...tips] = W;
      this.bones[i][0].set([S, mix(S, E, 0.5), E, mix(E, H, 0.5), H], [0.6, 0.45, 0.4, 0.32, 0.3]);
      tips.forEach((p, k) => this.bones[i][k + 1].set([H, add(mix(H, p, 0.5), [0, 0.5 * w, 0]), p], [0.26, 0.17, 0.04]));
      const ROOT = add(mix(m.line[5], m.line[6], 0.2), [0, 1.6, 0]);
      const rims = [...tips.map((p) => [H, p]), [E, ROOT]];
      for (let k = 0; k < 4; k++) for (let q = 0; q <= this.STEPS; q++) {
        const t = q / this.STEPS;
        const sag = Math.sin(t * Math.PI) * 0.5 * w;
        const [a, b] = [rims[k], rims[k + 1]].map(([u, v]) => add(mix(u, v, t), [0, sag, 0]));
        const at = ((i * 4 + k) * (this.STEPS + 1) + q) * 2;
        this.skinPos.set(a, at * 3);
        this.skinPos.set(b, (at + 1) * 3);
        const nn = unit(cross(sub(rims[k][1], rims[k][0]), sub(rims[k + 1][1], rims[k][0])));
        this.skinNor.set(nn, at * 3);
        this.skinNor.set(nn, (at + 1) * 3);
      }
    });
    this.skin.geometry.attributes.position.needsUpdate = this.skin.geometry.attributes.normal.needsUpdate = true;
    const h = m.line[11];
    this.head.position.set(...h);
    this.head.up.set(0, 1, 0);
    this.head.lookAt(V(add(add(h, [this.group.position.x, 0, this.group.position.z]), m.look)));
    this.chin.rotation.x = m.jaw * 0.62;
    // one eye opens a crack when something hums close by
    const wake = m.state === 'sleep' ? (m.near && len(sub(m.drone, h)) < 9 ? 0.3 : 0) : m.state === 'settle' ? w : 1;
    this.open = (this.open ?? 0) + (wake - (this.open ?? 0)) * Math.min(1, dt * 5);
    const blink = m.state === 'hunt' && Math.sin(m.clock * 0.9) > 0.995 ? 0 : 1;
    this.lids.forEach((lid, i) => {
      const o = (m.state === 'sleep' && i === 0 ? 0 : this.open) * blink;
      lid.scale.set(1, 1 - o * 0.72, 1);
      lid.position.y = o * 0.24;
      lid.position.z = -o * 0.06;
    });
    this.smoking(dt, h);
  }
  smoking(dt, h) {
    const m = this.mind;
    this.puff -= dt * (m.awake > 0.5 ? 2.2 : Math.cos(m.clock * 1.05) < -0.2 ? 1.6 : 0.15);
    if (this.puff < 0) {
      this.puff = 0.22;
      const e = Math.random() < 0.5 ? -1 : 1;
      const side = unit(cross(m.look, [0, 1, 0]));
      const q = this.puffs.reduce((a, b) => (b.a > a.a ? b : a));
      Object.assign(q, { p: add(add(add(h, m.look, 5.4), side, e * 0.42), [0, 0.6, 0]), v: add(m.look.map((v) => v * 1.6), [0, 0.35, 0]), a: 0 });
    }
    const { position, age } = this.smoke.geometry.attributes;
    this.puffs.forEach((q, i) => {
      q.a += dt / 3;
      q.v = [q.v[0] * (1 - dt), q.v[1] * (1 - dt) + 0.7 * dt, q.v[2] * (1 - dt)];
      q.p = add(q.p, q.v, dt);
      position.setXYZ(i, ...q.p);
      age.setX(i, Math.min(1, q.a));
    });
    position.needsUpdate = age.needsUpdate = true;
  }
  // roar and rush of air, made on the spot
  sound(kind, far) {
    try {
      const x = (this.audio ??= new AudioContext());
      if (x.state === 'suspended') x.resume();
      if (!this.hiss) {
        this.hiss = x.createBuffer(1, x.sampleRate * 3, x.sampleRate);
        const d = this.hiss.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const [echo, back] = [x.createDelay(1), x.createGain()];
        echo.delayTime.value = 0.31;
        back.gain.value = 0.42;
        this.out = x.createGain();
        this.out.connect(x.destination);
        this.out.connect(echo).connect(back).connect(echo);
        back.connect(x.destination);
      }
      const t = x.currentTime;
      const loud = 0.5 / (1 + far / 22);
      const noise = (type, f0, f1, dur, gain, q = 1) => {
        const [s, f, g] = [x.createBufferSource(), x.createBiquadFilter(), x.createGain()];
        s.buffer = this.hiss;
        f.type = type;
        f.Q.value = q;
        f.frequency.setValueAtTime(f0, t);
        f.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f).connect(g).connect(this.out);
        s.start(t, Math.random());
        s.stop(t + dur);
      };
      if (kind === 'whoosh') noise('bandpass', 260, 900, 0.55, loud * 0.9, 1.2);
      if (kind === 'wake') noise('lowpass', 220, 120, 0.7, loud);
      if (kind === 'roar') {
        noise('bandpass', 420, 170, 2.3, loud * 1.1, 0.8);
        for (const [a, b] of [[92, 48], [97, 41], [61, 33]]) {
          const [o, f, g] = [x.createOscillator(), x.createBiquadFilter(), x.createGain()];
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(a * 0.7, t);
          o.frequency.linearRampToValueAtTime(a, t + 0.4);
          o.frequency.exponentialRampToValueAtTime(b, t + 2.3);
          f.type = 'lowpass';
          f.frequency.setValueAtTime(300, t);
          f.frequency.linearRampToValueAtTime(900, t + 0.5);
          f.frequency.linearRampToValueAtTime(200, t + 2.3);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(loud * 0.5, t + 0.35);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
          o.connect(f).connect(g).connect(this.out);
          o.start(t);
          o.stop(t + 2.5);
        }
      }
    } catch {
      this.audio = null; // no sound here: the dragon stays silent
    }
  }
}
