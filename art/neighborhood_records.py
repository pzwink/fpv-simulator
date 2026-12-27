"""python neighborhood_records.py <records.json> <grid.npz> <image server> <extra.npz>

Public records for neighborhood.py: building outlines, what the walls of each
house are made of, how old it is, and the colour of the ground and roofs from above.
records.json: {"outlines": [[ring, height or null]], "lots": [[ring, wall,
storeys, age, homes]]} with rings of [lat, lon]; wall 1 wood or vinyl, 2 brick, 3 stucco,
4 stone, 11-15 one to five sixths of brick, 0 unknown; age 1 before 1940, 2 before
1980, 3 later, 0 unknown; homes 1 one family, 2 two, 3 three, 4 a block of
flats, 5 owned flats and rows. image server: an ArcGIS
ImageServer with aerial pictures free for public use. The pictures are only
averaged roof by roof; none ends up in the simulator.
Needs numpy, pillow. Next step: neighborhood.py
"""
import concurrent.futures as cf, io, json, math, sys, urllib.parse, urllib.request
import numpy as np
from PIL import Image

src, grid, server, out = sys.argv[1:5]
g = np.load(grid); LA, LO = g['at']; X0, X1, Z0, Z1, C = g['box']
N, PX = 5, int((X1 - X0) / C) // 5
R = 6378137  # Web Mercator, where a square of ground is a square of pixels
east = lambda x: R * math.radians(LO + x / (111320 * math.cos(math.radians(LA))))
north = lambda z: R * math.log(math.tan(math.pi / 4 + math.radians(LA - z / 111050) / 2))
def tile(k):
    j, i = divmod(k, N); w = PX * C; x, z = X0 + i * w, Z0 + j * w
    q = dict(bbox=f'{east(x)},{north(z + w)},{east(x + w)},{north(z)}', bboxSR=3857, imageSR=3857, size=f'{PX},{PX}', format='png', f='image')
    return np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(server + '/exportImage?' + urllib.parse.urlencode(q), timeout=90).read())).convert('RGB'))
with cf.ThreadPoolExecutor(4) as ex: T = list(ex.map(tile, range(N * N)))
rgb = np.concatenate([np.concatenate(T[j * N:j * N + N], 1) for j in range(N)])
np.savez_compressed(out, rgb=rgb, records=np.array(json.dumps(json.load(open(src)))))
print('picture', rgb.shape)
