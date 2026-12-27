import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

test('the launch pad is level and nothing stands on it', () => {
  const n = (map.side - 1) / 2;
  const at = (x, z) => map.high[(Math.round((z - map.mid[1]) / map.cell) + n) * map.side + Math.round((x - map.mid[0]) / map.cell) + n];
  for (const x of [-4, 0, 4]) for (const z of [-4, 0, 4]) assert.ok(Math.abs(at(x, z)) < 5);
  const far = (x, z) => Math.hypot(x, z) / 10;
  for (const [, x, z] of map.trees) assert.ok(far(x, z) > 7);
  for (const [x, z] of map.cars) assert.ok(far(x, z) > 10);
  for (const b of map.buildings) for (const w of b[5]) assert.ok(far(w[1], w[2]) - Math.hypot(w[3], w[4]) / 10 > 6);
});

test('the map holds shapes only: no names, addresses, coordinates or map ids', () => {
  const words = new Set(JSON.stringify({ ...map, note: '' }).match(/[A-Za-z]{2,}/g));
  const known = 'note mid side cell high roads lots pools courts rails buildings cars wires trees walk drive lane road main house garage shed big'.split(' ');
  assert.deepEqual([...words].filter((w) => !known.includes(w)), []);
});
