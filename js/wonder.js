// Behind the open front door of one of the houses there is no hallway, but a
// quiet sea under a sky full of wonders: a black hole that bends the light
// around it, a planet with rings, whales made of stars. Who stops there and
// hovers finds the lights of the sea gathering round into a galaxy.
//
// The place lies DEEP below the house in the very same axes, so that going in
// or out is a plain step up or down which nobody sees. From outside, the open
// door shows it through a pane that works out what a ray through it would meet.
import * as THREE from '../vendor/three.module.js';
import { deep } from './place.js';

export const DEEP = 300;
export const WATER = -0.45; // below the threshold
export const DOOR = { half: 0.525, top: 2.1 };
export const REACH = { x: 32, r: 60, top: 34 }; // how far one can fly
const DOME = 420;
const TAU = Math.PI * 2;

// ---------- moving between the two, without any drawing ----------
// place: {x, y, z, c, s} of the threshold; local axes: x into the house, y up, z to the right
export const inward = (o, p) => {
  const [dx, dz] = [p.x - o.x, p.z - o.z];
  return [dx * o.c + dz * o.s, p.y - o.y + (p.y < -DEEP / 2 ? DEEP : 0), -dx * o.s + dz * o.c];
};
const framed = (y, z, r = 0) => Math.abs(z) < DOOR.half - r && y > -0.3 && y < DOOR.top - r;
// the way through the wall for a drone of this size
export const gap = (o, p, r) => {
  if (p.y < -DEEP / 2) return true;
  const [x, y, z] = inward(o, p);
  return x > -1 && x < 0.6 && y > r && framed(y, z, r * 0.7);
};
// moves the drone if it goes through the door; true if it did
export function pass(o, drone) {
  if (drone.crashed) return false;
  const [x, y, z] = inward(o, drone.pos);
  const into = drone.vel.x * o.c + drone.vel.z * o.s;
  const below = drone.pos.y < -DEEP / 2;
  const shift = (dx, dy) => {
    for (const q of [drone.pos, drone.prevPos]) {
      q.x += dx * o.c;
      q.z += dx * o.s;
      q.y += dy;
    }
  };
  if (!below) {
    if (x < -0.17 || x > 0.6 || into <= 0 || !framed(y, z)) return false;
    shift(0, -DEEP);
    return true;
  }
  if (x < 0.17 && x > -0.6 && into < 0 && framed(y, z)) {
    shift(-0.17 - 0.06 - x, DEEP);
    return true;
  }
  // nobody flies out of this world: its edge holds softly
  const [a, h] = [x - REACH.x, Math.hypot(x - REACH.x, z)];
  if (h > REACH.r) {
    const [nx, nz] = [(a / h) * o.c - (z / h) * o.s, (a / h) * o.s + (z / h) * o.c];
    drone.pos.x -= nx * (h - REACH.r);
    drone.pos.z -= nz * (h - REACH.r);
    const v = Math.max(0, drone.vel.x * nx + drone.vel.z * nz);
    drone.vel.x -= nx * v;
    drone.vel.z -= nz * v;
  }
  if (y > REACH.top) {
    drone.pos.y -= y - REACH.top;
    drone.vel.y = Math.min(0, drone.vel.y);
  }
  return false;
}

