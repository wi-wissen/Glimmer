# Asset findings

What still holds. The dated log with superseded approaches is in
[archive/LEARNINGS-LOG.md](archive/LEARNINGS-LOG.md) (history, not guidance). All assets are generated offline.

## Images: paint in, take out

The current method ([paint_room.py](../tools/images/paint_room.py)): paint the room WITH all items, remove them
all in ONE edit. The diff gives the masks, the edited image is the clean background.

- Model `google/gemini-nano-banana-2.1` (OpenRouter). 1376×768: ~$0.037, ~8 s. 2K: ~$0.055, ~17 s.
  Generate at 2K directly: upscaling shifts colours noticeably.
- $0.17–0.45 per shipped room, $0.30 on average (`cost` in the `rooms/*.paint.json` files). In the cabinet test one pass removed 10 of 12; a follow-up with only the missed two got the rest.
- Separately painted items (item sheets) missed style and size; three quarters stood out as different.
- Always use the full original style line and no style reference image (it pulled towards ink outlines).
- Name items after what the picture shows ("brass ring", not "bezel"). Ask for muted colours; glow stands out.
- Scrub duplicates of an item (`--scrub`). Ignore regions where a non-item was removed.
- Reject runs with marker circles or round frames and repaint.

Codex (ChatGPT image generation) is the second regular method since 2026-12-23, so far used for backgrounds, states,
figures and devices. The working recipe and what is known about hidden-object rooms:
[codex.md](../tools/images/codex.md). Its pictures are smaller; enlarging them locally is [#86](https://github.com/mcguenther/Glimmer/issues/86).

## Masks and export

- Diff masks are often too tight and leave "ghosts". `refine()` grows them (threshold 14, 60 px window).
  It can swallow a neighbour or a scrubbed spot: split the region in the label cache, or build one synthetic
  pass per item (clean scene plus exactly that item removed).
- Patches: mask dilated 5 px and blurred 3 px leaves no visible seams.
- Check every room with [room_sheet.py](../tools/check/room_sheet.py) (before, after, mask).
- **Shipped rooms cannot be re-exported from a fresh checkout**: raw images and label caches (`raw/`) are not
  in the repository. Arboretum and observation-deck caches were also edited by hand. Re-running remove and
  assign does not reproduce them bit for bit.

## Voices

- ElevenLabs for all voices (word timestamps give subtitles). The owner rejected `gpt-audio` on quality.
- Model `eleven_v3`, `/with-timestamps`, `language_code`; stability 0.5, similarity 0.75, style 0.3.
- Ship: design "female 3", voice "HOG Mission 1 Ship" `ZujkRCg6Guf4Gp4mWA7T`, always with the room effect
  `highpass=f=90,aecho=0.8:0.6:23|37:0.25|0.18,aecho=0.8:0.5:90|160|260:0.18|0.12|0.07`.
- Pip: instant clone "HOG Mission 1 Pip" `D7DbRPhxCvyBXQLXiRNs` of a Seed Audio draft ("raspy, eager apprentice").
- The fork tried a local Voicebox clone of Pip for the German arrival. That was a test; the owner had all of Act I
  recorded with ElevenLabs on 2026-12-24.
- Existing recordings always come first, also under a new line ID when the words are the same. Pip lines without one are
  spoken locally with a Voicebox clone (owner decision 2026-12-25): Qwen TTS 1.7B, reference
  `adventure.combine.retry-3`, `.lodestone.watering-can` and `.watering-can.lantern-bloom` in German, 0.35 s apart.
  Repeat a take with another seed when its pace, pitch or ending is off. Voicebox gives no word timings; estimated from
  pauses and word lengths they are 0.1 s off (median). It needs about 10 GB of free disk space on a Mac with 16 GB.
  This way Pip's help conversation (131 lines) is spoken in German. In English it stays text for now, except for one line
  that reuses an older recording (owner decision 2026-12-25).
- The small voice is the ship voice with `[softly]`. Settings live in
  [voices.json](../assets-src/missions/small-misunderstanding/voices.json).
- Loudnorm to −18 LUFS. Effect and loudnorm keep word timings valid. Drop `[tags]` from subtitles.
- Act I: `voice_mission.py small-misunderstanding --adventure`, about 350 lines and 28,000 characters per language. The
  player's own replies stay silent, and so do the two hint lines with an item name in them.
- [voice_mission.py](../tools/audio/voice_mission.py) re-records only changed lines. An edited text without a
  new take fails the word-match test.
- Starter plan: at most 3 concurrent requests (else HTTP 429).
- Voice design: "intimate, unhurried, raspy" gave slow narration (71–77 words/min); "clear, crisp, brisk,
  not breathy" gave 117–140. Check words/min before presenting drafts. Asking for a female alto gave male voices.
- Register: design voice "HOG Stillgrund Register" `dkoKONFBLg2J8DBba8eu`, "cheerful, slightly fussy elderly museum
  curator, light dry tenor, sprightly, hospitable". Chosen by the owner, 2026-12-23.
- Flick: design voice "HOG Stillgrund Flick" `qLo4JXXDxvtPUpyK620M`, "young flamboyant hat maker, bright clear tenor,
  quick, melodic, no rasp" (Pip has the rasp). Chosen by the owner, 2026-12-23.
- Ranke: design voice "HOG Stillgrund Ranke" `SR9ZhTy3wPzZWJi6CrOB`, "quirky comic flower creature, female cartoon
  voice, light, sweet, slightly nasal, intonation hops up and down". Chosen by the owner, 2026-12-23, who had turned down
  a calm gardener ("mature woman around fifty, warm low alto").
- A first Register described as "meticulous, deadpan, precise" came out slow and faintly menacing. Say what makes a
  dry character likeable ("hospitable, delighted by details"), and rule out "stern" and "deep".

## Music

- `google/lyria-3-pro-preview` (OpenRouter, `stream: true`): one MP3, ~2 min, $0.08.
- Prompt like an arranger (instruments, BPM, key, form `[Intro] [A] [B] [A'] [Outro]`,
  "unobtrusive, no sudden hits"), not a mood line.
- Output is about −11 to −13 LUFS: normalise to −22 before judging.
