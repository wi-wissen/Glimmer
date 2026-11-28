# Asset tools

Python scripts from the asset spike (see `docs/LEARNINGS.md`). They run where the OpenRouter and
ElevenLabs API keys are injected by a proxy, or with keys in the environment (adjust the headers).
Requirements: Python 3, `requests`, `Pillow`, `numpy`, `scipy`, `ffmpeg`.

| Script | Purpose |
|---|---|
| `images/build_room.py` | Build one hidden-object room from `plan.json` (grid approach, resumable; see below) |
| `images/or_image.py` | Generate or edit an image (OpenRouter, `google/gemini-nano-banana-2.1`, 2K via `--size 2K`) |
| `images/place_items.py` | Insert items one by one, diff before/after, vision QA, masks/sprites/patches (single-item chain) |
| `images/diff_mask.py` | Changed region between two images: heatmap, mask, sprite |
| `audio/el_design.py` | ElevenLabs voice design (v3): description → 3 preview voices |
| `audio/voice_mission.py` | Record every line of a mission (ElevenLabs v3, voices and effects from `assets-src/missions/<mission>/voices.json`); re-records only changed lines (`voices.lock.json`) |
| `audio/el_tts.py` | ElevenLabs speech with word timestamps → mp3 + `.words.json` subtitle cues |
| `audio/seed_voice.py` | Seed Audio voice design from a description (OpenRouter) |
| `audio/seed_clone.py` | Seed Audio: new line in the voice of a reference recording |
| `audio/or_music.py` | Lyria 3 Pro music (OpenRouter, streaming) |
| `audio/music.py` | Mission music: Lyria drafts from `assets-src/missions/<mission>/music.json`, trim/fade/normalize to −22 LUFS, install a draft as `audio/music/<track>.mp3` |
| `audio/ear.py` | Let Gemini listen to an audio file and answer a JSON question |

The preferred item placement is the **grid approach** (item sheet + one edit, see `docs/LEARNINGS.md`).
Output goes straight into `public/missions/<mission-id>/` in the layout of `docs/STRUCTURE.md`.

## Building a room: `images/build_room.py`

Builds one room of a mission from `assets-src/missions/<mission>/plan.json` with the grid approach.
Every step is resumable: it skips work whose output exists (`--force` makes a new numbered version).
Prompts, chosen raw files, the item→region assignment and the money spent are stored in
`assets-src/missions/<mission>/rooms/<room>.json`; raw images go to `assets-src/missions/<mission>/raw/<room>/`
(git-ignored), review images to `raw/<room>/review/`. Helpers live in `lib/room_images.py`.

```
python3 tools/images/build_room.py <mission> <room> scene     # empty room at 2K (style + variety + brief), then LOOK at it
python3 tools/images/build_room.py <mission> <room> sheets    # item sheets (≤6 items, 3×2 grid); check review/sheetN-boxes.png
python3 tools/images/build_room.py <mission> <room> place     # one edit per sheet, diff, auto-suggested regions
python3 tools/images/build_room.py <mission> <room> review    # overlay.png, items.png, item-<id>.png, <pass>-regions.png
python3 tools/images/build_room.py <mission> <room> assign lodestone=1:2 brass-bezel=1:6+7   # fix assignments by hand
python3 tools/images/build_room.py <mission> <room> fix tuning-fork --hint "on the floor by the left cabinet"
python3 tools/images/build_room.py <mission> <room> assign --verified                        # after checking by eye
python3 tools/images/build_room.py <mission> <room> spots     # rooms with interactions: bbox per spot (see below)
python3 tools/images/build_room.py <mission> <room> export    # public/missions/<mission>/rooms/<room>/
python3 tools/images/build_room.py <mission> <room> cover     # only for the room that gives the mission cover/social image
python3 tools/images/build_room.py <mission> <room> status
```

- **place**: pass k edits [scene with the items of passes 1..k-1, sheet k]; each pass is diffed against its own
  input (max channel delta, blur 2, threshold 40, open 2, close 4, fill holes, components). Only the item regions
  are composited onto the clean scene (dilate 5 px, feather 3 px), so the re-rendering drift of each edit is dropped.
  Region numbers are 1-based by area. The automatic item→region match (colour/shape vs. the sheet) is only a
  suggestion: it is often wrong, so always check `<pass>-regions.png` and the before/after strips.
- **QA by eye** (no LLM checks): every item exactly once, plausible size, nothing existing replaced or covered,
  recognizable but not glaring. Typical failures: an item replaces an existing object, is far too big, or hides
  another item. Retry such an item alone with `fix` (it gets the scene with all other items plus its sheet cut-out);
  `--hint` steers the spot. A new fix pass is named `fix-<item>-<n>` and can be used in `assign`.
- **spots**: writes `assets-src/missions/<mission>/rooms/<room>.spots.json` as a template plus `review/scene-grid.png`
  (scene with a 100 px coordinate grid). Fill in `"<interaction-id>": [x0, y0, x1, y1]` in scene pixels (or
  `{"bbox": [...], "lineWithout": "...", "lineDone": "..."}`; default line ids are `<room>.<id>-without/-done`)
  and run `spots` again; `review/spots.png` shows the boxes. The scene prompt already asks for each spot.
- **export** writes scene.webp (2752×1536, q86), scene-1376.webp, thumb.webp, per item mask.png (1376×768,
  white = item), sprite.webp (cut-out), patch.webp (scene without the item, feathered alpha, bbox + 12 px) and
  icon.webp (cut from the sheet, max 256 px), and room.json (keeps existing `enter`/`leave`/`minigame`, defaults
  `<room>-enter`/`<room>-leave`). Item folders not in the plan are deleted.
- Cost: about $0.055 per image; a 12-item room is scene + 2 sheets + 2 edits ≈ $0.28, plus ~$0.056 per fix.

## Paint-in rooms (preferred)

`python3 tools/images/paint_room.py <mission> <room> <step>`: paint the room WITH all items, remove them all in one
edit (follow-up `remove --only a,b` for missed ones), look at `raw/<room>/passN-regions.jpg`, `assign item=pass:region …`
(`--scrub pass:region` takes duplicates out of the scene), then `export`. About $0.11–0.17 per room. Items share style,
size and light with the scene, which `build_room.py` (separately painted sheets) could not achieve.
