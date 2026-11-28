"""Build one hidden-object room of a mission from assets-src/missions/<mission>/plan.json (grid approach).

Usage:
  python3 tools/images/build_room.py <mission> <room> <step> [options]

Steps (run in this order; each skips work whose output already exists, --force makes a new version):
  scene              Generate the EMPTY room at 2K (style + variety + brief, none of the target items).
  sheets             Generate item sheets (max 6 items each, 3x2 grid on flat light grey) and find the objects.
  place              One edit per sheet: [current scene, sheet] → hide the items. Each pass is diffed against its
                     own input; regions are assigned to items automatically by matching against the sheet
                     (a suggestion: verify with `review`). Pass k+1 starts from the scene plus the accepted
                     regions of passes 1..k.
  review             Write review images to raw/<room>/review/: overlay.png (all item outlines), one
                     before/after strip per item, and per pass all regions numbered (passN-regions.png).
  assign ITEM=REF .. Set an item's region by hand. REF is <pass>:<n>[+<n>…], e.g. lodestone=2:3 or monocle=1:4+7;
                     passes are "1", "2", … or the name of a fix pass ("fix-monocle-1").
  fix ITEM [--hint]  Single-item edit: scene with every other item + this item's sheet cut-out; the largest
                     changed region becomes the item (reassign with `assign` if needed).
  spots              Interactions only: reads rooms/<room>.spots.json ({"<id>": [x0,y0,x1,y1]} in scene pixels,
                     written by the operator after looking at review/scene-grid.png); writes a template if missing.
  export             Write public/missions/<mission>/rooms/<room>/ (scene, thumbs, items, room.json).
  cover              Write the mission cover.webp (1600x900) and social.webp (1200x630) from this room's scene.
  status             Show what exists, assignments and the money spent.

Every prompt, the chosen raw files and the item→region assignment are stored in
assets-src/missions/<mission>/rooms/<room>.json; raw images live in assets-src/missions/<mission>/raw/<room>/.
"""
import argparse
import json
import math
import os
import shutil
import sys

import numpy as np
from PIL import Image
from scipy.optimize import linear_sum_assignment

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
import room_images as ri  # noqa: E402

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
SCENE_SIZE = (2752, 1536)
SHEET_MAX, SHEET_COLS, SHEET_ROWS = 6, 3, 2
PATCH_MARGIN = 12

SCENE_PROMPT = (
    "{style}\n{variety}\n\nRoom: {brief}\n\n"
    "Make the room busy and richly detailed with lots of decor, as in a hidden-object game, but leave a number of "
    "free, uncluttered spots on shelves, surfaces and the floor where small objects could be added later. "
    "{spots}"
    "IMPORTANT: none of the following objects may appear anywhere in the picture: {excluded}."
)
SHEET_PROMPT = (
    "{style_short}\n\nAn item sheet: exactly {n} separate objects arranged in a {cols}x{rows} grid with lots of empty "
    "space between them, on a plain flat light-grey background (#DEDEDE). No shadows on the background, no frames, "
    "no labels, no text. Each object shown whole, in a three-quarter view, painted in the same soft painterly "
    "hidden-object style with warm lighting matching this room: {palette}. Muted, natural colours, no glow.\n"
    "Objects, row by row from top left:\n{items}"
)
PLACE_PROMPT = (
    "Image 1 is a hidden-object game room, image 2 a sheet with {n} objects. Hide exactly these {n} objects from "
    "image 2 in the room of image 1, each object exactly once and each in a different EMPTY spot spread over the "
    "whole room: {items}. Give each a realistic size relative to the furniture, let each partly blend in with its "
    "surroundings but stay recognizable, and paint them in the same painted style and lighting as the room. "
    "Do NOT remove, replace or alter any existing object. Keep everything else in image 1 identical: same "
    "composition, framing, colours and all other objects unchanged."
)
FIX_PROMPT = (
    "Image 1 is a hidden-object game room, image 2 shows one object: {look}. Hide exactly this one object in the "
    "room of image 1 in an EMPTY spot{hint}, at a realistic size relative to the furniture, partly blending in but "
    "recognizable, in the same painted style and lighting. Do NOT remove, replace or alter any existing object. "
    "Keep everything else in image 1 identical."
)


