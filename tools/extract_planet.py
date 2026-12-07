"""Build the planet glyph atlas + cell map from the two Figma glyph layers.

Inputs (raw Figma image fills of nodes 61338:17464 / 61338:17465, 3840x1920):
  raw/planet-a.png  all glyphs   (layer opacity 0.2 in Figma)
  raw/planet-b.png  lit subset   (layer opacity 0.5 in Figma)
Outputs:
  assets/img/planet-atlas.png   one white glyph sprite per distinct symbol
  assets/data/planet.json       grid constants + [col,row,glyph,lit] per occupied cell
Usage: python3 tools/extract_planet.py  (run from the project root)
"""
import json, numpy as np
from PIL import Image

W, H = 1296, 648                      # planet slot in the Figma frame (at 312,270)
A = np.array(Image.open('raw/planet-a.png'))[:, :, 3].astype(np.float32) / 255
B = np.array(Image.open('raw/planet-b.png'))[:, :, 3].astype(np.float32) / 255
S = A.shape[1] / W                    # hi-res px per planet px (~2.963)
DX, DY = 9.18, 10.802                 # fitted glyph pitch (planet px)
X0, Y0 = 0.494, 4.559                 # fitted cell origin (planet px)
CW, CH = int(np.ceil(DX * S)) + 1, int(np.ceil(DY * S)) + 1

cells, crops = [], []
for r in range(int((H - Y0) / DY) + 1):
    for c in range(int((W - X0) / DX) + 1):
        x, y = int(round((X0 + c * DX) * S)), int(round((Y0 + r * DY) * S))
        a = A[y:y + CH, x:x + CW]
        if a.shape != (CH, CW) or a.sum() < 6:
            continue
        b = B[y:y + CH, x:x + CW]
        cells.append([c, r, 0, int(b.sum() > 0.5 * a.sum())])
        crops.append(a)

# cluster glyph shapes on a coarse signature
def sig(a):
    h, w = a.shape
    s = a[:h // 4 * 4, :w // 4 * 4].reshape(h // 4, 4, w // 4, 4).mean((1, 3))
    return s.ravel()
sigs = np.array([sig(a) for a in crops])
centers, members = [], []
for i, s in enumerate(sigs):
    d = [np.abs(s - cs).mean() for cs in centers]
    j = int(np.argmin(d)) if d else -1
    if j >= 0 and d[j] < 0.035:
        members[j].append(i)
        centers[j] = sigs[members[j]].mean(0)
    else:
        centers.append(s.copy()); members.append([i])
# drop tiny clusters into nearest big one
order = sorted(range(len(members)), key=lambda k: -len(members[k]))
big = [k for k in order if len(members[k]) >= 4]
remap = {}
for k in order:
    if k in big: remap[k] = big.index(k); continue
    d = [np.abs(centers[k] - centers[b]).mean() for b in big]
    remap[k] = int(np.argmin(d))
for k, mem in enumerate(members):
    for i in mem: cells[i][2] = remap[k]
groups = [[i for i in range(len(cells)) if cells[i][2] == g] for g in range(len(big))]

# atlas: medoid crop per glyph (sharpest real sample, not an average)
atlas = Image.new('L', (CW * len(groups), CH), 0)
for g, mem in enumerate(groups):
    m = np.mean([crops[i] for i in mem], 0)
    best = min(mem, key=lambda i: np.abs(crops[i] - m).sum())
    a = crops[best] / max(crops[best].max(), 1e-3)
    atlas.paste(Image.fromarray((a * 255).astype(np.uint8)), (g * CW, 0))
# size class per glyph: 1 = small variant (shading), 0 = regular
def ink_h(a):
    rows = np.where(a.max(1) > 0.35)[0]
    return rows.max() - rows.min() + 1 if len(rows) else 0
arr = np.array(atlas).astype(np.float32) / 255
hs = [ink_h(arr[:, g * CW:(g + 1) * CW]) for g in range(len(groups))]
ref = np.percentile([h for h in hs if h > 0], 75)
cls = [int(0 < h < 0.72 * ref and h > 6) for h in hs]
rgba = Image.merge('RGBA', [Image.new('L', atlas.size, 255)] * 3 + [atlas])
rgba.save('assets/img/planet-atlas.png', optimize=True)

meta = {'W': W, 'H': H, 'DX': DX, 'DY': DY, 'X0': X0, 'Y0': Y0, 'S': S,
           'CW': CW, 'CH': CH, 'glyphs': len(groups), 'cls': cls, 'cells': cells}
blob = json.dumps(meta, separators=(',', ':'))
open('assets/data/planet.json', 'w').write(blob)
open('assets/data/planet.js', 'w').write('window.ASTRA_PLANET=' + blob + ';\n')  # works from file://
print('cells', len(cells), 'lit', sum(c[3] for c in cells), 'glyphs', len(groups),
      'sizes', [len(g) for g in groups], 'cls', cls)
