// The cars of the neighbourhood: a show of famous ones on the school's car
// park, more of them hidden along the streets, everyday cars in between.
// Paint, chrome and glass mirror their surroundings live: near a car, the
// scene around it (sky, trees, houses, the other cars, the drone) is drawn
// into a small panorama, one side per frame, and every pixel of the car looks
// its mirror ray up in there; rays going down meet the ground first.
import * as THREE from '../vendor/three.module.js';
import { Scatter } from './kit.js';
import { LOOK, buildCar } from './autos.js';
import { EVERYDAY, FAMOUS } from './garage.js';
import { GLSL_SKY, skyUniforms } from './landscape.js';
import { groundAt } from './place.js';

export const nameOf = (c) => `${c.year} ${c.make} ${c.model}`;

const mirror = { uProbe: { value: null }, uProbeAt: { value: new THREE.Vector3() }, uProbeOn: { value: 0 } };
function carMaterial() {
  const m = new THREE.MeshStandardMaterial();
  m.userData.raw = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, mirror, skyUniforms());
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute vec4 tone, look; varying vec3 vTone, vAt, vHere; varying vec4 vLook; varying float vBase;\nvoid main() {\nvTone = tone.rgb; vLook = look; vAt = position;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        mat4 place = modelMatrix;
        #ifdef USE_INSTANCING
          place = place * instanceMatrix;
        #endif
        vHere = (place * vec4(position, 1.)).xyz; vBase = (place * vec4(0., 0., 0., 1.)).y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `varying vec3 vTone, vAt, vHere; varying vec4 vLook; varying float vBase;
        uniform samplerCube uProbe; uniform vec3 uProbeAt; uniform float uProbeOn;
        ${GLSL_SKY}
        vec3 around(vec3 p, vec3 r, float rough){
          float lod = rough * 7.;
          vec3 far = (p - uProbeAt) + r * 45.;
          vec3 floorTone = vec3(.105, .102, .098);
          // down to the ground, then ask what lies there
          float t = max(0., p.y - vBase) / max(-r.y, .002);
          vec3 hit = p + r * min(t, 60.);
          vec3 seen = textureLod(uProbe, hit - uProbeAt, lod).rgb;
          float away = smoothstep(2.5, 6., length(hit.xz - uProbeAt.xz)) * uProbeOn;
          vec3 low = mix(floorTone, seen, away) * mix(.25, 1., smoothstep(.0, 1.3, t));
          vec3 open = skyAt(normalize(vec3(r.x, max(r.y, .02), r.z)));
          vec3 high = mix(open * .8, textureLod(uProbe, far, lod).rgb, uProbeOn);
          return mix(low, high, smoothstep(-.03, .01, r.y));
        }
        void main() {`)
      .replace('#include <color_fragment>', `vec3 own = vTone * vTone;
        float kind = floor(vLook.w * 255. + .5);
        #ifdef USE_COLOR
          own = mix(own, own * vColor, vLook.z);
        #endif
        diffuseColor.rgb = own;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vLook.x, .16);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.y > .5 ? vLook.y : 0.;')
      .replace('#include <opaque_fragment>', `
        vec3 nw = inverseTransformDirection(normal + vec3(0., 0., 1e-5), viewMatrix), eye = normalize(cameraPosition - vHere);
        float nv = clamp(dot(nw, eye), 0., 1.);
        vec3 back = reflect(-eye, nw);
        float smoothness = (1. - vLook.x) * (1. - vLook.x);
        vec3 base = mix(vec3(kind > .5 ? .075 : .055), own, metalnessFactor);
        vec3 fres = base + (1. - base) * pow(1. - nv, 5.) * smoothness;
        if (vLook.x > .6) fres *= .25;
        outgoingLight += around(vHere, back, vLook.x * .8) * fres;
        if (vLook.z > .5 && vLook.y < .5) {
          // metal flakes in the lacquer light up towards the viewer
          float glint = fract(sin(dot(floor(vAt * 700.), vec3(12.99, 78.23, 37.7))) * 43758.5);
          float near = 1. - smoothstep(1.5, 5., length(cameraPosition - vHere));
          outgoingLight += own * (pow(nv, 3.) * .13 + near * step(.985, glint) * .22 * nv);
        }
        if (kind == 2.) {
          // a clear lens over a bowl of mirrors
          vec3 inner = refract(-eye, nw, .75);
          float ribs = .8 + .2 * sin(vAt.z * 230. + inner.z * 9.);
          outgoingLight = mix(outgoingLight, around(vHere, normalize(back + inner * .7), .25) * .75 * ribs + own * .12, .55);
        }
        if (kind == 3.) outgoingLight += own * (.25 + .35 * pow(nv, 2.) * (.7 + .3 * sin(vAt.y * 260.) * sin(vAt.z * 260.)));
        outgoingLight = min(max(outgoingLight, vec3(0.)), vec3(40.));
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'car';
  return m;
}

