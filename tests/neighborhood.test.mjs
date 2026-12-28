import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pavement, replaced } from '../js/landmarks.js';
import { Beast } from '../js/dragon.js';
import { Runner } from '../js/kid.js';
import { Cavern, DOOR, STREET, floorAt, roofAt as rockAt, touch } from '../js/cavern.js';
import { buildCar } from '../js/autos.js';
import { FAMOUS } from '../js/garage.js';
import { CARS, Showroom, above, dealer, onShow, showPlaces } from '../js/showroom.js';
import { JUMPERS, SPOT, jump } from '../js/trampoline.js';
import { DEEP, REACH, WATER, gap, inward, pass } from '../js/wonder.js';
import { roofAt, wing } from '../js/neighborhood.js';
import { HOLE } from '../js/place.js';
import { Drone } from '../js/physics.js';
import * as THREE from '../vendor/three.module.js';
const map = JSON.parse(await readFile(new URL('../assets/neighborhood.json', import.meta.url), 'utf8'));

test('a roof stays between eaves and ridge and peaks where its ridge lies', () => {
  for (let kind = 0; kind < 10; kind++) {
    const w = wing([kind, 0, 0, 60, 40, 50, 80, kind === 1 || kind === 2 ? 30 : 0], 0.05);
    let top = 0;
    for (let u = -6; u <= 6; u += 0.5)
      for (let v = -4; v <= 4; v += 0.5) {
        const y = roofAt(w, u, v);
        assert.ok(y >= 5 - 1e-9 && y <= 8 + 1e-9, `kind ${kind}: ${y}`);
        top = Math.max(top, y);
      }
    assert.ok(top > 7.7, `kind ${kind} reaches ${top}`);
  }
  assert.ok(Math.abs(roofAt(wing([1, 0, 0, 60, 40, 50, 80, 30], 0), 0, 1.2) - 8) < 1e-9);
});

test('a hipped roof can be cut flat on top', () => {
  const w = wing([3, 0, 0, 60, 40, 50, 80, 50], 0);
  assert.equal(roofAt(w, 4, 2), 8);
  assert.equal(roofAt(w, 3.9, 0), 8);
  assert.ok(Math.abs(roofAt(w, 0, 3) - 6.5) < 1e-9);
  assert.equal(roofAt(w, 6, 0), 5);
});

test('porches are marked open or closed in', () => {
  const marks = map.buildings.flatMap((b) => b[5].map((w) => w[9]).filter((v) => v !== undefined));
  assert.ok(marks.length > 500 && marks.every((v) => v === 0 || v === 1));
});

test('the school, public buildings and shops built by hand replace what the scan had drawn', () => {
  const gone = map.buildings.filter((b) => replaced(b[5][0][1] / 10, b[5][0][2] / 10));
  assert.equal(gone.length, 98);
  assert.ok(gone.filter((b) => b[0] === 'big').length >= 30);
  assert.ok(!replaced(0, 0));
  assert.ok(pavement().every((v) => v.length === 8 && v.every(Number.isFinite)));
});

test('the launch pad is level and nothing stands on it', () => {
  const n = (map.side - 1) / 2;
  const at = (x, z) => map.high[(Math.round((z - map.mid[1]) / map.cell) + n) * map.side + Math.round((x - map.mid[0]) / map.cell) + n];
  for (const x of [-4, 0, 4]) for (const z of [-4, 0, 4]) assert.ok(Math.abs(at(x, z)) < 5);
  const far = (x, z) => Math.hypot(x, z) / 10;
  for (const [, x, z] of map.trees) assert.ok(far(x, z) > 7);
  for (const [x, z] of map.cars) assert.ok(far(x, z) > 10);
  for (const b of map.buildings) for (const w of b[5]) assert.ok(far(w[1], w[2]) - Math.hypot(w[3], w[4]) / 10 > 6);
});

test('the football field is clear and level', () => {
  const inside = (x, z, m = 0) => Math.abs(x * 0.998 + z * 0.062) < 31 + m && Math.abs(z * 0.998 - x * 0.062) < 57 + m;
  for (const [, x, z] of map.trees) assert.ok(!inside(x / 10, z / 10, 2), `tree at ${x}, ${z}`);
  for (const b of map.buildings) for (const w of b[5]) assert.ok(!inside(w[1] / 10, w[2] / 10), `building at ${w[1]}, ${w[2]}`);
  const n = (map.side - 1) / 2;
  map.high.forEach((h, i) => {
    const x = ((i % map.side) - n) * map.cell + map.mid[0];
    const z = (Math.floor(i / map.side) - n) * map.cell + map.mid[1];
    if (inside(x, z)) assert.ok(Math.abs(h) < 5);
  });
});

