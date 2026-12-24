"""Cut the repainted unclear things of the rooms out of their Codex pictures (see ../unclear-things.md).

Makes no Codex call. Usage, from the repository root:

    python assets-src/stillgrund/unclear-things/build.py <work folder outside the repository> [room ...]

Needs Pillow and numpy. For every room in spec.json it writes, in tools/playtest-p1/repaints/<room>/:
  decor.webp              what changed, a picture of the whole scene, transparent elsewhere, drawn below every patch
  items/<id>/patch.webp   the place of a found item, where it lies on something repainted; same box as in the pack
and, in the work folder, the crops sent to Codex (checked against their checksums) and review pictures.
It also cuts icons.png, four objects on green: the tool case's icons of the lens and the lift key (`case/`), and whole
pictures of the pear and the map, which their rooms show half hidden. They fly from the box in `flight` (items.json).
The Cabinet already has a decor picture of its own. Its new parts are kept in cabinet-layer.webp beside this script,
and ../cabinet-resonance/build.py lays them over that picture, so run it afterwards.
"""
import hashlib
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
PACK = 'public/missions/small-misunderstanding/rooms'
OUT = 'tools/playtest-p1/repaints'
WIDTH = 2752  # all positions are pixels of a scene this wide, also where the shipped picture is larger
work = sys.argv[1]
os.makedirs(work, exist_ok=True)
spec = json.load(open(os.path.join(HERE, 'spec.json'), encoding='utf-8'))
SIZE = tuple(spec['size'])
fixture = json.load(open('tools/playtest-p1/fixture.json', encoding='utf-8'))['rooms']


def soft(mask, radius):
    return np.asarray(Image.fromarray(mask).filter(ImageFilter.GaussianBlur(radius)), float) / 255


def close(mask, size):
    return mask.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MinFilter(size))


def difference(a, b):
    a, b = (np.asarray(i.filter(ImageFilter.GaussianBlur(2)), float) for i in (a, b))
    return np.abs(a - b).max(2)


def over(top, alpha, below):
    """`top` (RGB) with `alpha` (0-1) over the RGBA picture `below`."""
    below = np.asarray(below, float)
    a = alpha[..., None]
    b = below[..., 3:] / 255
    total = a + b * (1 - a)
    rgb = (np.asarray(top, float)[..., :3] * a + below[..., :3] * b * (1 - a)) / np.maximum(total, 1e-6)
    return Image.fromarray(np.dstack([rgb, total * 255]).round().clip(0, 255).astype(np.uint8))


class Room:
    def __init__(self, room_id):
        self.id = room_id
        self.folder = f'{PACK}/{room_id}'
        self.items = {item['id']: dict(item) for item in json.load(open(f'{self.folder}/room.json', encoding='utf-8'))['items']}
        self.scene = Image.open(f'{self.folder}/scene.webp').convert('RGBA')
        self.scale = self.scene.width / WIDTH
        self.media = {}
        self.visible = None
        if room_id == 'cabinet':  # painted before: its decor without the new parts, and targets with pictures of their own
            painted = 'tools/playtest-p1/cabinet'
            self.scene.alpha_composite(Image.open(os.path.join(HERE, '..', 'cabinet-resonance', 'decor-before.webp')).convert('RGBA'))
            for entry in json.load(open(f'{painted}/items.json', encoding='utf-8'))['items']:
                if entry['id'] in self.items:
                    self.items[entry['id']].update(bbox=entry['bbox'], patch=entry['patch'])
                    self.media[entry['id']] = f'{painted}/items/{entry["id"]}'

    def box(self, item_id):
        """The patch where the browser draws it, both edges included, in pixels of the shipped picture."""
        x0, y0, x1, y1 = self.items[item_id]['patch']
        return [round(v * self.scale) for v in (x0, y0, x1 + 1, y1 + 1)]

    def file(self, item_id, name):
        return os.path.join(self.media.get(item_id, f'{self.folder}/items/{item_id}'), name)

    def patch(self, item_id):
        x0, y0, x1, y1 = self.box(item_id)
        return Image.open(self.file(item_id, 'patch.webp')).convert('RGBA').resize((x1 - x0, y1 - y0))

    def cleared(self, keep):
        picture = self.scene.copy()
        for item_id in self.items:
            if item_id not in keep:
                picture.alpha_composite(self.patch(item_id), tuple(self.box(item_id)[:2]))
        return picture

    def silhouette(self, item_id):
        """The item without its surroundings: its sprite where it stands. The hit mask is far more generous."""
        x0, y0, x1, y1 = (round(v * self.scale) for v in (lambda b: (b[0], b[1], b[2] + 1, b[3] + 1))(self.items[item_id]['bbox']))
        full = Image.new('L', self.scene.size, 0)
        full.paste(Image.open(self.file(item_id, 'sprite.webp')).convert('RGBA').split()[3].resize((x1 - x0, y1 - y0), Image.BILINEAR), (x0, y0))
        return full


