// DJI RC Motion 3 over WebUSB (Chrome or Edge; Windows needs the WinUSB driver).
// Protocol and tilt maths from rc-motion-3-gamepad by MiloGrabie (MIT, see
// assets/CREDITS.txt): DUML frames on a vendor-specific bulk interface.
//   06/38 calibration (min, centre, max for trigger, stick X, stick Y)
//   06/F5 axes        06/7B buttons and dial
//   06/B1 0C starts and 0D stops the orientation messages (03/2B)
import { clamp, curve } from './handling.js';

const FILTER = { vendorId: 0x2ca3, productId: 0x1021 };
const PC = 0x0a;
const RADIO = 0x06;
const DEG = Math.PI / 180;
const MOUNT = 40; // angle between the sensor and the wrist's axis
const GRIP = -14 + MOUNT; // sensor pitch when held naturally
const SMOOTH = 100; // tilt smoothing, ms
const FIRST_STOP = 0.25; // trigger travel up to its first stop (estimate)
const DEFAULT_CAL = [
  [567, 1670, 2217],
  [689, 1605, 2560],
  [779, 1688, 2600],
];
export const BUTTONS = { photo: 0x08, mode: 0x04, lock: 0x02, dial: 0x10 };

const table = (poly) =>
  Array.from({ length: 256 }, (_, v) => {
    for (let i = 0; i < 8; i++) v = v & 1 ? (v >> 1) ^ poly : v >> 1;
    return v;
  });
const T8 = table(0x8c);
const T16 = table(0x8408);
const crc8 = (b, n) => {
  let v = 0x77;
  for (let i = 0; i < n; i++) v = T8[v ^ b[i]];
  return v;
};
const crc16 = (b, n) => {
  let v = 0x3692;
  for (let i = 0; i < n; i++) v = (v >> 8) ^ T16[(v ^ b[i]) & 0xff];
  return v;
};

export function buildFrame(dst, set, id, data = [], seq = 0, type = 0x40) {
  const n = 13 + data.length;
  const b = new Uint8Array(n);
  b.set([0x55, n & 0xff, (n >> 8) | 0x04]);
  b[3] = crc8(b, 3);
  b.set([PC, dst, seq & 0xff, (seq >> 8) & 0xff, type, set, id, ...data], 4);
  const c = crc16(b, n - 2);
  b[n - 2] = c & 0xff;
  b[n - 1] = c >> 8;
  return b;
}

// Rebuilds frames from a byte stream and drops those with a wrong checksum.
export class FrameParser {
  constructor() {
    this.buf = new Uint8Array(0);
  }
  feed(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length);
    b.set(this.buf);
    b.set(chunk, this.buf.length);
    const out = [];
    let i = 0;
    while (b.length - i >= 4) {
      const f = b.subarray(i);
      const n = (f[1] | (f[2] << 8)) & 0x3ff;
      if (f[0] !== 0x55 || n < 13 || crc8(f, 3) !== f[3]) {
        i++;
        continue;
      }
      if (f.length < n) break;
      if (crc16(f, n - 2) !== (f[n - 2] | (f[n - 1] << 8))) {
        i++;
        continue;
      }
      out.push({ src: f[4], seq: f[6] | (f[7] << 8), type: f[8], set: f[9], id: f[10], data: f.slice(11, n - 2) });
      i += n;
    }
    this.buf = b.slice(i);
    return out;
  }
}

// Quaternion (x forward, y right, z down) -> roll (right +) and pitch (up +), degrees
export function tilt(w, x, y, z) {
  const c = Math.cos((MOUNT * DEG) / 2);
  const s = Math.sin((MOUNT * DEG) / 2);
  [w, x, y, z] = [w * c - y * s, x * c - z * s, y * c + w * s, z * c + x * s];
  return {
    roll: Math.atan2(2 * (y * z + w * x), 1 - 2 * (x * x + y * y)) / DEG,
    pitch: Math.asin(clamp(2 * (w * y - x * z), -1, 1)) / DEG,
  };
}

const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const beyond = (v, zone) => Math.sign(v) * Math.max(0, Math.abs(v) - zone);

// Angle of the flight line and camera, degrees (up +)
export const pointing = (m, sens) => beyond(m.pitchAngle, 5) * (0.4 + 0.6 * sens);

