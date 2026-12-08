"""Draw a flat colour-block layout plan for a game area, to steer the ground painting (passed as image 1).

python tools/layout.py <area> <out.png>
Walls, water, islands and gaps come from src/data.js, so the painting lines up with what the game treats as solid.
The purely visual regions (paths, grass, plazas, building fronts) are listed below per area, in world pixels.
The plan is drawn at 2x: 1536 x 1024 for a 768 x 512 area.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
area_id, out = sys.argv[1:]
js = "import('./src/data.js').then(m => console.log(JSON.stringify(m.AREAS['%s'])))" % area_id
A = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))

C = dict(cobble=(176, 168, 156), plaza=(218, 208, 190), brick=(150, 70, 52), dark=(84, 78, 76), hedge=(38, 108, 50),
         lane=(196, 70, 60), walk=(206, 206, 202), grass=(92, 172, 72), water=(58, 128, 200), wood=(168, 118, 68),
         white=(228, 222, 206), tiles=(214, 214, 220), light=(236, 236, 240), metal=(58, 62, 72), glass=(150, 200, 232),
         bed=(110, 74, 46), dirt=(196, 158, 108), clearing=(150, 178, 86), stone=(150, 150, 150))
FLOWERS = [(240, 80, 110), (250, 210, 60), (250, 250, 250), (170, 100, 230)]

img = Image.new('RGB', (1536, 1024), C['grass'])
d = ImageDraw.Draw(img)
def rect(r, c, outline=None, w=0):
    d.rectangle([r[0] * 2, r[1] * 2, r[2] * 2 - 1, r[3] * 2 - 1], fill=C[c] if isinstance(c, str) else c, outline=outline, width=w)
def ellipse(cx, cy, rx, ry, c, outline=None, w=0):
    d.ellipse([(cx - rx) * 2, (cy - ry) * 2, (cx + rx) * 2, (cy + ry) * 2], fill=C[c], outline=outline, width=w)
def flowers(r, seed):
    import random
    rnd = random.Random(seed)
    for _ in range(int((r[2] - r[0]) * (r[3] - r[1]) / 30)):
        x, y = rnd.uniform(r[0] + 3, r[2] - 3), rnd.uniform(r[1] + 3, r[3] - 3)
        d.rectangle([x * 2, y * 2, x * 2 + 5, y * 2 + 5], fill=rnd.choice(FLOWERS))

if area_id == 'market':
    rect([0, 0, 768, 512], 'cobble')
    ellipse(384, 262, 64, 64, 'plaza')
    rect([0, 0, 768, 150], 'brick')
    for x in range(30, 690, 70):  # tall arched windows of the market hall
        rect([x, 34, x + 30, 96], 'glass')
    for x in (196, 516):  # big doorways
        rect([x, 96, x + 44, 150], 'dark')
    rect([690, 40, 740, 150], 'dark')  # narrow side alley
    for r in A['walls'][3:]:
        rect(r, 'hedge')
    rect([0, 436, 768, 476], 'lane')
    rect([0, 436, 768, 438], 'white'); rect([0, 474, 768, 476], 'white')
    for y in range(440, 474, 8):  # zebra crossing at the south exit
        rect([364, y, 404, y + 4], 'white')
    rect([0, 476, 768, 512], 'walk')
elif area_id == 'canals':
    cols = [(150, 64, 50), (112, 72, 52), (52, 92, 72), (210, 200, 184), (120, 50, 44), (80, 70, 90)]
    for i, x in enumerate(range(0, 768, 64)):  # a row of tall narrow canal houses
        rect([x, 0, x + 64, 110], cols[i % len(cols)])
        rect([x + 26, 82, x + 40, 110], 'dark')
        for wx in (x + 10, x + 44):
            rect([wx, 22, wx + 10, 40], 'glass'); rect([wx, 52, wx + 10, 70], 'glass')
    rect([0, 110, 768, 132], 'walk')
    rect([0, 132, 768, 188], 'lane')
    rect([0, 188, 768, 204], 'brick')
    for r in A['water']:
        rect(r, 'water')
    rect([0, 302, 768, 404], 'cobble')
    rect([0, 302, 768, 306], 'brick')
    rect([0, 404, 440, 512], 'grass')
    rect([364, 404, 404, 512], 'dirt')
    rect(A['islands'][0], 'white'); rect([110, 196, 114, 310], 'metal'); rect([156, 196, 160, 310], 'metal')  # footbridge with railings
    ellipse(400, 252, 24, 18, 'grass', outline=C['stone'], w=6)  # the tiny island
    for r in A['islands'][2:]:
        rect(r, 'wood')
    rect([500, 426, 506, 446], 'wood'); rect([534, 426, 540, 446], 'wood')  # stumps of the broken planks
elif area_id == 'campus':
    rect([0, 0, 768, 512], 'tiles')
    rect([344, 0, 424, 200], 'light')
    for r in A['walls'][:2]:
        rect(r, 'bed'); flowers(r, r[0])
    rect([0, 200, 360, 214], 'metal'); rect([408, 200, 768, 214], 'metal')
    rect([16, 226, 272, 496], 'grass'); rect([496, 226, 752, 496], 'grass')
    rect(A['walls'][4], 'glass', outline=(90, 110, 130), w=6)
    for x in range(312, 456, 24):  # roof frame of the glass pavilion
        rect([x, 300, x + 2, 400], (110, 140, 170))
elif area_id == 'oak':
    rect([0, 0, 768, 512], 'grass')
    ellipse(384, 330, 190, 130, 'clearing')
    rect([364, 0, 404, 220], 'dirt')
    for r in A['walls']:
        rect(r, 'hedge')
    for r in A['water']:
        rect(r, 'water')
    for y in (140, 230, 300, 420, 470):  # a few stones along the creek banks
        ellipse(88, y, 5, 4, 'stone'); ellipse(138, y + 18, 5, 4, 'stone')
else:
    sys.exit('no layout for ' + area_id)

img.save(out)
print('OUT', out)
