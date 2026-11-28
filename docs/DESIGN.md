# Hidden-object collection – design decisions (draft)

Working title TBD. The game is a platform for a **collection of hidden-object missions**. The engine is generic; each mission is a
content pack (scenes, items, story, voices, music, theme). Mission 1 is sci-fi
("Merely A Small Misunderstanding"); later missions may be anything (a kitchen, a children's world, …).

## Engine vs. content

- The engine knows only generic concepts: mission, scene, item, hint helper, story beat, mini-game, inventory.
- A mission pack is data: JSON manifest + assets. No mission-specific code in the engine.
- Language: English default; German if any browser language starts with `de`; manual switch, persisted.
- Saves: `localStorage`, versioned schema, one slot per mission.

## Hint helper (generic, themed)

Behaviour is identical in every mission; only the presentation comes from the mission theme.

| Aspect | Engine (fixed) | Theme (per mission) |
|---|---|---|
| Levels | 1: large area around the item (centre offset), 2: tighter area, 3: exact item | visual effect per level (scanner beam, lens glow, sniffing paw prints, …) |
| Recharge | cooldown after each use, short (relaxed game) | charge indicator look (battery, sand timer, …) |
| Target | first unfound item, or the item the player selected in the list | – |
| Voice | optional line per level / on success / on full charge | helper name, avatar, lines, voice |

Mission 1: helper = Pip the scanner drone. Other missions could use a magnifying glass, a sniffer dog, a parrot, …

Misclicks: no penalty, at most a gentle hint by the helper after many rapid misses.

## Devices

Target: **desktop and tablets** (landscape). Phones are explicitly out of scope for now: the scenes are too
small there and the game would need a different interaction model.

- Mouse and touch input (tablets): no hover-only interactions, tap targets ≥ 44 px.
- Touch tolerance measured in screen pixels (e.g. 12–16 px around the mask), not image pixels.
- Optional zoom (mouse wheel / pinch) is a nice-to-have, not a requirement.
- Audio starts only after the first click/tap (browser autoplay rules).
- Assets in two sizes (e.g. 1376 / 2752 px wide, WebP/AVIF); load the matching size.
- **Installable as PWA and playable offline** once loaded.

## Assets

- **Scenes** must vary within a mission: each room has its own viewpoint (eye level, high, low, close),
  main palette and light source. A striking motif (e.g. a round window) appears at most once per mission.
  Before generating, write down per room what it shows and what it deliberately does not.
- **Item placement**: grid approach (item sheet + one edit into the empty room), masks from the image diff.
- **Music**: a few tracks per mission, not one per room. Tracks play one after another with a pause between
  them in which only silence or ambience plays (as in Kronland: off / short / normal / long), at −22 LUFS.
- **Voices** are recorded last, when the texts are final (ElevenLabs, word timestamps for subtitles).

## Game state

No store library. `src/engine/save.js` holds the versioned save game (with migrations); the game uses a small
reactive module around it. Islands on static pages read the save game directly.
