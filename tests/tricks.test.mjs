import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { Drone } from '../js/physics.js';
import { startTrick, trickBlocked } from '../js/tricks.js';

const still = { throttle: 0, yaw: 0, pitch: 0, roll: 0 };
const flying = (height = 5) => {
  const d = new Drone();
  d.setMode('N');
  d.pos.y = height;
  d.armed = true;
  d.onGround = false;
  return d;
};
const run = (d, seconds, each = () => {}) => {
  for (let i = 0; i < seconds * 240; i++) {
    d.step(1 / 240, still, null);
    each(d);
  }
};
const vec = (d, x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(d.quat);

for (const [name, x, y] of [['front flip', 0, 1], ['back flip', 0, -1], ['roll right', 1, 0], ['roll left', -1, 0]])
  test(name + ' turns right over the correct way and recovers', () => {
    const d = flying(1.7);
    let lowest = 9;
    let over = 1;
    let first = null;
    startTrick(d, 'flip', x, y);
    run(d, 3, () => {
      lowest = Math.min(lowest, d.pos.y);
      over = Math.min(over, vec(d, 0, 1, 0).y);
      if (!first && vec(d, 0, 1, 0).y < 0.7) first = vec(d, 0, 1, 0); // the top leans the way it turns
    });
    assert.ok(over < -0.99, 'upside down');
    assert.ok(x ? first.x * x > 0.5 : first.z * -y > 0.5, 'direction');
    assert.ok(!d.crashed && !d.trick && lowest > 0.4, 'lowest ' + lowest);
    assert.ok(vec(d, 0, 1, 0).y > 0.99 && Math.abs(d.vel.y) < 0.1);
  });

test('drift turns 180 degrees while sliding on, then stops', () => {
  for (const x of [1, -1]) {
    const d = flying();
    d.vel.z = -7;
    startTrick(d, 'drift', x, 0);
    let sliding = 0;
    run(d, 0.7, () => (sliding = -d.vel.z));
    assert.ok(sliding > 2 && d.yaw * -x > 1);
    run(d, 2.5);
    assert.ok(Math.abs(d.yaw + x * Math.PI) < 0.01 && d.speed < 0.2 && !d.trick);
  }
  assert.equal(startTrick(flying(), 'drift', 0, 1), false);
});

test('moves need height, flight and a mode other than Sport; rewinding keeps them', () => {
  assert.equal(trickBlocked(flying()), '');
  assert.ok(trickBlocked(flying(1.2)) && trickBlocked(new Drone()));
  const d = flying();
  d.setMode('S');
  assert.ok(trickBlocked(d));
  d.setMode('N');
  startTrick(d, 'flip', 0, 1);
  run(d, 0.5);
  const copy = new Drone();
  copy.restore(d.snapshot());
  run(d, 1);
  run(copy, 1);
  assert.ok(d.pos.distanceTo(copy.pos) < 1e-9);
});
