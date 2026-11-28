"""Seed Audio: speak a new line in the voice of a reference recording (cloning).
Usage: python3 seed_clone.py ref.mp3 "ref text" "new text" out.mp3
"""
import base64, subprocess, sys
import requests

ref, ref_text, text, out = sys.argv[1:5]
wav = out + ".ref.wav"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", ref, "-ar", "24000", "-ac", "1", wav], check=True)
r = requests.post("https://openrouter.ai/api/v1/audio/speech", headers={"Authorization": "Bearer dummy"}, timeout=300,
                  json={"model": "bytedance-seed/seed-audio-1-0", "response_format": "mp3", "input": text,
                        "input_references": [
                            {"type": "input_audio", "input_audio": {"data": "data:audio/wav;base64," + base64.b64encode(open(wav, "rb").read()).decode(), "format": "wav"}},
                            {"type": "text", "text": ref_text}]})
subprocess.run(["rm", wav])
if r.status_code != 200:
    print(out, r.status_code, r.text[:300]); sys.exit(1)
open(out, "wb").write(r.content); print(out, "ok")
