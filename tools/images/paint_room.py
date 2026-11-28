"""Build a hidden-object room with the "paint in, take out" method (see docs/LEARNINGS.md).

1. paint   – one image of the room WITH all items painted in (same style, size and light as everything else)
2. remove  – one edit that removes all items; `remove --only a,b` removes just these from the latest empty image
3. regions – diff each removal against its input, write numbered region overlays for review
4. assign  – write the item → region mapping by hand after looking at the overlays:
             assign brass-bezel=1:3 quill=1:23 ... ; `--scrub 1:52` removes a duplicate from the scene
5. export  – scene, masks, sprites, patches, icons and room.json into public/missions/<mission>/rooms/<room>/

Usage: python3 tools/images/paint_room.py <mission> <room> <step> [args]
State, prompts and costs: assets-src/missions/<mission>/rooms/<room>.paint.json; raw images: raw/<room>/ (git-ignored).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MODEL = 'google/gemini-nano-banana-2.1'
STYLE = ("Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, "
         "warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Wide 16:9.")


class Room:
    def __init__(self, mission, room):
        self.mission, self.room = mission, room
        self.src = os.path.join(ROOT, 'assets-src', 'missions', mission)
        self.raw = os.path.join(self.src, 'raw', room)
        self.state_path = os.path.join(self.src, 'rooms', f'{room}.paint.json')
        self.out = os.path.join(ROOT, 'public', 'missions', mission, 'rooms', room)
        os.makedirs(self.raw, exist_ok=True)
        self.plan = json.load(open(os.path.join(self.src, 'plan.json')))
        self.spec = next(r for r in self.plan['rooms'] if r['id'] == room)
        self.s = json.load(open(self.state_path)) if os.path.exists(self.state_path) else {'passes': [], 'cost': 0, 'assign': {}, 'scrub': []}

    def save(self):
        os.makedirs(os.path.dirname(self.state_path), exist_ok=True)
        json.dump(self.s, open(self.state_path, 'w'), indent=2)

    def path(self, name):
        return os.path.join(self.raw, name)

    def gen(self, prompt, out, inputs=()):
        cmd = ['python3', os.path.join(ROOT, 'tools', 'images', 'or_image.py'), '--model', MODEL, '--size', '2K',
               '--prompt', prompt, '--out', self.path(out)]
        for i in inputs:
            cmd += ['--input', self.path(i)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        print(r.stdout.strip(), r.stderr.strip())
        if r.returncode:
            sys.exit(1)
        try:
            self.s['cost'] += float(r.stdout.split('cost=')[1].split()[0])
        except (IndexError, ValueError):
            pass


def item_list(items):
    return '; '.join(it['look'] for it in items)


def step_paint(room, args):
    items = room.spec['items']
    prompt = (f"{STYLE} {room.spec['brief']} {room.plan.get('variety', '')} "
              f"This is a hidden-object scene. Among the many decorative objects, these small objects are also somewhere in the room, "
              f"each exactly once: {item_list(items)}. Paint them in exactly the same style, lighting and level of detail as everything "
              "else, so they blend in naturally. Each one is small and at a realistic real-world size relative to the furniture. "
              "Spread them over the whole picture, each fully visible, none overlapping another. The room is densely cluttered with "
              "many other small decorative objects so these do not stand out. " + (args.hint or ''))
    n = len([p for p in os.listdir(room.raw) if p.startswith('full')]) + 1
    room.gen(prompt, f'full{n}.png')
    room.s.update({'full': f'full{n}.png', 'paint_prompt': prompt, 'passes': [], 'assign': {}, 'scrub': []})
    room.save()


def step_remove(room, args):
    if 'full' not in room.s:
        sys.exit('run paint first')
    ids = args.only.split(',') if args.only else [it['id'] for it in room.spec['items']]
    looks = item_list([it for it in room.spec['items'] if it['id'] in ids])
    src = room.s['passes'][-1]['output'] if args.only and room.s['passes'] else room.s['full']
    prompt = ("Edit this image: remove exactly these objects from the scene and fill each spot with the plausible background or "
              f"surface behind it, painted seamlessly in the same style and lighting: {looks}. {args.hint or ''} If one of these "
              "objects is not in the image, skip it. Do NOT remove, move or change anything else. Keep everything else identical.")
    out = f'empty{len(room.s["passes"]) + 1}.png'
    room.gen(prompt, out, [src])
    room.s['passes'].append({'input': src, 'output': out, 'items': ids, 'prompt': prompt})
    room.save()
    step_regions(room, args)


def diff_labels(a, b, threshold):
    a = np.asarray(a).astype(np.int16)
    b = np.asarray(b).astype(np.int16)
    d = np.abs(a - b).max(axis=2)
    db = np.asarray(Image.fromarray(d.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)))
    m = ndimage.binary_fill_holes(ndimage.binary_closing(ndimage.binary_opening(db > threshold, iterations=2), iterations=4))
    return ndimage.label(m)[0]


def labels_for(room, i, threshold):
    p = room.s['passes'][i]
    cache = room.path(f'pass{i + 1}-labels.npy')
    if not os.path.exists(cache):
        lab = diff_labels(Image.open(room.path(p['input'])).convert('RGB'), Image.open(room.path(p['output'])).convert('RGB'), threshold)
        np.save(cache, lab)
    return np.load(cache)


def step_regions(room, args):
    full = Image.open(room.path(room.s['full'])).convert('RGB')
    for i, _ in enumerate(room.s['passes']):
        lab = labels_for(room, i, args.threshold)
        img = full.copy()
        arr = np.asarray(img).copy()
        ids, counts = np.unique(lab[lab > 0], return_counts=True)
        big = [int(k) for k, c in zip(ids, counts) if c >= 800]
        for k in big:
            o = lab == k
            arr[o ^ ndimage.binary_erosion(o, iterations=4)] = [255, 0, 255]
        img = Image.fromarray(arr)
        dr = ImageDraw.Draw(img)
        for k in big:
            ys, xs = np.where(lab == k)
            dr.text((int(xs.min()), max(0, int(ys.min()) - 30)), f'{i + 1}:{k}', fill=(255, 255, 0))
        out = room.path(f'pass{i + 1}-regions.jpg')
        img.resize((1600, int(1600 * img.height / img.width))).save(out, quality=88)
        print('review:', out)


def step_assign(room, args):
    for a in args.rest:
        item, ref = a.split('=')
        room.s['assign'][item] = [[int(x) for x in r.split(':')] for r in ref.split('+')]
    if args.scrub:
        room.s['scrub'] = [[int(x) for x in r.split(':')] for r in args.scrub.split(',')]
    missing = [it['id'] for it in room.spec['items'] if it['id'] not in room.s['assign']]
    print('assigned:', len(room.s['assign']), 'missing:', missing)
    room.save()


def refine(mask, full, clean, window_px=60, threshold=14):
    """Grow a coarse item mask to the whole object: every pixel near it that differs between the image with and
    without the item belongs to it. Holes are filled and the result is closed, so the patch hides the complete
    object and every visible part of it is clickable."""
    a = np.asarray(full).astype(np.int16)
    b = np.asarray(clean).astype(np.int16)
    d = np.abs(a - b).max(axis=2)
    db = np.asarray(Image.fromarray(d.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5)))
    window = ndimage.binary_dilation(mask, iterations=window_px)
    near = (db > threshold) & window
    near = ndimage.binary_closing(near | mask, iterations=6)
    lab, n = ndimage.label(near)
    keep = np.isin(lab, np.unique(lab[mask & (lab > 0)]))
    return ndimage.binary_fill_holes(ndimage.binary_closing(keep | mask, iterations=4))


def soft(o, dil=5, blur=3):
    return Image.fromarray((ndimage.binary_dilation(o, iterations=dil) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))


def step_export(room, args):
    missing = [it['id'] for it in room.spec['items'] if it['id'] not in room.s['assign']]
    if missing:
        sys.exit(f'unassigned items: {missing}')
    full = Image.open(room.path(room.s['full'])).convert('RGB')
    W, H = full.size
    outputs = [Image.open(room.path(p['output'])).convert('RGB').resize((W, H)) for p in room.s['passes']]
    mask_of = lambda refs: np.logical_or.reduce([labels_for(room, p - 1, args.threshold) == k for p, k in refs])
    scene = full
    for p, k in room.s['scrub']:  # duplicates of items are removed from the playable scene
        scene = Image.composite(outputs[p - 1], scene, soft(labels_for(room, p - 1, args.threshold) == k))
    clean = scene.copy()
    masks = {}
    for item, refs in room.s['assign'].items():
        src = outputs[refs[0][0] - 1]
        masks[item] = refine(mask_of(refs), scene, src)
        clean = Image.composite(src, clean, soft(masks[item]))
    os.makedirs(os.path.join(room.out, 'items'), exist_ok=True)
    old = json.load(open(os.path.join(room.out, 'room.json'))) if os.path.exists(os.path.join(room.out, 'room.json')) else {}
    for d in os.listdir(os.path.join(room.out, 'items')):
        shutil.rmtree(os.path.join(room.out, 'items', d))
    scene.save(os.path.join(room.out, 'scene.webp'), quality=86)
    scene.resize((1376, 768), Image.LANCZOS).save(os.path.join(room.out, 'scene-1376.webp'), quality=84)
    scene.resize((640, 357), Image.LANCZOS).save(os.path.join(room.out, 'thumb.webp'), quality=80)
    items = []
    for spec in room.spec['items']:
        o = masks[spec['id']]
        ys, xs = np.where(o)
        x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())
        px0, py0, px1, py1 = max(0, x0 - 12), max(0, y0 - 12), min(W - 1, x1 + 12), min(H - 1, y1 + 12)
        d = os.path.join(room.out, 'items', spec['id'])
        os.makedirs(d)
        Image.fromarray((o * 255).astype(np.uint8)).resize((1376, 768), Image.NEAREST).save(os.path.join(d, 'mask.png'), optimize=True)
        patch = clean.convert('RGBA').crop((px0, py0, px1 + 1, py1 + 1))
        patch.putalpha(soft(o).crop((px0, py0, px1 + 1, py1 + 1)))
        patch.save(os.path.join(d, 'patch.webp'), quality=88)
        sprite = scene.convert('RGBA').crop((x0, y0, x1 + 1, y1 + 1))
        sprite.putalpha(Image.fromarray((o * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)).crop((x0, y0, x1 + 1, y1 + 1)))
        sprite.save(os.path.join(d, 'sprite.webp'), quality=88)
        icon = sprite.copy()
        icon.thumbnail((256, 256))
        icon.save(os.path.join(d, 'icon.webp'), quality=88)
        items.append({'id': spec['id'], 'bbox': [x0, y0, x1, y1], 'patch': [px0, py0, px1, py1],
                      'inventory': bool(spec.get('inventory')), 'key': bool(spec.get('key'))})
    out = {'id': room.room, 'scene': {'width': W, 'height': H}, 'items': items,
           'interactions': old.get('interactions', []), 'enter': f'{room.room}-enter', 'leave': f'{room.room}-leave'}
    if 'minigame' in old:
        out['minigame'] = old['minigame']
    json.dump(out, open(os.path.join(room.out, 'room.json'), 'w'), indent=2)
    room.save()
    print('exported', len(items), 'items; interactions kept:', len(out['interactions']), '(check their bboxes against the new scene)')


STEPS = {'paint': step_paint, 'remove': step_remove, 'regions': step_regions, 'assign': step_assign, 'export': step_export}

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('mission')
    ap.add_argument('room')
    ap.add_argument('step', choices=STEPS)
    ap.add_argument('rest', nargs='*', help='assign: ITEM=PASS:REGION[+PASS:REGION] …')
    ap.add_argument('--only', help='remove: comma-separated item ids for a follow-up removal')
    ap.add_argument('--hint', help='paint/remove: extra prompt text')
    ap.add_argument('--scrub', help='assign: PASS:REGION,… duplicates to take out of the scene')
    ap.add_argument('--threshold', type=int, default=40, help='diff threshold; lower (e.g. 18) for dark scenes')
    a = ap.parse_args()
    STEPS[a.step](Room(a.mission, a.room), a)
