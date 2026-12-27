// Which place the simulator builds, and the lie of the land there. One place
// is built per page load; choosing another one reloads the page.
const read = () => {
  try {
    const asked = new URLSearchParams(location.search).get('place');
    return asked || JSON.parse(localStorage.getItem('neoSimSettings') || '{}').place;
  } catch {
    return null; // tests outside a browser
  }
};
export const PLACES = [
  { id: 'field', name: 'Training field', sub: 'Valley' },
  { id: 'f1', name: 'F1 circuit', sub: 'Interlagos 1:1' },
  { id: 'ntu', name: 'NTU campus', sub: 'Real map 1:1' },
  { id: 'ohio', name: 'Ohio Neighborhood', sub: 'Real map 1:1' },
];
export const PLACE = PLACES.find((p) => p.id === read())?.id ?? 'field';
export const F1 = PLACE === 'f1';
export const NTU = PLACE === 'ntu';
export const OHIO = PLACE === 'ohio';
export const WIDE = F1 || NTU || OHIO; // more than a kilometre across
// circle the pilot has to stay in, and the square covered by the baked map
export const BOUNDS = F1 ? { x: 137, z: -218, r: 600 } : NTU ? { x: 34, z: 13, r: 690 } : OHIO ? { x: -292, z: 349, r: 678 } : { x: 0, z: 0, r: 250 };
// how far out a spot is: in the neighbourhood the boundary is a rounded square,
// so that the corners of the map can be flown as well
export const away = OHIO
  ? (x, z) => (Math.abs(x - BOUNDS.x) ** 16 + Math.abs(z - BOUNDS.z) ** 16) ** 0.0625
  : (x, z) => Math.hypot(x - BOUNDS.x, z - BOUNDS.z);
// the boundary in this direction
export const rim = (a) => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const d = BOUNDS.r / away(BOUNDS.x + c, BOUNDS.z + s);
  return [BOUNDS.x + c * d, BOUNDS.z + s * d];
};
export const FIELD = F1 ? 1240 : NTU ? 1560 : OHIO ? 1360 : 520;
// which way the drone looks on the pad (0 = north, + = left): on the campus
// west, down Royal Palm Boulevard; in the neighbourhood down the football field
export const START_YAW = NTU ? Math.PI / 2 : OHIO ? 3.08 : 0;

// the campus map (art/campus.py)
export const campus = {};
// the neighbourhood map (art/neighborhood.py), with its ground heights
export const hood = {};
export function adoptHood(data) {
  Object.assign(hood, data);
  land.mid = data.mid;
  land.fine = { side: data.side, cell: data.cell, h: Float32Array.from(data.high, (q) => q / 100) };
}

// Real terrain (art/circuit.py), Int16: a coarse and a fine grid of heights in
// metres above the launch pad, plus the centre line of the circuit.
export const land = { high: null };
export function adoptLand(buf) {
  const v = new Int16Array(buf);
  const [n, side, cell, x, z, wide, wideCell] = v;
  let o = 8;
  const [lx, lz, lr, ly] = v.slice(o, (o += 4));
  const line = v.slice(o, (o += n * 2));
  const rise = v.slice(o, (o += n));
  const fine = Float32Array.from(v.slice(o, (o += side * side)), (q) => q / 100);
  const far = Float32Array.from(v.slice(o, o + wide * wide), (q) => q / 10);
  Object.assign(land, {
    mid: [x, z],
    fine: { side, cell, h: fine },
    far: { side: wide, cell: wideCell, h: far },
    lake: { x: lx / 10, z: lz / 10, r: lr / 10, y: ly / 10 },
    track: Array.from({ length: n }, (_, i) => [line[i * 2] / 20, rise[i] / 100, line[i * 2 + 1] / 20]),
  });
}
function sample({ side, cell, h }, x, z) {
  const u = (x - land.mid[0]) / cell + (side - 1) / 2;
  const v = (z - land.mid[1]) / cell + (side - 1) / 2;
  const i = Math.floor(u);
  const j = Math.floor(v);
  if (i < 0 || j < 0 || i >= side - 1 || j >= side - 1) return null;
  const a = u - i;
  const b = v - j;
  const k = j * side + i;
  return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + side] * (1 - a) + h[k + side + 1] * a) * b;
}
// height of the ground at a place
const onto = (v, mid) => Math.max(mid - FIELD / 2 + 0.01, Math.min(mid + FIELD / 2 - 0.01, v)); // the edge heights go on outside
export const groundAt = F1
  ? (x, z) => (land.fine ? (sample(land.fine, x, z) ?? sample(land.far, x, z) ?? 0) : 0)
  : OHIO
    ? (x, z) => (land.fine ? sample(land.fine, onto(x, BOUNDS.x), onto(z, BOUNDS.z)) : 0)
    : () => 0;
// a hole in the lawn of the neighbourhood; what lies below it is in js/cavern.js,
// which also says how deep the floor is there
export const HOLE = { x: -19.5, z: 327, r: 6 };
export const deep = { at: null };
// floors inside buildings, in axes of their own: {x, z, c, s, u0, u1, v0, v1, y}
export const floors = [];
// where a drone can stand: a floor if there is one, else the ground
// of a raised floor only the upper side counts: h is the height of the drone
export const standAt = (x, z, h = -Infinity) => {
  const below = deep.at?.(x, z, h) ?? null;
  if (below !== null) return below;
  let y = groundAt(x, z);
  for (const f of floors) {
    if (f.raised && h < f.y - 0.05) continue;
    const [dx, dz] = [x - f.x, z - f.z];
    const [u, v] = [dx * f.c + dz * f.s, -dx * f.s + dz * f.c];
    if (u > f.u0 && u < f.u1 && v > f.v0 && v < f.v1) y = Math.max(y, f.y);
  }
  return y;
};
