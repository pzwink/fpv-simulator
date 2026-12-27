"""Roofs for neighborhood.py: from an outline and the laser points on it to a
few rectangles with a roof each, plus dormers and chimneys.

A part is [kind, u, v, a, b, eaves, ridge, off]: middle and half sizes along
the axes of the house, heights in metres above its base, off = where the ridge
of a gable lies (-1..1 across), or the share of a hipped roof cut off flat. Where parts overlap the higher one shows.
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
    if kind == HIP: return np.minimum(1, np.minimum(a - abs(u), b - abs(v)) / (min(a, b) * (1 - off)))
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
        run = (1 + abs(off)) * {ALONG: b, ACROSS: a, HIP: min(a, b) * (1 - off) / (1 + abs(off)), BARN: b, BARN2: a, 6: 2 * a, 7: 2 * b, 8: 2 * a, 9: 2 * b}[kind]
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
        s1 -= {HIP: .01, BARN: .05, BARN2: .05}.get(kind, (.03 if small else .08) if kind >= SHED else .02 * (off != 0) + .03 * abs(off)) + (.02 if kind == HIP and off else 0)
        if s1 > best[3]: best = (kind, e1, e1 + k1, s1, off)
    for kind in (ALONG, ACROSS):
        for off in (0, -.15, .15, -.3, .3, -.5, .5): attempt(kind, off, tries)
    for kind in [HIP] + ([] if small else [BARN, BARN2]) + [6, 7, 8, 9]: attempt(kind, 0, tries)
    if not small:
        for off in (.3, .5, .7): attempt(HIP, off, tries)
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

FRONT = [(1, 0), (0, 1), (-1, 0), (0, -1)]
def front(parts, foot):
    """the main part, and the side of it that looks at the street"""
    m = max(parts, key=lambda p: p[3] * p[4] * (p[5] + 1)); u, v = foot[0] - m[1], foot[1] - m[2]
    return m, (0 if u > 0 else 2) if abs(u) / m[3] > abs(v) / m[4] else (1 if v > 0 else 3)

def openness(under, face, d0, d1, w0, w1):
    """share of a strip where the laser came in under the roof and met the
    floor: about .05 in a room, .3 and more on a porch"""
    n = FRONT[face]; d = under[:, 0] * n[0] + under[:, 1] * n[1]; w = under[:, 1 - face % 2]
    return ((d > d0) & (d < d1) & (w > w0) & (w < w1)).sum() * .25 / max(.25, (d1 - d0) * (w1 - w0))

def porch(q, one, under, parts, foot, face=None):
    """marks each low part in front as open (1) or closed in (0); looks for a
    porch the outline knows nothing of. Returns (parts, face, what was done)"""
    m, seen = front(parts, foot); face = seen if face is None else face; n = FRONT[face]; ax = face % 2
    edge = m[1] * n[0] + m[2] * n[1] + m[3 + ax]; mid, half = m[2 - ax], m[4 - ax]; found = 0
    for p in parts:
        if p is m: continue
        c, t, b = p[1] * n[0] + p[2] * n[1], p[3 + ax], p[4 - ax]
        if p[6] < 5.4 and c + t > edge + .8 and c - t > edge - 3 and c + t - edge < 4.2 and b > .7:
            p[8] = int(openness(under, face, max(edge, c - t) + .4, c + t + .1, p[2 - ax] - b, p[2 - ax] + b) > .2); found = 1
    if found: return parts, face, 'known'
    d, w = q[:, 0] * n[0] + q[:, 1] * n[1] - edge, q[:, 1 - ax] - mid
    k = (d > -3.4) & (d < 3.6) & (abs(w) < half + .5) & (q[:, 2] > 2.1) & (q[:, 2] < 4.8)
    k[k] &= abs(height([p[:8] for p in parts], q[k, 0], q[k, 1]) - q[k, 2]) > .3
    if k.sum() > 25:
        D, V, H = d[k], w[k], q[k, 2]; i, j = ((D + 3.4) / .5).astype(int), ((V + half + .5) / .5).astype(int); M = np.zeros((16, j.max() + 3), bool)
        for a, b in set(zip(i.tolist(), j.tolist())):
            h = H[(i == a) & (j == b)]; M[a + 1, b + 1] = len(h) > 2 and np.percentile(h, 85) - np.percentile(h, 15) < .55  # a roof is thin, a tree is not
        lab, c = ndimage.label(ndimage.binary_closing(M, np.ones((3, 3)))); best = None
        for g in range(1, c + 1):
            own = lab[i + 1, j + 1] == g
            if own.sum() < 20: continue
            d0, d1 = np.percentile(D[own], [2, 98]); w0, w1 = np.percentile(V[own], [2, 98])
            if d1 < .7 or w1 - w0 < 1.7 or d1 - d0 < .9 or (lab == g).sum() * .25 < .6 * (d1 - d0) * (w1 - w0): continue
            if best is None or own.sum() > best[0]: best = own.sum(), d0, d1, w0, w1
        if best:
            _, d0, d1, w0, w1 = best; trial = [list(p) for p in parts]; cut = d0 < -.7 and w1 - w0 > 1.4 * half
            if cut:  # the outline took the porch for a part of the house
                t = trial[parts.index(m)]; t[3 + ax] += d0 / 2; t[1 + ax] += n[ax] * d0 / 2; s = (abs(q[:, 0] - t[1]) < t[3]) & (abs(q[:, 1] - t[2]) < t[4]) & (q[:, 2] > 1.8)
                if s.sum() < 30 or min(t[3], t[4]) < 1.5: return parts, face, None
                t[0], t[5], t[6], _, t[7] = fit(q[s] - [t[1], t[2], 0], t[3], t[4], np.random.default_rng(3))
            back = d0 if cut else -.3
            c = [0, 0]; c[ax] = n[ax] * (edge + (back + d1) / 2); c[1 - ax] = mid + (w0 + w1) / 2; ab = [0, 0]; ab[ax] = (d1 - back) / 2; ab[1 - ax] = (w1 - w0) / 2
            s = k & (d > max(d0, back)) & (d < d1) & (w > w0) & (w < w1)
            kind, lo, hi, share, off = fit(q[s] - [*c, 0], *ab, np.random.default_rng(4), .9)
            before, after = score(q[one], parts), None
            if share > .5 and hi < 5.4 and lo > 1.9:
                trial.append([kind, *c, *ab, lo, hi, off, int(openness(under, face, edge + max(0, back) + .4, edge + d1 + .1, c[1 - ax] - ab[1 - ax], c[1 - ax] + ab[1 - ax]) > .2)]); after = score(q[one], trial)
            if after and (not before or after[0] > before[0] - (.03 if not cut else 0)): return trial, face, 'cut' if cut else 'new'
    lip = rise(m[0], *[np.array([e * m[3 + z]]) for z, e in enumerate(n)], m[3], m[4], m[7])[0] * (m[6] - m[5]) + m[5]
    if lip < 3.9: m[8] = int(openness(under, face, edge - 2.2, edge - .9, mid - half, mid + half) > .25)  # under the big roof
    return parts, face, None

def polish(q, empty, parts, rnd, keep=[], size=0):
    """moves, resizes, cuts, adds and drops parts as long as more of the points
    come to lie on the roof. q: points inside the outline, empty: bare ground there, keep: porches that stay as they are"""
    most, limit = (4000, 45) if size > 330 else (900, 14)
    if len(q) > most: q = q[rnd.choice(len(q), most, False)]
    if len(empty) > most: empty = empty[rnd.choice(len(empty), most, False)]
    cells = max(40, len(empty) + len(q) / 9) if size < 330 else max(40, len(empty) + len(q))
    P = np.concatenate([q[:, :2], empty]); n = len(q); h = q[:, 2]
    one = lambda p: height([p], P[:, 0], P[:, 1])
    still = np.stack([one(p[:8]) for p in keep]).max(0) if keep else np.full(len(P), -1.)
    def worth(T):
        t = np.maximum(T.max(0), still); e = abs(h - t[:n]); return ((e < .12) * .2 + (e < .25) * .6 + (e < .8) * .2).mean() - .7 * (t[n:] > 0).sum() / cells - (.004 if size < 330 else .0012) * len(T)
    def fair(p):
        kind, _, _, a, b, lo, hi, off = p
        if min(a, b) < .5 or lo < 1.6 or hi < lo or abs(off) > .8 or kind == HIP and off < 0: return False
        run = {FLAT: 9, ALONG: b, ACROSS: a, HIP: min(a, b) * (1 - off), BARN: b, BARN2: a, 6: 2 * a, 7: 2 * b, 8: 2 * a, 9: 2 * b}[kind]
        return hi - lo < 2.2 * run
    parts = [list(p[:8]) for p in parts]; T = np.stack([one(p) for p in parts]); now = first = worth(T)
    def tune(rounds):
        nonlocal now
        for r in range(rounds):
            before, s = now, (.5, .25, .12)[min(r, 2)]
            for i, p in enumerate(parts):
                moves = [{1: s}, {2: s}, {3: s}, {4: s}, {1: s, 3: s}, {1: s, 3: -s}, {2: s, 4: s}, {2: s, 4: -s}, {5: s, 6: s}, {6: s}, {5: s}, {7: s / 3}]
                for move in moves[:9] if p[0] == FLAT else moves:
                    for sign in (1, -1):
                        while True:
                            t = list(parts[i])
                            for k, d in move.items(): t[k] += sign * d
                            if not fair(t): break
                            old = T[i].copy(); T[i] = one(t); w = worth(T)
                            if w > now + 1e-4: parts[i], now = t, w
                            else: T[i] = old; break
            if now - before < .002 and r > 1: break
    tune(3)
    for turn in range(4 if size < 330 else 12):
        best = None
        def offer(new):
            nonlocal best
            if not all(fair(p) for p in new): return
            U = np.stack([one(p) for p in new]); w = worth(U)
            if best is None or w > best[0]: best = w, new, U
        def around(r):
            """the roof that fits rectangle r"""
            x, z, a, b = (r[0] + r[1]) / 2, (r[2] + r[3]) / 2, (r[1] - r[0]) / 2, (r[3] - r[2]) / 2
            m = (abs(q[:, 0] - x) < a - .2) & (abs(q[:, 1] - z) < b - .2)
            if min(a, b) < .6 or m.sum() < 12: return None
            kind, lo, hi, s, off = fit(q[m] - [x, z, 0], a, b, rnd, tries=45); return [kind, x, z, a, b, lo, hi, off]
        e = h - np.maximum(T.max(0), still)[:n]; who = T.argmax(0)[:n]
        for i in range(len(parts)):
            if len(parts) > 1: offer(parts[:i] + parts[i + 1:])
        # the part that fits worst: another roof, or two
        i = int(np.argmax([((who == i) & (abs(e) > .25)).sum() for i in range(len(parts))])); p = parts[i]; rest = parts[:i] + parts[i + 1:]
        r = [p[1] - p[3], p[1] + p[3], p[2] - p[4], p[2] + p[4]]
        if (t := around(r)): offer(rest + [t])
        for ax in (0, 1):
            for c in (.25, .4, .5, .6, .75):
                if r[ax * 2 + 1] - r[ax * 2] < 3.5: continue
                A, B = list(r), list(r); A[ax * 2 + 1] = B[ax * 2] = r[ax * 2] + c * (r[ax * 2 + 1] - r[ax * 2]); one_, two = around(A), around(B)
                if one_ and two: offer(rest + [one_, two])
                for half in (one_, two):  # a crossing gable over the old roof
                    if half: offer(parts + [half])
        # where points stand above the roof: something on top
        o = e > .3
        if o.sum() > 12:
            i, j = ((q[o, 0] - q[:, 0].min()) / .7).astype(int), ((q[o, 1] - q[:, 1].min()) / .7).astype(int); M = np.zeros((i.max() + 2, j.max() + 2), int); np.add.at(M, (i, j), 1)
            lab, c = ndimage.label(M > 0); own = lab[i, j]
            for g in np.argsort(-np.bincount(own, minlength=c + 1)[1:])[:2] + 1:
                w = q[o][own == g]
                if len(w) > 10 and (t := around([*np.percentile(w[:, 0], [2, 98]) + [-.3, .3], *np.percentile(w[:, 1], [2, 98]) + [-.3, .3]])): offer(parts + [t])
        if best is None or best[0] < now + (.008 if size < 330 else .003) or len(best[1]) > limit: break
        now, parts, T = best; parts = [list(p) for p in parts]; tune(2)
        if now > .93: break
    return [[*p, 0.] for p in parts], now - first

def build(job):
    """job: (number, points u v h, single echo?, [(rectangle, fresh part)], ring, area,
    where the laser came in under the roofs, foot of the street)"""
    key, q, one, ws, ring, A, under, empty, foot = job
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
    if not parts: return key, [], [], guessed, None, None, None, None
    before = score(q[one], parts) if one.sum() > 8 else None
    more, stacks = extras(q, one, [p[:8] for p in parts], ring)
    for d in more:
        new = score(q[one], parts + [d])
        if new and before and new[0] > before[0]: parts.append(d); before = new
    parts = [[*p[:8], None] for p in parts]; face = did = None; home = foot and before and 45 < A < 330
    if home: parts, face, did = porch(q, one, under, parts, foot); before = score(q[one], parts)
    m = inside(q[:, :2], ring)
    if before and guessed < len(parts) and before[0] < .92 and m.sum() > 40:
        big = max(parts, key=lambda p: p[3] * p[4] * (p[5] + 1)); keep = [p for p in parts if p[8] is not None and p is not big]
        trial, gain = polish(q[m], empty, [p for p in parts if not any(p is k for k in keep)], np.random.default_rng(7), keep, A)
        trial = [[*p[:8], None] for p in trial] + keep; after = score(q[one], trial)
        if gain > .005 and after and after[0] > before[0] - .01:
            parts = trial
            if home: parts, face, again = porch(q, one, under, parts, foot, face if keep else None); did = did if keep else again
            before = score(q[one], parts)
    return key, parts, stacks, guessed, before, len(more), face, did

if __name__ == '__main__':  # jobs in, results out, spread over the processors
    import concurrent.futures, os, pickle, sys
    jobs = pickle.load(sys.stdin.buffer); jobs.sort(key=lambda j: -j[5])
    with concurrent.futures.ProcessPoolExecutor(max(1, os.cpu_count() - 3)) as ex:
        sys.stdout.buffer.write(pickle.dumps(sorted(ex.map(build, jobs, chunksize=1), key=lambda r: r[0])))
