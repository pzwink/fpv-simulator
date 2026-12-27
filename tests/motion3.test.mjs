import test from 'node:test';
import assert from 'node:assert/strict';
import { BUTTONS, buildFrame, FrameParser, Motion3, MotionCalibration, motionSticks } from '../js/motion3.js';
import { Drone, MODES } from '../js/physics.js';

const bytes = (hex) => Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16));
const reply = (set, id, hex) => ({ type: 0x80, set, id, data: bytes(hex) });
// Final pose of each step in a recording of a real RC Motion 3 (rc-motion-3-gamepad, MIT)
const POSE = {
  normal: '602bb73ed050033efa135ebd8d626c3f',
  left: '9114bc3c5754083e2d25da3e210165bf',
  right: '620c203f2994903e947cef3ef0ac0e3f',
  up: '3834b73e860486be76a9c13da22f643f',
  down: 'ceffad3e1399cc3ed00f6cbeb4ce513f',
};
const N = { ...MODES.N, vmax: 8 };
const posed = (name) => {
  const m = new Motion3();
  m.handle(reply(3, 0x2b, POSE.normal), 0);
  m.recenter();
  m.handle(reply(3, 0x2b, POSE[name]), 5000);
  return m;
};
const axes = (...v) => '00' + v.map((n) => (n & 255).toString(16).padStart(2, '0') + (n >> 8).toString(16).padStart(2, '0')).join('');

test('frames survive splitting, noise and corruption', () => {
  const p = new FrameParser();
  const f = buildFrame(6, 6, 0x38, [1, 2, 3], 700);
  const bad = f.slice();
  bad[12] ^= 1;
  const all = [0x55, 1, ...bad, ...f];
  const out = [];
  for (let i = 0; i < all.length; i += 5) out.push(...p.feed(Uint8Array.from(all.slice(i, i + 5))));
  assert.equal(out.length, 1);
  assert.deepEqual([...out[0].data], [1, 2, 3]);
  assert.equal(out[0].seq, 700);
});

test('recorded tilts turn and point the right way', () => {
  assert.ok(posed('left').rollAngle < -30 && posed('right').rollAngle > 30);
  assert.ok(posed('up').pitchAngle > 30 && posed('down').pitchAngle < -30);
  assert.ok(Math.abs(posed('up').rollAngle) < 15 && Math.abs(posed('left').pitchAngle) < 15);
  const still = motionSticks(posed('up'), N);
  assert.equal(motionSticks(posed('right'), N).yaw, 0, 'no trigger, no turning');
  const turn = (sens) => {
    const m = posed('right');
    m.trigger = 0.2; // up to the first stop: turn on the spot
    const s = motionSticks(m, { ...N, sens });
    assert.equal(s.pitch, 0);
    return s.yaw;
  };
  assert.ok(turn(0.2) < turn(0.5) && turn(0.5) < turn(1) && turn(0.5) <= 0.5);
  assert.ok(still.pitch === 0 && still.throttle === 0, 'no trigger, no movement');
});

test('trigger, joystick and calibration', () => {
  const m = new Motion3();
  m.handle(reply(6, 0x38, '0037028606a908b1024506000a0b039806280a'), 0);
  m.handle(reply(6, 0xf5, axes(1670, 1605, 1688)), 0);
  assert.ok(m.trigger === 0 && m.x === 0 && Math.abs(m.y) === 0);
  m.handle(reply(6, 0xf5, axes(567, 2560, 779)), 0);
  assert.deepEqual([m.trigger, m.x, m.y], [1, 1, 1]);
  m.handle(reply(6, 0xf5, axes(2217, 689, 2600)), 0);
  assert.deepEqual([m.trigger, m.x, m.y], [-1, -1, -1]);
});

test('the flight line follows the pointing angle, also when too steep', () => {
  for (const angle of [-60, -20, 0, 20, 60]) {
    const m = new Motion3();
    m.trigger = 1;
    m.pitch = m.pitch0 + angle / 0.7 + 5 * Math.sign(angle);
    const s = motionSticks(m, N);
    const up = s.throttle * (s.throttle > 0 ? N.vup : N.vdown);
    assert.ok(Math.abs((Math.atan2(up, s.pitch * N.vmax) * 180) / Math.PI - angle) < 0.01, String(angle));
    assert.ok(Math.abs(s.throttle) <= 1);
  }
});

test('buttons: press, tap and hold fire once, dial wraps', () => {
  const m = new Motion3();
  const seen = [];
  m.onButton = (n, k) => seen.push(n + ' ' + k);
  const at = (bits, dial, t) => m._buttons(bits, dial, t);
  at(0, 0, 0);
  at(BUTTONS.lock, 0, 10);
  at(0, 0, 200);
  at(BUTTONS.lock, 0, 300);
  at(BUTTONS.lock, 0, 1400);
  at(BUTTONS.lock, 0, 2400);
  at(0, 0, 2500);
  assert.deepEqual(seen, ['lock press', 'lock tap', 'lock press', 'lock hold']);
  at(0, 0xff0, 2600);
  assert.equal(m.look, -5);
  at(0, 0, 2700);
  assert.equal(m.look, 0);
});

test('a simulated drone turns right and climbs while pointing right and up', () => {
  const d = new Drone();
  d.setMode('N');
  d.pos.y = 10;
  d.armed = true;
  const m = new Motion3();
  m.trigger = 1;
  m.roll = 40;
  m.pitch = m.pitch0 + 20;
  for (let i = 0; i < 240; i++) d.step(1 / 240, motionSticks(m, { ...MODES.N, vmax: d.vmax }), null);
  assert.ok(d.yaw < -0.05 && d.pos.y > 10.2 && d.speed > 1);
});

test('calibration takes one press, but only when held upright', () => {
  const m = new Motion3();
  const c = new MotionCalibration(m);
  Object.assign(m, { roll: 98, pitch: 9 }); // lying on its side
  c.press(0);
  c.step(5000);
  assert.ok(!c.done);
  Object.assign(m, { roll: 10, pitch: 40 });
  c.step(9000);
  assert.ok(!c.done, 'waits for the button');
  c.press(9000);
  c.step(9100);
  assert.ok(!c.done);
  c.step(9250);
  assert.ok(c.done);
  assert.deepEqual([m.rollAngle, m.pitchAngle], [0, 0]);
});
