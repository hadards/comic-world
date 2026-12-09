"""Cut a square face picture for every dialogue speaker into assets/portraits/faces/.

The dialogue badge then just shows the square with background-size: cover, so the
face is always whole and centred whatever the screen size.
    python tools/make-faces.py [--sheet out.png]
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/portraits/faces'

# drawings: (file, centre x, centre y, square size) in the 640-tall portrait
DRAWN = {
    'barak': ('barak_front', 112, 108, 222),
    'eitan': ('eitan_front', 98, 80, 168),
    'einav': ('einav_front', 96, 82, 152),
    'hadar': ('hadar_front', 108, 84, 168),
    'erez': ('erez_front', 92, 88, 176),
    'july': ('july_front', 134, 150, 268),
    'grandma': ('walker3_front', 122, 84, 168),
}
# pixel sprites: people show head and shoulders, animals the whole body
PEOPLE = ['baker', 'fruit', 'cheese', 'fish', 'hats', 'waffle', 'musician']
ANIMALS = ['goose_sit', 'cat_sit', 'pigeon', 'duck', 'crow_perch', 'robot', 'squirrel_big', 'babies']


def square(im, cx, cy, size):
    box = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    box.alpha_composite(im, (size // 2 - cx, size // 2 - cy))
    return box


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    made = []
    for name, (file, cx, cy, size) in DRAWN.items():
        im = Image.open(ROOT / f'assets/portraits/{file}.webp').convert('RGBA')
        sq = square(im, cx, cy, size).resize((192, 192), Image.LANCZOS)
        sq.save(OUT / f'{name}.webp', quality=90)
        made.append(sq)
    for file in PEOPLE + ANIMALS:
        im = Image.open(ROOT / f'assets/sprites/npc/{file}.png').convert('RGBA')
        x0, y0, x1, y1 = im.getchannel('A').getbbox()
        w, h = x1 - x0, y1 - y0
        if file in PEOPLE:
            size = max(w, 22) + 2          # head and shoulders: the top of the sprite
            sq = square(im, (x0 + x1) // 2, y0 - 1 + size // 2, size)
        else:
            size = max(w, h) + 2
            sq = square(im, (x0 + x1) // 2, (y0 + y1) // 2, size)
        sq = sq.resize((size * 8, size * 8), Image.NEAREST)
        sq.save(OUT / f'{file}.png')
        made.append(sq.resize((192, 192), Image.NEAREST))
    if '--sheet' in sys.argv:
        sheet = Image.new('RGB', (200 * 8, 200 * ((len(made) + 7) // 8)), (207, 230, 255))
        for i, m in enumerate(made):
            sheet.paste(m, ((i % 8) * 200 + 4, (i // 8) * 200 + 4), m)
        sheet.save(sys.argv[sys.argv.index('--sheet') + 1])
    print('made', len(made), 'faces in', OUT.relative_to(ROOT).as_posix())


main()
