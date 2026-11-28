# Spike learnings (2026-11-28)

Technical spike for an AI-assisted hidden-object game. All assets are generated
offline at build time; the game itself never calls an AI service.

## Image generation

- Model: `google/gemini-nano-banana-2.1` via OpenRouter (mid-priced tier).
  - 1376×768 (default): ~$0.037 per image, ~8 s.
  - 2752×1536 (`image_config.image_size: "2K"`): ~$0.055 per image, ~17 s.
- Same prompt + different style line gives four clearly distinct styles
  (painted, 70s retro sci-fi, bright utopian, semi-realistic concept art).
- Upscaling an existing image to 2K via "reproduce at higher resolution"
  works but changes colours noticeably (e.g. nebula hue). Generate the base
  directly at 2K instead.

## Item placement via image diff (works)

Pipeline (`tools/place_items.py`):

1. Generate an "empty" room (busy decor, but none of the target items).
2. For each item, ask the model to edit the current image and add exactly one object.
3. Diff before/after per pixel (max channel delta), blur, threshold (40),
   morphological open/close, fill holes, keep the largest connected component → item mask.
4. Composite **only the masked region** of the edit back onto the clean image.
   Each edit re-renders the whole picture with ~20 % of pixels changing slightly
   (delta > 10), so chaining full edits would accumulate drift.
5. Save per item: mask, bbox (px and %), sprite (cut-out with alpha) and a
   "patch" (clean background under the item) to hide it once found.

Results with 4 items: all detected, 0 overlap, masks are pixel-accurate, the
largest component dominates clearly (e.g. 8195 px vs. 1641 px for the next noise blob).
The model does not always place items exactly where asked; that is fine because
the position is measured, not assumed.

Open points:

- Verify that items placed later never cover earlier ones (overlap check exists, threshold policy TBD).
- Glowing items (e.g. the teal key card) stand out too much; prompt for muted colours.
- Consider shipping masks as low-res PNGs or polygons for hit testing.

## Voice

- OpenRouter `openai/gpt-audio`: requires `stream: true`, PCM16 24 kHz chunks;
  ~$0.024 per 15 s clip. Steerable via a system prompt (tone, language).
  `gpt-audio-mini` is ~25× cheaper.
- ElevenLabs `eleven_multilingual_v2` with `/with-timestamps`: returns
  per-character timings → word-level subtitle cues for free.
- Voice consistency for OpenRouter: same voice preset + same style prompt per character.

## Music

- OpenRouter `google/lyria-3-pro-preview`: requires `stream: true`; returns one
  MP3 (192 kbps, 44.1 kHz) of ~2:00 for $0.08. Streamed text contains only section markers.

## Preview

`preview/index.html` is a throwaway prototype: mask-based hit testing,
item fly-to-list animation, 3-level hint system, voice/music comparison.

## Round 2

### Item placement

- **Single-item chain + vision QA** (`tools/place_items.py`, Gemini 3.8 Flash compares before/after crops):
  QA reliably catches the real problems. But in a busy scene the edit model rarely finds an "empty spot":
  the toy robot replaced an existing object in 3/3 attempts, the key card was oversized in 3/3, and one mask
  swallowed part of a neighbouring book. 9 edits for 2 accepted items.
- **Grid approach (winner)**: 1) generate an item sheet (all items, plain light-grey background, 2x2 grid),
  2) one edit with scene + sheet: "hide these objects in different empty spots at realistic size".
  Result: all 4 placed plausibly (robot even behind cabinet glass), diff yields exactly 4 dominant regions,
  ~$0.10 total. The sheet doubles as high-res list icons (background removal by colour distance).
  Region→item assignment was done by eye here; automate with a vision model or by matching against the sheet.
- Patches for "found" state: dilate mask by 5 px + 3 px Gaussian feather → no visible seams.
- Next: run QA (replaced object? scale?) on each grid region too; retry only failing items.

### Voices

- `gpt-audio` rejected by the owner (quality). ElevenLabs premade voices sound stereotypical.
- Seed Audio (`bytedance-seed/seed-audio-1-0`, OpenRouter `/audio/speech`): voice designed from a description
  in square brackets; occasional 429s; 2 of 6 drafts had background noise. Workflow from Kronland
  (design → pick → clone with reference audio + text → Gemini listening check) is the proven path.
- ElevenLabs voice design (`/v1/text-to-voice/design`, `eleven_ttv_v3`): 3 previews per call; v3 audio tags
  (`[amused]`, `[sighs]`) were not spoken aloud. Requesting a female alto still produced male voices (per Gemini).
- Gemini listening check prompt asks for transcript, spoken tags, noise, voice/age, emotion range.

### Music

- Kronland recipe works: arranger-style prompt (instruments, BPM, key, form `[Intro] [A] [B] [A'] [Outro]`,
  "unobtrusive, no sudden hits") instead of a vague mood line.
- Lyria and ElevenLabs Music both come out at about −11 to −13 LUFS (mastered like pop). Normalise
  background music to −22 LUFS, voices to −18 LUFS before judging.

## Round 3: voice decision

