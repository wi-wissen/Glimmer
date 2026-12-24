"""Rebuild the painted Cabinet of the adventure preview from its Codex pictures (see ../cabinet-resonance.md).

Makes no Codex call. Usage, from the repository root:

    python assets-src/stillgrund/cabinet-resonance/build.py <work folder outside the repository>

Needs Pillow and numpy. Writes, in tools/playtest-p1/cabinet/:
  decor.webp       the recoloured decor, part of the room's background from the first visit on, with the parts
                   ../unclear-things repainted later on top (without them: decor-before.webp beside this script)
  resonance.webp   the room after the resonance, while its search is open
  items.json and items/<id>/  targets painted by Codex: mask, patch, sprite and icon of each
and, in the work folder, the input crops sent to Codex (checked against their checksums) and review pictures.
The layers are pictures of the whole scene (2752x1536), transparent where nothing changed.
"""
import hashlib
import json
import os
import shutil
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOM = 'public/missions/small-misunderstanding/rooms/cabinet'
OUT = 'tools/playtest-p1/cabinet'
GROW = 8  # scene pixels a layer keeps clear around every patch of the released room that can still change


def difference(a, b, blur=0):
    a, b = (np.asarray(i.filter(ImageFilter.GaussianBlur(blur)) if blur else i, float) for i in (a, b))
    return np.abs(a - b).max(2)


def fit(edit, original):
    """As in codex_patch.py: scaled, or for one lost column placed left or right, whichever differs least."""
    if edit.size == original.size:
        return edit
    options = [edit.resize(original.size, Image.LANCZOS)]
    if edit.size == (original.width - 1, original.height):
        for x in (0, 1):
            moved = original.copy()
            moved.paste(edit, (x, 0))
            options.append(moved)
    return min(options, key=lambda option: difference(option, original).mean())


def polygon(size, points, blur=0):
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).polygon([tuple(p) for p in points], fill=255)
    return mask.filter(ImageFilter.GaussianBlur(blur)) if blur else mask


