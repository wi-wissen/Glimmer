# Observation Deck: light made with Codex

2026-12-22, part of the [Codex trial](../../docs/STILLGRUND-ART-DIRECTION.md#painting-with-codex). The dark corner was a
blurred dark box. Now the far half of the deck is dark with the rear lamp off, until the lantern bloom stands on the
table and lights it. Only the adventure preview uses this ([DeckLight.vue](../../tools/playtest-p1/DeckLight.vue)). The
released mission keeps its scene. Whether the pictures are good enough for a release is a separate owner decision.

## Pictures

The owner approved three. Every call succeeded. The files are the unmodified tool output, made with the ChatGPT plan,
without API key or credits. The allowance went from 20% to 24% of the 5-hour window and stayed at 74% of the week.

| File | Input | Size | Shift against the original (px of 2752) |
| --- | --- | --- | --- |
| [dark.png](observation-deck/dark.png) | Original scene | 1672×941 | 0 at the left, up to 6 at the right |
| [lit.png](observation-deck/lit.png) | Original scene, icon of the lantern bloom | 1678×937 | at most 2 |
| [taken.png](observation-deck/taken.png) | lit.png | 1678×937 | none visible; mean difference around the prism 5 of 255 |

## Layers

From the repository root. [layers.json](observation-deck/layers.json) holds the settings. The two pieces that brighten
are cut from enlarged copies of their pictures ([#86](https://github.com/mcguenther/Glimmer/issues/86), 2026-12-23):
`upscale.py` writes them into a work folder `W` outside the repository. `cover` prints each piece's box for
`DeckLight.vue`.

```
S=public/missions/small-misunderstanding/rooms/observation-deck/scene.webp
A=assets-src/stillgrund/observation-deck
D=tools/playtest-p1/deck
node tools/images/light_layers.mjs shade $S $A/lit.png $D/lamp-off.webp $A/layers.json
node tools/images/light_layers.mjs shade $S $A/dark.png $D/dark.webp $A/layers.json $D/lamp-off.webp
uv run tools/images/upscale.py $A/lit.png --apply plksr --out $W
uv run tools/images/upscale.py $A/taken.png --apply plksr --out $W
node tools/images/light_layers.mjs cover $S $W/lit.webp $D/lit.webp $A/layers.json
node tools/images/light_layers.mjs cover $S $W/taken.webp $D/prism-gone.webp $A/layers.json
python3 tools/images/relit_patches.py small-misunderstanding observation-deck $D/lit.webp 1770,0,2752,1536 $D constellation-marble reading-glasses
```

| Layer | Purpose | When |
| --- | --- | --- |
| `lamp-off` | Switches off the rear lamp and its reflection | always |
| `lit` | Right part of lit.png with a soft left edge, with the plant | after the bloom is placed |
| `prism-gone` | The table without the prism | after the prism is collected |
| `constellation-marble-gone`, `reading-glasses-gone` | The front table without the marble and without the glasses | after each is collected |
| `dark` | The remaining darkness | until the bloom is placed; the carried bloom opens a hole in it |

## Limits

- `lit.png` has 61% of the original's resolution in each direction. The enlargement sharpens it; it adds no detail that
  the painting did not suggest.
- `lit` covers the room's own patches. The prism has a painted patch. Marble and glasses have computed ones: their
  shipped patches with the light around them (2026-12-24, no new picture). A thin rest of the glasses' temple is in the
  shipped patch, too.
- For later, optional (owner, 2026-12-24): rework the shipped removal patch of the `blanket`. Without the blanket a
  faint bluish shimmer stays on the armchair and the wall beside it. The rest of the glasses' temple belongs to the same pass.

## Prompts

dark.png:

```
Edit the attached picture. Change only the light in the rear and right part of the room. It is now dark there.

1. The small table lamp in the background, beside the tufted armchair under the shelves, is switched off. Its shade is a dull, unlit grey-blue. Its warm glow is gone from the shelves, the wall, the little table, the armchair and the floor around it, and its small reflection in the big window is gone too.
2. The whole rear and right half of the room, from the shelves behind that lamp to the right edge of the picture and up to the ceiling, lies in deep night-blue darkness. Everything is still there, but only as faint soft silhouettes: armchairs, telescopes on tripods, the side table with the glass pyramid, the doorway far back. The windows on the right are very dim, with only a few faint stars.
3. The darkness begins very gradually, without any visible edge: the armchair with the knitted blanket in the middle still catches light from the large lamp in front on its left side and fades into shadow on its right side.

The left part stays exactly as bright as it is: the large glowing table lamp in front, the desk, the big window with the planet, the telescope at the window. The table at the bottom right with the glass marble, the open book and the glasses stays dim but recognisable.

Keep everything else exactly as it is: same framing, size, brush strokes, objects, shapes and positions. Add nothing, remove nothing, move nothing. Same hand-painted style: soft painterly brush strokes, no black ink lines, no photographic texture. No people, no text.
```

lit.png:

```
Edit the first attached picture. Change only the light in the rear and right part of the room, and add one glowing plant.

1. The small table lamp in the background, beside the tufted armchair under the shelves, is switched off. Its shade is a dull, unlit grey-blue, and its small reflection in the big window is gone.
2. On the small side table on the right, directly behind the glass pyramid and the little brass-framed lens, now stands the luminous flower shown in the second attached picture: a pale pink bell-shaped blossom hanging from a curved green stem above a low cushion of leaves, standing firmly on the table top, about twice as tall as the glass pyramid. The blossom glows softly from inside like a lantern. The glass pyramid and the brass-framed lens stay fully visible in front of it, unchanged.
3. The flower lights up this formerly dark half of the room, clearly and beautifully: warm golden light with a touch of pink on the side table, the armchair with the cloth beside it, the telescopes and tripods, the globe and the books at the right edge, the floor, and fading out along the corridor into the depth, so that the armchairs, shelves and doorway at the far end become visible. Soft long shadows point away from the flower. The ceiling catches a faint glow. The windows on the right keep their deep blue night sky with stars, not brighter than before.

The left part stays exactly as it is: the large glowing table lamp in front, the desk, the big window with the planet, the telescope at the window.

Keep everything else exactly as it is: same framing, size, brush strokes, objects, shapes and positions. Add nothing else, remove nothing, move nothing. Same hand-painted style: soft painterly brush strokes, no black ink lines, no photographic texture. No people, no text.
```

taken.png:

```
Edit the attached picture. Change only one small thing: remove the small glass pyramid standing on the side table at the right, to the left of the little round brass-framed lens and in front of the glowing flower. Where it stood, continue the wooden table top, its left edge, the floor behind it and the lowest leaves of the plant, in the same painting style and the same warm light.

Keep everything else exactly as it is: same framing, size, colours, brightness, brush strokes, objects and positions, including the brass-framed lens, the glowing flower and the table. Do not repaint, sharpen, recolour or improve any other part. No text, no new objects.
```

## Shutters

2026-12-23. The rear windows are painted open. Until the ship opens them for its greeting
([#29](https://github.com/mcguenther/Glimmer/issues/29)) they are closed by painted shutters: walnut slats like the
tambour of the roll-top desk in front. After Send they roll up in 3 seconds (at once with reduced motion) and stay open.
They replace a temporary SVG drawing in `DeckLight.vue`. The big window with the planet is always open.

### Pictures

The owner approved two. Both calls succeeded. The files are the unmodified tool output (1673×940), made with the ChatGPT
plan, without API key or credits. The allowance went from 2% to 5% of the 5-hour window and stayed at 80% of the week.

| File | Input | Slip against its input |
| --- | --- | --- |
| [shutters-closed.png](observation-deck/shutters-closed.png) | Crop of the scene | none (1 px in one of 12 tiles) |
| [shutters-closed-lit.png](observation-deck/shutters-closed-lit.png) | Crop of lit.png; shutters-closed.png only for the design of the shutters | none (1 px in one of 12 tiles) |

Both inputs are the same crop, as for the [devices](devices/devices.md): the scene from 1720,214 to 2752,794
(1032×580 px), enlarged to 1680×944, so the shutters have 1.6 times the resolution of the scene. The lit crop is cut from
lit.png at the same place. Codex changed only the four windows; outside them nothing clearly changed except along the
window frames, which the cut leaves out. The lit picture got the dim one as a second picture so that both show the
same shutters; its base is still lit.png, not an edit.

### Layers

`dark` multiplies whatever lies below it, while `lit` is an opaque cover that hides what lies below it. So the shutters
come in two paintings, and the shutter layer lies above `lit` and below `dark`:

| Layer | Purpose | When |
| --- | --- | --- |
| `shutters` | Closed shutters in the light of the original, darkened like the walls around them by `lamp-off` | while closed |
| `shutters-lit` | Closed shutters in the light of the bloom; faded in at the left like the `lit` layer | while closed and lit |
| `shutters-mask` | Window openings without the telescopes, the globe and two shelf ends in front | always |
| `dark` | Over the windows its shade now continues from the walls (`items`, `reach` 40). Since 2026-12-24 a box also shades the outline the blanket left on the armchair | until the bloom is placed |

- Over the windows the old shade held the stars of the original and darkened the glass far more than the walls. Under it
  the shutters would have been blotchy and nearly black. Darkness and open shutters never meet: the shutters open only
  after the lens is mounted, and its prism lies in the lit deck.
- The `lit` layer fades in between x 1770 and 2030, across the arched window. The lit shutters fade in the same way over
  the dim ones, so they meet the room there.
- The mask stays still and both paintings move up inside it. Behind the objects in front, the shutters are filled in row
  by row, so nothing of Codex's copies of them rises with the slats.

From the repository root, with `S`, `A` and `D` as above (Python with Pillow and numpy; the work folder is optional and
gets pictures to look at):

```
python assets-src/stillgrund/observation-deck/shutters.py <work-folder>
node tools/images/light_layers.mjs shade $S $A/dark.png $D/dark.webp $A/layers.json $D/lamp-off.webp
```

[shutters.py](observation-deck/shutters.py) holds the crop, the outlines and the steps:

- Outline of each window: the inner edge of the frame as Codex painted the shutters, found where both edits differ from
  their bases, grown by 3 px (arched window), 5 px (narrow and middle) and 6 px (right) of the crop, so that no star of
  the original glass shows beside it. Of the pixels the edits changed around the windows, 432 (dim) and 1345 (lit) stay
  outside at 7 px; they lie on the frames.
- Objects in front: within rough outlines, every pixel that is night sky neither in the original nor in lit.png belongs
  to the object. Telescope edges therefore lose at most 2 px to the filled-in slats.
- Seam difference (of 255) along the window outlines, between each edit and its base: 21.2 dim and 26.0 lit (95th
  percentile 50 and 56). It is higher than for the corridors (about 10) because the cut runs along the frame recess,
  where Codex painted shutters instead of glass.

| File | Size |
| --- | --- |
| `tools/playtest-p1/deck/shutters.webp` | 31 KB |
| `tools/playtest-p1/deck/shutters-lit.webp` | 46 KB |
| `tools/playtest-p1/deck/shutters-mask.webp` | 9 KB |

### Prompts

shutters-closed.png (attached: the crop of the scene):

```
Edit the attached painting. It shows the dim rear part of a whimsical spaceship observation deck at night: a tall arched window at the left, three tall windows along the right wall, and telescopes on tripods standing in front of them. Make exactly ONE change.

The change: four windows are now closed by roller shutters. They are the arched window at the left (both of its panes, left and right of its vertical middle bar) and the three windows on the right wall (the narrow distant one, the middle one, and the large one cut off by the right edge of the picture). In each of them a closed shutter covers the whole glass, from the top of the opening down to the window sill, sitting just behind the existing window frame. In the arched window the upper edge of the shutter follows the curve of the arch. No stars and no sky are visible through these four windows any more. The window frames, the middle bar of the arched window, the sills and the walls keep their exact shape and position.

The shutters: like the tambour of an old roll-top desk, made of many narrow horizontal slats of dark warm walnut wood with a soft satin sheen, the same kind of wood as the furniture in the room. The slats follow the perspective of each window, so in the windows on the right wall they run parallel to the top and bottom of the frame and get smaller towards the back. A slightly heavier bottom rail rests on the sill. Light: the same dim cool night light as the walls around them; the slats catch only faint soft bluish highlights along their upper edges, so the slats stay readable in the dark.

The telescopes, their tripods, the shelves, the armchairs and everything else in front of the windows stay exactly as they are, fully visible in front of the shutters.

The picture must stay exactly as it is everywhere else: same crop, same camera, same scale, same position of every edge, same brushwork, same colours, same light. Do not re-frame, do not zoom, do not add or remove anything else. No shutter box or housing above the windows, no curtains, no handles. Same hand-painted style: soft painterly brush strokes, no black ink lines, no photographic texture. Landscape format 16:9. No text, no letters, no numbers, no symbols, no light effects, no people.
```

shutters-closed-lit.png (attached: the crop of lit.png, then shutters-closed.png):

```
Edit the first attached painting. It shows the rear part of a whimsical spaceship observation deck, lit warmly from below by a glowing flower lamp at the bottom edge: a tall arched window at the left, three tall windows along the right wall, and brass telescopes on tripods standing in front of them. Make exactly ONE change.

The second attached picture shows exactly the same view at night in dim light, with these windows closed by wooden roller shutters. Take only the shutters from it: their outlines in each window, the narrow horizontal walnut slats, the heavier bottom rail on the sill and the thin vertical post in the middle of the arched window. Do not take its dim light or anything else from it.

The change: the same four windows of the first painting are now closed by these shutters, in exactly the same places, outlines and sizes as in the second picture: the arched window at the left, and the narrow distant window, the middle window and the large window cut off by the right edge on the right wall. No stars and no sky are visible through these four windows any more. The shutters are lit by the warm light of the first painting: soft golden light with a touch of pink rising from below, warm highlights along the upper edges of the slats, deeper shadow towards the top of each window, the same warm walnut colour as the furniture in this light.

The telescopes, their tripods, the shelves, the armchairs, the glowing flower and everything else in front of the windows stay exactly as they are in the first painting, fully visible in front of the shutters.

The first painting must stay exactly as it is everywhere else: same crop, same camera, same scale, same position of every edge, same brushwork, same colours, same light. Do not re-frame, do not zoom, do not add or remove anything else. No shutter box or housing above the windows, no curtains, no handles. Same hand-painted style: soft painterly brush strokes, no black ink lines, no photographic texture. Landscape format 16:9. No text, no letters, no numbers, no symbols, no light effects, no people.
```
