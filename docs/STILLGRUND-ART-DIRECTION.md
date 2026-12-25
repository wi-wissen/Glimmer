# Glimmer — provisional art direction for Stillgrund

Reference existing Glimmer artwork, not a new game style. The paint pipeline already has a canonical style prefix in [tools/images/paint_room.py](../tools/images/paint_room.py):

> Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Wide 16:9.

Also follow [DESIGN.md](DESIGN.md), [LEARNINGS.md](LEARNINGS.md), and [tools/AGENTS.md](../tools/AGENTS.md). Vary perspective, palette and lighting per room; use striking motifs only once. The existing five [mission rooms](../public/missions/small-misunderstanding/rooms/) are the visual benchmark. Proposed elaboration for the arrival scene, to check against actual images: cosy retro-futuristic interior, practical mechanical fittings, brass/copper and deep muted cool metals, wood or fabric sparingly if consistent with the ship, soft warm pools of light, painterly volume and atmosphere rather than strong ink outlines, flat vector shapes or photorealistic CGI. Objects should blend into their physical surroundings, cast plausible shadows and remain legible without obvious decorative outlines. Keep a clear route to the exit and unambiguous interaction targets. Leave the existing companion and UI as separately rendered components.

## Painting with Codex

On 2026-12-23 the owner made Codex a regular image method, after the trial in [#43](https://github.com/mcguenther/Glimmer/issues/43). Paint-in with Gemini ([paint_room.py](../tools/images/paint_room.py)) stays available; for whole hidden-object rooms it is still the proven way. Rules for Codex:

- Only in a local session, using only the Codex allowance included in the ChatGPT plan.
- Agree with the owner on a number of pictures before starting. Ask before using an API key, buying credits or exceeding that number.
- The owner approves each picture. Codex delivers about 1672×941, the released rooms are 2752×1536. Where a picture is too small for the targets below, the local model the owner picked on 2026-12-23 enlarges it ([recipe](../tools/images/codex.md#size-measure-then-enlarge), [#86](https://github.com/mcguenther/Glimmer/issues/86)).

How the corridors were made, step by step: [codex.md](../tools/images/codex.md).

What was made during the trial:

- The lower corridor comes first: at most three drafts plus one test edit, later extended by the owner ([note](../assets-src/stillgrund/lower-corridor.md)).
- On 2026-12-22 the owner extended the trial to the upper corridor, with at most five pictures. Three were used ([note](../assets-src/stillgrund/upper-corridor.md)).
- On 2026-12-22 the owner also approved three pictures for the light of the Observation Deck. All three were used ([note](../assets-src/stillgrund/observation-deck.md)).
- The owner approved four more pictures for speaking figures in the adventure preview: Register, Ranke, Pip and the ship's
  horn. All four are used ([figures.md](../assets-src/stillgrund/figures/figures.md)).
- On 2026-12-23 the owner approved five pictures for the devices of the adventure preview: the covered song console, the
  transmitter and the parts put into them. Four were used ([note](../assets-src/stillgrund/devices/devices.md)).
- On 2026-12-23 the owner approved four pictures for Flick: three styles and one for the base. Parts of two are used
  ([figures.md](../assets-src/stillgrund/figures/figures.md)).
- On 2026-12-23 the owner approved two pictures for painted shutters on the rear windows of the Observation Deck, in the
  dim and in the lit deck. Both were used ([note](../assets-src/stillgrund/observation-deck.md#shutters)).
- On 2026-12-23 the owner approved three pictures for the Cabinet after the resonance ([#44](https://github.com/mcguenther/Glimmer/issues/44)):
  open drawers, a sprung secret door and Register's index cards, painted on an enlarged crop. Two were used
  ([note](../assets-src/stillgrund/cabinet-resonance.md)).
- On 2026-12-23 the owner approved eight more pictures for the full Cabinet: grey decor repainted in both states, the
  desk door sprung open, every open drawer filled, and seven new targets for a second search of twelve. Five were used,
  all at the first try; they replace the two pictures above ([note](../assets-src/stillgrund/cabinet-resonance.md)).
- On 2026-12-24, after the blind search, the owner approved up to twelve more for the Cabinet: whole figures for the
  sprites of finds that drawers or the picture's edge cut off, and a clean book on the desk. Two were used, both at the first try
  ([note](../assets-src/stillgrund/cabinet-resonance.md)).
- On 2026-12-24 the owner approved up to 40 pictures to repaint every unclear thing in Workshop, Observation Deck, Core and
  Cabinet, and four icons. 20 were made, 18 are used ([note](../assets-src/stillgrund/unclear-things.md)).
- On 2026-12-25 the owner approved six calls for the eyelids of Register, Pip and Flick. Four were used, one of them failed;
  one picture is used ([figures.md](../assets-src/stillgrund/figures/figures.md)).

Use the actual original room scenes as visual evidence when preparing a prompt, and inspect the existing art alongside each draft with the owner. Prior generation experiments found style-reference images in the old model could pull results toward ink outlines; use the established style prompt and only test image references if the chosen method warrants it. This document does not assert that a direct visual comparison has already been completed.

## Sharpness targets

Owner decision, 2026-12-23. Every painted picture is judged where it appears largest, on a MacBook Air 13″ and an
11″ iPad in landscape:

- **Normal view:** at least one picture pixel for each screen pixel.
- **Camera close-up** in a conversation: at least 0.6, about what most published rooms have today.

Larger screens such as 4K are not a target. [picture_sizes.mjs](../tools/check/picture_sizes.mjs) measures this.

## Arrival vestibule concept

Done as part of the Codex trial: the owner accepted the painted airlock on 2026-12-23, and the adventure preview uses it
([arrival-room.md](../assets-src/stillgrund/arrival-room.md)). The brief below is the original suggestion.

Suggested image brief: "A small welcoming visitor airlock aboard a whimsical, lived-in sentient spaceship. Wide interior scene, eye-level three-quarter view. A closed rounded inner hatch leading to the lower corridor, small visitor-registration control, softly glowing mechanical fittings and a cluttered maintenance shelf. A screwdriver, brush, cloth and oil can are scattered naturally among the other supplies; an energy cell is concealed beneath the clutter, to be revealed after the search. No character portraits, no interface, no lettering. Warm cinematic light, detailed hand-painted materials and soft brushwork. Match the visual language of the actual existing Glimmer room art rather than redesigning the ship. Wide 16:9."

The exact palette, prop design and composition are suggestions, not observations verified against rendered reference images. Review the selected draft before creating any more scenes. For production hidden-object art, follow paint-in/take-out: paint targets in context, edit them out, assign masks and removal patches; human search and review are required. The initial tutorial is a small navigation-scene exception proposed for review; do not lower the general playable-room item requirement. State variants of the upper corridor remain future work.
