"""Roofs for neighborhood.py: from an outline and the laser points on it to a
few rectangles with a roof each, plus dormers and chimneys.

A part is [kind, u, v, a, b, eaves, ridge, off]: middle and half sizes along
the axes of the house, heights in metres above its base, off = where the ridge
of a gable lies (-1..1 across). Where parts overlap the higher one shows.
"""
import math
import numpy as np
from scipy import ndimage

FLAT, ALONG, ACROSS, HIP, BARN, BARN2, SHED = 0, 1, 2, 3, 4, 5, 6
NEAR = .2  # metres: a point this close lies on the roof
barn = lambda t: np.where(t < .32, t / .32 * .62, .62 + (t - .32) / .68 * .38)

def rise(kind, u, v, a, b, off=0):
    """0 at the lower eaves, 1 on the ridge; u, v from the middle"""
    if kind == FLAT: return np.ones_like(u)
    if kind == ALONG: return 1 - abs(v / b - off) / (1 + abs(off))
    if kind == ACROSS: return 1 - abs(u / a - off) / (1 + abs(off))
    if kind == HIP: return np.minimum(1, np.minimum(a - abs(u), b - abs(v)) / min(a, b))
    if kind == BARN: return barn(1 - abs(v) / b)
    if kind == BARN2: return barn(1 - abs(u) / a)
    return (1 + [u / a, v / b, -u / a, -v / b][kind - SHED]) / 2

def height(parts, u, v):
    """top of all parts at the points u, v; -1 where there is none"""
    h = np.full(u.shape, -1.)
    for kind, x, z, a, b, lo, hi, off in parts:
        m = (abs(u - x) <= a) & (abs(v - z) <= b)
        if m.any(): h[m] = np.maximum(h[m], lo + (hi - lo) * rise(kind, u[m] - x, v[m] - z, a, b, off))
    return h

def inside(P, q):
    odd = np.zeros(len(P), bool)
    for a, b in zip(q, q[1:] + q[:1]):
        if a[1] != b[1]: odd ^= ((a[1] > P[:, 1]) != (b[1] > P[:, 1])) & (P[:, 0] < (b[0] - a[0]) * (P[:, 1] - a[1]) / (b[1] - a[1]) + a[0])
    return odd

def fit(q, a, b, rnd, steep=1.7, tries=70):
    """(kind, eaves, ridge, share of the points on it less a fee, off)"""
    if len(q) > 420: q = q[rnd.choice(len(q), 420, False)]
    n, h, best = len(q), q[:, 2], None
    small = min(a, b) < 2
    for c in np.percentile(h, [15, 30, 45, 60, 75, 90]):
        k = abs(h - c) < NEAR
        if k.any(): c = h[k].mean()
        s = (abs(h - c) < NEAR).mean() + .05
        if best is None or s > best[3]: best = (FLAT, c, c, s, 0)
    def attempt(kind, off, tries):
        nonlocal best
        f = rise(kind, q[:, 0], q[:, 1], a, b, off)
        run = (1 + abs(off)) * {ALONG: b, ACROSS: a, HIP: min(a, b), BARN: b, BARN2: a, 6: 2 * a, 7: 2 * b, 8: 2 * a, 9: 2 * b}[kind]
        i, j = rnd.integers(0, n, (2, tries)); d = f[i] - f[j]; ok = abs(d) > .2; i, j, d = i[ok], j[ok], d[ok]
        if not len(i): return
        k = (h[i] - h[j]) / d; e = h[i] - k * f[i]
        ok = (k > .2) & (k / run > .06) & (k / run < (2.1 if kind in (BARN, BARN2) else steep if kind < SHED else .9)) & (e > 1.5); k, e = k[ok], e[ok]
        if not len(k): return
        err = abs(h[None] - e[:, None] - k[:, None] * f[None]); s = (err < NEAR).mean(1); m = s.argmax()
        on = err[m] < NEAR * 1.3
        (e1, k1), *_ = np.linalg.lstsq(np.stack([np.ones(on.sum()), f[on]], 1), h[on], rcond=None)
        s1 = (abs(h - e1 - k1 * f) < NEAR).mean()
        if s1 < s[m] or k1 < .15: e1, k1, s1 = e[m], k[m], s[m]
        s1 -= {HIP: .01, BARN: .05, BARN2: .05}.get(kind, (.03 if small else .08) if kind >= SHED else .02 * (off != 0) + .03 * abs(off))
        if s1 > best[3]: best = (kind, e1, e1 + k1, s1, off)
    for kind in (ALONG, ACROSS):
        for off in (0, -.15, .15, -.3, .3, -.5, .5): attempt(kind, off, tries)
    for kind in [HIP] + ([] if small else [BARN, BARN2]) + [6, 7, 8, 9]: attempt(kind, 0, tries)
    if best[0] in (ALONG, ACROSS):  # the ridge to a hand's breadth
        kind, off = best[0], best[4]
        for d in (-.1, -.05, .05, .1): attempt(kind, round(off + d, 2), tries)
    return best