def save(picture, name):
    path = os.path.join(work, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    picture.save(path)
    return path


def checksum(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def source(name):
    return Image.open(os.path.join(HERE, name)).convert('RGB')


work = sys.argv[1]
os.makedirs(work, exist_ok=True)
spec = json.load(open(os.path.join(HERE, 'outlines.json'), encoding='utf-8'))
fixture = json.load(open('tools/playtest-p1/fixture.json', encoding='utf-8'))['rooms']['cabinet']
room = {item['id']: item for item in json.load(open(f'{ROOM}/room.json', encoding='utf-8'))['items']}
first = fixture['items']
second = fixture['laterSearches'][0]['items']
story = [item_id for item_id in second if item_id in room]
scene = Image.open(f'{ROOM}/scene.webp').convert('RGBA')
SIZE = tuple(spec['size'])
HALF = (scene.width // 2, scene.height // 2)
painted = {}  # targets cut from Codex pictures: id -> {bbox, patch, picture, mask}


def released_patch(item_id, exact=True):
    """A patch of the released room where the browser draws it: its box with both edges included.
    The first build (and the decor inputs sent to Codex) drew it one pixel smaller: exact=False."""
    x0, y0, x1, y1 = room[item_id]['patch']
    size = (x1 - x0 + 1, y1 - y0 + 1) if exact else (x1 - x0, y1 - y0)
    return Image.open(f'{ROOM}/items/{item_id}/patch.webp').convert('RGBA').resize(size), (x0, y0)


def patch_of(item_id, exact=True):
    if item_id in painted:
        return painted[item_id]['picture'], tuple(painted[item_id]['patch'][:2])
    return released_patch(item_id, exact)


def with_patches(picture, ids, exact=True):
    picture = picture.copy()
    for item_id in ids:
        picture.alpha_composite(*patch_of(item_id, exact))
    return picture


def footprint(ids, grow=GROW):
    """Where the patches of these targets can show, grown."""
    area = Image.new('L', scene.size, 0)
    for item_id in ids:
        picture, at = patch_of(item_id)
        area.paste(255, at, picture.split()[3].point(lambda v: 255 if v else 0))
    return area.filter(ImageFilter.MaxFilter(2 * grow + 1)) if grow else area


def mask_of(item_id):
    if item_id in painted:
        return painted[item_id]['mask']
    return Image.open(f'{ROOM}/items/{item_id}/mask.png').convert('L').resize(scene.size)


class Crop:
    """A part of the scene enlarged to the size Codex paints, and back."""

    def __init__(self, box):
        self.box = tuple(box)
        x0, y0, x1, y1 = self.box
        self.scale = SIZE[0] / (x1 - x0)

    def take(self, picture):
        return picture.convert('RGB').crop(self.box).resize(SIZE, Image.LANCZOS)

    def take_mask(self, mask):
        return mask.crop(self.box).resize(SIZE, Image.BILINEAR)

    def put(self, cut):
        """A transparent cut of crop size as a picture of the whole scene."""
        x0, y0, x1, y1 = self.box
        small = cut.convert('RGBa').resize((x1 - x0, y1 - y0), Image.LANCZOS).convert('RGBA')
        layer = Image.new('RGBA', scene.size, (0, 0, 0, 0))
        layer.paste(small, (x0, y0))
        return layer

    def put_mask(self, mask):
        x0, y0, x1, y1 = self.box
        full = Image.new('L', scene.size, 0)
        full.paste(mask.resize((x1 - x0, y1 - y0), Image.BILINEAR), (x0, y0))
        return full

    def scene_box(self, box):
        left, top, right, bottom = box
        x0, y0 = self.box[:2]
        return [round(x0 + left / self.scale), round(y0 + top / self.scale),
                min(scene.width - 1, round(x0 + right / self.scale)), min(scene.height - 1, round(y0 + bottom / self.scale))]


def send(crop, picture, name, expected):
    """The input crop exactly as it was sent to Codex."""
    path = save(crop.take(picture), name)
    digest = checksum(path)
    print(f'{name}:', 'matches the one sent to Codex' if digest == expected else f'DIFFERS ({digest})')
    return Image.open(path).convert('RGB')


def cut_layer(crop, edit, original, region, clear):
    """A soft cut of `edit` along `region` (crop pixels, 0-255), never over `clear` (scene mask); with its seam."""
    keep = crop.take_mask(clear)
    alpha = np.asarray(region, float) * (1 - np.asarray(keep.filter(ImageFilter.GaussianBlur(3)), float) / 255)
    alpha = np.where(np.asarray(keep) > 0, 0, alpha)
    band = (alpha > 10) & (alpha < 245)
    raw = difference(edit, original)[band]
    cut = edit.convert('RGBA')
    cut.putalpha(Image.fromarray(alpha.round().astype(np.uint8)))
    return crop.put(cut), (raw.mean(), np.percentile(raw, 95))


def ship(layer, name):
    path = os.path.join(OUT, name)
    layer.save(path, 'WEBP', quality=90, method=6)
    print(f'{path}: {os.path.getsize(path) // 1024} kB')
    return Image.open(path).convert('RGBA')


def cut_targets(crop, shown, removed, outlines):
    """Targets that Codex painted and then removed in one edit: mask, patch and sprite from the two pictures.

    The hit mask stays inside the target's outline, so no two targets share a pixel. The patch follows everything the
    removal changed around the target, because Codex also repaints a little of the surroundings (the inside of a
    drawer, a shadow): a patch cut at the outline would leave a visible step there. It keeps clear of the other
    targets, softly, so collecting one never takes part of another away."""
    soft = difference(shown, removed, 2)
    raw = difference(shown, removed)
    changed = (soft > 20)
    areas = {item_id: np.asarray(polygon(SIZE, points)) > 0 for item_id, points in outlines.items()}
    hits = {}
    for item_id, area in areas.items():
        hit = Image.fromarray((changed & area).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.MinFilter(5))
        hits[item_id] = Image.fromarray(np.where(area, np.asarray(hit), 0).astype(np.uint8))  # never into a neighbour's outline
    region = Image.fromarray(changed.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(15))
    taken = np.zeros(soft.shape, bool)
    for item_id, area in areas.items():
        hit = hits[item_id]
        others = np.zeros(soft.shape, float)
        for other_id, other in hits.items():
            if other_id != item_id:
                others = np.maximum(others, np.asarray(other.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(4)), float))
        ys, xs = np.nonzero(area)
        near = np.zeros(soft.shape, bool)  # the changes that belong to this target: within 60 crop px of its outline
        near[max(ys.min() - 60, 0):ys.max() + 61, max(xs.min() - 60, 0):xs.max() + 61] = True
        own = Image.fromarray((np.asarray(region) > 0) & near & (others < 128)).convert('L').point(lambda v: 255 if v else 0)
        own = np.maximum(np.asarray(own), np.asarray(hit.filter(ImageFilter.MaxFilter(15))))
        edge = np.asarray(Image.fromarray(own).filter(ImageFilter.GaussianBlur(3)), float) * (1 - others / 255)
        edge = np.clip(edge, 0, 255)
        left, top, right, bottom = Image.fromarray(edge.astype(np.uint8)).getbbox()
        box = crop.scene_box((left, top, right, bottom))
        size = (box[2] - box[0] + 1, box[3] - box[1] + 1)
        piece = removed.convert('RGBA')
        piece.putalpha(Image.fromarray(edge.astype(np.uint8)))
        picture = piece.crop((left, top, right, bottom)).convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
        mask = crop.put_mask(hit).point(lambda v: 255 if v > 127 else 0)
        mx0, my0, mx1, my1 = mask.getbbox()
        bbox = [mx0, my0, mx1 - 1, my1 - 1]
        object_only = Image.fromarray((changed & area).astype(np.uint8) * 255)
        ox0, oy0, ox1, oy1 = crop.put_mask(object_only).point(lambda v: 255 if v > 127 else 0).getbbox()
        band = (edge > 10) & (edge < 245)
        step = raw[(edge >= 245) & (np.asarray(Image.fromarray(edge.astype(np.uint8)).filter(ImageFilter.MinFilter(3))) < 245)]
        overlap = bool((taken & (np.asarray(hit) > 0)).any())
        taken |= np.asarray(hit) > 0
        painted[item_id] = {'bbox': bbox, 'patch': [box[0], box[1], box[2], box[3]], 'picture': picture, 'mask': mask,
                            'crop': crop, 'shown': shown, 'hit': hit}
        print(f'  {item_id}: object {ox1 - ox0}x{oy1 - oy0} (short side {min(ox1 - ox0, oy1 - oy0)}), mask {mx1 - mx0}x{my1 - my0}, '
              f'patch box {box}, seam mean {raw[band].mean():.1f}, hard edge {step.mean() if step.size else 0:.1f}, overlaps another: {overlap}')
    return taken


def write_media(item_id, layer_below):
    """mask.png (half size), patch.webp, sprite.webp (the bbox of the scene as it is shown) and icon.webp."""
    entry = painted[item_id]
    folder = os.path.join(OUT, 'items', item_id)
    os.makedirs(folder, exist_ok=True)
    entry['mask'].resize(HALF, Image.BILINEAR).point(lambda v: 255 if v > 127 else 0).save(os.path.join(folder, 'mask.png'))
    entry['picture'].save(os.path.join(folder, 'patch.webp'), 'WEBP', quality=90, method=6)
    x0, y0, x1, y1 = entry['bbox']
    shown = layer_below.crop((x0, y0, x1 + 1, y1 + 1))
    soft = entry['mask'].filter(ImageFilter.GaussianBlur(1)).crop((x0, y0, x1 + 1, y1 + 1))
    sprite = shown.copy()
    sprite.putalpha(soft)
    sprite.save(os.path.join(folder, 'sprite.webp'), 'WEBP', quality=90, method=6)
    icon = sprite.crop(sprite.split()[3].getbbox())
    icon.thumbnail((128, 128), Image.LANCZOS)
    icon.save(os.path.join(folder, 'icon.webp'), 'WEBP', quality=90, method=6)


def later_parts():
    """What ../unclear-things repainted after this change was painted, as a picture of the whole scene."""
    path = os.path.join(HERE, '..', 'unclear-things', 'cabinet-layer.webp')
    return Image.open(path).convert('RGBA') if os.path.exists(path) else Image.new('RGBA', scene.size, (0, 0, 0, 0))


def without_later(layer, crop, edit, original):
    """The change was painted over the decor before those later parts: where it left them alone, it lets them through."""
    own = Image.fromarray(((difference(edit, original, 2) > 30) * 255).astype(np.uint8))
    own = own.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(13)).filter(ImageFilter.MaxFilter(17))
    kept = np.asarray(crop.put_mask(own.filter(ImageFilter.GaussianBlur(3))), float) / 255
    later = np.asarray(later_parts().split()[3], float) / 255
    layer = layer.copy()
    layer.putalpha(Image.fromarray((np.asarray(layer.split()[3], float) * (1 - later * (1 - kept))).round().astype(np.uint8)))
    return layer


# 1. Decor: the first visit (targets of the second search patched over) with its pale decor repainted. The layer
#    lies directly on the scene, below every patch, so it never covers a patch of the released room.
visit_sent = with_patches(scene, story, exact=False)
first_painted = [item_id for item_id in first if item_id in spec['decorTargets']]
clear = footprint([item_id for item_id in first + story if item_id not in first_painted])
decor = Image.new('RGBA', scene.size, (0, 0, 0, 0))
edits = {}
for name, part in spec['decor'].items():
    crop = Crop(part['crop'])
    original = send(crop, visit_sent, f'input-decor-{name}.png', part['inputSha256'])
    if not os.path.exists(os.path.join(HERE, f'decor-{name}.png')):
        print(f'decor {name}: no picture yet, only its input')
        continue
    edit = fit(source(f'decor-{name}.png'), original)
    edits[name] = (crop, edit)
    changed = Image.fromarray(((difference(edit, original, 2) > part['threshold']) * 255).astype(np.uint8))
    changed = changed.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(2 * part['grow'] + 1))
    region = np.minimum(np.asarray(changed), np.asarray(polygon(SIZE, part['area'])))
    for target in part.get('targets', {}).values():  # a target painted again keeps the layer opaque around it
        region = np.maximum(region, np.asarray(polygon(SIZE, target)))
    region = Image.fromarray(region).filter(ImageFilter.GaussianBlur(part['blur']))
    layer, (mean, p95) = cut_layer(crop, edit, original, region, clear)
    print(f'decor {name}: seam mean {mean:.1f}, 95th percentile {p95:.0f} (crop pixels)')
    decor.alpha_composite(layer)
