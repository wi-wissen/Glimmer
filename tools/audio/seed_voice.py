"""Seed Audio (OpenRouter /audio/speech): design a voice from a description.
Usage: python3 seed_voice.py "description" "text" out.mp3
"""
import sys
import requests

CLEAN = "pure dry speech recording, only the voice, no music, no background noise, no effects"


def main(desc, text, out):
    r = requests.post("https://openrouter.ai/api/v1/audio/speech",
                      headers={"Authorization": "Bearer dummy"},
                      json={"model": "bytedance-seed/seed-audio-1-0", "response_format": "mp3",
                            "input": f"[Voice: {desc}; {CLEAN}] {text}"}, timeout=300)
    if r.status_code != 200:
        print(out, r.status_code, r.text[:300]); sys.exit(1)
    open(out, "wb").write(r.content)
    print(out, len(r.content), "bytes")


if __name__ == "__main__":
    main(*sys.argv[1:])
