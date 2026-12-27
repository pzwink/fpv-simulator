// Easy ACRO, as flown with the DJI RC Motion 3: one joystick push does a whole
// flip, roll or 180° drift in the GPS modes. DJI publishes the controls and the
// minimum height; the timing and forces here are estimates.
import * as THREE from '../vendor/three.module.js';
import { gpsStep, clamp } from './handling.js';

export const EASY = [
  ['slide', 'Slide'],
  ['drift', '180° Drift'],
  ['flip', 'Flip'],
];
const POP = 0.25; // s, climb before a flip
const SPIN = 0.6; // s, the turn over
const DRIFT = 1.4; // s
const smooth = (t) => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;

// Why a move cannot start right now, or '' if it can
export function trickBlocked(d) {
  if (!d.armed || d.onGround || d.landing || d.crashed) return 'Take off first';
  if (d.isAcro || d.mode === 'S') return 'Easy ACRO works in Normal mode';
  if (d.trick || d.vel.y < -1.5) return 'wait';
  if (d.pos.y - d.rest < 1.5) return 'Climb above 1.5 m first';
  return '';
}

// x, y: joystick direction (right / up positive)
export function startTrick(d, kind, x, y) {
  const side = Math.abs(x) > Math.abs(y);
  if (kind === 'drift') {
    if (!side) return false;
    d.trick = { kind, t: 0, dir: Math.sign(x), yaw: d.yaw, vx: d.vel.x, vz: d.vel.z };
  } else d.trick = { kind, t: 0, axis: side ? 'z' : 'x', dir: Math.sign(side ? x : y), angle: 0 };
  return true;
}

export function stepTrick(d, dt, mode) {
  const k = d.trick;
  k.t += dt;
  if (k.kind === 'drift') {
    // the nose swings round while the drone keeps sliding the old way and slows down
    const p = Math.min(1, k.t / DRIFT);
    d.motion.spin = 0;
    d.yaw = k.yaw - k.dir * Math.PI * smooth(p);
    const keep = (1 - smooth(p)) / d.vmax;
    const sn = Math.sin(d.yaw),
      cs = Math.cos(d.yaw);
    gpsStep(d, dt, { throttle: 0, yaw: 0, pitch: (-k.vx * sn - k.vz * cs) * keep, roll: (k.vx * cs - k.vz * sn) * keep }, mode);
    if (p === 1) d.trick = null;
    return;
  }
  const p = clamp((k.t - POP) / SPIN, 0, 1);
  k.angle = -k.dir * TAU * smooth(p); // forward and right are both negative turns
  if (p === 0) d.vel.y += (2.6 - d.vel.y) * (1 - Math.exp(-dt / 0.08));
  else d.vel.y -= 9.81 * dt; // no useful thrust while turning over
  const slow = Math.exp(-dt * 0.4);
  d.vel.x *= slow;
  d.vel.z *= slow;
  const level = Math.exp(-dt / 0.08);
  d.tiltPitch *= level;
  d.tiltRoll *= level;
  d.quat.setFromEuler(d.euler.set(d.tiltPitch, d.yaw, d.tiltRoll, 'YXZ'));
  d.quat.multiply(turn(d));
  d.throttleOut = p === 0 ? 0.9 : 0.35;
  Object.assign(d.motion, { spin: 0, ax: 0, az: 0, hold: false });
  if (p === 1) d.trick = null;
}

// Rotation of the flip so far (also turns the camera, which is fixed to the body then)
const rotation = new THREE.Quaternion();
export function turn(d) {
  const { axis, angle } = d.trick;
  const s = Math.sin(angle / 2);
  return rotation.set(axis === 'x' ? s : 0, 0, axis === 'z' ? s : 0, Math.cos(angle / 2));
}