# ---------------------------------------------------------------- state

class Room:
    def __init__(self, mission, room_id):
        self.mission = mission
        self.src = os.path.join(REPO, "assets-src", "missions", mission)
        plan = json.load(open(os.path.join(self.src, "plan.json")))
        self.plan = plan
        rooms = {r["id"]: r for r in plan["rooms"]}
        if room_id not in rooms:
            raise SystemExit(f"room {room_id!r} not in plan.json (has: {', '.join(rooms)})")
        self.room = rooms[room_id]
        self.id = room_id
        self.items = {i["id"]: i for i in self.room["items"]}
        self.raw = os.path.join(self.src, "raw", room_id)
        self.review_dir = os.path.join(self.raw, "review")
        self.state_path = os.path.join(self.src, "rooms", f"{room_id}.json")
        self.spots_path = os.path.join(self.src, "rooms", f"{room_id}.spots.json")
        self.out = os.path.join(REPO, "public", "missions", mission, "rooms", room_id)
        os.makedirs(self.raw, exist_ok=True)
        os.makedirs(os.path.dirname(self.state_path), exist_ok=True)
        self.s = json.load(open(self.state_path)) if os.path.exists(self.state_path) else {
            "mission": mission, "room": room_id, "model": ri.MODEL,
            "prompts": {}, "raw": {}, "sheets": [], "passes": {}, "items": {}, "cost": 0.0, "log": []}

    def save(self):
        with open(self.state_path, "w") as f:
            json.dump(self.s, f, indent=2, ensure_ascii=False)
            f.write("\n")

    def path(self, name):
        return os.path.join(self.raw, name)

    def next_name(self, stem):
        k = 1
        while os.path.exists(self.path(f"{stem}-{k}.png")):
            k += 1
        return f"{stem}-{k}.png"

    def gen(self, key, prompt, name, inputs=()):
        """Generate one image, store its prompt under `key` and add the cost."""
        print(f"[{key}] generating {name} …")
        self.s["prompts"][key] = prompt
        self.save()
        cost = ri.generate(prompt, self.path(name), [self.path(i) for i in inputs])
        self.s["cost"] = round(self.s["cost"] + cost, 4)
        self.s["log"].append({"key": key, "file": name, "inputs": list(inputs), "cost": cost})
        self.save()

    def img(self, name):
        return ri.load_rgb(self.path(name), SCENE_SIZE)

    # -- composites
    def item_mask(self, item_id):
        a = self.s["items"][item_id]
        p = self.s["passes"][a["pass"]]
        labels = np.asarray(Image.open(self.path(p["labels"])))
        return np.isin(labels, a["regions"])

    def composite(self, exclude=(), passes=None):
        """Clean scene + accepted item regions (optionally only from some passes, without some items)."""
        img = self.img(self.s["raw"]["scene"])
        for item_id in self.room_order():
            a = self.s["items"].get(item_id)
            if not a or item_id in exclude or (passes is not None and a["pass"] not in passes):
                continue
            img = ri.paste_region(img, self.img(self.s["passes"][a["pass"]]["output"]), self.item_mask(item_id))
        return img

    def room_order(self):
        return [i["id"] for i in self.room["items"]]

    def sheet_groups(self):
        ids = self.room_order()
        n = math.ceil(len(ids) / SHEET_MAX)
        size = math.ceil(len(ids) / n)
        return [ids[k:k + size] for k in range(0, len(ids), size)]


def look_list(room, ids):
    return "; ".join(f"{room.items[i]['en'].lower()} ({room.items[i]['look']})" for i in ids)


# ---------------------------------------------------------------- steps