// One-step calibration after connecting: hold it upright, press the lock button.
// It waits for the button because the controller is often still on the desk.
export class MotionCalibration {
  constructor(motion) {
    this.motion = motion;
    this.done = false;
    this.pressedAt = null;
  }
  // Close to the usual grip, whatever centre is set now
  get upright() {
    return Math.abs(wrap(this.motion.roll)) < 45 && Math.abs(this.motion.pitch - GRIP) < 45;
  }
  // A small controller that tilts along and turns green when it is upright
  get text() {
    const ok = this.upright;
    const { roll, pitch } = this.motion;
    const icon =
      `<svg viewBox="-50 -50 100 100" width="96" height="96" style="display:block;margin:0 auto 6px" aria-hidden="true">` +
      `<g transform="rotate(${Math.round(wrap(roll))}) scale(1 ${Math.max(0.35, Math.cos((pitch - GRIP) * DEG)).toFixed(2)})" fill="${ok ? 'var(--accent)' : 'var(--warn)'}">` +
      `<rect x="-13" y="-38" width="26" height="76" rx="12"/><circle cy="-22" r="6" fill="#0d1b29"/></g></svg>`;
    return ok
      ? `${icon}Press the lock button<small>to start with the controller held like this</small>`
      : `${icon}Hold the controller upright<small>until it turns green</small>`;
  }
  press(now = performance.now()) {
    if (this.upright) this.pressedAt = now;
  }
  step(now = performance.now()) {
    // the hand moves a little while pressing, so wait a moment
    if (this.done || this.pressedAt === null || now - this.pressedAt < 200) return;
    this.motion.recenter();
    this.done = true;
  }
}

// Turns the controller's pose into simulator sticks. In C/N/S you fly where you
// point: the trigger sets the speed along that line. As on the real one, tilting
// sideways only turns while the trigger is squeezed, and up to its first stop
// the drone turns on the spot.
// In A/M there is no such assistance: tilt is the right stick, trigger is thrust.
// sens (0.2 to 1) scales everything; 1 reaches the aircraft's full speed.
export function motionSticks(m, { acro, vmax, vup, vdown, sens = 0.5, landed = false }) {
  const reach = 0.4 + 0.6 * sens;
  const turn = curve(clamp(beyond(m.rollAngle, 5) / 45, -1, 1), 0.6) * sens;
  const yaw = turn * clamp(Math.abs(m.trigger) / 0.12, 0, 1);
  const past = acro || m.trigger < 0 ? m.trigger : Math.max(0, m.trigger - FIRST_STOP) / (1 - FIRST_STOP);
  const trigger = curve(past, 0.6) * reach;
  const free = acro || !m.trick || m.trick === 'slide'; // else the joystick starts moves
  const joyX = free ? curve(m.x, 0.6) * reach : 0;
  // on the ground the full range is needed: held down it stops the motors
  const joyY = landed ? m.y : free ? curve(m.y, 0.6) * reach : 0;
  if (acro) {
    return {
      throttle: clamp(joyY + Math.max(0, trigger), -1, 1),
      yaw: joyX,
      pitch: -curve(clamp(beyond(m.pitchAngle, 5) / 45, -1, 1), 0.6) * sens,
      roll: turn,
      wheel: 0,
    };
  }
  let ahead = trigger;
  let climb = 0; // m/s
  if (ahead > 0) {
    const a = clamp(pointing(m, sens), -80, 80) * DEG;
    climb = ahead * vmax * Math.sin(a);
    ahead *= Math.cos(a);
    // Slow down rather than leave the line when it is too steep to climb
    const limit = climb > 0 ? vup : vdown;
    if (Math.abs(climb) > limit) {
      ahead *= limit / Math.abs(climb);
      climb = Math.sign(climb) * limit;
    }
  }
  return {
    throttle: clamp(joyY + (climb > 0 ? climb / vup : climb / vdown), -1, 1),
    yaw,
    pitch: ahead,
    roll: joyX,
    wheel: 0,
  };
}

export class Motion3 {
  constructor() {
    this.device = null;
    this.everLive = false;
    this.hz = 0;
    this.onStatus = () => {};
    this.trick = null; // Easy ACRO: null = off, else the selected move
    this.onTrick = () => {}; // joystick pushed: (x, y)
    this.onDial = () => {}; // Easy ACRO on: dial turned (1 = down the list)
    this.onButton = () => {}; // (name, 'press' | 'tap' | 'hold')
    this.clear();
  }

