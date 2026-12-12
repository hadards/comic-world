"""Draw the flat colour-block layout plan for the town map painting, plus a contact sheet of the six places (images 1 and 2).

python tools/map-layout.py <layout.png> <places.png>
The map is 384 x 256 map pixels (the PLACES pins and ROADS in src/data.js use the same numbers); the plan is drawn at 4x: 1536 x 1024.
"""
import os, sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_layout, out_places = sys.argv[1:]
C = dict(grass=(92, 172, 72), dark=(34, 96, 44), road=(206, 170, 112), street=(84, 84, 92), walk=(206, 206, 202),
         brick=(150, 70, 52), roof=(120, 50, 40), hedge=(38, 108, 50), water=(58, 128, 200), wood=(168, 118, 68),
         cobble=(176, 168, 156), stone=(226, 222, 210), tiles=(214, 214, 220), glass=(150, 200, 232), metal=(70, 74, 86),
         clearing=(150, 186, 86), red=(214, 60, 60), yellow=(240, 200, 60), pink=(240, 130, 170), white=(245, 245, 240), grey=(150, 150, 150))
K = 4
img = Image.new('RGB', (384 * K, 256 * K), C['grass'])
d = ImageDraw.Draw(img)
rect = lambda x0, y0, x1, y1, c: d.rectangle([x0 * K, y0 * K, x1 * K - 1, y1 * K - 1], fill=C[c])
oval = lambda cx, cy, rx, ry, c: d.ellipse([(cx - rx) * K, (cy - ry) * K, (cx + rx) * K, (cy + ry) * K], fill=C[c])

# top left: tulip fields and a windmill
for i, c in enumerate(['red', 'yellow', 'pink', 'red', 'white', 'yellow']): rect(10, 14 + i * 13, 96, 22 + i * 13, c)
oval(104, 30, 6, 6, 'grey')
# bottom left: a wood
for x, y in [(14, 196), (34, 206), (56, 196), (22, 228), (46, 232), (74, 218), (90, 240), (10, 248), (66, 250), (96, 200)]: oval(x, y, 11, 10, 'dark')
# Home Street: a row of houses, front gardens, the pavement and the street
rect(14, 128, 116, 146, 'brick'); rect(14, 124, 116, 129, 'roof')
for x in range(18, 112, 16): rect(x, 146, x + 12, 151, 'hedge')
rect(8, 151, 128, 155, 'walk'); rect(8, 155, 128, 163, 'street')
# The Park: grass with trees, the pond, the fountain and paths
rect(124, 104, 216, 192, 'grass')
for x, y in [(132, 112), (206, 112), (132, 184), (208, 184), (198, 136), (140, 166)]: oval(x, y, 7, 6, 'dark')
oval(150, 128, 15, 9, 'water'); rect(166, 104, 174, 192, 'road'); rect(124, 152, 216, 158, 'road'); oval(170, 155, 9, 7, 'stone'); oval(170, 155, 5, 4, 'water')
# The Market: a cobbled square, two rows of striped stalls and the clock in the middle
rect(126, 18, 214, 86, 'cobble')
for i, c in enumerate(['red', 'yellow', 'white', 'red']): rect(132 + i * 20, 26, 146 + i * 20, 36, c)
for i, c in enumerate(['yellow', 'red', 'white', 'yellow']): rect(132 + i * 20, 66, 146 + i * 20, 76, c)
rect(166, 46, 174, 58, 'metal')
rect(166, 86, 174, 104, 'road')  # market <-> park
rect(214, 48, 236, 56, 'cobble')  # market <-> canals
# The Canals: two crossing canals, narrow canal houses, houseboats and a bridge
rect(232, 60, 384, 72, 'water'); rect(330, 0, 342, 120, 'water')
for x in range(238, 328, 11): rect(x, 34, x + 9, 56, 'brick'); rect(x, 76, x + 9, 98, 'brick')
for x in range(346, 384, 11): rect(x, 34, x + 9, 56, 'brick'); rect(x, 76, x + 9, 98, 'brick')
rect(236, 56, 384, 60, 'walk'); rect(236, 72, 384, 76, 'walk')
for x in [250, 300, 356]: rect(x, 63, x + 16, 69, 'wood')
rect(288, 58, 298, 74, 'wood')  # the bridge
rect(296, 98, 304, 150, 'tiles')  # canals <-> campus
# Tech Campus: pale tiles, glass buildings and solar trees
rect(246, 148, 376, 240, 'tiles'); rect(254, 156, 296, 186, 'glass'); rect(318, 156, 368, 180, 'glass'); rect(326, 206, 370, 234, 'glass')
for x, y in [(272, 212), (300, 222), (306, 196)]: oval(x, y, 6, 6, 'metal')
# The Big Oak: a clearing with the giant tree and a creek
rect(166, 192, 174, 204, 'road')  # park <-> oak
oval(170, 228, 52, 26, 'clearing'); oval(170, 224, 22, 18, 'dark')
for y in range(200, 256, 4): rect(122 + (y // 8) % 3, y, 127 + (y // 8) % 3, y + 4, 'water')
img.save(out_layout)

# image 2: the six places, as painted for the game
names = ['home', 'park', 'market', 'canals', 'campus', 'oak']
sheet = Image.new('RGB', (1536, 684), (20, 16, 48))
for i, n in enumerate(names):
    g = Image.open(os.path.join(ROOT, 'assets', 'ground', n + '.png')).convert('RGB').resize((508, 338), Image.LANCZOS)
    sheet.paste(g, (2 + (i % 3) * 512, 2 + (i // 3) * 342))
sheet.save(out_places)
print('ok')
