"""Mission background music: Lyria drafts -> processed drafts -> installed track.

Prompts live in assets-src/missions/<mission>/music.json (base text + one prompt per track).

  python3 tools/audio/music.py gen <mission> [track ...] [--drafts 2]   Lyria drafts (~0.08 $ each)
  python3 tools/audio/music.py process <mission> [track ...]           trim, fade, normalize all drafts
  python3 tools/audio/music.py install <mission> <track> <draft>        copy a processed draft into the game

Raw drafts:       assets-src/missions/<mission>/raw/music/<track>-<n>.mp3 (git-ignored)
Processed drafts: assets-src/missions/<mission>/raw/music/processed/<track>-<n>.mp3
Installed:        public/missions/<mission>/audio/music/<track>.mp3

Processing: silence trimmed at start/end, fade in 0.3 s / out 3 s, loudness to `lufs` from
music.json (default -22 LUFS, EBU R128), limiter keeps true peaks below about -1.5 dBTP,
MP3 128 kbit/s stereo 44.1 kHz. Run from the repo root. Requires requests and ffmpeg.
"""
import argparse
import base64
import json
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[2]
API = "https://openrouter.ai/api/v1/chat/completions"


def load(mission):
    cfg = json.loads((ROOT / "assets-src/missions" / mission / "music.json").read_text())
    raw = ROOT / "assets-src/missions" / mission / "raw/music"
    return cfg, raw


def pick(cfg, ids):
    tracks = cfg["tracks"]
    if ids:
        unknown = set(ids) - {t["id"] for t in tracks}
        if unknown:
            sys.exit(f"unknown track(s): {', '.join(sorted(unknown))}")
        tracks = [t for t in tracks if t["id"] in ids]
    return tracks


# ---------- generation ----------

def lyria(model, prompt):
    """One streaming request. Returns (mp3 bytes, cost). Raises on HTTP/stream errors."""
    body = {"model": model, "modalities": ["text", "audio"], "stream": True,
            "messages": [{"role": "user", "content": prompt}]}
    # The cloud proxy injects the real key; set OPENROUTER_API_KEY elsewhere.
    import os
    key = os.environ.get("OPENROUTER_API_KEY", "dummy")
    r = requests.post(API, json=body, timeout=900, stream=True,
                      headers={"Authorization": f"Bearer {key}", "X-Title": "Glimmer asset tools"})
    if r.status_code != 200:
        raise RuntimeError(f"HTTP {r.status_code}: {r.text[:300]}")
    parts, cost = [], None
    for line in r.iter_lines():
        if not line.startswith(b"data:") or b"[DONE]" in line:
            continue
        ev = json.loads(line[5:])
        if ev.get("error"):
            raise RuntimeError(json.dumps(ev["error"])[:300])
        if ev.get("usage"):
            cost = ev["usage"].get("cost")
        for ch in ev.get("choices", []):
            a = (ch.get("delta") or {}).get("audio") or {}
            if a.get("data"):
                parts.append(base64.b64decode(a["data"]))
    if not parts:
        raise RuntimeError("no audio data")
    return b"".join(parts), cost


def gen_one(model, prompt, out, retries=1):
    for attempt in range(retries + 1):
        try:
            data, cost = lyria(model, prompt)
            out.write_bytes(data)
            return f"{out.name}: {len(data) / 1e6:.1f} MB, cost {cost} $"
        except Exception as e:  # Lyria returns 403 PROHIBITED_CONTENT at random: retry
            if attempt == retries:
                return f"{out.name}: FAILED ({e})"


def cmd_gen(a):
    cfg, raw = load(a.mission)
    raw.mkdir(parents=True, exist_ok=True)
    jobs = []
    for t in pick(cfg, a.tracks):
        prompt = f"{cfg['base']} {t['prompt']}"
        for n in range(1, a.drafts + 1):
            out = raw / f"{t['id']}-{n}.mp3"
            if out.exists():
                print(f"{out.name}: exists, skipped")
                continue
            jobs.append((cfg["model"], prompt, out))
    with ThreadPoolExecutor(max_workers=6) as ex:
        for msg in ex.map(lambda j: gen_one(*j), jobs):
            print(msg)


# ---------- processing ----------

def ff(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", *args], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def measure(path):
    """Integrated loudness (LUFS) and true peak (dBTP) via ebur128."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-i", str(path), "-af", "ebur128=peak=true",
                        "-f", "null", "-"], capture_output=True, text=True)
    s = r.stderr.split("Summary:")[-1]
    lufs = float(re.search(r"I:\s+(-?[\d.]+) LUFS", s).group(1))
    tp = float(re.search(r"Peak:\s+(-?[\d.inf]+) dBFS", s).group(1))
    return lufs, tp


def duration(path):
    return float(subprocess.run(["ffprobe", "-v", "quiet", "-show_entries", "format=duration", "-of", "csv=p=0",
                                 str(path)], capture_output=True, text=True, check=True).stdout)


def process_one(src, out, lufs):
    with tempfile.TemporaryDirectory() as tmp:
        a, b = Path(tmp) / "a.wav", Path(tmp) / "b.wav"
        trim = ("silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
                "silenceremove=start_periods=1:start_threshold=-50dB,areverse")
        ff("-i", str(src), "-af", trim, "-ar", "44100", "-ac", "2", str(a))
        length = duration(a)
        ff("-i", str(a), "-af", f"afade=t=in:d=0.3,afade=t=out:st={length - 3:.2f}:d=3", str(b))
        gain = lufs - measure(b)[0]
        for _ in range(3):  # limiter and MP3 shift loudness slightly: correct and re-encode
            # limit 0.78 (about -2.2 dBFS sample peak) leaves headroom for MP3 overshoot -> true peak < -1.5 dBTP
            ff("-i", str(b), "-af", f"volume={gain:.2f}dB,alimiter=limit=0.78:level=false:attack=5:release=80",
               "-c:a", "libmp3lame", "-b:a", "128k", "-ar", "44100", "-ac", "2", str(out))
            l, tp = measure(out)
            if abs(l - lufs) < 0.15:
                break
            gain += lufs - l
    return f"{out.name}: {duration(out):.1f} s, {l:.1f} LUFS, {tp:.1f} dBTP, {out.stat().st_size / 1e6:.2f} MB"


def cmd_process(a):
    cfg, raw = load(a.mission)
    dst = raw / "processed"
    dst.mkdir(parents=True, exist_ok=True)
    for t in pick(cfg, a.tracks):
        for src in sorted(raw.glob(f"{t['id']}-*.mp3")):
            print(process_one(src, dst / src.name, cfg.get("lufs", -22)))


def cmd_install(a):
    cfg, raw = load(a.mission)
    pick(cfg, [a.track])
    src = raw / "processed" / f"{a.track}-{a.draft}.mp3"
    if not src.exists():
        sys.exit(f"missing {src} (run gen and process first)")
    dst = ROOT / "public/missions" / a.mission / "audio/music" / f"{a.track}.mp3"
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dst)
    print(f"{src.relative_to(ROOT)} -> {dst.relative_to(ROOT)}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("gen"); g.add_argument("mission"); g.add_argument("tracks", nargs="*")
    g.add_argument("--drafts", type=int, default=2); g.set_defaults(fn=cmd_gen)
    pr = sub.add_parser("process"); pr.add_argument("mission"); pr.add_argument("tracks", nargs="*")
    pr.set_defaults(fn=cmd_process)
    i = sub.add_parser("install"); i.add_argument("mission"); i.add_argument("track"); i.add_argument("draft", type=int)
    i.set_defaults(fn=cmd_install)
    a = p.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