def steps(q, r):
    """places where the roof jumps: (axis, position)"""
    out = []
    for ax in (0, 1):
        lo, hi = r[ax * 2], r[ax * 2 + 1]
        if hi - lo < 4: continue
        n = int((hi - lo) / .5); i = ((q[:, ax] - lo) / (hi - lo) * n).astype(int).clip(0, n - 1)
        m = np.array([np.median(q[i == k, 2]) if (i == k).sum() > 3 else np.nan for k in range(n)])
        d = np.array([abs(np.nanmedian(m[k:k + 2]) - np.nanmedian(m[max(0, k - 2):k])) if 3 <= k <= n - 3 and np.isfinite(m[k:k + 2]).any() and np.isfinite(m[max(0, k - 2):k]).any() else 0 for k in range(n)])
        for _ in range(2):
            k = int(d.argmax())
            if d[k] < .5: break
            out.append((ax, lo + k * (hi - lo) / n)); d[max(0, k - 3):k + 4] = 0
    return out

def solve(q, r, f, rnd, deep):
    """parts for rectangle r (f: the share of it not covered yet); cut in two
    where the roof is stepped"""
    m = (q[:, 0] > f[0] + .3) & (q[:, 0] < f[1] - .3) & (q[:, 1] > f[2] + .3) & (q[:, 1] < f[3] - .3)
    x, z, a, b = (r[0] + r[1]) / 2, (r[2] + r[3]) / 2, (r[1] - r[0]) / 2, (r[3] - r[2]) / 2
    n = int(m.sum())
    if n < 10: return [], n, 0.
    p = q[m]; kind, lo, hi, s, off = fit(p - [x, z, 0], a, b, rnd)
    whole = [[kind, x, z, a, b, lo, hi, off, s]], n, s * n
    if deep == 0 or s > .86 or n < 60 or min(f[1] - f[0], f[3] - f[2]) < 2.5: return whole
    best = whole
    for ax, at in steps(p, f):
        A, B, ra, rb = list(f), list(f), list(r), list(r)
        A[ax * 2 + 1] = B[ax * 2] = ra[ax * 2 + 1] = rb[ax * 2] = at
        if min(A[ax * 2 + 1] - A[ax * 2], B[ax * 2 + 1] - B[ax * 2]) < 1.2: continue
        one, two = solve(q, ra, A, rnd, deep - 1), solve(q, rb, B, rnd, deep - 1)
        if not one[0] or not two[0]: continue
        got = one[2] + two[2] - .05 * n
        if got > best[2] + .02 * n: best = one[0] + two[0], n, got
    return best

