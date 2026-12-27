"""python neighborhood_fronts.py <fronts.json> <assets>

Puts what was noted down about the fronts into neighborhood.json, after
neighborhood.py. fronts.json: {number of the building: [front, roof]}; front =
[wall below (1 siding, 2 brick, 3 stucco, 4 stone), its colour, wall above, its
colour, trim, shutters, front door (colours 0xrrggbb, -1 none), porch (0 none,
1 small roof, 2 full width, 3 part, 4 closed in), its posts (1 piers and short
columns, 2 pillars, 3 columns, 4 square, 5 stone, 6 iron), rail (0 open, 1
rails, 2 wall), ground floor, upper floor]; the openings from left to right: 0
blank, 1 a window, 2 a pair, 3 three, 4 a bay, 5 door, 6 garage. roof = what
stands towards the street: g gable, a barn gable, e, A, h eaves. Noted down by
eye from the county's public photographs; none of them is kept or included.
A porch that neither the map nor the laser scan knew about is added in front.
"""
import json, math, sys
notes, out = sys.argv[1:3]
f = out + '/neighborhood.json'; data = json.load(open(f)); B = data['buildings']
ALONG, ACROSS, BARN, BARN2 = 1, 2, 4, 5
streets = [[(v[i] / 10, v[i + 1] / 10) for i in range(0, len(v), 2)] for k, w, v in data['roads'] if k in ('main', 'road')]
def street(x, z, dx, dz):
    """how far it is to a street in this direction"""
    best = 99
    for p in streets:
        for a, b in zip(p, p[1:]):
            ex, ez = b[0] - a[0], b[1] - a[1]; q = dx * ez - dz * ex
            if abs(q) < 1e-6: continue
            t = ((a[0] - x) * ez - (a[1] - z) * ex) / q; s = ((a[0] - x) * dz - (a[1] - z) * dx) / q
            if t > 0 and 0 <= s <= 1: best = min(best, t)
    return best
FULL, PART, CLOSED, DOOR = 2, 3, 4, 5
def porch(b, front):
    """a porch across the front, or the part of it with the door; True if it was missing"""
    face = b[2]; w = b[5][0]; yaw = b[1] / 1e4; c, s = math.cos(yaw), math.sin(yaw)
    n = [(1, 0), (0, 1), (-1, 0), (0, -1)][face]
    def lie(q):
        x, z = q[1] - w[1], q[2] - w[2]; u, v = x * c + z * s, -x * s + z * c
        return u * n[0] + v * n[1], q[4 if face % 2 else 3], q[3 if face % 2 else 4], u if face % 2 else v
    _, deep, wide, _ = lie(w)
    # a low roof in front of everything else, in front of a part that was built on: that is the porch
    first = max((q for q in b[5] if lie(q)[2] >= 10), key=lambda q: lie(q)[0] + lie(q)[1], default=w)
    ahead, thick, half, _ = lie(first)
    if first is not w and front[7] != CLOSED and first[6] < 52 and 7 <= thick <= 25 and ahead + thick - deep >= 42 and 6 not in front[10] and (len(first) < 10 or not first[9]):
        for q in b[5]: del q[9:]
        first[8:] = [first[8] if len(first) > 8 else -1, 1]
        found.append(b)
        return False
    for q in b[5]:
        ahead, thick, _, _ = lie(q)
        if len(q) > 9: return False
        if q is not w and ahead + thick > deep + 10 and ahead - thick > deep - 30 and q[6] < 52 and ahead + thick - deep < 42: return False
    if w[5] < 37 and w[6] > 46 and deep > 40 and w[0] in (ALONG, ACROSS) and (w[0] == ALONG) == (face % 2 == 1): return False
    lo, hi, plane = -wide, wide, deep
    for q in b[5][1:]:  # beside a part of the house that stands out
        ahead, thick, half, along = lie(q)
        if q[5] < 19 or ahead + thick < deep + 8: continue
        l, r = max(lo, along - half), min(hi, along + half)
        if r - l < 5: continue
        if max(l - lo, hi - r) < 24: plane = max(plane, ahead + thick); continue
        if l - lo > hi - r: hi = l
        else: lo = r
    if front[7] == PART and hi - lo > wide * 1.3 and DOOR in front[10]:
        t = ((front[10].index(DOOR) + .5) / len(front[10]) - .5) * (1 if face in (1, 2) else -1) * 2 * wide
        half = max(14, wide * .52); m = max(lo + half, min(hi - half, t)); lo, hi = m - half, m + half
    m, half = (lo + hi) / 2, (hi - lo) / 2
    out = 21
    N = (n[0] * c - n[1] * s, n[0] * s + n[1] * c)
    if half < 10: return False
    if street(w[1] / 10, w[2] / 10, *N) < (plane + out) / 10 + 6: out = 14
    if street(w[1] / 10, w[2] / 10, *N) < (plane + out) / 10 + 5: return False
    def spot(m, d):
        u, v = (m, n[1] * d) if face % 2 else (n[0] * d, m)
        return w[1] + u * c - v * s, w[2] + u * s + v * c
    x, z = spot(m, plane + out / 2)
    def under(t):
        u, v = (t[1] - x) * c + (t[2] - z) * s, -(t[1] - x) * s + (t[2] - z) * c
        return abs(u if face % 2 else v) < half + 4 and abs(v if face % 2 else u) < out / 2 + 4
    there = [t for t in data['trees'] if under(t)]
    if any(t[3] > 75 for t in there): return False
    for t in there: data['trees'].remove(t)  # a bush, or the porch itself taken for one
    a, d = (half, out / 2) if face % 2 else (out / 2, half)
    eave = min(25, w[5] - 2)
    b[5].append([6 + (face + 2) % 4, round(x), round(z), round(a), round(d), eave, max(eave + 3, min(32, w[5] + 1)), 0, -1, 0 if front[7] == CLOSED else 1])
    return True