  static supported() {
    return !!globalThis.navigator?.usb;
  }

  clear() {
    this.cal = DEFAULT_CAL;
    this.trigger = this.x = this.y = 0; // trigger: squeezed +, pushed forward -
    this.roll = 0;
    this.pitch = GRIP;
    this.roll0 = 0;
    this.pitch0 = GRIP;
    this.look = 0; // extra camera tilt from the dial, degrees
    this.dial = null;
    this.held = {}; // button -> time it went down, or true once its hold has fired
    this.axesAt = this.tiltAt = -Infinity;
    this.count = 0;
    this.countAt = performance.now();
  }

  get live() {
    const now = performance.now();
    return !!this.device && now - this.axesAt < 400 && now - this.tiltAt < 600;
  }
  get rollAngle() {
    return wrap(this.roll - this.roll0);
  }
  get pitchAngle() {
    return this.pitch - this.pitch0;
  }
  // Take the way it is held right now as straight ahead
  recenter() {
    this.roll0 = this.roll;
    this.pitch0 = this.pitch;
    this.look = 0;
  }

  // Returns true if the frame was used
  handle(f, now = performance.now()) {
    const d = f.data;
    const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
    if (f.set === 0x03 && f.id === 0x2b && d.length >= 16) {
      const q = [0, 4, 8, 12].map((o) => v.getFloat32(o, true));
      if (!(Math.abs(Math.hypot(...q) - 1) < 0.02)) return false; // also rejects NaN
      // smooth out hand tremor
      const to = tilt(...q);
      const k = 1 - Math.exp(-(now - this.tiltAt) / SMOOTH);
      this.roll = wrap(this.roll + wrap(to.roll - this.roll) * k);
      this.pitch += (to.pitch - this.pitch) * k;
      this.tiltAt = now;
      return true;
    }
    if (!(f.type & 0x80) || f.set !== RADIO || !d.length || d[0] !== 0) return false;
    if (f.id === 0x38 && d.length >= 19) {
      const n = Array.from({ length: 9 }, (_, i) => v.getUint16(1 + i * 2, true));
      const cal = [n.slice(0, 3), n.slice(3, 6), n.slice(6, 9)];
      if (cal.every(([a, b, c]) => 0 < a && a < b && b < c && c < 4096)) this.cal = cal;
    } else if (f.id === 0xf5 && d.length >= 7) {
      const axis = (i) => {
        const [lo, mid, hi] = this.cal[i];
        const raw = v.getUint16(1 + i * 2, true);
        const n = (raw - mid) / (raw >= mid ? hi - mid : mid - lo);
        return clamp(beyond(n, 0.05) / 0.91, -1, 1);
      };
      this.trigger = -axis(0); // low raw value = squeezed
      this.x = axis(1);
      this.y = -axis(2); // low raw value = up
      this.axesAt = now;
      const push = Math.max(Math.abs(this.x), Math.abs(this.y));
      if (push < 0.3) this.pushed = false;
      else if (push > 0.6 && !this.pushed) {
        this.pushed = true;
        if (this.trick && this.trick !== 'slide') this.onTrick(this.x, this.y);
      }
      this.count++;
    } else if (f.id === 0x7b && d.length >= 5) {
      this._buttons(d[1], v.getUint16(3, true) & 0xfff, now);
    } else return false;
    return true;
  }

  _buttons(bits, dial, now) {
    if (this.dial !== null) {
      const step = ((dial - this.dial + 0x1800) & 0xfff) - 0x800; // 12-bit counter, 16 per notch
      if (this.trick) {
        this.notch = (this.notch || 0) + step;
        if (Math.abs(this.notch) >= 16) {
          this.onDial(-Math.sign(this.notch));
          this.notch = 0;
        }
      } else this.look = clamp(this.look + (step / 16) * 5, -90, 70);
    }
    this.dial = dial;
    for (const [name, bit] of Object.entries(BUTTONS)) {
      const since = this.held[name];
      if (bits & bit) {
        if (since === undefined) {
          this.held[name] = now;
          this.onButton(name, 'press');
        } else if (since !== true && now - since >= 1000) {
          this.held[name] = true;
          this.onButton(name, 'hold');
        }
      } else if (since !== undefined) {
        delete this.held[name];
        if (since !== true) this.onButton(name, 'tap');
      }
    }
  }