decor = ship(decor, os.path.abspath(os.path.join(HERE, 'decor-before.webp')))
over = np.asarray(decor.split()[3])[np.asarray(footprint([i for i in first + story if i not in first_painted], 0)) > 0]
print(f'decor alpha over the released patches that can still show: max {over.max()}')

# Targets of the first search inside the repainted decor: patches from a second picture without them.
print('first search targets painted again (scene pixels):')
for name, part in spec['decor'].items():
    if part.get('targets'):
        crop, edit = edits[name]
        cut_targets(crop, edit, fit(source(f'decor-{name}-without-{"-".join(part["targets"])}.png'), edit), part['targets'])

base = scene.copy()
base.alpha_composite(decor)
for item_id in first_painted:
    write_media(item_id, base)
visit = with_patches(base, story)
returning = with_patches(base, first)

# 2. The room after the resonance, painted on the room as the player finds it on returning.
change = spec['change']
crop = Crop(change['crop'])
original = send(crop, returning, 'input-change.png', change['inputSha256'])
layers = [('decor', decor)]
if os.path.exists(os.path.join(HERE, 'changed.png')):
    edit = fit(source('changed.png'), original)
    region = polygon(SIZE, change['outline'], 3)
    layer, (mean, p95) = cut_layer(crop, edit, original, region, footprint(story))
    layer = without_later(layer, crop, edit, original)
    print(f'change: seam mean {mean:.1f}, 95th percentile {p95:.0f} (crop pixels)')
    resonance = ship(layer, 'resonance.webp')
    covered = np.asarray(resonance.split()[3])[np.asarray(footprint(story, 0)) > 0]
    print(f'resonance alpha over the patches of the story targets: max {covered.max()}')
    layers.append(('resonance', resonance))
    if os.path.exists(os.path.join(HERE, 'changed-without-targets.png')):
        print('targets painted into the change (scene pixels):')
        removed = fit(source('changed-without-targets.png'), edit)
        taken = cut_targets(crop, edit, removed, change['targets'])
        far = np.ones(SIZE[::-1], bool)
        for points in change['targets'].values():
            far &= np.asarray(polygon(SIZE, points).filter(ImageFilter.MaxFilter(31))) == 0
        print(f'removal: {(difference(edit, removed, 2) * far > 25).sum()} px clearly changed away from the targets')
        changed_room = returning.copy()
        changed_room.alpha_composite(resonance)
        for item_id in change['targets']:
            write_media(item_id, changed_room)

