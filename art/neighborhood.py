"""python neighborhood.py <osm.json> <grid.npz> <extra.npz> <assets>

A residential neighbourhood in Ohio. Streets, drives, pavements and most
building outlines from OpenStreetMap (ODbL, (c) OpenStreetMap contributors);
the lie of the land, roof shapes, chimneys, trees, parked cars and overhead
lines worked out from laser scans (USGS 3D Elevation Program, public domain;
neighborhood_lidar.py, neighborhood_roofs.py); wall materials and newer
outlines from the county's public records, roof colours averaged from the
state's public aerial pictures (neighborhood_records.py).
osm.json: Overpass "out geom" of a generous box around the place. Names,
addresses and map ids are left out on purpose. Writes neighborhood.json, whole
decimetres, x east, z south, origin = launch pad.
"""
import collections, json, math, os, pickle, re, subprocess, sys
import numpy as np
from scipy import ndimage
from neighborhood_roofs import ALONG, ACROSS, BARN, FLAT, HIP, SHED

src, grid, extra, out = sys.argv[1:5]
E = json.load(open(src, encoding='utf8'))['elements']
g = np.load(grid); more = np.load(extra)
rgb, records = more['rgb'].astype('f4'), json.loads(str(more['records']))
LA, LO = g['at']
X0, X1, Z0, Z1, C = g['box']
ground, top, g_many = g['ground'], g['top'], g['many']
D, W = top.shape
KX = 111320 * math.cos(math.radians(LA))
OFF = [0, 0]  # the map lies a little beside the scan (another datum); measured below
pt = lambda p: ((p['lon'] - LO) * KX + OFF[0], -(p['lat'] - LA) * 111050 + OFF[1])
MID, HALF = (-292, 349), 680  # the square that is built (js/place.js: BOUNDS, FIELD)
near = lambda p, m=0: max(abs(p[0] - MID[0]), abs(p[1] - MID[1])) < HALF + m
rnd = np.random.default_rng(5)
dm = lambda p: [round(float(v) * 10) for a in p for v in a]
def at(M, x, z): return float(M[int(np.clip((z - Z0) / C, 0, D - 1)), int(np.clip((x - X0) / C, 0, W - 1))])
BASE = at(ground, 0, 0)

# stands and floodlights round the pad, built by hand in js/neighborhood.js
STANDS = [(-62, -42, -25, 19), (38, 49, -30, 21)]
MASTS = [(-42, -35), (-50, 31.6), (43.8, -32.5), (39.8, 34)]
def area(p): return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2
def tidy(p, tol=.12, ring=True):
    q = [p[0]]
    for a in p[1:]:
        if math.dist(a, q[-1]) > .2: q.append(a)
    if ring and len(q) > 1 and math.dist(q[0], q[-1]) < .2: q.pop()
    go = True
    while go and len(q) > (4 if ring else 2):
        go = False
        for i in range(0 if ring else 1, len(q) - (0 if ring else 1)):
            a, b, c = q[i - 1], q[i], q[(i + 1) % len(q)]
            L = math.dist(a, c)
            if L and abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < tol:
                del q[i]; go = True; break
    return q
def inside(P, q):
    """which of the points P (n, 2) lie in ring q"""
    odd = np.zeros(len(P), bool)
    for i in range(len(q)):
        a, b = q[i - 1], q[i]
        if a[1] == b[1]: continue
        odd ^= ((a[1] > P[:, 1]) != (b[1] > P[:, 1])) & (P[:, 0] < (b[0] - a[0]) * (P[:, 1] - a[1]) / (b[1] - a[1]) + a[0])
    return odd
def along(a, b, X, Z):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = np.clip(((X - a[0]) * dx + (Z - a[1]) * dz) / (dx * dx + dz * dz or 1), 0, 1)
    return np.hypot(X - a[0] - t * dx, Z - a[1] - t * dz)
def rings(e):
    if e['type'] == 'way': return [[pt(q) for q in e['geometry']]]
    left = [[pt(p) for p in m['geometry'] if p] for m in e['members'] if m.get('geometry') and m['role'] in ('outer', '')]
    done = []
    while left:
        a = left.pop()
        while math.dist(a[0], a[-1]) > .05:
            for i, b in enumerate(left):
                if math.dist(a[-1], b[0]) < .05: a += b[1:]
                elif math.dist(a[-1], b[-1]) < .05: a += b[-2::-1]
                else: continue
                del left[i]; break
            else: break
        if len(a) > 3: done.append(a)
    return done
closed = lambda p: len(p) > 3 and math.dist(p[0], p[-1]) < .05

