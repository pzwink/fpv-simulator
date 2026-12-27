import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pavement, replaced } from '../js/landmarks.js';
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
  for (const name of ['neighborhood', 'landmarks', 'bluehouse', 'whitehouse'])
    for (const [, used] of (await text(`../js/${name}.js`)).matchAll(/from '\.\/([\w-]+)\.js'/g)) assert.ok(listed.includes(used), used);
});