  async connect() {
    if (!Motion3.supported()) throw new Error('This browser does not support WebUSB. Use Chrome or Edge on a desktop computer.');
    let device;
    try {
      device = await navigator.usb.requestDevice({ filters: [FILTER] });
    } catch {
      throw new Error('No RC Motion 3 was selected. Plug it in, switch it on and try again.');
    }
    await this._open(device);
  }

  // Reopen a Motion 3 the user already allowed (no picker needed)
  async autoConnect() {
    if (!Motion3.supported() || this.device) return false;
    try {
      const device = (await navigator.usb.getDevices()).find(
        (d) => d.vendorId === FILTER.vendorId && d.productId === FILTER.productId,
      );
      if (!device) return false;
      await this._open(device);
      return true;
    } catch {
      return false;
    }
  }

  async _open(device) {
    await this._close();
    try {
      await device.open();
      if (!device.configuration) await device.selectConfiguration(1);
      const face = device.configuration.interfaces.find((i) => i.alternate.interfaceClass === 0xff);
      const ends = face.alternate.endpoints.filter((e) => e.type === 'bulk');
      this.in = ends.find((e) => e.direction === 'in').endpointNumber;
      this.out = ends.find((e) => e.direction === 'out').endpointNumber;
      await device.claimInterface(face.interfaceNumber);
    } catch (e) {
      await device.close().catch(() => {});
      throw new Error(
        'Could not open the RC Motion 3. On Windows it needs the WinUSB driver; also close any other program that uses it. (' + e.message + ')',
      );
    }
    const { roll0, pitch0 } = this;
    this.clear();
    if (this.everLive) Object.assign(this, { roll0, pitch0 }); // same grip after a reconnection
    this.device = device;
    this.seq = 0;
    this._send(0x38);
    this._read(device);
    let polls = 0;
    this.timer = setInterval(() => {
      const now = performance.now();
      if (polls++ % 60 === 0 && now - this.tiltAt > 500) this._send(0xb1, [0x0c]);
      this._send(0xf5);
      this._send(0x7b);
      if (now - this.countAt >= 1000) {
        this.hz = Math.round((this.count * 1000) / (now - this.countAt));
        this.count = 0;
        this.countAt = now;
      }
    }, 16);
    this.onStatus('connected');
  }

  _send(id, data = []) {
    // 0xB1 must always carry its argument: without one it reads the checksum instead
    return this._write(buildFrame(RADIO, RADIO, id, data, (this.seq = (this.seq + 1) & 0xffff)));
  }
  async _write(frame) {
    const device = this.device;
    try {
      await device?.transferOut(this.out, frame);
    } catch (e) {
      this._lost(device, e);
    }
  }

  async _read(device) {
    const parser = new FrameParser();
    try {
      while (this.device === device) {
        const { data, status } = await device.transferIn(this.in, 16384);
        if (status === 'stall') await device.clearHalt('in', this.in);
        if (!data?.byteLength || this.device !== device) continue;
        for (const f of parser.feed(new Uint8Array(data.buffer, data.byteOffset, data.byteLength))) {
          if (f.type === 0x40 && f.set === 0 && (f.id === 0x81 || f.id === 0x82)) {
            // it repeats this message endlessly until it is acknowledged
            this._write(buildFrame(f.src, 0, f.id, [0], f.seq, 0x80));
          } else this.handle(f);
          if (!this.everLive && this.live) {
            this.everLive = true;
            this.onStatus('live');
          }
        }
      }
    } catch (e) {
      this._lost(device, e);
    }
  }

  _lost(device, e) {
    if (!device || this.device !== device) return; // our own disconnect
    clearInterval(this.timer);
    this.device = null;
    device.close().catch(() => {});
    this.onStatus('error', e);
  }

  async _close() {
    const device = this.device;
    if (!device) return;
    clearInterval(this.timer);
    await this._send(0xb1, [0x0d]);
    this.device = null;
    await device.close().catch(() => {});
  }
  async disconnect() {
    await this._close();
    this.everLive = false;
    this.clear();
    this.onStatus('disconnected');
  }
}