def step_scene(room, args):
    if room.s["raw"].get("scene") and not args.force:
        print("scene exists:", room.s["raw"]["scene"]); return
    spots = ""
    if room.room.get("interactions"):
        spots = "The room must clearly show these spots: " + "; ".join(i["spot"] for i in room.room["interactions"]) + ". "
    prompt = SCENE_PROMPT.format(style=room.plan["style"], variety=room.plan.get("variety", ""), brief=room.room["brief"],
                                 spots=spots, excluded="; ".join(i["en"].lower() for i in room.room["items"]))
    if args.hint:  # sharper prompt for a regeneration (scene --force --hint "...")
        prompt += "\n" + args.hint
    name = room.next_name("scene")
    room.gen("scene", prompt, name)
    room.s["raw"]["scene"] = name
    room.save()
    print("Look at it:", room.path(name))


def palette_of(room):
    b = room.room["brief"]
    # The sentence of the brief that names the palette/light keeps sheets in the room's colours.
    parts = [s.strip() for s in b.split(".") if any(w in s.lower() for w in ("light", "warm", "colour", "color", "palette", "brass", "blue", "green"))]
    return ". ".join(parts[:2]) or b


def step_sheets(room, args):
    groups = room.sheet_groups()
    style_short = room.plan["style"].split(". ")[0] + "."
    for k, ids in enumerate(groups, 1):
        have = next((sh for sh in room.s["sheets"] if sh["n"] == k), None)
        if have and not args.force:
            print(f"sheet {k} exists:", have["file"]); continue
        rows = SHEET_ROWS if len(ids) > SHEET_COLS else 1
        items = "\n".join(f"{j}. {room.items[i]['en']}: {room.items[i]['look']}" for j, i in enumerate(ids, 1))
        prompt = SHEET_PROMPT.format(style_short=style_short, n=len(ids), cols=SHEET_COLS, rows=rows,
                                     palette=palette_of(room), items=items)
        name = room.next_name(f"sheet{k}")
        room.gen(f"sheet-{k}", prompt, name)
        room.s["sheets"] = [sh for sh in room.s["sheets"] if sh["n"] != k] + [{"n": k, "file": name, "items": ids}]
        room.s["sheets"].sort(key=lambda sh: sh["n"])
        room.save()
    for sh in room.s["sheets"]:
        sheet = Image.open(room.path(sh["file"])).convert("RGB")
        rows = SHEET_ROWS if len(sh["items"]) > SHEET_COLS else 1
        boxes, bg = ri.sheet_objects(sheet, len(sh["items"]), rows, SHEET_COLS)
        sh["boxes"] = dict(zip(sh["items"], boxes))
        sh["bg"] = [int(v) for v in bg]
        prev = ri.outline_overlay(sheet, [box_mask(sheet.size, b) for b in boxes], sh["items"])
        os.makedirs(room.review_dir, exist_ok=True)
        prev.save(os.path.join(room.review_dir, f"sheet{sh['n']}-boxes.png"))
    room.save()
    print("Check the object boxes in", room.review_dir, "(sheetN-boxes.png); edit 'boxes' in the room json if wrong.")


def box_mask(size, b):
    m = np.zeros((size[1], size[0]), bool)
    m[b[1]:b[3] + 1, b[0]:b[2] + 1] = True
    return m


def sheet_icon(room, item_id, max_size=256):
    for sh in room.s["sheets"]:
        if item_id in sh["boxes"]:
            sheet = Image.open(room.path(sh["file"])).convert("RGB")
            return ri.cut_icon(sheet, sh["boxes"][item_id], np.array(sh["bg"]), max_size=max_size)
    raise SystemExit(f"{item_id} is on no sheet")


def features(rgb, alpha):
    """Colour/shape signature used to match diff regions to sheet objects."""
    px = rgb[alpha > 0.5].astype(float)
    if len(px) == 0:
        return np.zeros(8)
    ys, xs = np.where(alpha > 0.5)
    aspect = math.log((np.ptp(xs) + 1) / (np.ptp(ys) + 1))
    mean, std = px.mean(axis=0) / 255, px.std(axis=0) / 255
    return np.concatenate([mean, std[:1] * 0.5, [aspect * 0.15], [px.mean() / 255 - px.min(axis=1).mean() / 255]])