// ---------- the panorama round the nearest car ----------
class Panorama {
  constructor(size = 256) {
    const target = () => {
      const t = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter });
      return t;
    };
    this.now = target();
    this.next = target();
    this.eyes = new THREE.CubeCamera(0.3, 900, this.next);
    this.face = 0;
    this.at = new THREE.Vector3();
  }
  // one side more; true when the round is complete
  step(renderer, scene, spot) {
    if (this.face === 0) this.at.copy(spot);
    const { eyes, next } = this;
    if (eyes.coordinateSystem !== renderer.coordinateSystem) {
      eyes.coordinateSystem = renderer.coordinateSystem;
      eyes.updateCoordinateSystem();
    }
    eyes.position.copy(this.at);
    eyes.updateMatrixWorld(true);
    const old = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    next.texture.generateMipmaps = this.face === 5;
    const on = mirror.uProbeOn.value;
    mirror.uProbeOn.value = 0; // no mirrors within mirrors
    renderer.setRenderTarget(next, this.face);
    renderer.render(scene, eyes.children[this.face]);
    renderer.setRenderTarget(old);
    mirror.uProbeOn.value = on;
    renderer.shadowMap.needsUpdate = shadows;
    this.face = (this.face + 1) % 6;
    if (this.face) return false;
    [this.now, this.next] = [this.next, this.now];
    eyes.renderTarget = this.next;
    mirror.uProbe.value = this.now.texture;
    mirror.uProbeAt.value.copy(this.at);
    return true;
  }
}

// the school's car park: corners, and how the show stands on it
const LOT = [[-55, 134.2], [-37.9, 135.4], [-40.5, 175.3], [-57.7, 174.2]];
const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export function showPlaces() {
  const list = Object.keys(FAMOUS);
  return list.map((key, i) => {
    const row = i % 2;
    const t = 0.05 + ((Math.floor(i / 2) + 0.5) / (list.length / 2)) * 0.92;
    const [a, b] = [mid(LOT[0], LOT[3], t), mid(LOT[1], LOT[2], t)];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const [x, z] = mid(a, b, row ? 1 - 3.8 / long : 2.95 / long);
    const e = row ? -1 : 1;
    return { key, x, z, turn: Math.atan2(-dz * e, dx * e), color: FAMOUS[key].paint[0], show: true };
  });
}
export const onShow = (x, z, m = 1.5) => x > -58 - m && x < -37.5 + m && z > 134 - m && z < 175.5 + m;