# ---------- lay the map over the scan ----------
gx, gz = X0 + (np.arange(W) + .5) * C, Z0 + (np.arange(D) + .5) * C
def window(x0, x1, z0, z1):
    return slice(int(np.clip((z0 - Z0) / C, 0, D)), int(np.clip((z1 - Z0) / C + 1, 0, D))), slice(int(np.clip((x0 - X0) / C, 0, W)), int(np.clip((x1 - X0) / C + 1, 0, W)))
def mask(p, m=0):
    xs, zs = [a[0] for a in p], [a[1] for a in p]
    s = window(min(xs) - m, max(xs) + m, min(zs) - m, max(zs) + m); X, Z = np.meshgrid(gx[s[1]], gz[s[0]])
    return s, inside(np.stack([X.ravel(), Z.ravel()], 1), p).reshape(X.shape)
roofs = ((top > 2.2) & (g['many'] == 0) & (g['all'] > 0)).astype('f4')  # solid things, one echo only
plan = np.zeros_like(top)
for e in E:
    if e['type'] == 'way' and e.get('tags', {}).get('building'):
        p = [pt(q) for q in e['geometry']]
        if near(p[0]): s, hit = mask(p); plan[s] = np.maximum(plan[s], hit)
def shift(plan):
    """how far a set of outlines lies off the scan"""
    Q = np.fft.irfft2(np.fft.rfft2(roofs - roofs.mean()) * np.conj(np.fft.rfft2(plan - plan.mean())), plan.shape)
    j, i = np.unravel_index(np.argmax(np.where(np.add.outer(np.minimum(np.arange(D), D - np.arange(D)), np.minimum(np.arange(W), W - np.arange(W))) < 14, Q, -1e9)), Q.shape)
    return [(i if i < W / 2 else i - W) * C, (j if j < D / 2 else j - D) * C]
OFF[:] = shift(plan)
print('map moved by', OFF, 'metres')
def settle(p):
    """the last metre: each house onto its own roof"""
    s, hit = mask(p, 2); best = (-1e9, 0, 0)
    for a in range(-3, 4):
        for b in range(-3, 4):
            h = np.roll(hit, (b, a), (0, 1)); v = (roofs[s] * h).sum() / h.sum() - .5 * (roofs[s] * ~h).sum() / h.sum() - .012 * math.hypot(a, b) if h.any() else -1
            if v > best[0]: best = (v, a * C, b * C)
    return [(x + best[1], z + best[2]) for x, z in p], best[0]

# ---------- streets, drives, pavements ----------
roads, streets, drives, walks, rails = [], [], [], [], []
def feet(v):
    n = [float(q) for q in re.findall(r'[\d.]+', str(v))]; return (n[0] + (n[1] / 12 if len(n) > 1 else 0)) * .3048
for e in E:
    t = e.get('tags', {})
    if e['type'] != 'way': continue
    p = [pt(q) for q in e['geometry']]
    if not any(near(q, 60) for q in p): continue
    if t.get('railway'): rails.append(dm(tidy(p, .1, False))); continue
    k = t.get('highway')
    if not k or t.get('area') == 'yes' or t.get('tunnel'): continue
    p = tidy(p, .1, False)
    if k in ('footway', 'path', 'pedestrian', 'steps', 'cycleway'):
        walks.append(p); roads.append(['walk', 15 if k != 'cycleway' else 30, dm(p)])
    elif k == 'service':
        s = t.get('service')
        w = 3.1 if s == 'driveway' else 4 if s == 'alley' else 5.5 if s == 'parking_aisle' else 4.6
        (drives if s != 'parking_aisle' else []).append((p, s)); roads.append(['drive' if s == 'driveway' else 'lane', round(w * 10), dm(p)])
    elif k in ('residential', 'tertiary', 'secondary', 'primary', 'unclassified', 'tertiary_link', 'primary_link', 'secondary_link'):
        w = max(5.5, feet(t['width'])) if 'width' in t else {'residential': 8, 'tertiary': 11, 'secondary': 13, 'primary': 14}.get(k, 7)
        streets.append((p, w, t.get('sidewalk', ''), t.get('name')))
        roads.append(['main' if k in ('tertiary', 'primary', 'secondary') and w > 10 else 'road', round(w * 10), dm(p)])
def nearest(q, lines):
    """distance, foot point and index of the closest polyline"""
    best = (1e9, None, -1)
    for i, l in enumerate(lines):
        for a, b in zip(l, l[1:]):
            dx, dz = b[0] - a[0], b[1] - a[1]
            u = max(0, min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz or 1)))
            f = (a[0] + u * dx, a[1] + u * dz); d = math.dist(q, f)
            if d < best[0]: best = (d, f, i)
    return best