def suggest(room, pass_name, ids, regions, labels, after):
    """Assign the largest regions to the pass's items by matching colour and shape against the sheet."""
    cand = regions[: max(len(ids) + 4, len(ids))]
    if not cand:
        return {}
    ia = np.asarray(after)
    reg_f = []
    for r in cand:
        x0, y0, x1, y1 = r["bbox"]
        reg_f.append(features(ia[y0:y1 + 1, x0:x1 + 1], (labels[y0:y1 + 1, x0:x1 + 1] == r["n"]).astype(float)))
    item_f = []
    for i in ids:
        ic = np.asarray(sheet_icon(room, i, max_size=512)).astype(float)
        item_f.append(features(ic[..., :3], ic[..., 3] / 255))
    cost = np.array([[np.abs(f - g).sum() for g in reg_f] for f in item_f])
    # Prefer large regions: the real items dominate, noise blobs are small.
    big = np.array([r["area"] for r in cand], float)
    cost += 0.15 * (1 - np.sqrt(big / big.max()))[None, :]
    rows, cols = linear_sum_assignment(cost)
    return {ids[r]: [cand[c]["n"]] for r, c in zip(rows, cols)}


# Diff threshold for item regions; set from --threshold (dark scenes need a lower value, e.g. 18).
DIFF_THRESHOLD = 40


def run_pass(room, pass_name, input_img, input_name, output_name, ids, prompt_key, prompt, sheet_input):
    input_img.save(room.path(input_name))
    if not os.path.exists(room.path(output_name)):
        room.gen(prompt_key, prompt, output_name, [input_name, sheet_input])
    after = room.img(output_name)
    labels, regions = ri.diff_regions(input_img, after, threshold=DIFF_THRESHOLD)
    lab_name = f"{pass_name}-labels.png"
    Image.fromarray(labels.astype(np.uint8)).save(room.path(lab_name))
    room.s["passes"][pass_name] = {"input": input_name, "output": output_name, "labels": lab_name,
                                   "items": ids, "regions": regions[:30]}
    print(f"  pass {pass_name}: {len(regions)} regions, areas {[r['area'] for r in regions[:len(ids) + 3]]}")
    return labels, regions, after


def step_place(room, args):
    if not room.s["raw"].get("scene") or not room.s["sheets"]:
        raise SystemExit("run scene and sheets first")
    for sh in room.s["sheets"]:
        pass_name = str(sh["n"])
        p = room.s["passes"].get(pass_name)
        if p and not args.force:
            print(f"pass {pass_name} exists:", p["output"]); continue
        earlier = [str(s["n"]) for s in room.s["sheets"] if s["n"] < sh["n"]]
        missing = [i for s in room.s["sheets"] if str(s["n"]) in earlier for i in s["items"] if i not in room.s["items"]]
        if missing:
            raise SystemExit(f"assign {missing} before pass {pass_name}")
        inp = room.composite(passes=earlier)
        prompt = PLACE_PROMPT.format(n=len(sh["items"]), items=look_list(room, sh["items"]))
        out = room.next_name(f"pass{pass_name}") if args.force or p is None else p["output"]
        labels, regions, after = run_pass(room, pass_name, inp, f"pass{pass_name}-input.png", out, sh["items"],
                                          f"place-{pass_name}", prompt, sh["file"])
        for item_id, regs in suggest(room, pass_name, sh["items"], regions, labels, after).items():
            room.s["items"][item_id] = {"pass": pass_name, "regions": regs, "verified": False}
        room.save()
        write_pass_review(room, pass_name)
    print("Now run `review` and check every item; correct with `assign`, retry with `fix`.")


