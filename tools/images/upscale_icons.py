# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["torch==2.14.1", "torchvision==0.29.1", "spandrel==0.4.2", "pillow", "numpy"]
#
# [tool.uv.sources]
# torch = [{ index = "pytorch-cuda", marker = "sys_platform != 'darwin'" }]
# torchvision = [{ index = "pytorch-cuda", marker = "sys_platform != 'darwin'" }]
#
# [[tool.uv.index]]
# name = "pytorch-cuda"
# url = "https://download.pytorch.org/whl/cu126"
# explicit = true
# ///
"""Enlarge small cut-out pictures (icons and sprites with transparency) with the model of upscale.py.

Use, from the repository root: uv run tools/images/upscale_icons.py <list.json>
The list holds {"from": picture, "to": {file: longest side in pixels, ...}} entries. The colours of the object are
continued under its transparent surroundings first, so the model sees no hard edge; the outline is enlarged plainly.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from upscale import MODELS, ModelLoader, device_name, enlarge, keep_colours, model_file  # noqa: E402

BORDER = 16  # pixels of continued colour around the picture


def bled(picture):
    """The RGB picture with the object's colours running on where it is transparent."""
    pixels = np.asarray(picture, np.float32)
    colour, alpha = pixels[..., :3], pixels[..., 3:] / 255
    result = np.zeros_like(colour)
    known = np.zeros_like(alpha)
    for radius in (0, 1, 2, 4, 8, 16, 32, 64):
        spread = [np.asarray(Image.fromarray((layer * 1).round().clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(radius)), np.float32)
                  for layer in (colour * alpha, np.repeat(alpha * 255, 3, 2))]
        weight = spread[1] / 255
        fill = spread[0] / np.maximum(weight, 1e-3)
        part = np.clip(weight * 4, 0, 1) if radius else (alpha > .95).astype(np.float32)
        result += fill * part * (1 - known)
        known = known + part * (1 - known)
    mean = (colour * alpha).sum((0, 1)) / alpha.sum()
    return Image.fromarray((result + mean * (1 - known)).round().clip(0, 255).astype(np.uint8))


def main():
    device, _ = device_name()
    model = ModelLoader().load_from_file(model_file(MODELS['plksr'])).to(device).eval()
    for entry in json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))['pictures']:
        source = Image.open(entry['from']).convert('RGBA')
        framed = Image.new('RGBA', (source.width + 2 * BORDER, source.height + 2 * BORDER), (0, 0, 0, 0))
        framed.paste(source, (BORDER, BORDER))
        plain = bled(framed)
        large = enlarge(model, plain, device)
        large = keep_colours(large, plain.resize(large.size, Image.LANCZOS), sigma=16)
        scale = large.width // framed.width
        large.putalpha(framed.split()[3].resize(large.size, Image.LANCZOS))
        large = large.crop((BORDER * scale, BORDER * scale, large.width - BORDER * scale, large.height - BORDER * scale))
        for target, side in entry['to'].items():
            picture = large
            if target.endswith('icon.webp'):
                picture = large.crop(large.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())
            picture = picture.convert('RGBa')
            factor = side / max(picture.size)
            picture = picture.resize((round(picture.width * factor), round(picture.height * factor)), Image.LANCZOS).convert('RGBA')
            Path(target).parent.mkdir(parents=True, exist_ok=True)
            picture.save(target, 'WEBP', quality=90, method=6)
            print(f'{target}: {source.width}x{source.height} -> {picture.width}x{picture.height}, {Path(target).stat().st_size / 1024:.0f} kB')


if __name__ == '__main__':
    main()
