"""ElevenLabs TTS with character timestamps -> mp3 + word-level subtitle cues (JSON).

Usage: python3 el_tts.py VOICE_ID "text" out.mp3 [model_id]
"""
import base64
import json
import sys

import requests


def main(voice, text, out, model="eleven_multilingual_v2"):
    r = requests.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_96",
        headers={"xi-api-key": "dummy"},
        json={"text": text, "model_id": model,
              "voice_settings": {"stability": 0.45, "similarity_boost": 0.75, "style": 0.3}},
        timeout=300)
    if r.status_code != 200:
        print(r.status_code, r.text[:1000]); sys.exit(1)
    d = r.json()
    open(out, "wb").write(base64.b64decode(d["audio_base64"]))
    a = d["alignment"]
    # Group characters into words with start/end times.
    words, cur, start = [], "", None
    for ch, s, e in zip(a["characters"], a["character_start_times_seconds"], a["character_end_times_seconds"]):
        if ch.isspace():
            if cur:
                words.append({"w": cur, "start": start, "end": last_end})
            cur, start = "", None
        else:
            if start is None:
                start = s
            cur += ch
            last_end = e
    if cur:
        words.append({"w": cur, "start": start, "end": last_end})
    # v3 audio tags like "[excited]" appear in the alignment: they are not spoken, drop them from subtitles.
    words = [w for w in words if not (w["w"].startswith("[") and w["w"].endswith("]"))]
    json.dump(words, open(out.replace(".mp3", ".words.json"), "w"), ensure_ascii=False, indent=1)
    print(out, f"{words[-1]['end']:.1f}s", len(words), "words")


if __name__ == "__main__":
    main(*sys.argv[1:])