def step_fix(room, args):
    item_id = args.rest[0] if args.rest else None
    if item_id not in room.items:
        raise SystemExit("usage: fix <item-id> [--hint 'on the lower shelf left']")
    k = 1
    while f"fix-{item_id}-{k}" in room.s["passes"]:
        k += 1
    pass_name = f"fix-{item_id}-{k}"
    inp = room.composite(exclude=[item_id])
    sheet_name = f"{pass_name}-sheet.png"
    ri.on_grey(sheet_icon(room, item_id, max_size=1024)).save(room.path(sheet_name))
    hint = f" ({args.hint})" if args.hint else ""
    prompt = FIX_PROMPT.format(look=room.items[item_id]["look"], hint=hint)
    labels, regions, after = run_pass(room, pass_name, inp, f"{pass_name}-input.png", f"{pass_name}.png", [item_id],
                                      pass_name, prompt, sheet_name)
    if regions:
        room.s["items"][item_id] = {"pass": pass_name, "regions": [1], "verified": False}
    room.save()
    write_pass_review(room, pass_name)
    step_review(room, args)


def step_assign(room, args):
    for a in args.rest:
        item_id, ref = a.split("=", 1)
        pass_name, regs = ref.rsplit(":", 1)
        if item_id not in room.items or pass_name not in room.s["passes"]:
            raise SystemExit(f"unknown item or pass in {a!r}")
        room.s["items"][item_id] = {"pass": pass_name, "regions": [int(r) for r in regs.split("+")], "verified": True}
        print(f"{item_id} ← pass {pass_name} regions {regs}")
    if args.verified:
        for v in room.s["items"].values():
            v["verified"] = True
        print("all assignments marked verified")
    room.save()


def write_pass_review(room, pass_name):
    p = room.s["passes"][pass_name]
    os.makedirs(room.review_dir, exist_ok=True)
    labels = np.asarray(Image.open(room.path(p["labels"])))
    after = room.img(p["output"])
    regs = [r for r in p["regions"] if r["area"] >= 400][:len(p["items"]) + 8]
    owner = {r: i for i, a in room.s["items"].items() if a["pass"] == pass_name for r in a["regions"]}
    ov = ri.outline_overlay(after, [labels == r["n"] for r in regs],
                            [f"{r['n']}" + (f" {owner[r['n']]}" if r["n"] in owner else "") for r in regs])
    ov.save(os.path.join(room.review_dir, f"{pass_name}-regions.png"))


