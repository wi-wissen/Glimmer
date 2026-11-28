"""Compute the region that changed between two images (before/after an edit).

Outputs:
  - a heatmap visualization of the per-pixel difference
  - global statistics (how much of the image changed at all)
  - the largest connected changed region as a bounding box + alpha mask
  - a cut-out PNG (sprite) of the new object with transparent background

Usage: python3 diff_mask.py before.png after.png out_prefix
"""
import json
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage


def main(before_path, after_path, prefix, threshold=40):
    a = np.asarray(Image.open(before_path).convert("RGB")).astype(np.int16)
    b_img = Image.open(after_path).convert("RGB")
    if b_img.size != (a.shape[1], a.shape[0]):
        print("size mismatch", b_img.size, a.shape)
        b_img = b_img.resize((a.shape[1], a.shape[0]), Image.LANCZOS)
    b = np.asarray(b_img).astype(np.int16)

    d = np.abs(a - b).max(axis=2)  # per-pixel max channel difference
    # Blur a bit so JPEG-ish noise does not create speckles.
    d_blur = np.asarray(Image.fromarray(d.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)))

    stats = {
        "mean_diff": float(d.mean()),
        "pct_pixels_diff_gt_10": float((d > 10).mean() * 100),
        "pct_pixels_diff_gt_40": float((d > 40).mean() * 100),
    }

    mask = d_blur > threshold
    mask = ndimage.binary_opening(mask, iterations=2)
    mask = ndimage.binary_closing(mask, iterations=4)
    mask = ndimage.binary_fill_holes(mask)
    labels, n = ndimage.label(mask)
    stats["regions"] = int(n)
    if n:
        sizes = ndimage.sum(mask, labels, range(1, n + 1))
        order = np.argsort(sizes)[::-1]
        stats["region_sizes_top5"] = [int(sizes[i]) for i in order[:5]]
        main_label = order[0] + 1
        obj = labels == main_label
        ys, xs = np.where(obj)
        x0, x1, y0, y1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
        h, w = d.shape
        stats["bbox_px"] = [x0, y0, x1, y1]
        stats["bbox_pct"] = [round(x0 / w * 100, 2), round(y0 / h * 100, 2),
                             round((x1 - x0) / w * 100, 2), round((y1 - y0) / h * 100, 2)]
        # Sprite: soft alpha edge from the mask.
        alpha = Image.fromarray((obj * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
        sprite = b_img.copy()
        sprite.putalpha(alpha)
        sprite.crop((x0, y0, x1 + 1, y1 + 1)).save(f"{prefix}_sprite.png")
        # Debug overlay: outline the region on the after image.
        overlay = np.asarray(b_img).copy()
        edge = obj ^ ndimage.binary_erosion(obj, iterations=3)
        overlay[edge] = [255, 0, 255]
        Image.fromarray(overlay).save(f"{prefix}_overlay.png")

    heat = np.clip(d * 3, 0, 255).astype(np.uint8)
    Image.fromarray(heat).save(f"{prefix}_heat.png")
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main(*sys.argv[1:4])
