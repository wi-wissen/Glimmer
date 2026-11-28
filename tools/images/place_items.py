"""Spike pipeline: insert items one by one via image edit, extract each via diff,
and composite only the changed region onto the clean base (prevents drift).

Usage: python3 place_items.py base.png items.json outdir [model] [size]
items.json: [{"id": "...", "prompt": "..."}]
"""
import json
import os
import base64
import io
import subprocess
import sys

import requests

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

HERE = os.path.dirname(__file__)
EDIT_TEMPLATE = (
    "Edit this image: add exactly ONE new object: {prompt} "
    "Put it into an EMPTY free spot. Do NOT remove, replace, cover or alter any existing object. "
    "The object must have a realistic size relative to the surrounding furniture and objects. "
    "Muted colours that match the scene, no glow, no highlight, blending into its surroundings like in a "
    "hidden-object game, but still clearly recognizable. "
    "Draw it in exactly the same style and lighting as the rest of the scene. "
    "Keep EVERYTHING else in the image identical: same composition, framing, colors, and all other objects unchanged."
)


def extract(before, after, threshold=40):
    d = np.abs(before.astype(np.int16) - after.astype(np.int16)).max(axis=2)
    d_blur = np.asarray(Image.fromarray(d.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)))
    mask = d_blur > threshold
    mask = ndimage.binary_opening(mask, iterations=2)
    mask = ndimage.binary_closing(mask, iterations=4)
    mask = ndimage.binary_fill_holes(mask)
    labels, n = ndimage.label(mask)
    if not n:
        return None, {"regions": 0}
    sizes = ndimage.sum(mask, labels, range(1, n + 1))
    order = np.argsort(sizes)[::-1]
    obj = labels == (order[0] + 1)
    info = {"regions": int(n), "region_sizes_top3": [int(sizes[i]) for i in order[:3]],
            "pct_pixels_diff_gt_10": round(float((d > 10).mean() * 100), 2)}
    return obj, info


QA_PROMPT = (
    "Image 1 is a crop BEFORE an edit, image 2 the same crop AFTER. The edit was supposed to add only this object: {prompt} "
    "Answer ONLY with JSON: {{\"object_added\": bool, \"replaced_or_removed_existing_object\": bool, "
    "\"what_was_replaced\": \"...\", \"scale_plausible\": bool, \"too_obvious\": bool, \"comment\": \"one sentence\"}}"
)


def crop_b64(img, box):
    buf = io.BytesIO()
    img.crop(box).save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def qa(before_img, after_img, bbox, prompt):
    """Ask a vision model whether the edit is acceptable (object added, nothing replaced, plausible scale)."""
    x0, y0, x1, y1 = bbox
    w, h = before_img.size
    pad = max(x1 - x0, y1 - y0) * 2
    box = (max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad))
    body = {"model": "google/gemini-3.8-flash", "response_format": {"type": "json_object"},
            "messages": [{"role": "user", "content": [
                {"type": "text", "text": QA_PROMPT.format(prompt=prompt)},
                {"type": "image_url", "image_url": {"url": crop_b64(before_img, box)}},
                {"type": "image_url", "image_url": {"url": crop_b64(after_img, box)}}]}]}
    r = requests.post("https://openrouter.ai/api/v1/chat/completions", json=body,
                      headers={"Authorization": "Bearer dummy"}, timeout=300)
    txt = r.json()["choices"][0]["message"]["content"].strip().strip("`").removeprefix("json")
    return json.loads(txt)


def main(base_path, items_path, outdir, model="google/gemini-nano-banana-2.1", size=None):
    os.makedirs(outdir, exist_ok=True)
    items = json.load(open(items_path))
    composite = Image.open(base_path).convert("RGB")
    composite.save(f"{outdir}/composite_0.png")
    occupied = np.zeros((composite.size[1], composite.size[0]), bool)
    results = []
    for i, item in enumerate(items, 1):
        cur = f"{outdir}/composite_{i-1}.png"
        raw = f"{outdir}/raw_{item['id']}.png"
        ok = False
        for attempt in range(1, 4):
            raw = f"{outdir}/raw_{item['id']}_{attempt}.png"
            cmd = ["python3", f"{HERE}/or_image.py", "--model", model, "--input", cur,
                   "--prompt", EDIT_TEMPLATE.format(prompt=item["prompt"]), "--out", raw]
            if size:
                cmd += ["--size", size]
            subprocess.run(cmd, check=True)
            after_img = Image.open(raw).convert("RGB")
            if after_img.size != composite.size:
                after_img = after_img.resize(composite.size, Image.LANCZOS)
            before = np.asarray(composite)
            after = np.asarray(after_img)
            obj, info = extract(before, after)
            if obj is None:
                print(item["id"], attempt, "NOTHING DETECTED"); continue
            overlap = float((obj & occupied).sum() / obj.sum())
            info["overlap_with_previous"] = round(overlap, 3)
            ys, xs = np.where(obj)
            verdict = qa(composite, after_img, (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())), item["prompt"])
            info["qa"] = verdict
            info["attempt"] = attempt
            print(item["id"], "attempt", attempt, json.dumps(verdict, ensure_ascii=False))
            if (verdict.get("object_added") and not verdict.get("replaced_or_removed_existing_object")
                    and verdict.get("scale_plausible") and not verdict.get("too_obvious") and overlap < 0.05):
                ok = True
                break
        info["qa_passed"] = ok
        # Composite: feathered paste of the changed region only.
        alpha = Image.fromarray((ndimage.binary_dilation(obj, iterations=5) * 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(3))
        composite = Image.composite(after_img, composite, alpha)
        composite.save(f"{outdir}/composite_{i}.png")
        occupied |= obj
        ys, xs = np.where(obj)
        x0, x1, y0, y1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
        w, h = composite.size
        sprite_alpha = Image.fromarray((obj * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0))
        sprite = after_img.copy()
        sprite.putalpha(sprite_alpha)
        sprite.crop((x0, y0, x1 + 1, y1 + 1)).save(f"{outdir}/sprite_{item['id']}.png")
        Image.fromarray((obj * 255).astype(np.uint8)).save(f"{outdir}/mask_{item['id']}.png")
        # Soft mask for the "found" patch: dilated + feathered so no seam remains visible.
        alpha.save(f"{outdir}/softmask_{item['id']}.png")
        info.update({"id": item["id"], "bbox_px": [x0, y0, x1, y1],
                     "bbox_pct": [round(x0 / w * 100, 2), round(y0 / h * 100, 2),
                                  round((x1 - x0) / w * 100, 2), round((y1 - y0) / h * 100, 2)]})
        print(json.dumps(info))
        results.append(info)
    # Debug overlay with all outlines.
    ov = np.asarray(composite).copy()
    for r in results:
        m = np.asarray(Image.open(f"{outdir}/mask_{r['id']}.png")) > 0
        edge = m ^ ndimage.binary_erosion(m, iterations=3)
        ov[edge] = [255, 0, 255]
    Image.fromarray(ov).save(f"{outdir}/overlay.png")
    json.dump(results, open(f"{outdir}/items.json", "w"), indent=2)


if __name__ == "__main__":
    main(*sys.argv[1:])