export class Showroom {
  // spots: [x, z, degrees, height in decimetres] of parked cars; chance: fixed random numbers
  constructor(spots, chance, solid) {
    const cars = { ...FAMOUS, ...EVERYDAY };
    const paint = carMaterial();
    this.list = showPlaces();
    const names = Object.keys(FAMOUS);
    const everyday = ['#c9cbc9', '#e2e2de', '#8d9296', '#6f7579', '#1a1c1f', '#24272b', '#3c4247', '#6b1417', '#1c3050', '#24508a', '#4b5a48', '#a08c6c'];
    let n = 0;
    for (const [x10, z10, deg, h10] of spots) {
      const [x, z] = [x10 / 10, z10 / 10];
      if (onShow(x, z)) continue;
      const turn = ((deg + (chance(x, z) < 0.5 ? 180 : 0)) * Math.PI) / 180;
      const tall = h10 > 15;
      if (!tall && chance(x, z, 7) < 0.075) {
        // every famous car stands somewhere in the streets as well
        const key = names[(n++ * 7) % names.length];
        const colors = FAMOUS[key].paint;
        this.list.push({ key, x, z, turn, color: colors[Math.floor(chance(x, z, 8) * colors.length)] });
      } else this.list.push({ key: tall ? (chance(x, z, 9) < 0.3 ? 'p' : 'h') : 's', x, z, turn, color: everyday[Math.floor(chance(x, z, 2) * everyday.length)] });
    }
    const built = new Map();
    const shape = (k, fine) => {
      const id = k + fine;
      if (!built.has(id)) built.set(id, buildCar(cars[k], fine));
      return built.get(id);
    };
    this.shape = shape;
    this.crowd = new Scatter(Object.keys(cars), [
      { to: 26, parts: (k) => [{ geometry: shape(k, 2), material: paint }] },
      { to: 85, parts: (k) => [{ geometry: shape(k, 1), material: paint }] },
      { to: 260, parts: (k) => [{ geometry: shape(k, 0), material: paint, shadow: false }] },
    ]);
    for (const q of this.list) {
      const c = cars[q.key];
      q.car = c;
      q.y = groundAt(q.x, q.z);
      this.crowd.add(q.key, q.x, 0, q.z, 1, 1, 1, q.turn, q.color);
      const [co, si] = [Math.cos(q.turn), Math.sin(q.turn)];
      const at = (u, v) => [q.x + co * u + si * v, q.z - si * u + co * v];
      const [l, w] = [c.L / 2, c.W / 2];
      solid([at(-l, -w), at(l, -w), at(l, w), at(-l, w)], q.y, q.y + c.H * 0.72);
      const [f, b] = [l - c.cabin.roof[1][0], l - c.cabin.roof.at(-2)[0]];
      solid([at(b, -w * 0.7), at(f, -w * 0.7), at(f, w * 0.7), at(b, w * 0.7)], q.y, q.y + c.H);
    }
    this.famous = this.list.filter((q) => q.car.year);
    this.tick = 0;
    this.found = new Set();
    try {
      for (const k of JSON.parse(localStorage.getItem('neoSimCars') || '[]')) if (FAMOUS[k]) this.found.add(k);
    } catch {}
  }
  nearest(list, p, reach) {
    let best = null;
    let far = reach;
    for (const q of list) {
      const d = Math.hypot(q.x - p.x, q.z - p.z, q.y + 0.6 - p.y);
      if (d < far) [best, far] = [q, d];
    }
    return best;
  }
  // the famous car a drone looks at: one in front counts before one beside it
  faced(p, yaw, reach = 10) {
    let best = null;
    let least = reach;
    for (const q of this.famous) {
      const [x, y, z] = [q.x - p.x, q.y + 0.6 - p.y, q.z - p.z];
      const d = Math.hypot(x, y, z);
      if (d > reach) continue;
      const flat = Math.hypot(x, z) || 1;
      const off = flat < 1.5 ? 0 : 1 + (x * Math.sin(yaw) + z * Math.cos(yaw)) / flat; // 0 straight ahead, 2 behind
      const score = d * (1 + off * 2.5) - (q === this.shown ? 0.4 : 0);
      if (off < 1 && score < least) [best, least] = [q, score];
    }
    return best;
  }
  // before the picture is drawn: keep the mirror images fresh, name the car
  update(dt, drone, cam, renderer, scene, { level = 'high', card = true } = {}) {
    this.tick++;
    const q = level === 'low' ? null : this.nearest(this.list, cam.position, 32);
    const on = mirror.uProbeOn;
    if (q) {
      this.pano ??= new Panorama(level === 'high' ? 256 : 128);
      if (this.at !== q) {
        this.at = q;
        this.fresh = false;
        this.pano.face = 0;
      }
      if (!this.fresh || level === 'high' || this.tick % 2) {
        this.spot = (this.spot ?? new THREE.Vector3()).set(q.x, q.y + q.car.H + 0.45, q.z);
        if (this.pano.step(renderer, scene, this.spot)) this.fresh = true;
      }
    }
    const want = q && this.fresh ? 1 : 0;
    on.value += (want - on.value) * Math.min(1, dt * 4);
    if (!mirror.uProbe.value) on.value = 0;
    this.label(card ? this.faced(drone.pos, drone.yaw) : null);
  }
  label(q) {
    if (q === this.shown) return;
    this.shown = q;
    this.card ??= (() => {
      const d = document.createElement('div');
      d.id = 'carCard';
      d.style.cssText = 'position:fixed;left:50%;top:76px;transform:translateX(-50%);padding:10px 20px 12px;border-radius:12px;background:rgba(10,24,34,.86);color:#fff;text-align:center;font:15px/1.4 system-ui,sans-serif;pointer-events:none;transition:opacity .25s;opacity:0;z-index:5;max-width:92vw';
      document.body.append(d);
      return d;
    })();
    this.card.style.opacity = q ? 1 : 0;
    if (!q) return;
    const c = q.car;
    this.found.add(q.key);
    try {
      localStorage.setItem('neoSimCars', JSON.stringify([...this.found]));
    } catch {}
    const all = Object.keys(FAMOUS).length;
    this.card.innerHTML = `<div style="color:#6ff0d0;font-weight:700;letter-spacing:.06em">${c.year}</div><div style="font-size:22px;font-weight:700;line-height:1.2">${c.make} ${c.model}</div><div style="opacity:.85">${c.facts.join(' · ')} · ${c.from}</div><div style="opacity:.6;font-size:12px;margin-top:2px">${this.found.size === all ? `All ${all} famous cars spotted!` : `Spotted ${this.found.size} of ${all} famous cars`}</div>`;
  }
}
export { LOOK };
