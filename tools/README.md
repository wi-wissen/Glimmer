# Asset tools

Python scripts from the asset spike (see `docs/LEARNINGS.md`). They run where the OpenRouter and
ElevenLabs API keys are injected by a proxy, or with keys in the environment (adjust the headers).
Requirements: Python 3, `requests`, `Pillow`, `numpy`, `scipy`, `ffmpeg`.

| Script | Purpose |
|---|---|
| `images/or_image.py` | Generate or edit an image (OpenRouter, `google/gemini-nano-banana-2.1`, 2K via `--size 2K`) |
| `images/place_items.py` | Insert items one by one, diff before/after, vision QA, masks/sprites/patches (single-item chain) |
| `images/diff_mask.py` | Changed region between two images: heatmap, mask, sprite |
| `audio/el_design.py` | ElevenLabs voice design (v3): description → 3 preview voices |
| `audio/el_tts.py` | ElevenLabs speech with word timestamps → mp3 + `.words.json` subtitle cues |
| `audio/seed_voice.py` | Seed Audio voice design from a description (OpenRouter) |
| `audio/seed_clone.py` | Seed Audio: new line in the voice of a reference recording |
| `audio/or_music.py` | Lyria 3 Pro music (OpenRouter, streaming) |
| `audio/ear.py` | Let Gemini listen to an audio file and answer a JSON question |

The preferred item placement is the **grid approach** (item sheet + one edit, see `docs/LEARNINGS.md`).
Output goes straight into `public/missions/<mission-id>/` in the layout of `docs/STRUCTURE.md`.