# pavements the map mentions only as a property of the street
for p, w, side, _ in streets:
    for s, word in ((-1, 'left'), (1, 'right')):
        if side not in ('both', word): continue
        for a, b in zip(p, p[1:]):
            L = math.dist(a, b)
            if L < 12: continue
            n = (-(b[1] - a[1]) / L * s, (b[0] - a[0]) / L * s); o = w / 2 + 2.6
            q = [(a[0] + n[0] * o + (b[0] - a[0]) / L * 6, a[1] + n[1] * o + (b[1] - a[1]) / L * 6), (b[0] + n[0] * o - (b[0] - a[0]) / L * 6, b[1] + n[1] * o - (b[1] - a[1]) / L * 6)]
            m = ((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2)
            if near(m, 60) and nearest(m, walks)[0] > 4: roads.append(['walk', 15, dm(q)])

# ---------- buildings: outline -> wings -> the roof that fits the scan best ----------
P, one = g['p'], g['one']
P[:, 1] += ground[((P[:, 2] - Z0) / C).astype(int).clip(0, D - 1), ((P[:, 0] - X0) / C).astype(int).clip(0, W - 1)]  # a roof is level even where the ground is not
order = np.lexsort((P[:, 0], np.floor(P[:, 2] / 4))); P, one = P[order], one[order]
row = np.floor(P[:, 2] / 4)
def points(x0, x1, z0, z1):
    got = []
    for r in range(math.floor(z0 / 4), math.floor(z1 / 4) + 1):
        i, j = np.searchsorted(row, np.array([r, r + 1], row.dtype)); i, j = i + np.searchsorted(P[i:j, 0], np.array([x0, x1], P.dtype))
        got.append(np.arange(i, j))
    i = np.concatenate(got); i = i[(P[i, 2] > z0) & (P[i, 2] < z1)]
    return P[i], one[i]
def wings(p):
    """a ring as overlapping rectangles in its own axes, the largest first"""
    es = [(math.dist(a, b), math.atan2(b[1] - a[1], b[0] - a[0]) % (math.pi / 2)) for a, b in zip(p, p[1:] + p[:1])]
    s = sum(l * math.sin(4 * a) for l, a in es), sum(l * math.cos(4 * a) for l, a in es)
    yaw = math.atan2(*s) / 4
    co, si = math.cos(yaw), math.sin(yaw)
    q = [(x * co + z * si, -x * si + z * co) for x, z in p]
    def cuts(v):
        r = []
        for x in sorted(v):
            if r and x - r[-1][-1] < .7: r[-1].append(x)
            else: r.append([x])
        return [sum(k) / len(k) if 0 < i < len(r) - 1 else (k[0] if i == 0 else k[-1]) for i, k in enumerate(r)]
    U, V = cuts([a[0] for a in q]), cuts([a[1] for a in q])
    if len(U) < 2 or len(V) < 2: return yaw, []
    cu, cv = np.array([(a + b) / 2 for a, b in zip(U, U[1:])]), np.array([(a + b) / 2 for a, b in zip(V, V[1:])])
    X, Y = np.meshgrid(cu, cv); full = inside(np.stack([X.ravel(), Y.ravel()], 1), q).reshape(X.shape)
    A = np.outer(np.diff(V), np.diff(U)); todo = full.copy(); got = []
    boxes = [(j0, j1, i0, i1) for j0 in range(len(cv)) for j1 in range(j0 + 1, len(cv) + 1) for i0 in range(len(cu)) for i1 in range(i0 + 1, len(cu) + 1) if full[j0:j1, i0:i1].all()] if full.size < 700 else []
    while todo.any() and boxes and len(got) < 9:
        # new ground counts, overlap breaks ties
        s = [(A[a:b, c:d] * todo[a:b, c:d]).sum() + .02 * A[a:b, c:d].sum() for a, b, c, d in boxes]
        m = int(np.argmax(s)); a, b, c, d = boxes[m]; new = todo[a:b, c:d]
        if (A[a:b, c:d] * new).sum() < 1.6: break
        jj, ii = np.where(new)
        fresh = [U[c + ii.min()], U[c + ii.max() + 1], V[a + jj.min()], V[a + jj.max() + 1]]
        r = [U[c], U[d], V[a], V[b]]
        w = min(fresh[1] - fresh[0], fresh[3] - fresh[2]) / 2 + .8  # reach into the main house no further than its own roof does
        r = [max(r[0], fresh[0] - w), min(r[1], fresh[1] + w), max(r[2], fresh[2] - w), min(r[3], fresh[3] + w)] if got else r
        got.append((r, fresh)); todo[a:b, c:d] = False
    return yaw, got
B, solid, ridge = [], [], np.zeros_like(top)
tally = collections.Counter()
named = [s[0] for s in streets]
# two sets of outlines: for each building the one that fits the scan better;
# what the scan does not show and the newer records do not know is gone
here = lambda q: ((q[1] - LO) * KX, -(q[0] - LA) * 111050)
county = [([here(q) for q in r], h) for r, h in records['outlines']]
plan2 = np.zeros_like(top)
for r, h in county:
    if near(r[0]): s, hit = mask(r); plan2[s] = np.maximum(plan2[s], hit)
off = shift(plan2); print('records moved by', off, 'metres')
middle = lambda p: (sum(a[0] for a in p) / len(p), sum(a[1] for a in p) / len(p))
second = []
for r, h in county:
    p = tidy([(x + off[0], z + off[1]) for x, z in r])
    if near(middle(p)) and abs(area(p)) >= 9: q, fits = settle(p); second.append([q, fits, h, True])
claim = np.full(top.shape, -1, 'i4')
for i, (p, *_) in enumerate(second): s, hit = mask(p); claim[s][hit] = i
shapes = []
for e in E:
    t = e.get('tags', {})
    if not t.get('building') or e['type'] == 'node' or t['building'] == 'construction': continue
    for r in rings(e):
        if not closed(r): continue
        p = tidy(r)
        if not near(middle(p)) or abs(area(p)) < 5: continue
        p, fits = settle(p); s, hit = mask(p); own = claim[s][hit]
        if not len(own): continue
        k = np.bincount(own[own >= 0]).argmax() if (own >= 0).any() else -1
        both = (own == k).sum() if k >= 0 else 0
        if both < .3 * len(own):
            if ((top[s] > 2) & hit).sum() < .35 * len(own): tally['gone'] += 1; continue
            shapes.append((p, t['building'], None)); tally['only on the map'] += 1; continue
        q, better, h, free = second[k]; size = abs(area(q)); mine = abs(area(p))
        if free and better > fits + .06 and mine < 1.6 * size and size < 1.6 * mine: p = q; tally['newer outline'] += 1
        second[k][3] = False; shapes.append((p, t['building'], h))
taken = np.zeros(top.shape, bool)
for p, *_ in shapes: s, hit = mask(p); taken[s] |= hit
for p, fits, h, free in second:
    s, hit = mask(p)
    if free and hit.any() and taken[s][hit].mean() < .2: shapes.append((p, 'yes', h)); taken[s] |= hit; tally['only in the records'] += 1
jobs, sites = [], []
for p, use, known in shapes:
    c, A = middle(p), abs(area(p)); yaw, ws = wings(p)
    if any(a < c[0] < b and e < c[1] < f for a, b, e, f in STANDS): continue
    if not ws: tally['no wings'] += 1; continue
    co, si = math.cos(yaw), math.sin(yaw); xs, zs = [a[0] for a in p], [a[1] for a in p]
    ys = [at(ground, *a) for a in p]; base = sum(ys) / len(ys)
    q, o = points(min(xs), max(xs), min(zs), max(zs)); turn = lambda x, z: (x * co + z * si, -x * si + z * co)
    jobs.append((len(jobs), np.stack([*turn(q[:, 0], q[:, 2]), q[:, 1] - base], 1), o, ws, [turn(*a) for a in p], A)); sites.append((p, use, known, c, A, yaw, ys))
done = pickle.loads(subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'neighborhood_roofs.py')], input=pickle.dumps(jobs), stdout=subprocess.PIPE, check=True).stdout)
lots_ = [([here(q) for q in r], w, n) for r, w, n in records['lots']]
marks, places, yards = [], [], []
if True:
    for (key, parts_, stacks, guessed, mark, extra_), (p, use, known, c, A, yaw, ys) in zip(done, sites):
        if not parts_: tally['no roof'] += 1; continue
        co, si = math.cos(yaw), math.sin(yaw); base_ = sum(ys) / len(ys); parts = []
        tally['guessed'] += guessed; tally['dormers'] += extra_ or 0
        if mark: marks.append((*mark, A))
        for kind, cu, cv, a, b, lo, hi, off in parts_:
            x, zz = cu * co - cv * si, cu * si + cv * co
            if mark is None and known and len(parts_) == 1: hi = max(3., known); lo = hi if A > 200 else hi * .7; kind = FLAT if A > 200 else kind  # built since the scan
            parts.append([kind, *dm([(x, zz), (a, b), (lo, hi)]), round(off * 100)]); tally[kind] += 1
            s_ = window(x - a - b, x + a + b, zz - a - b, zz + a + b); X, Z = np.meshgrid(gx[s_[1]] - x, gz[s_[0]] - zz)
            hit = (abs(X * co + Z * si) < a + .8) & (abs(-X * si + Z * co) < b + .8); ridge[s_] = np.maximum(ridge[s_], hit * hi)
        main = max(parts, key=lambda q: q[3] * q[4] * (q[5] + 10)); parts.remove(main); parts.insert(0, main)
        hs = main[5] / 10; k = use
        kind = 'big' if A > 330 or k in ('apartments', 'school', 'civic', 'church', 'residential') else 'shed' if A < 13 else 'garage' if A < 85 and hs < 3.6 else 'house'
        way = drives if kind in ('garage', 'shed') else []
        d, foot, i = nearest(c, [w[0] for w in way]) if way else (99, None, -1)
        if d > 22: d, foot, i = nearest(c, named)
        fu, fv = (foot[0] - c[0]) * co + (foot[1] - c[1]) * si, -(foot[0] - c[0]) * si + (foot[1] - c[1]) * co
        face = (0 if fu > 0 else 2) if abs(fu) / main[3] > abs(fv) / main[4] else (1 if fv > 0 else 3)
        if kind == 'house':
            # a porch the outline leaves out: a low roof in front of the street wall
            m, n = main, [(1, 0), (0, 1), (-1, 0), (0, -1)][face]
            half, deep = (m[4], m[3]) if face % 2 == 0 else (m[3], m[4]); half, deep = half / 10, deep / 10
            grid_ = np.array([[(lambda u, v: (float(at(top, u * co - v * si + m[1] / 10, u * si + v * co + m[2] / 10)), at(g_many, u * co - v * si + m[1] / 10, u * si + v * co + m[2] / 10)))(*((n[0] * (deep + e), w) if face % 2 == 0 else (w, n[1] * (deep + e)))) for e in (.7, 1.2, 1.7, 2.2)] for w in np.arange(-half + .25, half, .5)])
            roofed = ((grid_[..., 0] > 2.1) & (grid_[..., 0] < 4.9) & (grid_[..., 1] < 2)).sum(1) >= 3
            run = max((list(r) for r in np.split(np.arange(len(roofed)), np.where(np.diff(roofed.astype(int)))[0] + 1) if roofed[r[0]]), key=len, default=[])
            if len(run) >= 4:
                hs = grid_[run][..., 0]; hi, lo = float(np.median(hs[:, 0])), float(np.median(hs[:, 3])); lo = min(max(lo, 2.3), 3.4); hi = max(lo, min(hi, lo + 1.2))
                w0, w1 = -half + run[0] * .5, -half + run[-1] * .5 + .5; e = deep + 1.0
                u, v = (n[0] * e, (w0 + w1) / 2) if face % 2 == 0 else ((w0 + w1) / 2, n[1] * e); ab = (1.5, (w1 - w0) / 2) if face % 2 == 0 else ((w1 - w0) / 2, 1.5)
                parts.append([SHED + (face + 2) % 4, *dm([(m[1] / 10 + u * co - v * si, m[2] / 10 + u * si + v * co), ab, (lo, hi)]), 0]); tally['porch found'] += 1
        # the colour of the roof: its lit half, where no tree hangs over it
        def shade(see):
            if len(see) < 12: return -1
            light = see.sum(1); see = np.median(see[light > np.percentile(light, 45)], 0); return int(see[0]) << 16 | int(see[1]) << 8 | int(see[2])
        s_, hit = mask(p); hit = hit & (roofs[s_] > 0) & ndimage.binary_erosion(hit); tone = shade(rgb[s_][hit])
        if kind == 'big':  # pale felt here, dark slates there
            for q in parts:
                (x, zz), a, b = (q[1] / 10, q[2] / 10), q[3] / 10, q[4] / 10
                X, Z = np.meshgrid(gx[s_[1]] - x, gz[s_[0]] - zz); q.append(shade(rgb[s_][hit & (abs(X * co + Z * si) < a - .4) & (abs(-X * si + Z * co) < b - .4)]))
        stacks = [dm([(u * co - v * si, u * si + v * co), (a, b), (y, 0)])[:5] for u, v, a, b, y, n in stacks if kind == 'big' or y > main[6] / 10 - 1.2] if kind in ('house', 'big') else []
        tally['chimneys'] += len(stacks)
        B.append([kind, round(yaw * 1e4), face, round((base_ - BASE) * 10), round((min(ys) - BASE) * 10), parts, tone, 0, stacks, len(B)]); places.append((c, A)); s_, hit = mask(p, 1); yards.append((s_, ndimage.binary_dilation(hit)))
        solid.append(p); tally[kind] += 1
        # a path from the front door, a drive to a garage the map gives none
        if kind == 'house' and near(c, -20) and d < 45:
            n = [(co, si), (-si, co), (-co, -si), (si, -co)][face]; l = (main[3] if face % 2 == 0 else main[4]) / 10
            a = (main[1] / 10 + n[0] * l, main[2] / 10 + n[1] * l); w = streets[i][1] / 2
            u = max(0, (foot[0] - a[0]) * n[0] + (foot[1] - a[1]) * n[1] - w - .5)
            if 2 < u < 40: roads.append(['walk', 11, dm([a, (a[0] + n[0] * u, a[1] + n[1] * u)])])
        if kind == 'garage' and near(c, -20) and 5 < nearest(c, named + [w[0] for w in drives])[0] < 17:
            d, foot, i = nearest(c, named + [w[0] for w in drives]); roads.append(['drive', 28, dm([c, foot])])