def take(room, picture, at):
    x, y, width = at
    height = width * SIZE[1] / SIZE[0]
    f = room.scale
    box = (x * f, y * f, min(picture.width, (x + width) * f), min(picture.height, (y + height) * f))
    return picture.convert('RGB').resize(SIZE, Image.LANCZOS, box=box)


def put(room, picture, at):
    """A crop back at its place in an empty picture of the whole scene."""
    x, y, width = at
    f = room.scale
    left, top, w = round(x * f), round(y * f), round(width * f)
    h = round(width * f * SIZE[1] / SIZE[0])
    full = Image.new(picture.mode, room.scene.size, 0)
    full.paste(picture.resize((w, h), Image.LANCZOS), (left, top))
    return full


def source(name):
    picture = Image.open(os.path.join(HERE, name)).convert('RGB')
    return picture if picture.size == SIZE else picture.resize(SIZE, Image.LANCZOS)


def outline(areas):
    mask = Image.new('L', SIZE, 0)
    for points in areas:
        ImageDraw.Draw(mask).polygon([tuple(p) for p in points], fill=255)
    return mask


def matched(edit, original, reach=45, same=30):
    """The edit in the colours of the original: Codex repaints everything a little darker and crisper. The offset is
    taken where both show the same (they differ by less than `same`) and fades out within what is new."""
    e, o = np.asarray(edit, float), np.asarray(original, float)
    same = (difference(edit, original) < same).astype(float)

    def spread(values):
        small = np.asarray(Image.fromarray(values.astype(np.float32)).resize((SIZE[0] // 8, SIZE[1] // 8), Image.BOX), float)
        steps = np.arange(-int(3 * reach / 8), int(3 * reach / 8) + 1)
        bell = np.exp(-.5 * (steps * 8 / reach) ** 2)
        for axis in (0, 1):  # Pillow cannot blur pictures of real numbers
            small = np.apply_along_axis(np.convolve, axis, small, bell / bell.sum(), 'same')
        return np.asarray(Image.fromarray(small.astype(np.float32)).resize(SIZE, Image.BILINEAR), float)

    weight = spread(same)
    offset = np.dstack([spread((o - e)[..., c] * same) / np.maximum(weight, 1e-3) for c in range(3)])
    offset *= np.clip(weight / .3, 0, 1)[..., None]
    return Image.fromarray((e + offset).round().clip(0, 255).astype(np.uint8))


def filled(mask):
    """Without holes: where old and new things happen to look alike inside a change, the new one counts too."""
    framed = Image.new('L', (mask.width + 2, mask.height + 2), 0)
    framed.paste(mask.point(lambda v: 255 if v > 127 else 0), (1, 1))
    ImageDraw.floodfill(framed, (0, 0), 128)
    return framed.crop((1, 1, mask.width + 1, mask.height + 1)).point(lambda v: 0 if v == 128 else 255)


def changed(edit, original, areas, solid=(), threshold=22, grow=12, fade=(0, 0, 0, 0)):
    """0-255: what counts as new. Changes inside `areas`, and all of `solid`. `fade`: soft edge at each side of the crop."""
    mask = Image.fromarray(((difference(edit, original) > threshold) * 255).astype(np.uint8))
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))  # single specks do not count
    mask = Image.fromarray(np.minimum(np.asarray(close(mask, 31).filter(ImageFilter.MaxFilter(2 * grow + 1))), np.asarray(outline(areas))))
    mask = Image.fromarray(np.maximum(np.asarray(filled(mask)), np.asarray(outline(solid))))
    mask = np.asarray(mask.filter(ImageFilter.GaussianBlur(4)), float)
    y, x = np.mgrid[0:SIZE[1], 0:SIZE[0]] + .5
    for width, distance in zip(fade, (x, y, SIZE[0] - x, SIZE[1] - y)):
        if width:
            mask = mask * np.clip(distance / width, 0, 1)
    return Image.fromarray(mask.round().astype(np.uint8))


def ship(picture, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    picture.save(path, 'WEBP', quality=90, method=6)
    print(f'  {path}: {picture.width}x{picture.height}, {os.path.getsize(path) // 1024} kB')


def cut_icons():
    for name, entry in spec['icons'].items():
        a = np.asarray(source('icons.png').crop(entry['box']), float)
        spill = np.clip(a[..., 1] - np.maximum(a[..., 0], a[..., 2]), 0, 255)  # the green key of codex_cutout.py
        full = np.percentile(spill, 99)
        alpha = np.clip(1 - (spill - entry['green']) / (full * .82 - entry['green']), 0, 1)
        rgb = np.clip((a - (1 - alpha[..., None]) * np.array([0, 255, 0], float)) / np.maximum(alpha, .05)[..., None], 0, 255)
        rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + entry['green'])
        inner = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7))
        figure = Image.fromarray(np.dstack([rgb, np.minimum(alpha * 255, np.asarray(inner, float))]).astype(np.uint8))
        figure = figure.crop(figure.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())
        for media, size in entry['sizes'].items():
            picture = figure.copy()
            picture.thumbnail((size, size), Image.LANCZOS)
            ship(picture, f'{OUT}/{name}/{media}.webp')