# 2b. Whole figures. In the room a drawer front hides half of the doll and the soldier, and the picture's edge the drum.
#     The picture that flies into the list and stands in it shows the whole object: Codex painted each one alone and
#     complete on flat green (figures.png), from the sheet made below. It is keyed out, fitted onto the object as it
#     stands in the room, and its box is where the flight starts (`flight`). The patch and the hit mask stay as they are.
def key_out(picture):
    """The green key of tools/images/codex_cutout.py: alpha from the green surplus, the green spill removed."""
    a = np.asarray(picture.convert('RGB'), float)
    spill = np.clip(a[..., 1] - np.maximum(a[..., 0], a[..., 2]), 0, 255)
    full = np.percentile(spill, 99)
    alpha = np.clip(1 - (spill - 18) / (full * .82 - 18), 0, 1)
    rgb = np.clip((a - (1 - alpha[..., None]) * np.array([0, 255, 0], float)) / np.maximum(alpha, .05)[..., None], 0, 255)
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + 6)
    soft = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7))
    alpha = np.minimum(alpha * 255, np.asarray(soft, float))
    return Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8))


def main_part(figure):
    """Only the object itself: the run of filled columns and rows around its heaviest one. Specks the key left
    beside it in its cell (a thin stroke next to the hourglass) would otherwise widen its box."""
    a = np.asarray(figure.split()[3]).copy()
    for axis in (0, 1):
        filled = (a > 24).sum(axis) > 0
        centre = int(np.argmax((a > 24).sum(axis)))
        start, end = centre, centre
        while start > 0 and filled[start - 1:start].any():
            start -= 1
        while end < filled.size - 1 and filled[end + 1:end + 2].any():
            end += 1
        keep = np.zeros(filled.size, bool)
        keep[start:end + 1] = True
        if axis == 0:
            a[:, ~keep] = 0
        else:
            a[~keep, :] = 0
    out = figure.copy()
    out.putalpha(Image.fromarray(a))
    return out