# what the walls are made of: the house is the largest building on its lot
for r, wall, storeys in lots_:
    if not near(r[0], 30): continue
    x0, x1, z0, z1 = min(a[0] for a in r), max(a[0] for a in r), min(a[1] for a in r), max(a[1] for a in r)
    on = [i for i, (c, A) in enumerate(places) if x0 < c[0] < x1 and z0 < c[1] < z1 and inside(np.array([c]), r)[0]]
    if on: B[max(on, key=lambda i: places[i][1])][7] = wall; tally['wall known'] += 1
# houses that share a wall share their paint
mine = np.full(top.shape, -1, 'i4')
for i, (s_, hit) in enumerate(yards):
    if B[i][0] != 'house': continue
    n = mine[s_][hit]; n = n[n >= 0]
    if len(n) > 12:
        j = int(np.bincount(n).argmax()); B[i][9] = B[j][9]; B[i][7] = B[i][7] or B[j][7]; tally['attached'] += 1
    mine[s_][hit] = i
m = np.array(marks); w = np.minimum(m[:, 3], 1e9)
print('buildings', len(B), dict(tally)); print('points within 25 cm of the model: middle building', round(float(np.median(m[:, 0])), 2), 'by area', round(float((m[:, 0] * w).sum() / w.sum()), 2), 'worst tenth', round(float(np.percentile(m[:, 0], 10)), 2), 'middle error', round(float(np.median(m[:, 1])), 3), 'm', flush=True)