chosen_rooms = sys.argv[2:] or ['icons', *spec['rooms']]
if 'icons' in chosen_rooms:
    cut_icons()
for room_id in [name for name in chosen_rooms if name != 'icons']:
    room = Room(room_id)
    decor = Image.new('RGBA', room.scene.size, (0, 0, 0, 0))
    patches = {}
    print(room_id)
    for name, part in spec['rooms'][room_id].items():
        shown = list(room.items) if part['shown'] == 'all' else part['shown']
        path = os.path.join(work, f'input-{name}.png')
        original = take(room, room.cleared(shown), part['crop'])
        original.save(path)
        digest = hashlib.sha256(open(path, 'rb').read()).hexdigest()
        print(f'  {name}:', 'input matches the one sent to Codex' if digest == part['inputSha256'] else f'input DIFFERS ({digest})')
        painted = source(part['picture'])
        edit = matched(painted, original, **part.get('match', {}))
        x, y, width = part['crop']
        inner = (x > 0, y > 0, x + width < WIDTH, y + width * SIZE[1] / SIZE[0] < WIDTH * 9 / 16 - 2)
        fade = part.get('fade', [30 if side else 0 for side in inner])
        region = changed(edit, original, part.get('areas', []), part.get('solid', []), fade=fade, **part.get('cut', {}))
        full = np.asarray(put(room, edit, part['crop']))
        alpha = np.asarray(put(room, region, part['crop']), float) / 255
        # What the picture shows without the items: the same edit, or a second one with them removed.
        without = matched(source(part['without']), edit) if 'without' in part else None
        empty = np.asarray(put(room, without, part['crop'])) if without else full
        gone = part.get('removed', [])
        hidden = fixture[room_id].get('hidden', [])  # never seen: always patched over
        clear = np.zeros(alpha.shape)
        for item_id in room.items:
            x0, y0, x1, y1 = room.box(item_id)
            inside = alpha[y0:y1, x0:x1]
            if inside.max() < .04:
                continue
            a = inside.copy()
            if item_id in gone:
                # Repainted with the decor and removed in the second picture: cover all of it, softly at the edge of the box.
                taken = np.asarray(put(room, changed(without, edit, [[[0, 0], [SIZE[0], 0], list(SIZE), [0, SIZE[1]]]]), part['crop']), float)[y0:y1, x0:x1] / 255
                a = np.maximum(a, taken)
            old = np.asarray(patches.get(item_id) or room.patch(item_id), float).copy()
            old[..., 3] *= 1 - a
            if item_id in gone:
                h, w = a.shape
                yy, xx = np.mgrid[0:h, 0:w] + .5
                a = a * np.clip(np.minimum(np.minimum(xx, w - xx), np.minimum(yy, h - yy)) / 5, 0, 1)
            patches[item_id] = over(empty[y0:y1, x0:x1], a, old)
            if item_id not in part.get('repainted', []) and item_id not in hidden:
                # The item itself stays the one of the pack: the decor passes behind it.
                shape = np.asarray(room.silhouette(item_id).filter(ImageFilter.MaxFilter(5)))
                clear = np.maximum(clear, soft(shape, 1.5))
        layer = over(full, alpha * (1 - clear), Image.new('RGBA', room.scene.size, (0, 0, 0, 0)))
        decor.alpha_composite(layer)
    if room_id == 'cabinet':
        path = os.path.join(HERE, 'cabinet-layer.webp')
        decor.save(path, 'WEBP', quality=95, method=6)
    else:
        ship(decor, f'{OUT}/{room_id}/decor.webp')
    chosen = fixture[room_id]
    used = chosen['items'] + chosen.get('hidden', []) + [i for search in chosen.get('laterSearches', []) for i in search['items']]
    for item_id, picture in patches.items():
        if item_id not in used:  # painted in the room, but never taken in this act
            continue
        ship(picture, f'{OUT}/{room_id}/items/{item_id}/patch.webp')
    before = room.scene.copy()
    after = room.scene.copy()
    after.alpha_composite(decor)
    found = after.copy()
    for item_id in room.items:
        found.alpha_composite(patches.get(item_id) or room.patch(item_id), tuple(room.box(item_id)[:2]))
    for label, picture in (('before', before), ('after', after), ('found-before', room.cleared([])), ('found', found)):
        picture.convert('RGB').save(os.path.join(work, f'{room_id}-{label}.png'), compress_level=1)