test('every building is complete', () => {
  for (const b of map.buildings) {
    assert.ok(b.length === 12 || b.length === 13); // 11, 12: how old, for how many families; 13: its front
    if (b[12]) {
      // kinds of wall, porch and posts, colours, and two rows of openings
      const [low, c1, high, c2, trim, shutters, door, porch, posts, rail, ground, upper] = b[12];
      assert.equal(b[12].length, 12);
      assert.ok(low >= 1 && low <= 4 && high % 10 >= 1 && high % 10 <= 4 && porch >= 0 && porch <= 4 && posts >= 0 && posts <= 6 && rail >= 0 && rail <= 2);
      for (const c of [c1, c2, trim, shutters, door]) assert.ok(Number.isInteger(c) && c >= -1 && c <= 0xffffff);
      for (const row of [ground, upper]) assert.ok(row.length <= 10 && row.every((q) => Number.isInteger(q) && q >= 0 && q <= 8));
    }
    assert.ok(b[5].length > 0 && b[6] >= -1 && b[9] >= 0);
    for (const w of b[5]) assert.ok(w.every(Number.isFinite) && w[3] > 0 && w[4] > 0 && w[6] >= w[5]);
  }
});

test('the map holds shapes only: no names, addresses, coordinates or map ids', () => {
  const words = new Set(JSON.stringify({ ...map, note: '' }).match(/[A-Za-z]{2,}/g));
  const known = 'note mid side cell high roads lots pools courts rails buildings cars wires trees walk drive lane road main house garage shed big'.split(' ');
  assert.deepEqual([...words].filter((w) => !known.includes(w)), []);
});

test('every module of the neighbourhood carries the revision, so that no browser mixes old and new files', async () => {
  const text = (name) => readFile(new URL(name, import.meta.url), 'utf8');
  const listed = (await text('../index.html')).match(/const modules = '([^']+)'/)[1].split(' ');
  for (const name of ['neighborhood', 'landmarks', 'civic', 'hall', 'nave', 'kid', 'cavern', 'dragon', 'bluehouse', 'whitehouse', 'autos', 'garage', 'showroom', 'streetcars', 'trampoline', 'wonder'])
    for (const [, used] of (await text(`../js/${name}.js`)).matchAll(/from '\.\/([\w-]+)\.js'/g)) assert.ok(listed.includes(used), used);
});

test('no drone catches the kid on the football field, and he stays on it', () => {
  for (const speed of [3, 8, 16, 39]) {
    let k = 7;
    const kid = new Runner(() => ((k = (k * 16807) % 2147483647) / 2147483647));
    const d = { u: 0, v: 0, h: 1, du: 0, dv: 0, flying: true };
    let [near, drops, looks] = [1e9, 0, 0];
    for (let i = 0; i < 80 * 60; i++) {
      // straight at him, all the time
      const [a, b] = [kid.u - d.u, kid.v - d.v];
      const l = Math.hypot(a, b);
      Object.assign(d, { du: (a / l) * speed, dv: (b / l) * speed });
      d.u += d.du / 80;
      d.v += d.dv / 80;
      const before = kid.look;
      if (kid.step(1 / 80, d)) drops++;
      if (kid.look > before) looks++;
      near = Math.min(near, Math.hypot(kid.u - d.u, kid.v - d.v));
      assert.ok(Math.hypot(kid.u, Math.max(0, Math.abs(kid.v) - 46)) < 38, `${speed} m/s: at ${kid.u}, ${kid.v}`);
    }
    assert.ok(near > 1.6, `${speed} m/s: ${near} m`);
    assert.equal(drops, 1);
    assert.ok(looks > 10);
  }
});

test('left alone, the kid fetches the book and reads on', () => {
  const kid = new Runner(() => 0.5);
  const d = { u: kid.u, v: kid.v + 3, h: 1, du: 0, dv: 0, flying: true };
  assert.ok(kid.step(1 / 80, d));
  assert.ok(kid.book);
  d.flying = false;
  for (let i = 0; i < 80 * 60; i++) kid.step(1 / 80, d);
  assert.equal(kid.state, 'walk');
  assert.equal(kid.book, null);
});

test('the dragon sleeps until something bumps into it, and curls up again when left alone', () => {
  const beast = new Beast({ floorAt, hoard: [0, 78], random: () => 0.5 });
  const run = (s, p, here = true) => {
    for (let i = 0; i < s * 60; i++) beast.step(1 / 60, { p, here });
  };
  run(20, [0, -45, 30]);
  run(5, [0, -48, 75]); // close, but not touching
  assert.equal(beast.state, 'sleep');
  run(0.1, beast.line[6]);
  assert.equal(beast.state, 'wake');
  assert.deepEqual(beast.events.slice(0, 1), ['wake']);
  run(8, [4, -48, 56]);
  assert.equal(beast.state, 'hunt');
  assert.ok(beast.misses > 0 || beast.strike);
  run(20, [0, 5, 0], false);
  assert.equal(beast.state, 'sleep');
});