def fit_figure(figure, shown, mask):
    """Scale and place the whole figure on the object as it stands in the room. Drawers and the picture's edge hide
    objects from below only, so the outline of the upper part decides: row by row, the left and right edges of the
    figure against those of the hit mask, shrunk back by the 4 px it was grown."""
    m = np.asarray(mask.filter(ImageFilter.MinFilter(9))) > 127
    ys, xs = np.nonzero(m)
    y0, y1 = ys.min(), ys.max() + 1
    count = max(8, int(.6 * (y1 - y0)))

    def outline(a, n):
        left, right = np.full(n, np.nan), np.full(n, np.nan)
        for r in range(min(n, a.shape[0])):
            hit = np.nonzero(a[r])[0]
            if hit.size:
                left[r], right[r] = hit[0], hit[-1]
        return left, right

    mask_left, mask_right = outline(m[y0:y0 + count], count)
    width = xs.max() + 1 - xs.min()
    lefts = np.arange(xs.min() - width, xs.max() + 1)
    best = None
    for w in range(max(4, int(width * .6)), int(width * 1.6) + 1):
        h = max(1, round(figure.height * w / figure.width))
        a = np.asarray(figure.resize((w, h), Image.LANCZOS).split()[3]) > 127
        for shift in range(-3, 4):
            own_left, own_right = np.full(count, np.nan), np.full(count, np.nan)
            l, r = outline(a, count + 3)
            for row in range(count):
                if 0 <= row - shift < count + 3:
                    own_left[row], own_right[row] = l[row - shift], r[row - shift]
            both = ~np.isnan(mask_left) & ~np.isnan(own_left)
            one = np.isnan(mask_left) ^ np.isnan(own_left)
            if both.sum() < count // 2:
                continue
            d = (np.abs(mask_left[both][:, None] - own_left[both][:, None] - lefts[None])
                 + np.abs(mask_right[both][:, None] - own_right[both][:, None] - lefts[None])).sum(0)
            cost = (d + 40 * one.sum()) / (both.sum() + one.sum())
            k = int(np.argmin(cost))
            if best is None or cost[k] < best[0]:
                best = (float(cost[k]), int(lefts[k]), int(y0 + shift), w, h)
    return best