found = []
agree = turned = other = porches = 0
for b in B: del b[12:]
fronts = json.load(open(notes))
for i, (front, roof) in fronts.items():
    b = B[int(i)]; b.append(front); w = b[5][0]; yaw = b[1] / 1e4
    if b[0] != 'house' or roof not in ('g', 'a', 'e', 'A') or w[0] not in (ALONG, ACROSS, BARN, BARN2): continue
    def shows(face):
        """does the house, or a large wing of it, stand to this side as it did in the picture?"""
        for q in b[5]:
            if q[0] not in (ALONG, ACROSS, BARN, BARN2) or q[3] * q[4] < .3 * w[3] * w[4]: continue
            if ((q[0] in (ALONG, BARN)) == (face % 2 == 0)) == (roof in 'ga'): return True
        return False
    if shows(b[2]): agree += 1; continue
    # a corner house may look out on the other street
    n = [(math.cos(yaw), math.sin(yaw)), (-math.sin(yaw), math.cos(yaw)), (-math.cos(yaw), -math.sin(yaw)), (math.sin(yaw), -math.cos(yaw))]
    d, k = min((street(w[1] / 10, w[2] / 10, *n[q]), q) for q in ((b[2] + 1) % 4, (b[2] + 3) % 4))
    if d < 36 and shows(k): b[2] = k; turned += 1
    else: other += 1
# a low second building on a lot is the garage
sheds = 0
for i, (front, _) in fronts.items():
    b = B[int(i)]; w = b[5][0]
    if b[0] == 'house' and not front[10] and not front[11] and w[5] <= 36 and w[6] <= 62 and w[3] * w[4] * 4 < 10000 and b[11] < 2: b[0] = 'garage'; sheds += 1
# a barn roof that the fit took for a plain one: lower eaves, a steep and a flat part
barns = 0
for i, (front, roof) in fronts.items():
    b = B[int(i)]; w = b[5][0]
    if b[0] != 'house' or roof not in ('a', 'A') or any(q[0] in (BARN, BARN2) for q in b[5]): continue
    for q in b[5]:
        if q[0] not in (ALONG, ACROSS) or q[3] * q[4] < .5 * w[3] * w[4] or abs(q[7]) > 30 or q[6] - q[5] < 14: continue
        if ((q[0] == ALONG) == (b[2] % 2 == 0)) != (roof == 'a'): continue
        tall = (q[6] - q[5]) / .86
        q[0] = BARN if q[0] == ALONG else BARN2; q[5] = max(24, round(q[5] - .2 * tall)); q[7] = 0; barns += 1
for i, (front, _) in fronts.items():
    if (B[int(i)][0] == 'house' or B[int(i)][0] == 'big' and B[int(i)][5][0][0] and B[int(i)][5][0][3] * B[int(i)][5][0][4] < 8000) and front[7] in (FULL, PART, CLOSED) and front[10]: porches += porch(B[int(i)], front)
json.dump(data, open(f, 'w'), separators=(',', ':'))
print('fronts', sum(len(b) > 12 for b in B), 'roof agrees', agree, 'turned to the other street', turned, 'left as it was', other, 'porches added', porches, 'recognised', len(found), 'barn roofs', barns, 'garages', sheds)
