"""Review sheet for a room: per item the scene crop, the same crop with the patch applied (what the player
sees after finding it) and the click mask. Usage: python3 tools/check/room_sheet.py <mission> <room> <out.png>"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

mission, room, out = sys.argv[1:4]
base = f'public/missions/{mission}/rooms/{room}'
spec = json.load(open(f'{base}/room.json'))
scene = Image.open(f'{base}/scene.webp').convert('RGBA')
W, H = scene.size
tiles = []
for it in spec['items']:
    x0, y0, x1, y1 = it['patch']
    pad = 40
    box = (max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad))
    before = scene.crop(box)
    after = scene.copy()
    after.alpha_composite(Image.open(f'{base}/items/{it["id"]}/patch.webp').convert('RGBA'), (x0, y0))
    after = after.crop(box)
    m = Image.open(f'{base}/items/{it["id"]}/mask.png').convert('L').resize((W, H)).crop(box)
    ov = before.copy()
    tint = Image.new('RGBA', ov.size, (255, 0, 255, 0))
    tint.putalpha(Image.fromarray((np.asarray(m) > 127).astype(np.uint8) * 140))
    ov.alpha_composite(tint)
    row = [before, after, ov]
    h = 200
    row = [t.resize((max(1, int(t.width * h / t.height)), h)) for t in row]
    strip = Image.new('RGBA', (sum(t.width for t in row) + 20, h + 26), (30, 30, 30, 255))
    x = 0
    for t in row:
        strip.paste(t, (x, 26)); x += t.width + 10
    ImageDraw.Draw(strip).text((4, 4), it['id'], fill=(255, 255, 0, 255))
    tiles.append(strip)
cols = 3
rows = [tiles[i:i + cols] for i in range(0, len(tiles), cols)]
sheet = Image.new('RGBA', (max(sum(t.width for t in r) for r in rows), sum(max(t.height for t in r) for r in rows)), (20, 20, 20, 255))
y = 0
for r in rows:
    x = 0
    for t in r:
        sheet.paste(t, (x, y)); x += t.width
    y += max(t.height for t in r)
sheet.convert('RGB').save(out, quality=85)
print(out)
