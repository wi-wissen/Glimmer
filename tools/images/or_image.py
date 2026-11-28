"""Minimal OpenRouter image generation/editing helper for the spike.

Usage:
  python3 or_image.py --model MODEL --prompt "..." --out out.png [--input in.png ...] [--aspect 16:9]
"""
import argparse
import base64
import json
import sys
import time

import requests

API = "https://openrouter.ai/api/v1/chat/completions"


def to_data_url(path):
    with open(path, "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode()


def generate(model, prompt, out, inputs=(), aspect="16:9", size=None):
    content = [{"type": "text", "text": prompt}]
    for p in inputs:
        content.append({"type": "image_url", "image_url": {"url": to_data_url(p)}})
    body = {
        "model": model,
        "messages": [{"role": "user", "content": content}],
        "modalities": ["image", "text"],
        "image_config": {"aspect_ratio": aspect},
    }
    if size:
        body["image_config"]["image_size"] = size
    t = time.time()
    r = requests.post(API, json=body, headers={"Authorization": "Bearer dummy"}, timeout=600)
    if r.status_code != 200:
        print(r.status_code, r.text[:2000], file=sys.stderr)
        sys.exit(1)
    data = r.json()
    msg = data["choices"][0]["message"]
    imgs = msg.get("images") or []
    if not imgs:
        print("NO IMAGE:", json.dumps(data)[:2000], file=sys.stderr)
        sys.exit(1)
    url = imgs[0]["image_url"]["url"]
    with open(out, "wb") as f:
        f.write(base64.b64decode(url.split(",", 1)[1]))
    usage = data.get("usage", {})
    print(f"{out}: {time.time()-t:.1f}s cost={usage.get('cost')}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", required=True)
    ap.add_argument("--prompt", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--input", action="append", default=[])
    ap.add_argument("--aspect", default="16:9")
    ap.add_argument("--size", default=None)
    a = ap.parse_args()
    generate(a.model, a.prompt, a.out, a.input, a.aspect, a.size)