- Owner's verdict: Seed drafts for the ship sounded slow and patronising; Seed "Pip 1" (raspy, eager apprentice) is good.
- Decision: all final voices on ElevenLabs (word timestamps for subtitles, no extra listening check needed).
- Pip: Seed design → 3 more lines cloned in Seed (`tools/seed_clone.py`, incl. one English line) →
  ElevenLabs instant voice clone "Hopala Pip" (`/v1/voices/add`, 4 files, ~40 s total).
  Works with `eleven_v3` (audio tags) and `eleven_multilingual_v2`; `/with-timestamps` works for both.
- Ship: one of the three ElevenLabs v3 designs (to be chosen); save the chosen preview via `/v1/text-to-voice`
  with its `generated_voice_id` (stored in `voice2/el_ship.json`).
- Music: all round-2 tracks are acceptable in style; pick per scene / game state.

## Round 4: ship voice

- Round-2 ship designs were rejected hard: slow (71–77 words/min), breathy, "narrator smoking into the mic".
  Cause: the description asked for "intimate, confiding, unhurried, raspy, smile in the voice".
- New description: "onboard AI of a vast starship as in sci-fi films; clear, crisp, precise, confident, composed,
  normal brisk tempo, slightly synthetic; NOT breathy/whispery/raspy/slow/narrator". Result: 117–140 words/min.
- Measure speaking rate (words / duration) as a cheap objective check before presenting voice drafts.
- "Room-filling" ship voice via post-processing (ffmpeg): `highpass=f=90,aecho=0.8:0.6:23|37:0.25|0.18,
  aecho=0.8:0.5:90|160|260:0.18|0.12|0.07` then loudnorm. Offered dry and with effect.

## Round 5: final voices

- Ship: ElevenLabs design "female 3" saved via `/v1/text-to-voice` → voice "HOG Mission 1 Ship" (`ZujkRCg6Guf4Gp4mWA7T`).
  Played with the room effect. Backup candidate: "male 2" (not saved).
- Pip: instant clone "HOG Mission 1 Pip" (`D7DbRPhxCvyBXQLXiRNs`).
- Model `eleven_v3` with `/with-timestamps`. v3 audio tags (e.g. `[excited]`) show up as "words" in the
  alignment: filter tokens in square brackets out of subtitles (done in `tools/el_tts.py`).
- ElevenLabs Starter plan: max. 3 concurrent requests (HTTP 429 `concurrent_limit_exceeded`) → pool of 3.

## Final voice decision

- Pip: ElevenLabs instant clone of the Seed draft "raspy, eager apprentice" (voice "HOG Mission 1 Pip"), confirmed by ear.
- Ship: ElevenLabs voice design "female 3" (voice "HOG Mission 1 Ship"), always played with the ship-wide room effect.

## Round 6: paint-in, take-out (replaces the item sheet approach)

- Owner feedback on the sheet approach: inserted items did not match the style, sizes were off, three quarters
  could be found just by spotting what looks different.
- New method: paint the room WITH all items in one image, then remove all of them in ONE edit; the diff gives
  every item mask, the edited image is the clean background. Cabinet test: 10 of 12 removed in one pass, the
  missing 2 in a follow-up pass with only those two; ~$0.17 per room instead of $0.40–0.67.
- The model sometimes paints an item twice: take the duplicate out of the scene (scrub) so only one copy is clickable.
- Removal edits may also remove a non-item object (e.g. a magnifier): such regions are simply not used.
- Name items after what the picture shows ("brass ring", not "bezel").
- Style: always the full original style line, no style reference image (it pulled the result towards ink outlines).

## Round 7: QA fixes for masks and room completion

- Diff masks from one removal pass are often too tight (heads, rims, shadows stay behind as "ghosts").
  `paint_room.py refine()` grows each mask locally (colour threshold 14 inside a 60 px window, closing,
  filling holes) before export. Check every room with `tools/check/room_sheet.py` (before / after / mask).
- `refine()` can swallow a neighbouring item or a scrubbed spot. Fix: split the region in the label cache
  or build one synthetic pass per item (clean base scene plus exactly one item removed).
- The label caches (`raw/<room>/pass*-labels.npy`) are git-ignored but some rooms (arboretum,
  observation-deck) were hand-edited there. Re-exporting those rooms needs the caches; a fresh
  machine reproduces them only by re-running remove/assign, not bit for bit.
- Paint runs occasionally add marker circles or round frames: reject and repaint, do not edit around it.
- A room is complete only when every item is found AND every interaction spot is used
  (`progress.roomComplete`). Every inventory item must be needed by an interaction (content test).

## Round 8: recording the mission

- `tools/audio/voice_mission.py` records all lines: speaker → ElevenLabs voice and ffmpeg chain from
  `voices.json`; a hash per line in `voices.lock.json` means only changed lines are recorded again.
- `eleven_v3` accepts `language_code` (de/en) with `/with-timestamps`. The room effect (highpass + aecho)
  and loudnorm do not shift the start, so the word timings stay valid after post-processing.
- The "small voice" lines use the ship voice with a `[softly]` audio tag (dropped from the subtitles).
- Content test: every voiced line's words.json must match the current text word by word, so an edited text
  without a new recording fails the build check.
