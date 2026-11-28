"""Record every line of a mission with ElevenLabs: mp3 + word timings for the subtitles.

Usage: python3 tools/audio/voice_mission.py <mission-id> [--lang de|en] [--only line-id,...] [--force]

Speakers are mapped to ElevenLabs voices in assets-src/missions/<mission>/voices.json:
  { "model": "eleven_v3",
    "voices": { "<cast voice id>": { "id": "<elevenlabs voice id>", "filter": "<ffmpeg -af chain or null>",
                                     "prefix": "<optional v3 audio tag, e.g. [softly]>" } },
    "speakers": { "<speaker id>": { "voice": "<cast voice id>", "prefix": "..." } } }   # optional per speaker
A line is recorded again only when its text, voice or filter changed (hashes in voices.lock.json), or with --force.
Output: public/missions/<mission>/audio/voice/<lang>/<line-id>.mp3 and .words.json.
"""
import argparse
import base64
import hashlib
import json
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
POOL = 3  # ElevenLabs Starter plan: at most 3 concurrent requests


def words_from_alignment(a):
    """Characters with times → words split at whitespace; v3 audio tags ("[softly]") are dropped."""
    words, cur, start, last_end = [], "", None, 0.0
    for ch, s, e in zip(a["characters"], a["character_start_times_seconds"], a["character_end_times_seconds"]):
        if ch.isspace():
            if cur:
                words.append({"w": cur, "start": round(start, 3), "end": round(last_end, 3)})
            cur, start = "", None
        else:
            if start is None:
                start = s
            cur += ch
            last_end = e
    if cur:
        words.append({"w": cur, "start": round(start, 3), "end": round(last_end, 3)})
    return [w for w in words if not (w["w"].startswith("[") and w["w"].endswith("]"))]


def tts(voice_id, text, model, lang):
    body = {"text": text, "model_id": model, "language_code": lang,
            "voice_settings": {"stability": 0.5, "similarity_boost": 0.75, "style": 0.3}}
    for attempt in range(6):
        r = requests.post(
            f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps?output_format=mp3_44100_128",
            headers={"xi-api-key": "dummy"}, json=body, timeout=300)
        if r.status_code == 200:
            return r.json()
        if r.status_code in (429, 500, 502, 503) and attempt < 5:
            time.sleep(4 * (attempt + 1))
            continue
        raise RuntimeError(f"{r.status_code} {r.text[:500]}")


def process(mp3_in, mp3_out, chain):
    """Room effect and loudness; the start is not shifted, so word timings stay valid."""
    af = f"{chain},loudnorm=I=-18:TP=-1.5:LRA=11" if chain else "loudnorm=I=-18:TP=-1.5:LRA=11"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(mp3_in), "-af", af, "-ar", "44100",
                    "-codec:a", "libmp3lame", "-b:a", "128k", str(mp3_out)], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mission")
    ap.add_argument("--lang", choices=["de", "en"])
    ap.add_argument("--only", default="")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    src = ROOT / "assets-src" / "missions" / args.mission
    pub = ROOT / "public" / "missions" / args.mission
    cfg = json.loads((src / "voices.json").read_text())
    mission = json.loads((pub / "mission.json").read_text())
    lock_path = src / "voices.lock.json"
    lock = json.loads(lock_path.read_text()) if lock_path.exists() else {}
    only = {s for s in args.only.split(",") if s}

    jobs = []
    for lang in [args.lang] if args.lang else ["en", "de"]:
        text = json.loads((pub / "text" / f"{lang}.json").read_text())
        out_dir = pub / "audio" / "voice" / lang
        out_dir.mkdir(parents=True, exist_ok=True)
        for line_id, line in text["lines"].items():
            if only and line_id not in only:
                continue
            spk = cfg.get("speakers", {}).get(line["speaker"], {})
            vkey = spk.get("voice") or mission["cast"][line["speaker"]]["voice"]
            v = cfg["voices"][vkey]
            prefix = spk.get("prefix", v.get("prefix", ""))
            spoken = f"{prefix} {line['text']}".strip()
            key = f"{lang}/{line_id}"
            digest = hashlib.sha256(json.dumps([spoken, v["id"], v.get("filter"), cfg["model"]]).encode()).hexdigest()[:16]
            done = (out_dir / f"{line_id}.mp3").exists() and (out_dir / f"{line_id}.words.json").exists()
            if done and lock.get(key) == digest and not args.force:
                continue
            jobs.append((lang, line_id, line["text"], spoken, v, digest, out_dir))

    print(f"{len(jobs)} lines to record, {sum(len(j[3]) for j in jobs)} characters")

    def run(job):
        lang, line_id, text, spoken, v, digest, out_dir = job
        d = tts(v["id"], spoken, cfg["model"], lang)
        words = words_from_alignment(d["alignment"])
        with tempfile.TemporaryDirectory() as tmp:
            raw = Path(tmp) / "raw.mp3"
            raw.write_bytes(base64.b64decode(d["audio_base64"]))
            process(raw, out_dir / f"{line_id}.mp3", v.get("filter"))
        (out_dir / f"{line_id}.words.json").write_text(json.dumps(words, ensure_ascii=False, indent=1) + "\n")
        n_text = len(text.split())
        warn = "" if n_text == len(words) else f"  (word count {len(words)} ≠ text {n_text})"
        print(f"{lang} {line_id}: {words[-1]['end'] if words else 0:.1f}s{warn}", flush=True)
        return f"{lang}/{line_id}", digest

    failed = 0
    with ThreadPoolExecutor(POOL) as pool:
        futures = [pool.submit(run, j) for j in jobs]
        for f in futures:
            try:
                key, digest = f.result()
                lock[key] = digest
            except Exception as e:  # keep going; failed lines are recorded on the next run
                failed += 1
                print("FAILED", e, file=sys.stderr)
            lock_path.write_text(json.dumps(dict(sorted(lock.items())), indent=1) + "\n")
    print(f"done, {failed} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
