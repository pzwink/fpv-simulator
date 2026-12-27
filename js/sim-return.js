// Simulator only. No connection to the radio transport. Climb after braking,
// return horizontally to the launch pad, then use the GPS landing controller.
import { zero } from './controls.js';
export class FlightAssist {
  constructor() {
    this.reset();
  }
  reset() {
    this.phase = '';
    this.centered = false;
  }
  brake(d) {
    d.landing = false;
    this.phase = 'Brake and hover';
    this.centered = false;
  }
  home(d) {
    d.landing = false;
    this.alt = Math.max(22, d.pos.y);
    this.phase = 'Return: slowing down';
    this.centered = false;
  }
  step(d, s) {
    if (!this.phase) return s;
    if (!d.armed || d.onGround || d.isAcro || d.crashed) {
      this.reset();
      return s;
    }
    const movement = Math.max(Math.abs(s.pitch), Math.abs(s.roll), Math.abs(s.yaw), Math.abs(s.throttle));
    if (movement < 0.1) this.centered = true;
    if (this.centered && movement > 0.18) {
      this.reset();
      d.landing = false;
      return s;
    }
    const out = { ...zero, wheel: s.wheel };
    const speed = Math.hypot(d.vel.x, d.vel.z);
    if (this.phase === 'Brake and hover') {
      if (this.centered && speed < 0.2) this.reset();
      return out;
    }
    const dist = Math.hypot(d.pos.x, d.pos.z);
    if (this.phase === 'Return: slowing down' && speed < 0.25) {
      this.phase = dist < 0.4 ? 'Return: landing' : 'Return: climbing';
    }
    if (this.phase === 'Return: climbing') {
      out.throttle = Math.min(1, Math.max(0, (this.alt - d.pos.y) * 0.5));
      if (d.pos.y >= this.alt - 0.3) this.phase = 'Return: flying home';
    }
    if (this.phase === 'Return: flying home') {
      const gain = Math.min(0.65, (dist * 0.65) / d.vmax) / Math.max(0.01, dist);
      const sn = Math.sin(d.yaw),
        cs = Math.cos(d.yaw);
      out.pitch = (sn * d.pos.x + cs * d.pos.z) * gain;
      out.roll = (-cs * d.pos.x + sn * d.pos.z) * gain;
      if (dist < 0.35 && speed < 0.3) this.phase = 'Return: landing';
    }
    if (this.phase === 'Return: landing') d.landing = true;
    return out;
  }
}