# ---------- open ground ----------
lots, pools, courts = [], [], []
for e in E:
    t = e.get('tags', {})
    if e['type'] == 'node' or t.get('building'): continue
    to = lots if t.get('amenity') == 'parking' and t.get('parking') != 'underground' else pools if t.get('leisure') == 'swimming_pool' else courts if t.get('leisure') == 'pitch' and t.get('sport') in ('tennis', 'basketball') else None
    if to is None: continue
    for r in rings(e):
        if closed(r) and near(r[0]): to.append(dm(tidy(r)))

# ---------- parked cars: things of a car's size on hard ground ----------
hard = np.zeros_like(top, bool); lane = np.zeros_like(top, bool)
asp = lambda v: [(v[i] / 10, v[i + 1] / 10) for i in range(0, len(v), 2)]
for k, w, v in roads:
    if k == 'walk': continue
    p = asp(v)
    for a, b in zip(p, p[1:]):
        s = window(min(a[0], b[0]) - 9, max(a[0], b[0]) + 9, min(a[1], b[1]) - 9, max(a[1], b[1]) + 9); X, Z = np.meshgrid(gx[s[1]], gz[s[0]])
        d = along(a, b, X, Z); hard[s] |= d < w / 20 + .6
        if k in ('main', 'road'): lane[s] |= d < w / 20 + .3