if os.path.exists(os.path.join(HERE, 'figures.png')):
    figures = spec['figures']
    cell = (SIZE[0] // 4, SIZE[1] // 2)
    sources = {'change': source('changed.png').resize(SIZE, Image.LANCZOS), 'left': source('decor-left.png').resize(SIZE, Image.LANCZOS)}
    outlines = dict(change['targets'])
    outlines.update(spec['decor']['left']['targets'])
    sheet = Image.new('RGB', SIZE, (0, 255, 0))
    for index, (picture, item_id) in enumerate(figures['order']):
        xs, ys = [p[0] for p in outlines[item_id]], [p[1] for p in outlines[item_id]]
        box = (max(min(xs) - 18, 0), max(min(ys) - 18, 0), min(max(xs) + 18, SIZE[0]), min(max(ys) + 18, SIZE[1]))
        piece = sources[picture].crop(box)
        scale = min((cell[0] - 90) / piece.width, (cell[1] - 90) / piece.height, 2.6)
        piece = piece.resize((round(piece.width * scale), round(piece.height * scale)), Image.LANCZOS)
        sheet.paste(piece, ((index % 4) * cell[0] + (cell[0] - piece.width) // 2, (index // 4) * cell[1] + (cell[1] - piece.height) // 2))
    sent = checksum(save(sheet, 'input-figures.png'))
    print('input-figures.png:', 'matches the one sent to Codex' if sent == figures['inputSha256'] else f'DIFFERS ({sent})')
    whole = key_out(source('figures.png').resize(SIZE, Image.LANCZOS))
    shown_in = {'change': changed_room, 'left': base}
    print('whole figures (scene pixels):')
    for index, (picture, item_id) in enumerate(figures['order']):
        x, y = (index % 4) * cell[0], (index // 4) * cell[1]
        figure = whole.crop((x, y, x + cell[0], y + cell[1]))
        figure = main_part(figure)
        figure = figure.crop(figure.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())
        cost, left, top, w, h = fit_figure(figure, shown_in[picture], painted[item_id]['mask'])
        painted[item_id]['flight'] = [left, top, left + w - 1, top + h - 1]
        folder = os.path.join(OUT, 'items', item_id)
        width = min(2 * w, figure.width)
        figure.resize((width, round(width * figure.height / figure.width)), Image.LANCZOS).save(
            os.path.join(folder, 'sprite.webp'), 'WEBP', quality=90, method=6)
        icon = figure.copy()
        icon.thumbnail((192, 192), Image.LANCZOS)
        icon.save(os.path.join(folder, 'icon.webp'), 'WEBP', quality=90, method=6)
        print(f'  {item_id}: whole {w}x{h} at {left},{top} (visible box {painted[item_id]["bbox"]}), fit {cost:.1f}')


# The decor as the game shows it.
shipped = decor.copy()
shipped.alpha_composite(later_parts())
ship(shipped, 'decor.webp')

# 3. The preview's item data, from the outlines and the cut targets.
names = spec['names']
items = []
for item_id, entry in painted.items():
    data = {'id': item_id, 'bbox': entry['bbox'], 'patch': entry['patch']}
    if 'flight' in entry:
        data['flight'] = entry['flight']
    if item_id not in room:
        data.update({'name': names[item_id], 'sign': True})
    items.append(data)
note = ('Made by assets-src/stillgrund/cabinet-resonance/build.py (see cabinet-resonance.md): targets with pictures of the '
        'preview\'s own. An entry with a name is new; `sign` means it is painted into the change of the room and shows with it.')
with open(os.path.join(OUT, 'items.json'), 'w', encoding='utf-8', newline='\n') as file:
    file.write('{\n  "note": ' + json.dumps(note) + ',\n  "items": [\n' +
               ',\n'.join('    ' + json.dumps(item, ensure_ascii=False) for item in items) + '\n  ]\n}\n')
for folder in os.listdir(os.path.join(OUT, 'items')):
    if folder not in painted:
        shutil.rmtree(os.path.join(OUT, 'items', folder))

# 4. Review pictures at half size.
def marked(picture, ids, colour):
    picture = picture.copy()
    for item_id in ids:
        edge = mask_of(item_id).point(lambda v: 255 if v > 127 else 0)
        ring = Image.fromarray(((np.asarray(edge.filter(ImageFilter.MaxFilter(9))) > 0) & (np.asarray(edge) == 0)).astype(np.uint8) * 255)
        picture.paste(colour, (0, 0), ring)
    return picture


reviews = [('1-first-visit-before', with_patches(scene, story)), ('2-first-visit-after', visit),
           ('3-first-visit-marked', marked(visit, first, (255, 0, 255, 255))),
           ('4-first-search-found', returning)]
if len(layers) > 1:
    after = returning.copy()
    after.alpha_composite(layers[1][1])
    found = with_patches(returning, story)
    found.alpha_composite(layers[1][1])
    found = with_patches(found, list(change['targets']))
    tidied = with_patches(returning, story)
    reviews += [('5-changed', after), ('6-changed-marked', marked(after, story + list(change['targets']), (255, 0, 255, 255))),
                ('7-changed-all-found', found), ('8-after-the-search', tidied)]
for name, picture in reviews:
    save(picture.convert('RGB').resize(HALF, Image.LANCZOS), f'review/{name}.png')
