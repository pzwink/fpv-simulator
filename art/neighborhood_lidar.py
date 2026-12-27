"""python neighborhood_lidar.py <tiles> <grid.npz> <lat> <lon>

Turns laser scan tiles (USGS 3D Elevation Program, public domain, *.laz) into
grids of half a metre: ground, height of whatever stands on it, and the points
themselves. lat, lon: where the launch pad lies; x runs east, z south.
Needs numpy, scipy, laspy, lazrs. Next step: neighborhood.py
"""
import glob, math, sys
import concurrent.futures as cf
import numpy as np
import laspy
from scipy import ndimage

src, out, LA, LO = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
X0, X1, Z0, Z1, C = -1000, 410, -355, 1055, .5  # the square looked at, metres from the pad
R = 6378137
MX, MY = R * math.radians(LO), R * math.log(math.tan(math.pi / 4 + math.radians(LA) / 2))
SX = 111320 * math.cos(math.radians(LA)) / (R * math.pi / 180)
SZ = SX * 111050 / 111320
W, D = int((X1 - X0) / C), int((Z1 - Z0) / C)

def read(f):
    l = laspy.read(f)
    x, z = (np.asarray(l.x) - MX) * SX, -(np.asarray(l.y) - MY) * SZ
    c = np.asarray(l.classification)
    m = (x > X0) & (x < X1) & (z > Z0) & (z < Z1) & (c != 7) & (c != 18)
    return np.stack([x, np.asarray(l.z), z], 1)[m].astype('f4'), c[m], np.asarray(l.number_of_returns)[m], np.asarray(l.return_number)[m]
with cf.ThreadPoolExecutor(6) as ex: L = list(ex.map(read, sorted(glob.glob(src + '/*.laz'))))
p, c, nr, rn = [np.concatenate([q[i] for q in L]) for i in range(4)]
cell = lambda q: ((q[:, 2] - Z0) / C).astype(int).clip(0, D - 1) * W + ((q[:, 0] - X0) / C).astype(int).clip(0, W - 1)

def fill(s, w):
    """means; gaps (under houses) from coarser and coarser grids"""
    if min(s.shape) < 8: return np.where(w > 0, s / np.maximum(w, 1e-9), s.sum() / w.sum())
    a, b = s.shape[0] + s.shape[0] % 2, s.shape[1] + s.shape[1] % 2
    S, V = np.zeros((a, b)), np.zeros((a, b))
    S[:s.shape[0], :s.shape[1]], V[:s.shape[0], :s.shape[1]] = s, w
    v, q = np.divide(S, V, out=np.zeros_like(S), where=V > 0), np.minimum(V, 1)
    half = lambda M: M[::2, ::2] + M[1::2, ::2] + M[::2, 1::2] + M[1::2, 1::2]
    u = fill(half(v * q), half(q))
    for ax, n in ((0, a), (1, b)):
        y = (np.arange(n) - .5) / 2
        i = np.floor(y).astype(int).clip(0, u.shape[ax] - 2)
        f = (y - i).clip(0, 1).reshape((-1, 1) if ax == 0 else (1, -1))
        u = np.take(u, i, ax) * (1 - f) + np.take(u, i + 1, ax) * f
    return np.where(V > 0, v, u)[:s.shape[0], :s.shape[1]]
g = p[(c == 2) | (c == 9) | (c == 20)]
k = cell(g)
def level(g, k): return fill(np.bincount(k, g[:, 1], W * D).reshape(D, W), np.bincount(k, minlength=W * D).reshape(D, W).astype(float))
ground = level(g, k)
# some low roofs are filed as ground: lumps of a house's size that stand out
# from the lie of the land around them
s = ground[2::4, 2::4]; lump = s - ndimage.median_filter(s, 13); lump = np.kron(ndimage.binary_dilation(lump > 1.1), np.ones((4, 4), bool))
lump = np.pad(lump, ((0, max(0, D - lump.shape[0])), (0, max(0, W - lump.shape[1]))))[:D, :W]
land = ndimage.median_filter(s, 13); land = ndimage.zoom(land, 4, order=1, mode='nearest', grid_mode=True)[:D, :W]
wrong = lump.ravel()[k] & (g[:, 1] > land.ravel()[k] + .7)
print('roofs filed as ground:', wrong.sum(), 'points')
ground = level(g[~wrong], k[~wrong])
k = cell(p)
up = p[:, 1] - ground.ravel()[k]
m = (up > -1) & (up < 110)
top = np.zeros(W * D, 'f4')
np.maximum.at(top, k[m], up[m])
m &= up > 1
hits = lambda q: np.bincount(k[q], minlength=W * D).reshape(D, W).astype('u2')
p[:, 1] = up  # from here on: height above the ground
np.savez(out, ground=ground.astype('f4'), top=top.reshape(D, W), all=hits(m), many=hits(m & (nr > 1)), low=hits(up < .5), under=hits((up > .12) & (up < 1.7)), p=p[m & (rn == nr)], one=(nr == 1)[m & (rn == nr)], box=(X0, X1, Z0, Z1, C), at=(LA, LO))
print(len(p), 'points,', round(len(p) / W / D / C / C, 1), 'per square metre; ground', ground.min(), 'to', ground.max())