for v in lots:
    p = asp(v); xs, zs = [a[0] for a in p], [a[1] for a in p]; s = window(min(xs), max(xs), min(zs), max(zs)); X, Z = np.meshgrid(gx[s[1]], gz[s[0]])
    hard[s] |= inside(np.stack([X.ravel(), Z.ravel()], 1), p).reshape(X.shape)
low = (top > .9) & (top < 2.6) & hard & (ridge == 0)
seen, cars = np.zeros_like(low), []
for j, i in zip(*np.where(low)):
    if seen[j, i]: continue
    todo, blob = [(j, i)], []; seen[j, i] = True
    while todo:
        a, b = todo.pop(); blob.append((a, b))
        for y, x in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
            if 0 <= y < D and 0 <= x < W and low[y, x] and not seen[y, x]: seen[y, x] = True; todo.append((y, x))
    if not 16 <= len(blob) <= 64: continue
    q = np.array(blob, float); m = q.mean(0); w, v = np.linalg.eigh(np.cov((q - m).T)); l = np.sqrt(np.maximum(w, 0) * 12) * C
    if not (3 < l[1] < 6.4 and 1.2 < l[0] < 2.7): continue
    x, z = X0 + (m[1] + .5) * C, Z0 + (m[0] + .5) * C
    if near((x, z), -5) and math.hypot(x, z) > 16: cars.append([round(x * 10), round(z * 10), round(math.degrees(math.atan2(-v[0, 1], v[1, 1]))), round(at(top, x, z) * 10)])
