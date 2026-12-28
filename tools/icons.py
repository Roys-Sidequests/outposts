# Draws the app icon: a blue outpost sending troops to a gray one, with a rival nearby.
from pathlib import Path
from PIL import Image, ImageDraw
N = 2048
im = Image.new('RGB', (N, N), '#11161f')
d = ImageDraw.Draw(im)
def dot(x, y, r, color):
    d.ellipse([(x - r) * N, (y - r) * N, (x + r) * N, (y + r) * N], fill=color)
dot(.37, .64, .205, '#4da3ff')
dot(.685, .325, .13, '#ffc94a')
dot(.70, .70, .075, '#3b4554')
dot(.30, .29, .075, '#ff7468')
dot(.553, .457, .032, '#4da3ff')
for size, name in [(180, 'apple-touch-icon'), (192, 'icon-192'), (512, 'icon-512')]:
    im.resize((size, size), Image.LANCZOS).save(Path(__file__).parent.parent / 'icons' / f'{name}.png')