def extras(q, one, parts, ring):
    """what stands above the parts: (dormers and cross gables, chimneys)"""
    h = height(parts, q[:, 0], q[:, 1]); over = q[:, 2] - h
    m = one & (h > 0) & (over > .4) & (over < 5) & inside(q[:, :2], ring)
    if m.sum() < 5: return [], []
    p, o = q[m], over[m]; S = .3; u0, v0 = p[:, 0].min(), p[:, 1].min()
    i, j = ((p[:, 0] - u0) / S).astype(int), ((p[:, 1] - v0) / S).astype(int)
    M = np.zeros((i.max() + 3, j.max() + 3), int); np.add.at(M, (i + 1, j + 1), 1)
    lab, n = ndimage.label(ndimage.binary_closing(M > 0, np.ones((3, 3))) | (M > 0), np.ones((3, 3)))
    own = lab[i + 1, j + 1]; dormers, stacks = [], []
    for k in range(1, n + 1):
        w = own == k; c = w.sum()
        if c < 5: continue
        a, b = np.percentile(p[w, 0], [3, 97]), np.percentile(p[w, 1], [3, 97]); du, dv = a[1] - a[0] + .2, b[1] - b[0] + .2
        cells = (lab == k).sum() * S * S; t = np.percentile(p[w, 2], 85); up = np.median(o[w])
        if max(du, dv) < 2.1 and du * dv < 2.4 and up > .5 and t - np.percentile(p[w, 2], 30) < .9:
            stacks.append([float(a.mean()), float(b.mean()), float(np.clip(du, .5, 1.6)), float(np.clip(dv, .5, 1.6)), float(t), int(c)])
        elif min(du, dv) > 1.1 and cells > .55 * du * dv and du * dv > 2.2:
            near = one & (abs(q[:, 0] - a.mean()) < du / 2 - .15) & (abs(q[:, 1] - b.mean()) < dv / 2 - .15)
            if near.sum() < 12: continue
            kind, lo, hi, s, off = fit(q[near] - [a.mean(), b.mean(), 0], du / 2, dv / 2, np.random.default_rng(1), 2.2)
            if s > .5: dormers.append([kind, a.mean(), b.mean(), du / 2, dv / 2, lo, hi, off, s])
    return dormers, sorted(stacks, key=lambda s: -s[5])[:3]

def score(q, parts):
    """share of the points that lie on the modelled roof, and the middle error"""
    h = height([p[:8] for p in parts], q[:, 0], q[:, 1]); m = h > 0
    if m.sum() < 8: return None
    e = abs(q[m, 2] - h[m]); return float((e < .25).mean()), float(np.median(e)), int(m.sum())

def build(job):
    """job: (number, points u v h, single echo?, [(rectangle, fresh part)], ring, area)"""
    key, q, one, ws, ring, A = job
    rnd = np.random.default_rng(key + 5); parts, guessed = [], 0
    for r, f in ws:
        got, n, s = solve(q, r, f, rnd, 4 if A > 330 else 2 if A > 85 else 1)
        if n < 10:
            if parts and n < 3 and A > 30: continue  # an open yard inside the outline
            got = [[None, (r[0] + r[1]) / 2, (r[2] + r[3]) / 2, (r[1] - r[0]) / 2, (r[3] - r[2]) / 2, 0, 0, 0, 0.]]
        for p in got:
            kind, x, z, a, b, lo, hi, off, s = p
            if kind is None or s < .28 or lo < 1.5:
                m = (abs(q[:, 0] - x) < a - .3) & (abs(q[:, 1] - z) < b - .3)
                if m.sum() > 25 and np.percentile(q[m, 2], 60) > 1.9: p = [FLAT, x, z, a, b, float(np.percentile(q[m, 2], 60)), float(np.percentile(q[m, 2], 60)), 0, .28]  # its height is known all the same
                elif parts and m.sum() > 25: continue
                else:
                    guessed += 1; lo = 2.5 if A < 60 or parts else 5.2
                    p = [ALONG if a > b else ACROSS, x, z, a, b, lo, lo + min(a, b) * .6, 0, 0.]
            elif min(a, b) < 1.1 and kind != FLAT and kind < SHED: p = [FLAT, x, z, a, b, (lo + hi) / 2, (lo + hi) / 2, 0, s]
            parts.append(p)
    if not parts: return key, [], [], guessed, None, None
    before = score(q[one], parts) if one.sum() > 8 else None
    more, stacks = extras(q, one, [p[:8] for p in parts], ring)
    for d in more:
        new = score(q[one], parts + [d])
        if new and before and new[0] > before[0]: parts.append(d); before = new
    return key, [[*p[:8]] for p in parts], stacks, guessed, before, len(more)

if __name__ == '__main__':  # jobs in, results out, spread over the processors
    import concurrent.futures, os, pickle, sys
    jobs = pickle.load(sys.stdin.buffer)
    with concurrent.futures.ProcessPoolExecutor(max(1, os.cpu_count() - 3)) as ex:
        sys.stdout.buffer.write(pickle.dumps(list(ex.map(build, jobs, chunksize=8))))