print('cars', len(cars), flush=True)

# ---------- overhead lines: thin things five to fourteen metres up, in long straight rows ----------
def spread(M, n):
    """sum over a square of 2n + 1 cells"""
    S = np.pad(M.astype('f4'), ((n + 1, n), (n + 1, n))).cumsum(0).cumsum(1); k = 2 * n + 1
    return S[k:, k:] - S[:-k, k:] - S[k:, :-k] + S[:-k, :-k]
over = (top > 5) & (top < 14) & (ridge == 0)
thin = over & (spread(top > 3, 3) < 24)
J, I = np.where(thin); X, Z, Y = X0 + (I + .5) * C, Z0 + (J + .5) * C, top[J, I]
free, lines = np.ones(len(X), bool), []
angles = np.radians([a + b for a in (0, 90) for b in np.arange(-20, 20.1, .4)])
for _ in range(60):
    best = (0,)
    for a in angles:
        o = -X[free] * math.sin(a) + Z[free] * math.cos(a); n = np.bincount(((o + 1500) / .8).astype(int)); m = n.argmax()
        if n[m] > best[0]: best = (n[m], a, (m + .5) * .8 - 1500)
    if best[0] < 45: break
    _, a, o = best; co, si = math.cos(a), math.sin(a)
    on = np.where(free & (abs(-X * si + Z * co - o) < .8))[0]; u = X[on] * co + Z[on] * si; s = np.argsort(u); on, u = on[s], u[s]
    free[on] = False
    for run in np.split(np.arange(len(u)), np.where(np.diff(u) > 16)[0] + 1):
        L = u[run[-1]] - u[run[0]]
        if L < 45 or len(np.unique(np.floor(u[run]))) / L < .3: continue
        lines.append((u[run[0]], u[run[-1]], a, o, float(np.median(Y[on[run]]))))
