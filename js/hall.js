// The practice hall inside the school of the Ohio neighbourhood: in at the
// front doors, through the lobby, and there it is. Freely invented.
// Axes as in the school: u to the right, v away from the front doors.
import { canvas, lambert } from './campus.js';
import { floors } from './place.js';
import { BLACK, WHITE } from './sites.js';

export const FLOOR = 0.9; // above the foot of the school
const LOBBY = { u: 5, v0: -6.4, v1: 6.8, top: 4.6 };
const HALL = { u: 13.6, v0: 7.2, v1: 37.9, top: 8.6 };
const DOOR = 1.15; // half the width of the way in
const HEAD = FLOOR + 2.75;

// the lanes, for the obstacles here and the timed course in missions.js
export const LANES = { hoops: 9.6, bars: 4.9, slalom: 0, dive: -4.7, tunnels: -9.8 };

// parquet with the lines of a ball court
const court = () =>
  canvas(2048, 2048, (g) => {
    g.fillStyle = '#c79a63';
    g.fillRect(0, 0, 2048, 2048);
    for (let x = 0; x < 2048; x += 16)
      for (let y = -((x * 37) % 160); y < 2048; y += 160) {
        g.fillStyle = `rgba(${(x * 7 + y * 3) % 5 < 2 ? '70,35,10' : '255,225,170'},${0.05 + (((x * 13 + y * 11) >>> 0) % 7) / 70})`;
        g.fillRect(x, y, 15, 158);
      }
    g.lineWidth = 9;
    g.strokeStyle = '#f2efe6';
    g.strokeRect(120, 100, 1808, 1848);
    g.beginPath();
    g.moveTo(120, 1024);
    g.lineTo(1928, 1024);
    g.stroke();
    g.strokeStyle = '#24508c';
    for (const [y, r] of [[1024, 260], [1948, 420], [100, 420]]) {
      g.beginPath();
      g.arc(1024, y, r, y > 1500 ? Math.PI : 0, y > 1500 ? 0 : y < 500 ? Math.PI : 7);
      g.stroke();
    }
  });
// painted blocks, four metres to a picture
const blocks = () =>
  canvas(512, 512, (g) => {
    g.fillStyle = '#dcd8cc';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = 'rgba(60,55,45,.2)';
    for (let r = 0; r < 20; r++) {
      g.fillRect(0, r * 25.6, 512, 2);
      for (let x = (r % 2) * 25.6; x < 512; x += 51.2) g.fillRect(x, r * 25.6, 2, 25.6);
    }
  });

const ONE = [1, 1, 1];
// what rooms are made of, for this hall and for js/nave.js; F: height of the floor
export function kit(town, g, F) {
  const { shell } = town;
  // indoors no sun: everything gives off a little light of its own
  const lit = (color, glow = 0.42, map = null) => lambert(color, 'plain', { emissive: color, emissiveIntensity: glow, map, emissiveMap: map });
  const box = (m, u0, u1, y0, y1, v0, v1, hard = false) => g.box(m, u0, u1, y0, y1, v0, v1, ONE, hard);
  // raised: there is room to fly below it
  const stand = (u0, u1, v0, v1, y, raised = false) => floors.push({ x: g.x, z: g.z, c: g.c, s: g.s, u0, u1, v0, v1, y: g.base + y, raised });
  const laid = (m, u0, u1, v0, v1, y, uv = null) => shell.quad(m, g.p(u0, y, v1), g.p(u1, y, v1), g.p(u1, y, v0), g.p(u0, y, v0), ONE, uv);
  // round bar between two places; stops the drone
  const bar = (m, a, b, r = 0.05, hard = true) => {
    const [p, q] = [g.p(...a), g.p(...b)];
    shell.tube(m, [p, q], r, ONE, 8);
    if (hard) town.solidBar(p, q, r);
  };
  // a hoop round (u, y, v): upright across v, 'across' upright across u, or lying flat
  const hoop = (m, u, y, v, r, lie = false) => {
    const n = 28;
    const at = (i) => {
      const [c, s] = [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r];
      return lie === 'across' ? [u, y + s, v + c] : lie ? [u + c, y, v + s] : [u + c, y + s, v];
    };
    shell.tube(m, Array.from({ length: n + 1 }, (_, i) => g.p(...at(i))), 0.07, ONE, 8);
    for (let i = 0; i < n; i++) town.solidBar(g.p(...at(i)), g.p(...at(i + 1)), 0.07);
  };
  const foot = (m, u, v) => box(m, u - 0.35, u + 0.35, F, F + 0.07, v - 0.35, v + 0.35);
  return { lit, box, bar, hoop, laid, stand, foot };
}

