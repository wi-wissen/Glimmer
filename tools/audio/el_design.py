"""ElevenLabs voice design (text-to-voice, v3): description -> 3 preview voices.
Usage: python3 el_design.py "description" "text" out_prefix
"""
import base64, json, sys
import requests


def main(desc, text, prefix):
    r = requests.post("https://api.elevenlabs.io/v1/text-to-voice/design",
                      headers={"xi-api-key": "dummy"},
                      json={"voice_description": desc, "model_id": "eleven_ttv_v3", "text": text}, timeout=300)
    if r.status_code != 200:
        print(prefix, r.status_code, r.text[:500]); sys.exit(1)
    previews = r.json()["previews"]
    meta = []
    for i, p in enumerate(previews, 1):
        open(f"{prefix}_{i}.mp3", "wb").write(base64.b64decode(p["audio_base_64"]))
        meta.append({"file": f"{prefix}_{i}.mp3", "generated_voice_id": p["generated_voice_id"]})
    json.dump(meta, open(f"{prefix}.json", "w"), indent=1)
    print(prefix, len(previews), "previews")


if __name__ == "__main__":
    main(*sys.argv[1:])
