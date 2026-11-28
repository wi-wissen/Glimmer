"""Shared image helpers for the room pipeline (tools/images/build_room.py).

- OpenRouter image generation/editing that returns the reported cost
- before/after diff → connected regions (the grid approach, see docs/LEARNINGS.md)
- feathered compositing, object detection on item sheets, icon cut-outs
"""
import base64
import io
import json
import sys
import time

import numpy as np
import requests
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

API = "https://openrouter.ai/api/v1/chat/completions"
MODEL = "google/gemini-nano-banana-2.1"


# ---------------------------------------------------------------- generation

def _data_url(path):
    buf = io.BytesIO()
    Image.open(path).convert("RGB").save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def generate(prompt, out, inputs=(), aspect="16:9", size="2K", model=MODEL, retries=2):
    """Generate (no inputs) or edit (inputs = image paths, in order) one image. Returns the cost in USD.

    The network proxy injects the OpenRouter key; the bearer token here is a dummy.
    """
    content = [{"type": "text", "text": prompt}]
    content += [{"type": "image_url", "image_url": {"url": _data_url(p)}} for p in inputs]
    body = {"model": model, "messages": [{"role": "user", "content": content}],
            "modalities": ["image", "text"], "image_config": {"aspect_ratio": aspect}}
    if size:
        body["image_config"]["image_size"] = size
    for attempt in range(retries + 1):
        t = time.time()
        r = requests.post(API, json=body, headers={"Authorization": "Bearer dummy"}, timeout=600)
        data = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
        imgs = (data.get("choices") or [{}])[0].get("message", {}).get("images") or [] if r.ok else []
        if imgs:
            url = imgs[0]["image_url"]["url"]
            Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1]))).convert("RGB").save(out)
            cost = float((data.get("usage") or {}).get("cost") or 0)
            print(f"  -> {out} ({time.time() - t:.0f}s, ${cost:.3f})")
            return cost
        print(f"  attempt {attempt + 1} failed: {r.status_code} {json.dumps(data)[:500] or r.text[:500]}", file=sys.stderr)
        time.sleep(5)
    raise SystemExit(f"image generation failed for {out}")


# ---------------------------------------------------------------- diff regions

def load_rgb(path, size=None):
    img = Image.open(path).convert("RGB")
    if size and img.size != size:
        img = img.resize(size, Image.LANCZOS)
    return img


def diff_regions(before, after, threshold=40, min_area=400):
    """Per-pixel max channel delta → blur 2 → threshold → open 2 → close 4 → fill holes → components.

    Returns (labels array, list of regions sorted by area, largest first). Region numbers are 1-based
    in that order (labels are renumbered to match).
    """
    a = np.asarray(before).astype(np.int16)
    b = np.asarray(after).astype(np.int16)
    d = np.abs(a - b).max(axis=2).astype(np.uint8)
    d = np.asarray(Image.fromarray(d).filter(ImageFilter.GaussianBlur(2)))
    m = d > threshold
    m = ndimage.binary_opening(m, iterations=2)
    m = ndimage.binary_closing(m, iterations=4)
    m = ndimage.binary_fill_holes(m)
    labels, n = ndimage.label(m)
    if not n:
        return np.zeros(m.shape, np.int32), []
    areas = ndimage.sum(m, labels, range(1, n + 1))
    order = [i + 1 for i in np.argsort(areas)[::-1] if areas[i] >= min_area]
    out = np.zeros(m.shape, np.int32)
    regions = []
    for k, lab in enumerate(order, 1):
        sel = labels == lab
        out[sel] = k
        ys, xs = np.where(sel)
        regions.append({"n": k, "area": int(sel.sum()),
                        "bbox": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]})
    return out, regions


def soft_alpha(mask, dilate=5, feather=3):
    """Mask (bool) → feathered L image used for compositing and patches."""
    m = ndimage.binary_dilation(mask, iterations=dilate) if dilate else mask
    return Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(feather))


def paste_region(base, src, mask):
    return Image.composite(src, base, soft_alpha(mask))


def bbox_of(mask):
    ys, xs = np.where(mask)
    return [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]


def grow(box, margin, w, h):
    x0, y0, x1, y1 = box
    return [max(0, x0 - margin), max(0, y0 - margin), min(w - 1, x1 + margin), min(h - 1, y1 + margin)]


# ---------------------------------------------------------------- sheets