// ---------- the sky ----------
const NOISE = `
  float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;
// what never moves is painted once into a cube: clouds of gas, a far galaxy
const PAINT = `
  varying vec3 vD; ${NOISE}
  void main(){
    vec3 d = normalize(vD);
    vec3 q = d * 2.1 + vec3(3., 1., 7.);
    vec3 w = vec3(fbm(q), fbm(q + 5.2), fbm(q + 9.7));
    float a = fbm(q + w * 2.2), b = fbm(q * 1.7 - w * 1.8 + 4.), c = fbm(q * 3.1 + w * 1.2 + 11.);
    float band = exp(-pow(dot(d, normalize(vec3(-.35, .8, .5))) * 2.3, 2.));
    float gas = smoothstep(.44, .82, a) * (.3 + band), warm = smoothstep(.5, .85, b) * (.15 + band);
    vec3 col = vec3(.004, .006, .014) + vec3(.015, .02, .05) * band;
    col += vec3(.05, .24, .42) * gas * 1.5 + vec3(.42, .07, .34) * warm * 1.3;
    col += vec3(1., .42, .14) * pow(gas * warm, 1.3) * 3.2;
    col += vec3(.5, .75, 1.) * pow(max(a - .5, 0.) * 2.4, 4.) * band * 2.;
    col *= mix(1., .12, smoothstep(.48, .7, c) * band); // lanes of dust
    // a spiral galaxy, seen aslant
    vec3 g = normalize(vec3(.62, .62, -.72)), u = normalize(cross(g, vec3(.35, 1., .2))), v = cross(u, g);
    vec2 e = vec2(dot(d, u), dot(d, v) * 2.1) / max(dot(d, g), .01);
    float r = length(e) * 5.2, t = atan(e.y, e.x);
    if (dot(d, g) > .5 && r < 3.) {
      float arm = pow(.5 + .5 * cos(2. * t - 5.2 * log(r + .06) + n3(vec3(e * 22., 1.)) * 1.3), 2.2);
      float fall = exp(-r * 2.3), knots = smoothstep(.55, .9, n3(vec3(e * 60., 3.)));
      col += vec3(.45, .62, 1.) * arm * fall * 1.5 + vec3(1., .35, .55) * arm * knots * fall * 1.5 + vec3(1., .78, .45) * exp(-r * 7.) * 3.;
    }
    gl_FragColor = vec4(col, 1.);
  }`;

const SKY = `
  uniform samplerCube uGas; uniform float uT, uReady, uCalm; uniform vec3 uD; uniform float uWash;
  ${NOISE}
  float layer(vec3 d, float n, float rare, float size){
    vec3 p = d * n, i = floor(p); float s = 0.;
    vec3 h = h33(i); 
    if (h.x < rare) { vec3 c = i + .25 + .5 * h33(i + 17.); vec3 e = p - c; float l = dot(e, e) - pow(dot(e, d), 2.);
      s = exp(-l * size) * (.25 + pow(h.y, 5.) * 5.) * (.75 + .25 * sin(uT * (1. + h.z * 3.) + h.y * 40.)); }
    return s;
  }
  vec3 space(vec3 d){
    float a = layer(d, 46., .16, 700.), b = layer(d.zxy, 95., .22, 260.), c = layer(d.yzx, 17., .08, 2600.);
    vec3 gas = textureCube(uGas, d).rgb; return gas * (.32 + .5 * min(dot(gas, vec3(.5)), 1.)) * uReady + vec3(.8, .9, 1.) * a + vec3(1., .85, .7) * b * .5 + vec3(.75, .88, 1.) * c * 5.;
  }
  // a giant with rings, lit from the side
  vec3 planet(vec3 o, vec3 d, vec3 back, out float shut){
    vec3 c = vec3(330., 72., 205.) - o, L = normalize(vec3(-.25, .5, -.85)), N = normalize(vec3(.32, .88, -.36));
    const float R = 74.; shut = 0.;
    float b = dot(c, d), h = b * b - dot(c, c) + R * R, far = 1e9; vec3 col = back;
    float rim = length(c - d * max(b, 0.)) / R;
    if (b > 0.) col += vec3(.16, .42, .8) * exp(-max(rim - 1., 0.) * 26.) * .5 * step(1., rim);
    if (h > 0. && b > 0.) {
      far = b - sqrt(h); vec3 n = (d * far - c) / R; float lat = dot(n, N);
      float turb = fbm(vec3(n.xz * 3. + uT * .004, lat * 11.));
      float s = n3(vec3(lat * 13. + turb * 1.7, 2., 5.)) * .65 + .35 * n3(vec3(lat * 41. + turb * 2.5, 9., 1.));
      vec3 tone = mix(vec3(.62, .36, .2), vec3(.92, .8, .6), s); tone = mix(tone, vec3(.25, .36, .52), smoothstep(.45, .95, abs(lat)));
      float day = smoothstep(-.12, .75, dot(n, L));
      // shadow of the rings
      float k = dot(n * R, N) / -dot(L, N); if (k > 0.) { float q = length(n * R + L * k) / R; day *= 1. - .75 * smoothstep(1.3, 1.36, q) * smoothstep(2.35, 2.25, q); }
      col = tone * (day * .62 + .003) + vec3(.2, .5, .95) * pow(1. - max(dot(n, -d), 0.), 3.5) * (day + .05) * .8; shut = 1.;
    }
    float k = dot(c, N) / dot(d, N);
    if (k > 0. && k < far) {
      vec3 p = d * k - c; float q = length(p) / R;
      if (q > 1.3 && q < 2.36) {
        float g = (.35 + .65 * n3(vec3(q * 26., 1., 1.))) * (.6 + .4 * n3(vec3(q * 90., 4., 1.))) * smoothstep(1.3, 1.36, q) * smoothstep(2.36, 2.3, q) * (1. - .92 * smoothstep(.028, .012, abs(q - 1.98)));
        float lit = 1.; float m = dot(p, L), e = dot(p, p) - m * m; if (m < 0. && e < R * R) lit = .04;
        col = mix(col, vec3(.95, .8, .62) * lit * .42, g * .85); shut = max(shut, g * .85);
      }
    }
    return col;
  }
  vec3 heavens(vec3 o, vec3 d){
    // the black hole: follow the light as it bends, step by step
    vec3 to = normalize(vec3(1., .25, -.1)), side = normalize(cross(to, vec3(0., 1., 0.))), up = cross(side, to);
    vec3 n = normalize(up * .985 + side * .24 - to * .17), x = normalize(cross(n, to)), z = cross(x, n);
    mat3 M = mat3(x, n, z);
    vec3 eye = -to * 25. + o * .012, p = eye * M, v = d * M;
    float along = -dot(p, v), b = length(cross(p, v));
    vec3 glow = vec3(0.); float open = 1.; vec3 dir = d;
    if (along > 0. && b < 13.) {
      p += v * max(0., along - 13.5); float h2 = b * b;
      for (int i = 0; i < 90; i++) {
        float r2 = dot(p, p), r = sqrt(r2);
        if (r < 1.) { open = 0.; break; }
        if (r > 14. && dot(p, v) > 0.) break;
        float dt = clamp(r * .11, .04, .8);
        v -= 1.5 * h2 * p / (r2 * r2 * r) * dt; vec3 q = p + v * dt;
        if (p.y * q.y < 0.) {
          vec3 c = mix(p, q, p.y / (p.y - q.y)); float R = length(c.xz);
          if (R > 2.5 && R < 10.) {
            float a = atan(c.z, c.x) - uT * .22; vec2 e = vec2(cos(a), sin(a));
            float s = n3(vec3(e * 2.4, R * 3.2)) * .6 + n3(vec3(e * R * 1.6, R * 9.)) * .4;
            float den = smoothstep(2.5, 3.2, R) * smoothstep(10., 5., R) * (.25 + 1.3 * s * s);
            vec3 tan = vec3(-c.z, 0., c.x) / R; float beam = pow(1. + .5 * dot(tan, normalize(-v)), 2.2);
            float heat = pow(3. / R, 1.6) * beam;
            glow += open * den * heat * mix(vec3(1., .3, .06), vec3(1., .74, .42), clamp(heat * .55, 0., 1.)) * 2.;
            open *= 1. - clamp(den * .9, 0., .92);
          }
        }
        p = q;
      }
      float w = smoothstep(13., 8.5, b);
      dir = normalize(mix(d, M * normalize(v), w));
    }
    if (along > 0.) glow += vec3(1., .42, .14) * .1 * exp(-max(b - 2.6, 0.) * .4) * smoothstep(2.3, 3.4, b);
    float shut; vec3 far = planet(o, d, space(dir) * open, shut);
    return far + glow * (1. - shut);
  }
  vec3 world(vec3 o, vec3 d){
    if (d.y > -.0005) return heavens(o, d);
    // still water: a mirror with a breath of movement
    float t = (o.y - (${WATER.toFixed(2)})) / -d.y; vec3 p = o + d * t; vec2 s = vec2(0.);
    float calm = 1. / (1. + t * .035);
    for (int i = 0; i < 3; i++) { float k = float(i); vec2 e = vec2(cos(k * 2.1 + .4), sin(k * 2.1 + .4)); s += e * cos(dot(p.xz, e) * (1.1 + k * 1.3) + uT * (.5 + k * .3) + 3. * n3(vec3(p.xz * .25, uT * .1 + k))) * .006 * calm; }
    // rings under the drone
    vec2 q = p.xz - uD.xz; float l = length(q) + .001;
    s += q / l * cos(l * 7. - uT * 11.) * .09 * uWash * exp(-l * .55) * smoothstep(0., .5, l);
    vec3 r = reflect(d, normalize(vec3(-s.x, 1., -s.y))); r.y = abs(r.y);
    float f = .3 + .7 * pow(1. - abs(d.y), 3.);
    vec3 col = heavens(p, r) * f + vec3(.002, .008, .016);
    col += vec3(.1, .55, .75) * exp(-l * l * .06) * (.03 + .07 * uCalm) * (.6 + .8 * n3(vec3(p.xz * 1.3, uT * .35)));
    return mix(heavens(o, normalize(vec3(d.x, .0005, d.z))) * .95, col, exp(-t * t * 1.6e-6));
  }`;
const LOOKING = `
  varying vec3 vL, vEye;
  void main(){ vL = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// lights as points; seen from outside only through the open door, and at its depth
const SPARK = `
  precision highp float;
  varying vec3 vC, vG; varying float vA; uniform mat4 uGroup, uInv; uniform mat4 projectionMatrix; uniform float uOut;
  void main(){
    float l = length(gl_PointCoord - .5) * 2.; if (l > 1.) discard;
    float at = gl_FragCoord.z;
    if (uOut > .5) {
      vec3 c = (uInv * vec4(cameraPosition, 1.)).xyz, d = vG - c;
      if (c.x > -.02 || vG.x < .1) discard;
      vec3 h = c + d * (-(c.x + .02) / d.x);
      if (abs(h.z) > ${DOOR.half} || h.y < 0. || h.y > ${DOOR.top.toFixed(1)}) discard;
      vec4 e = projectionMatrix * viewMatrix * uGroup * vec4(h, 1.); at = e.z / e.w * .5 + .5;
    }
    gl_FragDepth = at;
    gl_FragColor = vec4(vC * vA * (exp(-l * l * 5.) + .8 * exp(-l * l * 40.)), 1.);
  }`;
const sizeOf = (max) => `gl_PointSize = clamp(aSize * uScale / max(.2, -e.z), 1.3, ${max.toFixed(1)});`;

// ---------- a whale out of stars: nose at +x, one unit long ----------
function whaleShape(n, luck) {
  const girth = [[0, 0.012], [0.03, 0.05], [0.1, 0.088], [0.2, 0.112], [0.32, 0.118], [0.45, 0.103], [0.6, 0.07], [0.75, 0.038], [0.88, 0.02], [1, 0.012]];
  const radius = (s) => {
    let i = 0;
    while (i < girth.length - 2 && s > girth[i + 1][0]) i++;
    const [[a, p], [b, q]] = [girth[i], girth[i + 1]];
    const t = (s - a) / (b - a);
    return p + (q - p) * t * t * (3 - 2 * t);
  };
  const [pos, look] = [[], []]; // look: along the body, along a fin, brightness, tint
  const put = (x, y, z, s, fin, light, tint) => {
    pos.push(x, y, z);
    look.push(s, fin, light, tint);
  };
  while (pos.length < n * 3) {
    const k = luck();
    if (k < 0.66) {
      const s = luck() ** 1.15;
      const a = luck() * TAU;
      const r = radius(s) * (luck() < 0.85 ? 1 : luck());
      const under = Math.sin(a) < -0.25;
      // pleats of the throat, stars in lines
      const b = under && s < 0.42 && s > 0.05 && luck() < 0.8 ? Math.round(a * 11) / 11 : a;
      put(0.5 - s, Math.sin(b) * r * (under && s < 0.4 ? 1.12 : 0.92) + (s < 0.12 ? -0.012 : 0), Math.cos(b) * r, s, 0, under ? 1.25 : 0.55 + luck() * 0.5, under ? 0.15 : 0.55 + s * 0.45);
    } else if (k < 0.83) {
      // flippers, long and swept back
      const [t, w, e] = [luck(), luck(), luck() < 0.5 ? -1 : 1];
      const chord = 0.062 * (1 - t * 0.55) * Math.sqrt(1 - t ** 6);
      put(0.24 - t * 0.17 - (w < 0.3 ? 0 : w) * chord, -0.055 - t * 0.05, e * (0.095 + t * 0.29), 0.27, t, w < 0.3 ? 1.5 : 0.75, 0.25);
    } else if (k < 0.96) {
      // the tail: two wide lobes
      const [t, w, e] = [luck(), luck(), luck() < 0.5 ? -1 : 1];
      const chord = 0.085 * (1 - t) ** 0.6 + 0.008;
      const edge = luck() < 0.35;
      put(-0.47 - t * 0.095 + 0.02 * Math.sin(t * 3.1) - (edge ? Math.round(w) : w) * chord, 0, e * (0.01 + t * 0.17), 1 + t * 0.05, 0, edge ? 1.6 : 0.8, 0.9);
    } else if (k < 0.985) {
      const [t, w] = [luck(), luck()];
      put(-0.13 - t * 0.05 - w * 0.05 * (1 - t), radius(0.64) * 0.9 + t * 0.028, 0, 0.64, 0, 1.2, 0.7);
    } else {
      const e = luck() < 0.5 ? -1 : 1;
      put(0.5 - 0.13 + (luck() - 0.5) * 0.007, -0.018 + (luck() - 0.5) * 0.007, e * radius(0.13) * 1.0, 0.13, 0, 2.4, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('look', new THREE.Float32BufferAttribute(look, 4));
  return g;
}

export class Wonder {
  constructor(scene, { p: [x, y, z], yaw }) {
    this.place = { x, y, z, c: Math.cos(yaw), s: Math.sin(yaw) };
    let seed = 11;
    const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cube = () => new THREE.WebGLCubeRenderTarget(768, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter });
    this.gas = cube();
    this.painted = 0;
    this.calm = 0;
    const u = (this.u = {
      uGas: { value: this.gas.texture }, uT: { value: 40 }, uReady: { value: 0 }, uCalm: { value: 0 }, uD: { value: new THREE.Vector3(0, -99, 0) }, uWash: { value: 0 },
      uOut: { value: 1 }, uScale: { value: 900 }, uGroup: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uView: { value: null },
    });
    const quiet = (o, up) => {
      Object.assign(o.userData, { moving: true, noBake: true });
      o.frustumCulled = false;
      up.add(o);
      return o;
    };
    const frame = (at) => {
      const g = quiet(new THREE.Group(), scene);
      g.position.set(x, at, z);
      g.rotation.y = -yaw;
      return g;
    };
    this.outer = frame(y); // what stands at the house
    this.inner = frame(y); // the place itself; down below once someone is there
    const show = 'gl_FragColor = vec4(min(world(vEye, normalize(vL - vEye)), vec3(30.)), 1.);';
    const sky = (side) => new THREE.ShaderMaterial({ uniforms: u, side, vertexShader: LOOKING, fragmentShader: `varying vec3 vL, vEye; ${SKY} void main(){ ${show} }` });
    this.dome = quiet(new THREE.Mesh(new THREE.IcosahedronGeometry(DOME, 4), sky(THREE.BackSide)), this.inner);
    // the pane in the open door
    const pane = new THREE.PlaneGeometry(DOOR.half * 2, DOOR.top).rotateY(-Math.PI / 2).translate(0, DOOR.top / 2, 0);
    this.pane = quiet(new THREE.Mesh(pane, sky(THREE.FrontSide)), this.outer);
    // its light on the porch
    const fan = new THREE.BufferGeometry();
    const strip = (a, b, ka, kb) => [[a, -ka], [b, -kb], [b, kb], [a, -ka], [b, kb], [a, ka]].flatMap(([q, w]) => [q, 0.025, w]);
    fan.setAttribute('position', new THREE.Float32BufferAttribute(strip(-0.02, -3, 0.52, 1.5), 3));
    const beam = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vL; uniform float uT; void main(){ float w = .52 - vL.x * .33; float f = smoothstep(1., .35, abs(vL.z) / w) * exp(vL.x * .75);
        gl_FragColor = vec4(mix(vec3(.12, .5, .85), vec3(.75, .3, .7), .5 + .5 * sin(uT * .4 + vL.z * 2.)) * f * (.5 + .06 * sin(uT * 1.7)), 1.); }`,
    });
    quiet(new THREE.Mesh(fan, beam), this.outer);

    // ---------- in the place: the way back out, in a frame of light ----------
    this.snap = new THREE.WebGLRenderTarget(768, 1024, { type: THREE.HalfFloatType });
    this.eye = new THREE.PerspectiveCamera(110, 0.75, 0.05, 900);
    u.uView.value = this.snap.texture;
    const [tall, wide] = [Math.tan((55 * Math.PI) / 180), Math.tan((55 * Math.PI) / 180) * 0.75];
    this.exit = quiet(
      new THREE.Mesh(
        pane.clone().rotateY(0),
        new THREE.ShaderMaterial({
          uniforms: u, side: THREE.BackSide, vertexShader: LOOKING,
          fragmentShader: `varying vec3 vL, vEye; uniform sampler2D uView; void main(){ vec3 d = vL - vEye; vec2 q = vec2(-d.z / ${wide.toFixed(4)}, d.y / ${tall.toFixed(4)}) / max(-d.x, .001) * .5 + .5;
            gl_FragColor = vec4(texture2D(uView, clamp(q, .002, .998)).rgb * 1.15, 1.); }`,
        }),
      ),
      this.inner,
    );
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.8), fog: false });
    glow.userData.raw = true;
    this.frame = quiet(new THREE.Group(), this.inner);
    for (const [w, h, py, pz] of [[0.05, DOOR.top + 0.1, DOOR.top / 2, DOOR.half + 0.03], [0.05, DOOR.top + 0.1, DOOR.top / 2, -DOOR.half - 0.03], [DOOR.half * 2 + 0.1, 0.05, DOOR.top + 0.03, 0], [DOOR.half * 2 + 0.1, 0.05, -0.03, 0]]) {
      const bar = quiet(new THREE.Mesh(new THREE.BoxGeometry(0.05, h, w), glow), this.frame);
      bar.position.set(0, py, pz);
    }

    // ---------- whales, and the same again upside down in the water ----------
    const shape = whaleShape(15000, luck);
    const spark = (vertexShader, uniforms = u) =>
      new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: SPARK, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.whales = [
      { size: 17, r: 21, h: 9.5, x: 30, turn: 0, speed: 0.082, tone: [0.35, 0.8, 1.25], beat: 0.9 },
      { size: 6.5, r: 17.5, h: 6.8, x: 30, turn: -0.42, speed: 0.082, tone: [0.6, 0.95, 1.2], beat: 1.6 },
      { size: 21, r: 44, h: 23, x: 36, turn: 2.4, speed: -0.04, tone: [0.75, 0.45, 1.25], beat: 0.7 },
    ].map((w) => ({
      ...w,
      bodies: [1, -1].map((side) => {
        const own = { ...u, uTone: { value: new THREE.Color(...w.tone).multiplyScalar(side > 0 ? 1 : 0.32) }, uBeat: { value: 0 } };
        const m = spark(`
          attribute vec4 look; uniform mat4 uInv; uniform float uT, uBeat, uScale; uniform vec3 uTone, uD; varying vec3 vC, vG; varying float vA;
          void main(){
            vec3 p = position; float s = look.x;
            p.y += sin(uBeat - s * 3.1) * .062 * s * s - sin(uBeat - .9) * .012 + look.y * look.y * sin(uBeat - 1.2) * .085;
            vec4 w = modelMatrix * vec4(p, 1.); vG = (uInv * w).xyz;
            // a drone among the stars makes room for itself
            vec3 q = vG - uD; float l = length(q) + .001; vec3 push = q / l * 1.5 * exp(-l * l * .35);
            w.xyz += (inverse(uInv) * vec4(push, 0.)).xyz; vG += push;
            float tw = fract(sin(dot(position, vec3(127.1, 311.7, 74.7))) * 43758.5);
            vC = mix(uTone, mix(uTone.zxy, vec3(uTone.b), .35), look.w * .55) * 1.1; vA = look.z * (.35 + .65 * pow(.5 + .5 * sin(uT * (1. + tw * 3.) + tw * 60.), 2.)) * .55 + step(.985, tw) * 2.2 * uTone.b;
            float aSize = .085 + step(.985, tw) * .16 + (look.z > 2. ? .1 : 0.);
            vec4 e = viewMatrix * w; gl_Position = projectionMatrix * e; ${sizeOf(26)}
          }`, own);
        return { side, own, points: quiet(new THREE.Points(shape, m), this.inner) };
      }),
    }));

    // ---------- lights over the sea; round whoever hovers they gather to a galaxy ----------
    const N = 7000;
    const cloud = new THREE.BufferGeometry();
    cloud.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: N }, () => {
      const [r, a] = [Math.sqrt(luck()) * 58, luck() * TAU];
      return [32 + Math.cos(a) * r, WATER + 0.1 + luck() ** 2.6 * 13, Math.sin(a) * r];
    }).flat(), 3));
    cloud.setAttribute('look', new THREE.Float32BufferAttribute(Array.from({ length: N * 4 }, luck), 4));
    quiet(
      new THREE.Points(cloud, spark(`
        attribute vec4 look; uniform float uT, uCalm, uScale; uniform vec3 uD; varying vec3 vC, vG; varying float vA;
        void main(){
          vec3 p = position + vec3(sin(uT * .23 + look.x * 40.), sin(uT * .31 + look.y * 40.) * .5, cos(uT * .19 + look.z * 40.)) * .9;
          p.y = max(p.y, ${(WATER + 0.05).toFixed(2)});
          float r = 1.7 + 11.5 * pow(look.x, 1.25), arm = floor(look.y * 3.) * 2.0944;
          float a = arm + r * .42 - uT * (.55 / (1. + r * .22)) + (look.z - .5) * (.55 + r * .03) * (.4 + look.w);
          vec3 g = uD + vec3(cos(a) * r, (look.w - .5) * (2.2 / (1. + r * .35)) - .75 + sin(a * 2. + uT * .5) * .12 * r * .3, sin(a) * r);
          g.y = max(g.y, ${(WATER + 0.05).toFixed(2)});
          float k = smoothstep(look.z * .55, look.z * .55 + .45, uCalm);
          vec3 q = mix(p, g, k); q.y += sin(k * 3.1416) * 2.2 * look.w; vG = q;
          vec3 cool = mix(vec3(.25, .75, 1.3), vec3(1.2, .4, .95), look.w), hot = mix(vec3(1.5, 1.05, .5), cool, smoothstep(2., 9., r));
          vC = mix(cool, hot, k); vA = (.3 + .7 * pow(.5 + .5 * sin(uT * (.6 + look.y * 2.) + look.z * 50.), 3.)) * mix(.75, .8, k);
          float aSize = .05 + .07 * pow(look.y, 6.);
          vec4 e = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * e; ${sizeOf(18)}
          if (-e.z < .35) gl_Position = vec4(0., 0., 9., 1.);
        }`)),
      this.inner,
    );

    // down there the water is the ground
    const other = deep.at;
    deep.at = (px, pz, h) => (h < -DEEP / 2 && h > -1e6 ? this.place.y - DEEP + WATER : (other?.(px, pz, h) ?? null));
    this.move(1);
    this.inner.visible = false;
    this.lights = null;
  }
  gap(p, r) {
    return gap(this.place, p, r);
  }
  pass(drone) {
    return pass(this.place, drone);
  }
  // is the place where the house is (seen from outside), or down below?
  move(out) {
    this.u.uOut.value = out;
    this.inner.position.y = this.place.y - (out ? 0 : DEEP);
    this.dome.visible = this.exit.visible = this.frame.visible = !out;
    this.inner.updateMatrixWorld(true);
    this.u.uGroup.value.copy(this.inner.matrixWorld);
    this.u.uInv.value.copy(this.inner.matrixWorld).invert();
  }
  // renders into a target of its own, leaving everything as it was
  aside(renderer, target, face, draw) {
    const old = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(target, face);
    draw();
    renderer.setRenderTarget(old);
    renderer.shadowMap.needsUpdate = shadows;
  }
  paint(renderer) {
    if (!this.brush) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: PAINT }));
      const scene = new THREE.Scene();
      scene.add(ball);
      const eyes = new THREE.CubeCamera(0.1, 10, this.gas);
      eyes.coordinateSystem = renderer.coordinateSystem;
      eyes.updateCoordinateSystem();
      eyes.updateMatrixWorld(true);
      this.brush = { scene, eyes, ball };
    }
    this.aside(renderer, this.gas, this.painted, () => renderer.render(this.brush.scene, this.brush.eyes.children[this.painted]));
    if (++this.painted === 6) this.brush.ball.material.dispose();
  }
  update(dt, drone, cam, renderer, world, loud) {
    const o = this.place;
    const u = this.u;
    const inside = cam.position.y < -DEEP / 2;
    const far = inside ? 0 : Math.hypot(cam.position.x - o.x, cam.position.y - o.y, cam.position.z - o.z);
    const near = far < 70;
    if (near && this.painted < 6) this.paint(renderer);
    u.uReady.value = this.painted < 6 ? 0 : Math.min(1, u.uReady.value + dt);
    this.outer.visible = far < 260;
    this.inner.visible = inside || far < 45;
    if (this.inside !== inside) {
      this.inside = inside;
      this.move(inside ? 0 : 1);
    }
    // the porch and the street as seen from the door, for the way back
    if (!inside && far > 14) this.seen = false;
    if (!inside && far < 11 && !this.seen) {
      this.seen = true;
      this.eye.position.set(o.x - 0.25 * o.c, o.y + 1.15, o.z - 0.25 * o.s);
      this.eye.lookAt(o.x - 9 * o.c, o.y + 1.15, o.z - 9 * o.s);
      this.eye.updateMatrixWorld();
      this.aside(renderer, this.snap, 0, () => renderer.render(world.scene, this.eye));
    }
    this.light(world, inside);
    this.sing(inside && loud, dt);
    if (!near && !inside) return;
    u.uT.value += dt;
    u.uScale.value = (renderer.getDrawingBufferSize(this.pixels ??= new THREE.Vector2()).y / 2) * cam.projectionMatrix.elements[5];
    const [x, y, z] = inward(o, drone.pos);
    const here = drone.pos.y < -DEEP / 2;
    if (here) u.uD.value.set(x, y, z);
    else u.uD.value.set(0, -99, 0);
    u.uWash.value = here && drone.armed ? Math.exp(-Math.max(0, y - WATER) * 0.42) : 0;
    // stop, and the lights come
    const still = here && drone.vel.length() < 0.35 ? 1 : 0;
    this.calm = Math.max(0, Math.min(1, this.calm + (still ? dt / 6 : -dt / 2.2)));
    u.uCalm.value = here ? this.calm : 0;
    for (const w of this.whales) {
      const a = w.turn + u.uT.value * w.speed - 1.9;
      const e = Math.sign(w.speed);
      const rise = Math.sin(u.uT.value * 0.13 + w.turn) * 1.6;
      for (const { side, own, points } of w.bodies) {
        const h = w.h + rise;
        points.position.set(w.x + Math.cos(a) * w.r, side > 0 ? h : 2 * WATER - h, Math.sin(a) * w.r);
        points.rotation.set(0, -a - (e * Math.PI) / 2, 0);
        points.scale.set(w.size, w.size * side, w.size);
        own.uBeat.value = u.uT.value * w.beat;
      }
    }
  }
  light(world, inside) {
    if (inside === !!this.lights) return;
    if (inside) {
      this.lights = [world.sun.intensity, world.hemi.intensity, world.hemi.color.clone(), world.hemi.groundColor.clone()];
      world.sun.intensity = 0;
      world.hemi.intensity = 1.3;
      world.hemi.color.set('#ffc9a0');
      world.hemi.groundColor.set('#3f86c4');
    } else {
      const [a, b, c, d] = this.lights;
      [world.sun.intensity, world.hemi.intensity] = [a, b];
      world.hemi.color.copy(c);
      world.hemi.groundColor.copy(d);
      this.lights = null;
    }
  }
  // a very quiet chord that breathes
  sing(on, dt) {
    if (on && !this.tune) {
      try {
        const ctx = new AudioContext();
        const out = ctx.createGain();
        out.gain.value = 0;
        const soft = ctx.createBiquadFilter();
        Object.assign(soft, { type: 'lowpass' }).frequency.value = 900;
        soft.connect(out).connect(ctx.destination);
        [55, 82.4, 110, 164.8, 207.7, 246.9, 329.6].forEach((f, i) => {
          for (const d of [-0.17, 0.17]) {
            const [tone, vol, slow, deepness] = [ctx.createOscillator(), ctx.createGain(), ctx.createOscillator(), ctx.createGain()];
            tone.type = i < 2 ? 'triangle' : 'sine';
            tone.frequency.value = f + d * (1 + i * 0.4);
            vol.gain.value = 0.09 / (1 + i * 0.35);
            slow.frequency.value = 0.05 + i * 0.017;
            deepness.gain.value = vol.gain.value * 0.8;
            slow.connect(deepness).connect(vol.gain);
            tone.connect(vol).connect(soft);
            tone.start();
            slow.start();
          }
        });
        this.tune = { ctx, out, v: 0 };
      } catch {
        this.tune = { v: 0 };
      }
    }
    const t = this.tune;
    if (!t?.ctx) return;
    t.v += ((on ? 0.5 : 0) - t.v) * Math.min(1, dt * 0.8);
    t.out.gain.value = t.v;
    if (!on && t.v < 0.004) {
      t.ctx.close();
      this.tune = null;
    }
  }
}