export function hall(town, g) {
  const { shell, brick, trim } = town;
  const { lit, box, bar, hoop, laid, stand, foot } = kit(town, g, FLOOR);
  const [wood, wall, white, lamp, blue, dark] = [lit('#ffffff', 0.4, court()), lit('#ffffff', 0.36, blocks()), lit('#d9d7cf', 0.34), lit('#fff6e0', 2.4), lit('#1f4f96'), lit('#2b2f36')];
  const [red, orange, yellow, green, violet, mat] = ['#d8352b', '#f07a1c', '#f3c622', '#2fae55', '#8a4fd1', '#2d6fb8'].map((c) => lit(c));
  // painted blocks keep their size on every side
  const blocky = (u0, u1, y0, y1, v0, v1, hard = false) => {
    for (const w of Object.values(g.sides(u0, u1, v0, v1))) shell.quad(wall, w.p(0, y0, 0), w.p(w.l, y0, 0), w.p(w.l, y1, 0), w.p(0, y1, 0), ONE, [0, y0 / 4, w.l / 4, y0 / 4, w.l / 4, y1 / 4, 0, y1 / 4]);
    if (hard) g.solid(u0, u1, y0, y1, v0, v1);
  };
  const F = FLOOR;

  // ---------- floors: to stand on, from the steps to the far wall ----------
  stand(-2.6, 2.6, -9, -6.4, F);
  stand(-LOBBY.u, LOBBY.u, -6.4, HALL.v0, F);
  stand(-HALL.u, HALL.u, HALL.v0, HALL.v1, F);
  laid(dark, -DOOR, DOOR, -7.1, -6.4, F + 0.01);
  laid(white, -LOBBY.u, LOBBY.u, LOBBY.v0, HALL.v0, F);
  laid(blue, -1.5, 1.5, -6, HALL.v0, F + 0.012); // a runner leads the way in
  laid(wood, -HALL.u, HALL.u, HALL.v0, HALL.v1, F, [0, 0, 1, 0, 1, 1, 0, 1]);

  // ---------- the front wall round the open doors ----------
  const RED = [1.05, 0.85, 0.8];
  for (const e of [-1, 1]) {
    const [a, b] = [Math.min(e * DOOR, e * 10.8), Math.max(e * DOOR, e * 10.8)];
    g.box(brick, a, b, -1.4, 5.2, -7, -6.4, RED, true);
    g.box(trim, e * DOOR - 0.09, e * DOOR + 0.09, F, HEAD, -7.1, -6.38, WHITE);
    // the leaves stand open into the lobby
    const [m0, m1] = [e * (DOOR + 0.06) - 0.035, e * (DOOR + 0.06) + 0.035];
    g.box(trim, m0, m1, F + 0.03, HEAD - 0.04, -6.36, -5.26, [0.5, 0.49, 0.45], true);
    for (const f of [-1, 1]) {
      const w = f < 0 ? g.wall([m0, -6.36], [m0, -5.26]) : g.wall([m1, -5.26], [m1, -6.36]);
      w.pic('leaf', 0.55, F + 0.06, 1.04, 2.6, 0.012, [2.2, 2.2, 2.2]);
    }
    // rooms to either side of the lobby stay shut
    const [c, d] = [Math.min(e * 5, e * 10.8), Math.max(e * 5, e * 10.8)];
    g.solid(c, d, -1.4, LOBBY.top, -6.4, 6.8);
  }
  g.box(brick, -DOOR, DOOR, HEAD, 5.2, -7, -6.4, RED, true);
  g.box(trim, -DOOR - 0.09, DOOR + 0.09, HEAD - 0.05, HEAD + 0.09, -7.1, -6.38, WHITE);

  // ---------- the lobby: lockers, lights, a bench ----------
  box(white, -5.2, 5.2, LOBBY.top, LOBBY.top + 0.2, -6.4, HALL.v0);
  for (const e of [-1, 1]) {
    const at = (a, b) => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
    blocky(...at(5, 5.3), F - 0.2, LOBBY.top, -6.4, 6.8);
    blocky(...at(DOOR + 0.09, 5), F - 0.2, LOBBY.top, -6.42, -6.38);
    for (let i = 0; i < 11; i++) {
      const v = -3.9 + i * 0.86;
      box(i % 2 ? blue : mat, ...at(4.5, 5), F, F + 1.95, v, v + 0.82);
      for (const y of [1.55, 1.65, 1.75]) box(dark, ...at(4.485, 4.5), F + y, F + y + 0.03, v + 0.2, v + 0.62);
      box(dark, ...at(4.47, 4.5), F + 0.95, F + 1.1, v + 0.66, v + 0.72);
    }
    g.solid(...at(4.5, 5), F, F + 1.95, -3.9, 5.6);
    box(orange, ...at(3.55, 3.95), F + 0.4, F + 0.48, -1.5, 3, true);
    for (const v of [-1.2, 2.7]) box(dark, ...at(3.6, 3.9), F, F + 0.4, v - 0.04, v + 0.04);
  }
  box(white, -DOOR - 0.1, DOOR + 0.1, HEAD, LOBBY.top, -6.42, -6.38);
  for (const v of [-4, 0, 4]) box(lamp, -1.6, 1.6, LOBBY.top - 0.05, LOBBY.top, v - 0.2, v + 0.2);

  // ---------- the hall itself ----------
  const { u: U, v0: V0, v1: V1, top: TOP } = HALL;
  for (const e of [-1, 1]) {
    const at = (a, b) => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
    blocky(...at(U, U + 0.35), F - 0.3, TOP, V0 - 0.4, V1 + 0.3, true);
    box(blue, ...at(U - 0.06, U), F, F + 1.7, V0, V1); // padding
    blocky(...at(2.5, U), F - 0.3, TOP, V0 - 0.4, V0, true);
    box(blue, ...at(2.5, U), F, F + 1.7, V0, V0 + 0.06);
    // basketball boards hang high on both end walls
    for (const [v, s] of [[V0 + 0.06, 1], [V1 - 0.06, -1]]) {
      const c = e * 6.8;
      box(white, c - 0.9, c + 0.9, F + 2.9, F + 4, Math.min(v, v + s * 0.06), Math.max(v, v + s * 0.06));
      box(red, c - 0.3, c + 0.3, F + 3.05, F + 3.1, Math.min(v, v + s * 0.5), Math.max(v, v + s * 0.5));
    }
  }
  blocky(-2.5, 2.5, F + 3.5, TOP, V0 - 0.4, V0, true);
  box(yellow, -2.6, 2.6, F + 3.4, F + 3.52, V0 - 0.42, V0 + 0.04);
  for (const e of [-2.55, 2.45]) box(yellow, e, e + 0.1, F, F + 3.5, V0 - 0.42, V0 + 0.04);
  blocky(-U, U, F - 0.3, TOP, V1, V1 + 0.3);
  box(blue, -U, U, F, F + 1.7, V1 - 0.06, V1);
  g.solid(-14, 14, -1.4, 9.05, V1, 41);
  box(white, -U - 0.3, U + 0.3, TOP, TOP + 0.15, V0 - 0.4, V1 + 0.3);
  for (let v = 10; v < V1; v += 5) {
    box(dark, -U, U, TOP - 0.45, TOP - 0.3, v - 0.09, v + 0.09, true);
    for (const u of [-9.5, -3.2, 3.2, 9.5]) box(lamp, u - 1.1, u + 1.1, TOP - 0.09, TOP - 0.02, v + 2.1, v + 2.9);
  }

  // ---------- things to fly through ----------
  // five hoops, each smaller than the last, up and down
  [[13, 1.9, 1.15, red], [17, 3, 1.05, orange], [21, 1.7, 0.95, yellow], [25, 3.6, 0.85, green], [29, 2.1, 0.72, violet]].forEach(([v, y, r, m], i) => {
    const u = LANES.hoops + [0, -0.8, 0.7, -0.5, 0][i];
    hoop(m, u, F + y, v, r);
    bar(dark, [u, F, v], [u, F + y - r, v], 0.045);
    foot(dark, u, v);
  });

  // bars: over, under, over, under, and one between two
  [[12.5, [1.3]], [16.5, [2]], [20.5, [2.1]], [24.5, [1.4]], [28.5, [1.1, 2.6]]].forEach(([v, ys], i) => {
    const [a, b] = [LANES.bars - 1.7, LANES.bars + 1.7];
    const high = Math.max(...ys);
    for (const u of [a, b]) {
      bar(dark, [u, F, v], [u, F + high + 0.15, v], 0.05);
      foot(dark, u, v);
    }
    for (const y of ys) for (let k = 0; k < 8; k++) bar(k % 2 ? white : red, [a + ((b - a) * k) / 8, F + y, v], [a + ((b - a) * (k + 1)) / 8, F + y, v], 0.06);
    // over: closed off below
    if (i === 0 || i === 2) {
      box(yellow, a + 0.05, b - 0.05, F + 0.25, F + ys[0] - 0.1, v - 0.02, v + 0.02, true);
    }
  });

  // slalom: poles to weave between
  for (let i = 0; i < 6; i++) {
    const [u, v] = [LANES.slalom + (i % 2 ? 0.5 : -0.5), 13 + i * 3.2];
    for (let k = 0; k < 6; k++) bar([orange, white][k % 2], [u, F + k * 0.6, v], [u, F + (k + 1) * 0.6, v], 0.07);
    foot(dark, u, v);
  }

  // flat hoops to dive through, on three legs each
  for (const [v, y, r, m] of [[16, 3.2, 1.2, green], [25, 4.6, 1, violet]]) {
    hoop(m, LANES.dive, F + y, v, r, true);
    for (const a of [0.5, 2.6, 4.7]) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      bar(dark, [LANES.dive + c * (r + 0.55), F, v + s * (r + 0.55)], [LANES.dive + c * r, F + y, v + s * r], 0.04);
    }
  }

  // two tunnels one behind the other: wide on the floor, narrow and raised
  const tunnel = (v0, v1, half, low, high, colors) => {
    const u = LANES.tunnels;
    const n = Math.round((v1 - v0) / 0.8);
    for (let i = 0; i < n; i++) {
      const [a, b] = [v0 + ((v1 - v0) * i) / n, v0 + ((v1 - v0) * (i + 1)) / n];
      const m = colors[i % colors.length];
      for (const e of [-1, 1]) box(m, u + e * (half + 0.05) - 0.05, u + e * (half + 0.05) + 0.05, F + low, F + high, a, b);
      box(m, u - half - 0.1, u + half + 0.1, F + high, F + high + 0.1, a, b);
      if (low) box(m, u - half - 0.1, u + half + 0.1, F + low - 0.1, F + low, a, b);
    }
    for (const e of [-1, 1]) g.solid(u + e * (half + 0.05) - 0.05, u + e * (half + 0.05) + 0.05, F + low, F + high, v0, v1);
    g.solid(u - half - 0.1, u + half + 0.1, F + high, F + high + 0.1, v0, v1);
    if (!low) return;
    g.solid(u - half - 0.1, u + half + 0.1, F + low - 0.1, F + low, v0, v1);
    for (const v of [v0 + 0.3, v1 - 0.3]) for (const e of [-1, 1]) bar(dark, [u + e * half, F, v], [u + e * half, F + low - 0.1, v], 0.06);
  };
  tunnel(12, 20, 1.1, 0, 2, [blue, white]);
  tunnel(23.5, 29.5, 0.75, 1.6, 2.9, [orange, dark]);

  // a wall with three windows, from easy to tight
  {
    const [v0, v1] = [32.6, 32.8];
    const panel = (u0, u1, y0, y1) => box(mat, u0, u1, F + y0, F + y1, v0, v1, true);
    const holes = [[-5.2, 2.2, 0.8, 2.6], [-1.2, 1.5, 1.7, 3], [2.4, 1.05, 2.6, 3.55]]; // left edge, width, lower and upper edge
    let from = -6.4;
    for (const [i, [u, w, lo, hi]] of holes.entries()) {
      panel(from, u, 0, 4.4);
      panel(u, u + w, 0, lo);
      panel(u, u + w, hi, 4.4);
      const m = [green, yellow, red][i];
      for (const [a, b, c, d] of [[u - 0.1, u + w + 0.1, lo - 0.1, lo], [u - 0.1, u + w + 0.1, hi, hi + 0.1], [u - 0.1, u, lo, hi], [u + w, u + w + 0.1, lo, hi]]) box(m, a, b, F + c, F + d, v0 - 0.03, v1 + 0.03);
      from = u + w;
    }
    panel(from, 5.2, 0, 4.4);
  }

  // blocks to land on, and a round target on the floor by the way in
  for (const [u, v, h, half, m] of [[-12, 35.8, 0.6, 1, green], [12, 35.8, 1.4, 0.8, yellow], [12.3, 9, 2.2, 0.6, red]]) {
    g.box(m, u - half, u + half, F, F + h, v - half, v + half, ONE);
    g.solid(u - half, u + half, F, F + h - 0.12, v - half, v + half);
    stand(u - half, u + half, v - half, v + half, F + h);
    box(white, u - half * 0.55, u + half * 0.55, F + h, F + h + 0.012, v - 0.06, v + 0.06);
    for (const e of [-1, 1]) box(white, u + e * half * 0.55 - 0.06, u + e * half * 0.55 + 0.06, F + h, F + h + 0.012, v - half * 0.6, v + half * 0.6);
  }
  const disc = (m, r, y) => {
    for (let i = 0; i < 24; i++) {
      const at = (k) => g.p(Math.cos((k / 24) * 6.2832) * r, F + y, 9.6 + Math.sin((k / 24) * 6.2832) * r);
      shell.tri(m, g.p(0, F + y, 9.6), at(i + 1), at(i), ONE);
    }
  };
  disc(red, 1, 0.012);
  disc(white, 0.68, 0.018);
  disc(red, 0.34, 0.024);
}