def sheet_objects(sheet, count, rows, cols):
    """Find `count` objects on a flat light background; returns boxes in reading order (row by row).

    Falls back to the plain grid cells when the number of detected blobs does not match.
    """
    a = np.asarray(sheet).astype(np.int16)
    h, w = a.shape[:2]
    border = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    fg = np.abs(a - bg).max(axis=2) > 28
    fg = ndimage.binary_opening(fg, iterations=2)
    fg = ndimage.binary_closing(fg, iterations=12)
    labels, n = ndimage.label(fg)
    boxes = []
    if n >= count:
        areas = ndimage.sum(fg, labels, range(1, n + 1))
        keep = np.argsort(areas)[::-1][:count] + 1
        if areas[keep[-1] - 1] > 0.002 * w * h:
            boxes = [bbox_of(labels == k) for k in keep]
    if len(boxes) == count:
        def key(b):
            cy, cx = (b[1] + b[3]) / 2, (b[0] + b[2]) / 2
            return (int(cy // (h / rows)), cx)
        return sorted(boxes, key=key), bg
    cw, ch = w // cols, h // rows
    return [[c * cw, r * ch, (c + 1) * cw - 1, (r + 1) * ch - 1] for r in range(rows) for c in range(cols)][:count], bg


def cut_icon(sheet, box, bg, max_size=256, margin=24):
    """Transparent cut-out of one sheet object (background removed by colour distance)."""
    w, h = sheet.size
    x0, y0, x1, y1 = grow(box, margin, w, h)
    crop = np.asarray(sheet.crop((x0, y0, x1 + 1, y1 + 1))).astype(np.int16)
    dist = np.abs(crop - bg).max(axis=2)
    alpha = np.clip((dist - 10) / 25.0, 0, 1)
    solid = ndimage.binary_closing(dist > 28, iterations=3)
    # Components are picked on the hole-filled shape, but holes (e.g. inside a ring) stay transparent.
    filled = ndimage.binary_fill_holes(ndimage.binary_closing(solid, iterations=6))
    lab, n = ndimage.label(filled)
    if n:
        sizes = ndimage.sum(filled, lab, range(1, n + 1))
        main = np.isin(lab, [i + 1 for i in range(n) if sizes[i] >= 0.05 * sizes.max()])
        main = ndimage.binary_dilation(main, iterations=2)
        # Inside the object, anything clearly off the background colour is opaque (pale stone, glass tints);
        # holes that show the plain background (e.g. inside a ring) stay transparent.
        opaque = ndimage.binary_erosion(solid & main, iterations=2) | (
            ndimage.binary_erosion(filled & main, iterations=4) & (dist > 14))
        alpha = np.where(main, np.maximum(alpha, opaque), 0)
    rgba = np.dstack([crop.astype(np.uint8), (alpha * 255).astype(np.uint8)])
    icon = Image.fromarray(rgba, "RGBA")
    bb = icon.getbbox()
    if bb:
        icon = icon.crop(bb)
    icon.thumbnail((max_size, max_size), Image.LANCZOS)
    return icon


def on_grey(icon, size=(1024, 1024), grey=(222, 222, 222)):
    """Put a cut-out icon centred on a flat grey canvas (input for a single-item edit)."""
    canvas = Image.new("RGB", size, grey)
    big = icon.copy()
    scale = min(size[0] * 0.6 / big.width, size[1] * 0.6 / big.height)
    big = big.resize((max(1, int(big.width * scale)), max(1, int(big.height * scale))), Image.LANCZOS)
    canvas.paste(big, ((size[0] - big.width) // 2, (size[1] - big.height) // 2), big)
    return canvas


# ---------------------------------------------------------------- review images

def font(size):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def outline_overlay(img, masks, labels, width=4, color=(255, 0, 255)):
    """Draw each mask outline plus its label onto a copy of img."""
    ov = np.asarray(img).copy()
    for m in masks:
        edge = m ^ ndimage.binary_erosion(m, iterations=width)
        ov[edge] = color
    out = Image.fromarray(ov)
    d = ImageDraw.Draw(out)
    f = font(34)
    for m, text in zip(masks, labels):
        if not text or not m.any():
            continue
        x0, y0, x1, y1 = bbox_of(m)
        tx, ty = x0, max(0, y0 - 40)
        tb = d.textbbox((tx, ty), text, font=f)
        d.rectangle([tb[0] - 4, tb[1] - 3, tb[2] + 4, tb[3] + 3], fill=(0, 0, 0))
        d.text((tx, ty), text, fill=(255, 255, 255), font=f)
    return out


def before_after_strip(before, after, mask, title, height=360):
    """Side-by-side crop (before | after with outline) around one region."""
    w, h = before.size
    x0, y0, x1, y1 = bbox_of(mask)
    pad = max(80, int(max(x1 - x0, y1 - y0) * 1.2))
    box = grow([x0, y0, x1, y1], pad, w, h)
    box = (box[0], box[1], box[2] + 1, box[3] + 1)
    b = before.crop(box)
    a = outline_overlay(after, [mask], [""], width=3).crop(box)
    s = height / b.height
    b = b.resize((int(b.width * s), height), Image.LANCZOS)
    a = a.resize((int(a.width * s), height), Image.LANCZOS)
    strip = Image.new("RGB", (b.width * 2 + 10, height + 44), (30, 30, 30))
    strip.paste(b, (0, 44))
    strip.paste(a, (b.width + 10, 44))
    ImageDraw.Draw(strip).text((8, 6), title, fill=(255, 255, 255), font=font(28))
    return strip


def stack(images, width=1600):
    if not images:
        return Image.new("RGB", (width, 10))
    rows, row, rw = [], [], 0
    for im in images:
        if row and rw + im.width > width:
            rows.append(row); row, rw = [], 0
        row.append(im); rw += im.width + 10
    rows.append(row)
    H = sum(max(i.height for i in r) + 10 for r in rows)
    W = max(sum(i.width + 10 for i in r) for r in rows)
    out = Image.new("RGB", (W, H), (20, 20, 20))
    y = 0
    for r in rows:
        x = 0
        for im in r:
            out.paste(im, (x, y)); x += im.width + 10
        y += max(i.height for i in r) + 10
    return out
