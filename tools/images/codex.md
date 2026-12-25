# Painting a playable background with Codex

How the two corridors were made in [#43](https://github.com/mcguenther/Glimmer/issues/43), as a recipe for the next
picture. Prompts, measurements and the lists of drafts: [lower-corridor.md](../../assets-src/stillgrund/lower-corridor.md)
and [upper-corridor.md](../../assets-src/stillgrund/upper-corridor.md).

Codex is a regular image method. The [rules](../../docs/STILLGRUND-ART-DIRECTION.md#painting-with-codex) apply: no API key,
no credits, and the owner sets a number of pictures before the first call. Failed calls count too.

## Needs

- A local session on the owner's computer with the Codex app installed and signed in with ChatGPT. A cloud session
  cannot do this.
- Git Bash and Node for `codex_image.sh`; Python with Pillow and numpy for `codex_patch.py`.
- A folder outside the repository for drafts. Only the chosen picture is committed.

## 1. The picture

```
bash tools/images/codex_image.sh <drafts>/draft-1.png <drafts>/prompt-1.txt [input-picture ...]
```

Give input pictures as absolute paths; with relative ones the call fails and still counts.

One call makes one picture in about 50 to 100 seconds and prints the used allowance before and after. The six drafts and
one edit moved the weekly window by about one percentage point.

1. Agree on the view before generating. Three drafts were lost because they copied the symmetrical placeholder. What
   worked: standing in the room, looking along it at an angle, large cropped objects in front, things people left behind.
2. Start with text only until the owner likes the layout. Then pass that draft as the layout and one or two existing
   rooms as style. Say in the prompt what each attached picture is for. For the upper corridor one room as style from
   the first call was enough: three different views, one draft each, and the owner took one unchanged.
3. Ask for more or less detail in a further call with the liked draft as its base.
4. Leave space for everything the player clicks. List every state and object the story needs **before** the picture is
   chosen; adding them later costs one call each.
5. Ask for empty sign plates and no lettering. Names are set in code, in both languages.
6. Show the drafts beside existing rooms. The owner judges the style, not the agent.

The result is about 1672×941. The tool has no size setting, and the existing rooms are 2752×1536.
Where that is too small, a local model [enlarges it](#size-measure-then-enlarge).

## 2. States as overlays

Codex repaints the whole picture slightly on every edit. Never use an edited picture as it is; cut out the one object.

1. Decide which states need paint. Light, lamps, outlines and darkening are code. Paint only what shows new things,
   such as the room behind an open door.
2. Ask for exactly one change, say that the frame keeps its shape and position, and that everything else stays. Attach
   the original, never an earlier edit.
3. Cut and measure, with an outline just outside the object's frame:

   ```
   python tools/images/codex_patch.py <original.png> <edit.png> <output-folder> "1186,300 1206,225 ..."
   ```

   `measure.py grid` shows pixel coordinates for tracing the outline, `measure.py changes` lists what an edit changed.

4. Look at `compare.png`, then show it to the owner. Both corridor overlays had a mean seam difference of about 10 and
   showed no visible edge. `clearly changed` pixels outside the outline point to changes nobody asked for; the cut
   discards them, unless they touch the outline.
5. Save the patch as WebP. The printed patch box is its position in the picture.

For an object in a 2752×1536 room, attach an enlarged crop around it (16:9, about 1000 px wide) instead of the whole
picture. The result is then sharper than the room instead of softer, and it stays aligned
([devices.md](../../assets-src/stillgrund/devices/devices.md)).

## Light as layers

When a room goes dark or gets a new lamp, the whole picture changes, so a cut-out object is not enough. The Observation
Deck keeps its sharp original and lays only the light over it
([observation-deck.md](../../assets-src/stillgrund/observation-deck.md)):

- **Darker:** `light_layers.mjs shade` divides the repainted picture by the original and saves the result as a small
  picture for `mix-blend-mode: multiply`. It carries no objects, so it also fits every patch of a collected item.
- **Brighter:** the same trick fails for strong light. A nearly black original multiplied up to 18 times shows only its
  noise. `light_layers.mjs cover` cuts out a piece of the repainted picture with soft edges instead. It hides patches
  below it, so items that can be collected there need their own patch from a second edit.
- Check the alignment first. The dark edit had slipped by up to 6 px towards the right edge, the lit one by at most 2.
- Put the soft edge where both pictures are similar, not across a bright object.
- Something painted over a darkened area, such as the deck's closed shutters, needs a painting for each light, and the
  shade over it must come from its surroundings (`items` with a larger `reach`), or it inherits the shape of what it covers
  ([observation-deck.md](../../assets-src/stillgrund/observation-deck.md#shutters)).

## Size: measure, then enlarge

How large a picture must be depends on how large it is shown, including the camera close-ups of conversations. The
[sharpness targets](../../docs/STILLGRUND-ART-DIRECTION.md#sharpness-targets) apply. The order for a new picture:

1. **Paint** as above. What must hold up in a close-up, such as a face or a device, is painted from an enlarged crop;
   enlarging later invents no real detail.
2. **Put it into the preview** at the size Codex delivered.
3. **Measure.** This plays the whole recorded walkthrough on a MacBook Air and an 11″ iPad and lists what every raster
   picture has and needs. It takes a Playwright browser, or an installed Chrome given with `--browser`.

   ```
   node tools/check/picture_sizes.mjs [--browser <chrome.exe>] [--out sizes.json]
   ```

4. **Enlarge only what is too small**, to the width in the `wanted` column. For a patch, give the width its background
   gets. What is large enough stays, and figures and devices with a factor far above 1 can be saved smaller.
5. **Measure again.**

The tool sees only what the walkthrough shows: optional conversations and their close-ups are not measured. On
2026-12-23 it found the Codex backgrounds and patches and a few item icons too small, and of the mission rooms only the
workshop, a paint-in room (0.54 in its close-up, 3058 px wanted). The arrival room, upper corridor and lift close-up need 2528 px (2752 is fine), the lower corridor 3641 px
because of the close-up on the ship (`--width 3650` makes 934 kB). The item icons are cut from small objects and shown
large while they fly into the case; those the walkthrough found too small are enlarged for the preview since 2026-12-24
(see [small cut-outs](#enlarging)). The preview's Codex backgrounds, the
workshop ([its note](../../assets-src/missions/small-misunderstanding/rooms/workshop.md))
and the deck light are enlarged since then; the other notes are in `assets-src/stillgrund/`.

### Enlarging

On 2026-12-23 the owner compared plain enlargement, Real-ESRGAN x2plus, Nomos2 DAT2 and Nomos2 RealPLKSR on seven
crops of the lower corridor without seeing the names, and took RealPLKSR on all seven
([#86](https://github.com/mcguenther/Glimmer/issues/86)). Large soft areas have not been judged yet.

```
uv run tools/images/upscale.py <picture.png> --apply plksr --out <folder> [--width 3650] [--patch <patch.webp>@<x>,<y> ...]
```

It needs [uv](https://docs.astral.sh/uv/) and an Nvidia card or Apple Silicon (not yet tried on a Mac). The first run
downloads the packages (several GB for Nvidia) and the model; nothing goes into the repository and nothing costs money.

| | |
| --- | --- |
| Tool | [upscale.py](upscale.py) with torch 2.14.1, torchvision 0.29.1, spandrel 0.4.2 |
| Model | `4xNomos2_realplksr_dysample` by [Phhofm](https://github.com/Phhofm/models), CC-BY-4.0, checksum in the script |
| Settings | 4× in tiles of 256 px overlapping by 32, Lanczos down to the wanted width (2752 px by default); colours and large areas from plain enlargement (Gaussian 8 px), fine detail from the model; WebP quality 86 |
| Time | about 14 s for each picture and each patch on an RTX 2070 |
| Size | lower corridor 633 kB (plain enlargement 438 kB, published rooms 267–483 kB), lift close-up 423 kB |

- **Positions stay as they are.** 1672×941 becomes 2752×1549, the same shape. `places.js` keeps counting in pixels of the
  original picture and turns them into percent, and a patch is stretched into its box. A mission room is 2752×1536; what
  happens to the 13 extra rows is open until pictures move there ([#79](https://github.com/mcguenther/Glimmer/issues/79)).
- **Patches:** pass each one with `--patch` and the top left corner of its box. It is enlarged while lying on the picture
  and is opaque within its shape. In Chrome, the open core door and lift gate differed by 4.1 and 5.6 levels of 255 at
  their edges from the picture enlarged as a whole (1.5 to 2 elsewhere, from compression). Look at the edges yourself.
- **Light layers:** enlarge the repainted picture first and give that to `light_layers.mjs`, as the
  [Observation Deck](../../assets-src/stillgrund/observation-deck.md#layers) does. Things that can be collected under a
  `cover` layer need patches in its light; `relit_patches.py` computes them from the shipped ones.
- Devices painted from an enlarged crop are sharp already.
- **Small cut-outs** (icons, sprites) have transparent edges: [upscale_icons.py](upscale_icons.py) continues the object's
  colours under them first and takes its pictures from a list like
  [small-icons.json](../../assets-src/stillgrund/unclear-things/small-icons.json).
- **Another picture, or doubts:** leave out `--apply` to compare all methods on a page with detail crops; name the crops
  in [upscale-spots.json](upscale-spots.json) and add `--reference <published scene.webp>`.

## 3. Into the preview

- Write positions in pixels of the picture and turn them into percent in one place:
  [places.js](../playtest-p1/corridor/places.js). Then everything follows the picture at every window size.
- Click areas follow the painted outline ([DoorShape.vue](../playtest-p1/DoorShape.vue)), with at least 44 px for touch.
- Fill the space beside the picture with a blurred copy of it.
- [corridor.spec.js](../../tests/e2e/corridor.spec.js) checks labels and click areas in five window sizes. A tall door
  can lie behind the replies of a conversation, so tests must tap a visible part.

## Figures in moving parts

How Register, Ranke, Pip, Flick and the ship's horn were made: [figures.md](../../assets-src/stillgrund/figures/figures.md).

1. Sketch the figure flat, with every part where it belongs. Attach the sketch for the design and one room for the style.
2. Ask for a flat background in a colour the figure does not have (pure green or magenta), and for a visible gap between
   parts that will move. Leave out eyes, lights and mouths: they are code, so they can blink and speak.
3. Cut and split with [codex_cutout.py](codex_cutout.py). Each part keeps the size of the picture, so parts lie on top
   of each other without offsets, and a joint is one point in picture pixels.
   Parts painted side by side need offsets anyway: [tone.mjs](tone.mjs) trims them and can adjust their colours.
4. Check that the figure covers no search item ([figures.test.js](../../tests/content/figures.test.js)).

## Hidden-object rooms: promising, not proven

The standard method ([paint in, take out](../../docs/LEARNINGS.md#images-paint-in-take-out)) also compares two
pictures and keeps only the changed areas, so it fits. Checked with the one existing test edit, a removed mug: the
comparison used by `paint_room.py` (blur 2, threshold 40) found changes at the mug and nowhere else in the picture.

Still open:

- **Size.** Small objects get about 37% of the pixels they have in the existing rooms.
- **Clean removal.** The area around the mug was 221×181 px, larger than the mug, because Codex also changed the cloth
  next to it. Such a patch would alter the scene when the object is collected.
- **Many objects at once** worked at the first try: the arrival airlock lost all ten search objects in one edit, with
  no other clear change ([arrival-room.md](../../assets-src/stillgrund/arrival-room.md)). The changed Cabinet lost five
  small objects in open drawers and on the floor the same way, from an enlarged crop, and later seven
  ([cabinet-resonance.md](../../assets-src/stillgrund/cabinet-resonance.md)). Two rooms, every time at the first try.
- `paint_room.py` calls Gemini through OpenRouter. It cannot take Codex pictures yet.

A sensible test before a whole room: paint one scene with a few small objects, remove them all in one edit, then check
the masks. That is two calls; [#44](https://github.com/mcguenther/Glimmer/issues/44) did exactly this.

**A changed room state as a layer.** Paint the change on an enlarged crop of the room as the player finds it (earlier
finds already patched out), cut it along an outline, keep it transparent over every target that can still be collected,
and reduce it to the scene's resolution as one transparent picture of the whole scene. Script and numbers:
[cabinet-resonance/build.py](../../assets-src/stillgrund/cabinet-resonance/build.py).

**Repainting decor without touching the targets.** Grey or washed-out decor gives away what is not clickable. Repaint
it on enlarged crops of the room with every target of every search already patched out, then keep only the changed
areas inside an outline, transparent over every target patch grown by 8 px. Draw that layer directly above the
background, *below* the patches, so a collected target still shows what was behind it, not the old grey paint. A
target that sits inside a repainted area (the Cabinet's quill) needs its own new patch: remove it in one more edit of
the repainted crop and cut patch, mask and sprite from that pair.

**Many unclear things in several rooms.** [unclear-things/build.py](../../assets-src/stillgrund/unclear-things/build.py) does the
above for any room from a list of crops and outlines, and adds three things: it moves the edit back to the colours of the
original, measured where both show the same; it keeps the decor off each target's sprite instead of its generous hit mask;
and it makes new patches for targets that stand on something repainted ([note](../../assets-src/stillgrund/unclear-things.md)).

**Whole sprites for half-hidden targets.** A sprite cut from the room shows only the visible part, so a figure in a
drawer flies to the list cut off. Send the cutouts in a grid of cells on green, ask for each object whole and alone,
key out the green and fit each figure to the upper outline of its mask (what hides it is below). Fly from the fitted
box, not the mask's. Eight objects in one picture worked at the first try
([cabinet-resonance.md](../../assets-src/stillgrund/cabinet-resonance.md)).

**New targets inside a change layer.** A target painted into the layer lies under nothing that is collected later, but
its removal patch must be drawn with the layer and fade with it, not with the patches below it. `Room.vue` draws the
patches of items marked `sign` inside the sign's own element. Patch, mask and sprite come from a removal edit of the
changed crop, reduced to the scene; the preview serves them through Vite (`cabinet/paintedItems.js`), because they are
not in the mission pack.