def step_review(room, args):
    os.makedirs(room.review_dir, exist_ok=True)
    final = room.composite()
    ids = [i for i in room.room_order() if i in room.s["items"]]
    masks = [room.item_mask(i) for i in ids]
    ov = ri.outline_overlay(final, masks, ids)
    ov.save(os.path.join(room.review_dir, "overlay.png"))
    ov.resize((1376, 768), Image.LANCZOS).save(os.path.join(room.review_dir, "overlay-1376.png"))
    strips = []
    for i, m in zip(ids, masks):
        a = room.s["items"][i]
        before = room.composite(exclude=[i])
        x0, y0, x1, y1 = ri.bbox_of(m)
        title = f"{i}  ({a['pass']}:{'+'.join(map(str, a['regions']))}, {x1 - x0 + 1}x{y1 - y0 + 1}px)"
        strip = ri.before_after_strip(before, final, m, title)
        icon = sheet_icon(room, i, max_size=200)
        strip.paste(icon, (strip.width - icon.width - 6, 6), icon) if icon.height < strip.height - 6 else None
        strip.save(os.path.join(room.review_dir, f"item-{i}.png"))
        strips.append(strip.resize((strip.width // 2, strip.height // 2), Image.LANCZOS))
    ri.stack(strips, width=1700).save(os.path.join(room.review_dir, "items.png"))
    # Overlap check between items.
    for a in range(len(ids)):
        for b in range(a + 1, len(ids)):
            ov_px = int((masks[a] & masks[b]).sum())
            if ov_px:
                print(f"  WARNING overlap {ids[a]} / {ids[b]}: {ov_px} px")
    missing = [i for i in room.room_order() if i not in room.s["items"]]
    if missing:
        print("  unassigned:", ", ".join(missing))
    print("Review images in", room.review_dir, "(overlay.png, items.png, item-<id>.png, <pass>-regions.png)")


def step_spots(room, args):
    inter = room.room.get("interactions") or []
    if not inter:
        print("room has no interactions"); return
    grid = room.composite()
    from PIL import ImageDraw
    d = ImageDraw.Draw(grid)
    f = ri.font(24)
    for x in range(0, SCENE_SIZE[0], 100):
        d.line([(x, 0), (x, SCENE_SIZE[1])], fill=(255, 255, 255) if x % 500 == 0 else (120, 120, 120), width=1)
        d.text((x + 3, 3), str(x), fill=(255, 255, 0), font=f)
    for y in range(0, SCENE_SIZE[1], 100):
        d.line([(0, y), (SCENE_SIZE[0], y)], fill=(255, 255, 255) if y % 500 == 0 else (120, 120, 120), width=1)
        d.text((3, y + 3), str(y), fill=(255, 255, 0), font=f)
    os.makedirs(room.review_dir, exist_ok=True)
    grid.save(os.path.join(room.review_dir, "scene-grid.png"))
    if not os.path.exists(room.spots_path):
        json.dump({i["id"]: None for i in inter}, open(room.spots_path, "w"), indent=2)
        raise SystemExit(f"Wrote template {room.spots_path}: fill in [x0, y0, x1, y1] (scene pixels, see "
                         f"{room.review_dir}/scene-grid.png), then run spots again.")
    spots = json.load(open(room.spots_path))
    bad = [k for k in (i["id"] for i in inter) if not spots.get(k)]
    if bad:
        raise SystemExit(f"missing bboxes in {room.spots_path}: {bad}")
    room.s["spots"] = spots
    room.save()
    masks = [box_mask(SCENE_SIZE, spot_box(spots[i["id"]])) for i in inter]
    ri.outline_overlay(room.composite(), masks, [i["id"] for i in inter], color=(0, 255, 255)).save(
        os.path.join(room.review_dir, "spots.png"))
    print("spots stored; check", os.path.join(room.review_dir, "spots.png"))


def spot_box(v):
    return v["bbox"] if isinstance(v, dict) else v


def save_webp(img, path, quality=86):
    img.save(path, "WEBP", quality=quality, method=6)


def step_export(room, args):
    missing = [i for i in room.room_order() if i not in room.s["items"]]
    if missing:
        raise SystemExit(f"unassigned items: {missing}")
    unverified = [i for i, a in room.s["items"].items() if not a.get("verified")]
    if unverified and not args.force:
        raise SystemExit(f"not verified yet (look at review/, then `assign --verified`, or export --force): {unverified}")
    inter = room.room.get("interactions") or []
    if inter and not room.s.get("spots"):
        raise SystemExit("run the spots step first")
    os.makedirs(os.path.join(room.out, "items"), exist_ok=True)
    final = room.composite()
    W, H = final.size
    save_webp(final, os.path.join(room.out, "scene.webp"))
    save_webp(final.resize((1376, 768), Image.LANCZOS), os.path.join(room.out, "scene-1376.webp"))
    save_webp(final.resize((640, 360), Image.LANCZOS), os.path.join(room.out, "thumb.webp"), 82)
    # Remove item folders that are not part of this room (e.g. drafts).
    for d in os.listdir(os.path.join(room.out, "items")):
        if d not in room.items:
            shutil.rmtree(os.path.join(room.out, "items", d))
            print("removed stale item folder", d)
    items = []
    for i in room.room_order():
        m = room.item_mask(i)
        bbox = ri.bbox_of(m)
        patch = ri.grow(bbox, PATCH_MARGIN, W, H)
        d = os.path.join(room.out, "items", i)
        os.makedirs(d, exist_ok=True)
        Image.fromarray((m * 255).astype(np.uint8)).resize((1376, 768), Image.BOX).point(
            lambda v: 255 if v >= 128 else 0).convert("L").save(os.path.join(d, "mask.png"), optimize=True)
        crop = (bbox[0], bbox[1], bbox[2] + 1, bbox[3] + 1)
        sprite = final.copy()
        sprite.putalpha(ri.soft_alpha(m, dilate=0, feather=1))
        save_webp(sprite.crop(crop), os.path.join(d, "sprite.webp"), 90)
        clean = room.composite(exclude=[i])
        clean.putalpha(ri.soft_alpha(m))
        pc = (patch[0], patch[1], patch[2] + 1, patch[3] + 1)
        save_webp(clean.crop(pc), os.path.join(d, "patch.webp"), 90)
        save_webp(sheet_icon(room, i), os.path.join(d, "icon.webp"), 90)
        p = room.items[i]
        items.append({"id": i, "bbox": bbox, "patch": patch, "inventory": bool(p.get("inventory")), "key": bool(p.get("key"))})
    rj_path = os.path.join(room.out, "room.json")
    old = json.load(open(rj_path)) if os.path.exists(rj_path) else {}
    interactions = []
    for it in inter:
        v = room.s["spots"][it["id"]]
        e = {"id": it["id"], "bbox": spot_box(v), "needs": it["needs"]}
        if it.get("unlocks"):
            e["unlocks"] = it["unlocks"]
        extra = v if isinstance(v, dict) else {}
        e["lineWithout"] = extra.get("lineWithout", f"{room.id}.{it['id']}-without")
        e["lineDone"] = extra.get("lineDone", f"{room.id}.{it['id']}-done")
        interactions.append(e)
    rj = {"id": room.id, "scene": {"width": W, "height": H}, "items": items, "interactions": interactions,
          "enter": old.get("enter", f"{room.id}-enter"), "leave": old.get("leave", f"{room.id}-leave")}
    if old.get("minigame"):
        rj["minigame"] = old["minigame"]
    elif room.room.get("minigame"):
        rj["minigame"] = {"type": room.room["minigame"]["type"], "config": {}}
    with open(rj_path, "w") as f:
        json.dump(rj, f, indent=2)
        f.write("\n")
    room.s["raw"]["exported"] = True
    room.save()
    print("exported to", room.out)


def step_cover(room, args):
    final = room.composite()
    mdir = os.path.dirname(os.path.dirname(room.out))
    save_webp(final.resize((1600, 900), Image.LANCZOS), os.path.join(mdir, "cover.webp"), 86)
    W, H = final.size
    ch = round(W * 630 / 1200)  # crop to 1200:630 around the vertical centre
    top = (H - ch) // 2
    save_webp(final.crop((0, top, W, top + ch)).resize((1200, 630), Image.LANCZOS), os.path.join(mdir, "social.webp"), 86)
    print("wrote cover.webp and social.webp in", mdir)


def step_status(room, args):
    s = room.s
    print("scene:", s["raw"].get("scene"))
    print("sheets:", [(sh["file"], sh["items"]) for sh in s["sheets"]])
    print("passes:", {k: v["output"] for k, v in s["passes"].items()})
    for i in room.room_order():
        a = s["items"].get(i)
        print(f"  {i:20s}", f"{a['pass']}:{'+'.join(map(str, a['regions']))}{'' if a.get('verified') else ' (unverified)'}" if a else "-")
    print(f"cost so far: ${s['cost']:.3f}")


STEPS = {"scene": step_scene, "sheets": step_sheets, "place": step_place, "review": step_review,
         "assign": step_assign, "fix": step_fix, "spots": step_spots, "export": step_export,
         "cover": step_cover, "status": step_status}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mission")
    ap.add_argument("room")
    ap.add_argument("step", choices=STEPS)
    ap.add_argument("rest", nargs="*", help="assign: ITEM=PASS:REGION …; fix: ITEM")
    ap.add_argument("--force", action="store_true", help="regenerate (new raw version) / export unverified")
    ap.add_argument("--hint", default="", help="fix: where to put the item, e.g. 'on the reading desk'; scene: extra prompt text")
    ap.add_argument("--threshold", type=int, default=40,
                    help="place/fix: diff threshold (max channel delta); lower it (e.g. 18) for items in dark areas")
    ap.add_argument("--verified", action="store_true", help="assign: mark all assignments as checked by eye")
    args = ap.parse_args()
    globals()["DIFF_THRESHOLD"] = args.threshold
    STEPS[args.step](Room(args.mission, args.room), args)


if __name__ == "__main__":
    main()
