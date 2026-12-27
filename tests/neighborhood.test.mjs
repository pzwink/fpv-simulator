import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pavement, replaced } from '../js/landmarks.js';
import { Beast } from '../js/dragon.js';
import { Runner } from '../js/kid.js';
import { floorAt, roofAt as rockAt } from '../js/cavern.js';
import { roofAt, wing } from '../js/neighborhood.js';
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
  for (const name of ['neighborhood', 'landmarks', 'civic', 'hall', 'nave', 'kid', 'cavern', 'dragon', 'bluehouse', 'whitehouse'])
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
