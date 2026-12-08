"""Cut a generated sheet into sprites by finding each sprite wherever it is (no fixed grid).

python tools/cut-auto.py in.png outdir name:height [name:height ...]
Use it when the model did not keep to an exact grid and sprites spill over cell lines.
The background (flat, magenta or a smooth gradient) is flood-filled from the image border, the remaining blobs are
sprites, read in rows from top to bottom and left to right, matched to the names in order, then resampled so each is
<height> game pixels tall and palette-snapped like cut-props.py. Pass --show to just list the blobs it found,
and the name _ to skip a blob (a stray bit the model drew apart from its sprite).
"""
import os, sys
from collections import deque
import numpy as np
from PIL import Image
from scipy import ndimage

args = [a for a in sys.argv[1:] if not a.startswith('--')]
show = '--show' in sys.argv
src, outdir, *specs = args
img = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
H, W, _ = img.shape


def background(cell, tol=10, dark=34):
    """Flood fill from smooth, background-coloured border pixels through gently changing pixels (sharp outlines stop it)."""
    h, w, _ = cell.shape
    lum = cell @ np.array([299, 587, 114]) // 1000
    ring = np.concatenate([cell[0], cell[-1], cell[:, 0], cell[:, -1]])
    M = np.median(ring, axis=0)
    bg = np.zeros((h, w), bool)
    if M[0] > 200 and M[2] > 200 and M[1] < 60:  # magenta key
        bg |= np.abs(cell - M).max(-1) < 70
    pad = np.pad(cell, ((1, 1), (1, 1), (0, 0)), mode='edge')
    win = np.stack([pad[dy:dy + h, dx:dx + w] for dy in range(3) for dx in range(3)])
    smooth = (win.max(0) - win.min(0)).max(-1) <= 10
    q = deque()
    for y, x in [(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)]:
        if smooth[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.append((y, x))
    while q:
        y, x = q.popleft()
        c = cell[y, x]
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and np.abs(cell[ny, nx] - c).max() <= (tol if lum[ny, nx] > dark else tol // 2):
                bg[ny, nx] = True
                q.append((ny, nx))
    return bg


fg = ndimage.binary_fill_holes(~background(img))
ring = np.concatenate([img[0], img[-1], img[:, 0], img[:, -1]]); M = np.median(ring, axis=0)
if M[0] > 200 and M[2] > 200 and M[1] < 60:  # magenta seen through gaps is background too
    fg &= np.abs(img - M).max(-1) >= 70
fg = ndimage.binary_opening(fg, iterations=1)  # drop single-pixel specks of noise
lab, n = ndimage.label(fg)
sizes = ndimage.sum(fg, lab, range(1, n + 1))
boxes = ndimage.find_objects(lab)
big = sizes.max()
# keep real sprites; small bits close to a big blob (a feather, a fly-away hair) join it
keep = [i for i in range(n) if sizes[i] > big * 0.02]
blobs = []
for i in keep:
    sl = boxes[i]
    blobs.append({'ids': [i + 1], 'y0': sl[0].start, 'y1': sl[0].stop, 'x0': sl[1].start, 'x1': sl[1].stop})
for i in range(n):
    if i in keep or sizes[i] < 12:
        continue
    sl = boxes[i]; cy, cx = (sl[0].start + sl[0].stop) / 2, (sl[1].start + sl[1].stop) / 2
    near = min(blobs, key=lambda b: max(b['x0'] - cx, cx - b['x1'], 0) + max(b['y0'] - cy, cy - b['y1'], 0))
    gap = max(near['x0'] - cx, cx - near['x1'], 0) + max(near['y0'] - cy, cy - near['y1'], 0)
    if gap < 24:
        near['ids'].append(i + 1)
        near['y0'], near['y1'] = min(near['y0'], sl[0].start), max(near['y1'], sl[0].stop)
        near['x0'], near['x1'] = min(near['x0'], sl[1].start), max(near['x1'], sl[1].stop)
# reading order: rows by vertical centre (a new row starts when the centre jumps by more than a third of a sprite)
blobs.sort(key=lambda b: (b['y0'] + b['y1']) / 2)
rows, row = [], []
for b in blobs:
    if row and (b['y0'] + b['y1']) / 2 - np.mean([(r['y0'] + r['y1']) / 2 for r in row]) > np.mean([r['y1'] - r['y0'] for r in row]) * 0.55:
        rows.append(row); row = []
    row.append(b)
rows.append(row)
order = [b for r in rows for b in sorted(r, key=lambda b: b['x0'])]
if show or len(order) != len(specs):
    for k, b in enumerate(order):
        print(k, 'x', b['x0'], b['x1'], 'y', b['y0'], b['y1'])
    if not show:
        sys.exit(f'found {len(order)} sprites but got {len(specs)} names')
    sys.exit()

os.makedirs(outdir, exist_ok=True)
for spec, b in zip(specs, order):
    name, _, target = spec.partition(':')
    if name == '_':
        continue
    m = np.isin(lab[b['y0']:b['y1'], b['x0']:b['x1']], b['ids'])
    cell = img[b['y0']:b['y1'], b['x0']:b['x1']]
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    px = (y1 - y0) / int(target)
    oh, ow = int(target), max(1, round((x1 - x0) / px))
    out = np.zeros((oh, ow, 4), np.uint8)
    for j in range(oh):
        for i in range(ow):
            a0, a1 = int(y0 + j * px), max(int(y0 + j * px) + 1, int(y0 + (j + 1) * px))
            c0, c1 = int(x0 + i * px), max(int(x0 + i * px) + 1, int(x0 + (i + 1) * px))
            bm = m[a0:a1, c0:c1]
            if bm.mean() < 0.5:
                continue
            out[j, i, :3] = np.median(cell[a0:a1, c0:c1][bm], axis=0)
            out[j, i, 3] = 255
    q = Image.fromarray(out[..., :3]).quantize(colors=20, method=Image.Quantize.MEDIANCUT).convert('RGB')
    out[..., :3] = np.asarray(q)
    Image.fromarray(out).save(os.path.join(outdir, name + '.png'))
    print(name, ow, 'x', oh)
