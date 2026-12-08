"""Cut a generated props grid into separate clean pixel sprites at game size.

python cut-props.py in.png outdir rows cols name:height [name:height ...]
Each cell's prop is cut from its background, resampled so it is <height> game pixels tall, and palette-snapped.
"""
import sys, os
from collections import deque
import numpy as np
from PIL import Image
from scipy import ndimage

src, outdir, rows, cols, *specs = sys.argv[1:]
rows, cols = int(rows), int(cols)
os.makedirs(outdir, exist_ok=True)
img = np.asarray(Image.open(src).convert("RGB")).astype(np.int32)
H, W, _ = img.shape
ch, cw = H // rows, W // cols


def cut_bg(cell, tol=10, dark=34):
    """Flood fill from background-coloured border pixels through smoothly changing, non-outline pixels.
    A magenta background is keyed out directly. Sprites that poke over the cell edge are not seeded."""
    h, w, _ = cell.shape
    lum = cell @ np.array([299, 587, 114]) // 1000
    ring = np.concatenate([cell[0], cell[-1], cell[:, 0], cell[:, -1]])
    M = np.median(ring, axis=0)
    bg = np.zeros((h, w), bool)
    if M[0] > 200 and M[2] > 200 and M[1] < 60:  # magenta key
        bg |= np.abs(cell - M).max(-1) < 70
    # seed only where the edge is smooth background, not textured sprite (hair, fur) poking over the edge
    pad = np.pad(cell, ((1, 1), (1, 1), (0, 0)), mode="edge")
    win = np.stack([pad[dy:dy + h, dx:dx + w] for dy in range(3) for dx in range(3)])
    smooth = (win.max(0) - win.min(0)).max(-1) <= 8
    q = deque()
    for y, x in [(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)]:
        if smooth[y, x] and np.abs(cell[y, x] - M).max() <= 40 and not bg[y, x]:
            bg[y, x] = True
            q.append((y, x))
    while q:
        y, x = q.popleft()
        c = cell[y, x]
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and np.abs(cell[ny, nx] - c).max() <= (tol if lum[ny, nx] > dark else tol // 2):
                bg[ny, nx] = True
                q.append((ny, nx))
    m = ndimage.binary_fill_holes(~bg)
    if M[0] > 200 and M[2] > 200 and M[1] < 60:  # magenta seen through gaps (wheel spokes, bench slats) is background too
        m &= np.abs(cell - M).max(-1) >= 70
    lab, n = ndimage.label(m)
    if n > 1:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        keep = [k + 1 for k, sz in enumerate(sizes) if sz > sizes.max() * 0.08]
        m = np.isin(lab, keep)
    return m


for k, spec in enumerate(specs):
    name, target = spec.split(":")
    r, c = divmod(k, cols)
    cell = img[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
    m = cut_bg(cell)
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    px = (y1 - y0) / int(target)
    oh, ow = int(target), max(1, round((x1 - x0) / px))
    out = np.zeros((oh, ow, 4), np.uint8)
    for j in range(oh):
        for i in range(ow):
            a0, a1 = int(y0 + j * px), max(int(y0 + j * px) + 1, int(y0 + (j + 1) * px))
            b0, b1 = int(x0 + i * px), max(int(x0 + i * px) + 1, int(x0 + (i + 1) * px))
            bm = m[a0:a1, b0:b1]
            if bm.mean() < 0.5:
                continue
            out[j, i, :3] = np.median(cell[a0:a1, b0:b1][bm], axis=0)
            out[j, i, 3] = 255
    q = Image.fromarray(out[..., :3]).quantize(colors=20, method=Image.Quantize.MEDIANCUT).convert("RGB")
    out[..., :3] = np.asarray(q)
    Image.fromarray(out).save(os.path.join(outdir, name + ".png"))
    print(name, ow, "x", oh)
