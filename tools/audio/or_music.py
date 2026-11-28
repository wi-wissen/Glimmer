"""OpenRouter music generation (Lyria) -> audio file.

Usage: python3 or_music.py MODEL "prompt" out_basename
"""
import base64
import json
import sys

import requests


def main(model, prompt, out):
    body = {"model": model, "modalities": ["audio", "text"], "stream": True,
            "messages": [{"role": "user", "content": prompt}]}
    r = requests.post("https://openrouter.ai/api/v1/chat/completions", json=body,
                      headers={"Authorization": "Bearer dummy"}, timeout=900, stream=True)
    if r.status_code != 200:
        print(r.status_code, r.text[:2000]); sys.exit(1)
    chunks, text, cost, fmt, sample = [], [], None, None, None
    for line in r.iter_lines():
        if not line.startswith(b"data: ") or line[6:] == b"[DONE]":
            continue
        ev = json.loads(line[6:])
        if sample is None:
            sample = json.dumps(ev)[:600]
        if ev.get("usage"):
            cost = ev["usage"].get("cost")
        for ch in ev.get("choices", []):
            delta = ch.get("delta") or {}
            if delta.get("content"):
                text.append(delta["content"])
            audio = delta.get("audio") or {}
            if audio.get("data"):
                chunks.append(base64.b64decode(audio["data"]))
                fmt = audio.get("format") or fmt
    print("first event:", sample)
    print("text:", "".join(text)[:500])
    print("cost:", cost, "format:", fmt, "bytes:", sum(map(len, chunks)))
    if chunks:
        open(out + ".bin", "wb").write(b"".join(chunks))


if __name__ == "__main__":
    main(*sys.argv[1:])