test('the dragon strikes with claws, jaws and tail, and always misses', () => {
  let k = 11;
  const random = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  const kinds = new Set();
  let [near, strikes] = [1e9, 0];
  for (const speed of [0, 4, 12, 16]) {
    const beast = new Beast({ floorAt, hoard: [0, 78], random });
    beast.go('hunt');
    beast.awake = 1;
    let p = [3, -47, 54];
    let to = [...p];
    for (let i = 0; i < 60 * 90; i++) {
      // to and fro round the hoard, or hanging still
      const d = to.map((q, j) => q - p[j]);
      const l = Math.hypot(...d);
      if (l < 1) to = [random() * 50 - 25, -56 + random() * 22, 46 + random() * 56];
      else if (speed) p = p.map((q, j) => q + ((d[j] / l) * speed) / 60);
      const hit = beast.step(1 / 60, { p, here: true });
      if (hit) p = p.map((q, j) => q + hit.n[j] * Math.min(0.4, hit.deep)); // its skin pushes the drone away
      if (!beast.strike) continue;
      kinds.add(beast.strike.kind);
      const part = { claw: () => [beast.paws[beast.strike.side]], bite: () => [beast.line[11]], tail: () => beast.line.slice(0, 5) }[beast.strike.kind]();
      for (const q of part) near = Math.min(near, Math.hypot(...q.map((v, j) => v - p[j])));
    }
    strikes += beast.misses;
  }
  assert.ok(strikes > 60, `${strikes} strikes`);
  assert.deepEqual([...kinds].sort(), ['bite', 'claw', 'tail']);
  assert.ok(near > 2.5, `${near} m`);
});

test('the cavern has room between floor and roof', () => {
  for (const [x, z] of [[0, 0], [0, 34], [0, 78], [-30, 60], [30, 20], [0, 105]]) assert.ok(rockAt(x, z) - floorAt(x, z) > 14, `${x}, ${z}`);
  assert.ok(rockAt(0, 0) < -10);
});

test('every car has its true size, stands on its wheels and closes its body', () => {
  for (const [key, c] of Object.entries(CARS)) {
    const g = buildCar(c, 1);
    const { min, max } = new THREE.Box3().setFromArray(g.position);
    assert.ok(Math.abs(max.x - min.x - (c.long ?? c.L)) < 0.2, `${key} is ${max.x - min.x} m long`);
    assert.ok(max.z - min.z > c.W - 0.12 && max.z - min.z < c.W + 0.45, `${key} is ${max.z - min.z} m wide`);
    assert.ok(max.y > c.H - 0.05 && max.y < c.H + 0.2, `${key} is ${max.y} m tall`);
    assert.ok(Math.abs(min.y) < 0.03, `${key} stands at ${min.y}`);
    const count = g.position.length / 3;
    const step = g.normal.length / count;
    for (let i = 0; i < count; i += 7) assert.ok(Math.hypot(g.normal[i * step], g.normal[i * step + 1], g.normal[i * step + 2]) > 0.9 * 127, `${key} normal ${i}`);
    assert.ok(g.index.every((i) => i < count), `${key} index`);
    assert.ok(c.year && c.paint.length && c.make && c.model && c.facts.length === 3 && c.from, key);
  }
});

test('every everyday model comes up in turn, tall ones on tall places', () => {
  const chance = (x, z, n = 0) => Math.abs(Math.sin(x * 12.9 + z * 78.2 + n * 3.1) * 43758.5) % 1;
  const seen = new Set();
  for (const tall of [false, true]) {
    const deal = dealer(tall, chance);
    for (let i = 0; i < 90; i++) {
      const key = deal();
      seen.add(key);
      assert.equal(!!CARS[key].tall, tall, key);
    }
  }
  assert.equal(seen.size, Object.keys(CARS).length - Object.keys(FAMOUS).length);
  assert.ok(seen.size > 30);
});

test('a cabin is solid where it stands high', () => {
  const [a, b] = above([[1, 1], [2, 2], [3, 2], [5, 1]], 1.5);
  assert.deepEqual([a, b], [1.5, 4]);
});

test('the famous cars stand apart on the car park, noses to the aisle', () => {
  const q = showPlaces();
  assert.equal(q.length, 16);
  q.forEach((a, i) => {
    assert.ok(onShow(a.x, a.z, 0), a.key);
    for (const b of q.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 4, `${a.key} and ${b.key}`);
  });
});