wires = []
for u0, u1, a, o, y in sorted(lines, key=lambda l: l[0] - l[1]):
    co, si = math.cos(a), math.sin(a); p = [(u * co - o * si, u * si + o * co) for u in (u0, u1)]; m = ((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2)
    if any(along(q, r, *m) < 3 and abs(math.sin(b - a)) < .1 for q, r, b, _ in wires): continue
    if near(p[0], -8) and near(p[1], -8): wires.append((*p, a, y))
print('overhead lines', len(wires), 'metres', round(sum(math.dist(a, b) for a, b, *_ in wires)), flush=True)
wires = [dm([a, b]) + [round(max(7, min(12, y)) * 10)] for a, b, _, y in wires]

# ---------- trees: one for every crown ----------
crown = np.where((ridge > 0) & (top < ridge + 1.5) | (top > 42) | over & (spread(top > 3, 3) < 16), 0, top)
S = np.max([np.roll(crown, (a, b), (0, 1)) for a in (-1, 0, 1) for b in (-1, 0, 1)], 0)
for n in (1, 1): S = spread(S, n) / 9
leafy = S > 2.6
idx = np.arange(D * W).reshape(D, W); up, best = idx.copy(), S.copy()
for a in range(-2, 3):
    for b in range(-2, 3):
        N = np.roll(S, (a, b), (0, 1)); m = N > best; up[m] = np.roll(idx, (a, b), (0, 1))[m]; best = np.maximum(best, N)
up = up.ravel()
for _ in range(14): up = up[up]
pk = np.unique(up[leafy.ravel()]); h = S.ravel()[pk]; o = np.argsort(-h); pk, h = pk[o], h[o]
px, pz = X0 + (pk % W + .5) * C, Z0 + (pk // W + .5) * C
boss = np.arange(len(pk)); kept = []
bins = collections.defaultdict(list)
for i in range(len(pk)):
    r = 1.9 + .23 * h[i]; near_ = [j for a in range(-1, 2) for b in range(-1, 2) for j in bins[int(px[i] // 8) + a, int(pz[i] // 8) + b]]
    d = [(math.hypot(px[i] - px[j], pz[i] - pz[j]), j) for j in near_]
    if d and min(d)[0] < r: boss[i] = min(d)[1]
    else: bins[int(px[i] // 8), int(pz[i] // 8)].append(i)
owner = np.full(D * W, -1); owner[pk] = boss; own = np.where(leafy.ravel(), owner[up], -1); cells = np.where(own >= 0)[0]; own = own[cells]
n = np.bincount(own, minlength=len(pk)); mx = np.bincount(own, X0 + (cells % W + .5) * C, len(pk)) / np.maximum(n, 1); mz = np.bincount(own, Z0 + (cells // W + .5) * C, len(pk)) / np.maximum(n, 1)
low_, all_ = np.bincount(own, g['low'].ravel()[cells], len(pk)), np.bincount(own, g['all'].ravel()[cells], len(pk))
leafy_ = np.bincount(own, g_many.ravel()[cells] > 0, len(pk)) / np.maximum(n, 1)  # twigs send back several echoes, a roof only one
trees = []
for i in np.where((n * C * C > 6) & (leafy_ > .6))[0]:
    x, z, r = float(mx[i]), float(mz[i]), math.sqrt(n[i] * C * C / math.pi); tall = float(at(crown, px[i], pz[i]) or h[i])
    if any(math.dist((x, z), q) < 6 for q in MASTS) or any(a < x < b and e < z < f for a, b, e, f in STANDS) or max(abs(x) - 43, abs(z) - 60) < 0 or math.hypot(x, max(0, abs(z) - 48)) < 42: continue
    if not near((x, z), -1) or tall < 3 or at(lane, x, z): 
        if not at(lane, x, z) or not near((x, z), -1): continue
        # a crown may lean over the street, a trunk may not stand in it
        d, f, i_ = nearest((x, z), named); w = streets[i_][1] / 2 + 1.3; d = d or .01; x, z = f[0] + (x - f[0]) / d * w, f[1] + (z - f[1]) / d * w
    if at(ridge, x, z): 
        q = [(x + a, z + b) for s in (2, 4, 6) for a in (-s, 0, s) for b in (-s, 0, s) if not at(ridge, x + a, z + b)]
        if not q: continue
        x, z = q[0]
    dark = low_[i] / max(1, low_[i] + all_[i])  # evergreens let hardly any light through in winter
    trees.append([1 if dark < .1 and r < .3 * tall and tall > 5 else 0, round(x * 10), round(z * 10), round(tall * 10), round(min(r, 9) * 10)])
print('trees', len(trees), 'evergreen', sum(t[0] for t in trees), 'height', np.percentile([t[3] / 10 for t in trees], [10, 50, 90]), 'reach', np.percentile([t[4] / 10 for t in trees], [10, 50, 90]))

# ---------- ground heights every four metres ----------
CELL = 4; side = 2 * HALF // CELL + 1; f = int(CELL / C); s = ground
for _ in range(2): s = spread(np.pad(s, 7, 'edge'), 7)[7:-7, 7:-7] / 225  # walls and beds would make the pavements wavy
j, i = [np.clip((((np.arange(side) - (side - 1) / 2) * CELL + m - o) / C).astype(int), 3, q - 4) for m, o, q in ((MID[1], Z0, D), (MID[0], X0, W))]
H = s[np.ix_(j, i)] - BASE
U, V = np.meshgrid(*[(np.arange(side) - (side - 1) / 2) * CELL + m for m in MID]); H *= np.clip(np.hypot(np.maximum(abs(U * .998 + V * .062) - 41, 0), np.maximum(abs(-U * .062 + V * .998) - 88, 0)) / 12, 0, 1)  # field and track are level
data = {'note': '(c) OpenStreetMap contributors, ODbL 1.0; elevation: USGS 3DEP', 'mid': MID, 'side': side, 'cell': CELL, 'high': [round(float(v) * 100) for v in H.ravel()],
        'roads': roads, 'lots': lots, 'pools': pools, 'courts': courts, 'rails': rails, 'buildings': B, 'cars': cars, 'wires': wires, 'trees': trees}
json.dump(data, open(out + '/neighborhood.json', 'w'), separators=(',', ':'))
print('ground', H.min(), H.max(), 'at the pad', H[(side - 1) // 2 - round(MID[1] / 4), (side - 1) // 2 - round(MID[0] / 4)], 'roads', len(roads), 'lots', len(lots), 'bytes', len(json.dumps(data, separators=(',', ':'))))
