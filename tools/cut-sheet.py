"""Cut a generated 4x4 pixel-art sprite sheet into a clean native-resolution sheet.

python cut-sheet.py in.png out.png [--colors 24] [--px auto|5.3 | --height 46] [--preview big.png] [--mirror right]
- removes the (gradient) background by flood-filling from each cell's border
- finds the art-pixel size and resamples every frame onto a true pixel grid
- reduces to a shared palette, adds nothing else
Output: 4 rows x 4 cols, every cell the same size, frames bottom-centred (the game divides the image by 4).
"""
import sys
from collections import deque
import numpy as np
from PIL import Image
from scipy import ndimage

args = sys.argv[1:]
src, dst = args[0], args[1]
opt = {args[i][2:]: args[i + 1] for i in range(2, len(args) - 1, 2)}
NCOL = int(opt.get("colors", 24))

img = np.asarray(Image.open(src).convert("RGB")).astype(np.int32)
H, W, _ = img.shape
ch, cw = H // 4, W // 4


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
    lab, n = ndimage.label(m)
    if n > 1:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        keep = [k + 1 for k, sz in enumerate(sizes) if sz > sizes.max() * 0.08]
        m = np.isin(lab, keep)
    return m


def pixel_size(mask, cell):
    """Largest block size whose nearest-resample still matches the image closely."""
    ys, xs = np.where(mask)
    crop = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(float)
    errs = {}
    for p10 in range(30, 90):
        p = p10 / 10
        best = 1e9
        for off in (0, p / 3, 2 * p / 3):
            iy = np.clip(((np.arange(crop.shape[0]) - off) // p * p + off + p / 2).astype(int), 0, crop.shape[0] - 1)
            ix = np.clip(((np.arange(crop.shape[1]) - off) // p * p + off + p / 2).astype(int), 0, crop.shape[1] - 1)
            rec = crop[iy][:, ix]
            best = min(best, np.abs(rec - crop).mean())
        errs[p] = best
    lo = min(errs.values())
    return max(p for p, e in errs.items() if e <= lo * 1.25 + 1.5)


cells = []
for r in range(4):
    for c in range(4):
        cell = img[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        m = cut_bg(cell)
        # drop specks: keep the biggest connected blob only
        from scipy import ndimage
        lab, n = ndimage.label(m)
        if n > 1:
            sizes = ndimage.sum(m, lab, range(1, n + 1))
            m = lab == (1 + int(np.argmax(sizes)))
        cells.append((cell, m))

if "height" in opt:  # scale so the front-row frames are <height> game pixels tall
    px = float(np.median([np.ptp(np.where(m)[0]) + 1 for _, m in cells[:4]])) / float(opt["height"])
elif opt.get("px", "auto") != "auto":
    px = float(opt["px"])
else:
    px = float(np.median([pixel_size(m, cl) for cl, m in cells[:4]]))
print(f"art pixel size ~{px:.2f}px")

frames = []
for cell, m in cells:
    ys, xs = np.where(m)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    oh, ow = max(1, round((y1 - y0) / px)), max(1, round((x1 - x0) / px))
    out = np.zeros((oh, ow, 4), np.uint8)
    for j in range(oh):
        for i in range(ow):
            a0, a1 = int(y0 + j * px), int(y0 + (j + 1) * px)
            b0, b1 = int(x0 + i * px), int(x0 + (i + 1) * px)
            bm = m[a0:a1, b0:b1]
            if bm.mean() < 0.5:
                continue
            blk = cell[a0:a1, b0:b1][bm]
            # median of the block centre region resists the anti-aliased edges
            out[j, i, :3] = np.median(blk, axis=0)
            out[j, i, 3] = 255
    frames.append(out)

# shared palette over all opaque pixels
allpx = np.concatenate([f[f[..., 3] > 0][:, :3] for f in frames])
pal_img = Image.fromarray(allpx.reshape(-1, 1, 3)).quantize(colors=NCOL, method=Image.Quantize.MEDIANCUT)
palette = np.array(pal_img.getpalette()[:NCOL * 3]).reshape(-1, 3)


def snap(f):
    o = f.copy()
    on = o[..., 3] > 0
    c = o[on][:, :3].astype(int)
    d = ((c[:, None, :] - palette[None]) ** 2).sum(-1)
    o[on, :3] = palette[d.argmin(1)]
    return o


frames = [snap(f) for f in frames]
CH = max(f.shape[0] for f in frames)
CW = max(f.shape[1] for f in frames) + 2
sheet = np.zeros((CH * 4, CW * 4, 4), np.uint8)
for k, f in enumerate(frames):
    r, c = divmod(k, 4)
    y = r * CH + CH - f.shape[0]
    x = c * CW + (CW - f.shape[1]) // 2
    sheet[y:y + f.shape[0], x:x + f.shape[1]] = f
if opt.get("mirror") == "right":  # rebuild the right-facing row from the (mirrored) left-facing row
    sheet[2 * CH:3 * CH] = sheet[CH:2 * CH, ::-1]  # frame order ends up reversed, which a looping walk cycle doesn't mind
Image.fromarray(sheet).save(dst)
if opt.get("preview"):  # optional 4x enlarged copy for checking by eye
    Image.fromarray(sheet).resize((CW * 4 * 4, CH * 4 * 4), Image.NEAREST).save(opt["preview"])
print(f"cell {CW}x{CH}, palette {NCOL}")