test('the card names the car a drone looks at, not one beside or behind it', () => {
  const list = [{ key: 'ahead', x: 0, y: 0, z: -6 }, { key: 'beside', x: 3, y: 0, z: 0.5 }, { key: 'behind', x: 0, y: 0, z: 3 }];
  const faced = (yaw, slow) => Showroom.prototype.faced.call({ list, shown: null }, { x: 0, y: 1, z: 0 }, yaw, slow)?.key;
  assert.equal(faced(0), 'ahead');
  assert.equal(faced(Math.PI), 'behind');
  assert.equal(faced(-Math.PI / 2), 'beside');
  assert.equal(faced(0, false), undefined); // everyday cars stay unnamed in passing
});

test('the old gate lets a drone through to the street and keeps its flight going', () => {
  const [X0, Z0] = [HOLE.x, HOLE.z];
  assert.equal(touch(X0, -55, Z0 + 111.9, 0.12), false);
  assert.equal(touch(X0 + 5, -55, Z0 + 111.9, 0.12), 'Hit the rock');
  assert.equal(touch(X0, -47, Z0 + 111.9, 0.12), 'Hit the rock');
  const drone = new Drone();
  drone.reset(new THREE.Vector3(X0, -55, Z0 + 111), Math.PI);
  drone.armed = true;
  drone.vel.set(0, 0, 9);
  const leap = Cavern.prototype.leap;
  assert.equal(leap(drone), false);
  drone.pos.z += 1.5;
  globalThis.document ??= { createElement: () => ({ style: {}, remove() {} }), body: { append() {} } };
  assert.equal(leap(drone), true);
  assert.ok(Math.hypot(drone.pos.x - STREET.x, drone.pos.z - STREET.z) < 0.01);
  const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(drone.quat);
  assert.ok(ahead.dot(drone.vel.clone().normalize()) > 0.99 && drone.vel.length() < 5.01);
  assert.ok(ahead.x > 0.99);
  assert.ok(!drone.crashed && drone.armed && DOOR.z > 111.5);
});

test('the children on the trampoline jump out of step and never leave it', () => {
  assert.equal(JUMPERS.filter((k) => k.demon).length, 1);
  for (const { beat, u, v } of JUMPERS) {
    assert.ok(Math.hypot(u, v) < 1.2);
    let [low, high] = [9, -9];
    for (let t = 0; t < beat; t += 0.01) [low, high] = [Math.min(low, jump(t, beat)), Math.max(high, jump(t, beat))];
    assert.ok(low < -0.3 && low > -0.4 && high > 0.8 && high < 2, `${low} ${high}`);
  }
  assert.ok(Math.hypot(SPOT[0] - STREET.x, SPOT[1] - STREET.z) < 60);
});

test('the open front door leads down to the sea of stars and back, and only the door does', () => {
  const o = { x: -500, y: -0.5, z: 700, c: Math.cos(0.04), s: Math.sin(0.04) };
  const at = (x, y, z) => new THREE.Vector3(o.x + x * o.c - z * o.s, o.y + y, o.z + x * o.s + z * o.c);
  const along = (v) => new THREE.Vector3(v * o.c, 0, v * o.s);
  assert.ok(gap(o, at(0, 1, 0), 0.12) && gap(o, at(0, 1, 0.4), 0.12));
  assert.ok(!gap(o, at(0, 1, 0.6), 0.12) && !gap(o, at(0, 2.2, 0), 0.12) && !gap(o, at(3, 1, 0), 0.12));
  const drone = new Drone();
  const fly = (p, v) => {
    drone.reset(p, 0);
    drone.vel.copy(v);
    return pass(o, drone);
  };
  assert.ok(!fly(at(-1, 1, 0), along(4))); // still on the porch
  assert.ok(!fly(at(0, 1, 0), along(-4))); // on the way out
  assert.ok(!fly(at(0, 1, 0.8), along(4))); // beside the door
  assert.ok(fly(at(0, 1, 0.1), along(4)));
  const [x, y, z] = inward(o, drone.pos);
  assert.ok(Math.abs(drone.pos.y - (o.y + 1 - DEEP)) < 1e-6 && Math.abs(x) < 1e-6 && Math.abs(y - 1) < 1e-6 && Math.abs(z - 0.1) < 1e-6);
  assert.ok(!pass(o, drone), 'does not bounce straight back');
  drone.vel.copy(along(-4));
  assert.ok(pass(o, drone));
  assert.ok(Math.abs(drone.pos.y - (o.y + 1)) < 1e-6 && inward(o, drone.pos)[0] < -0.17);
  assert.ok(!pass(o, drone));
  // the edge of that world holds softly
  fly(at(REACH.x + 80, 50 - DEEP, 0), along(9));
  const edge = inward(o, drone.pos);
  assert.ok(Math.abs(edge[0] - REACH.x - REACH.r) < 1e-6 && Math.abs(edge[1] - REACH.top) < 1e-6 && drone.vel.length() < 1e-6 && WATER < 0);
});
