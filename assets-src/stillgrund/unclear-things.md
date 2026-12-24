# Unclear things in the rooms, painted again

Some decor of the released rooms was impossible to recognise: grey lumps on the Workshop's front table, pale strokes in
the Cabinet, half-painted keepsakes in the Core, a cloud in a shelf of the Observation Deck. On 2026-12-24 the owner
approved up to 40 Codex pictures to repaint all of it, to iterate and to check the results without a round of questions.
20 calls were made with the ChatGPT allowance, 18 pictures are used. The weekly allowance went from 83% to 86% used
during the first 19.

The mission pack in `public/` is unchanged. The new pictures belong to the adventure in `tools/playtest-p1/`, which is both
the preview and the published Act I.

## What changed

| Room | Before | Now |
| --- | --- | --- |
| Workshop | Shapeless things on the front table and the floor below | Ribbon, sewing thread, felt offcuts, a folded felt blanket under the spring |
| Workshop | Dark box and metal block at the front left | A toolbox with scissors, cloth and a handle, an anvil |
| Workshop | Grey pile behind Flick | Hat boxes, a hat block and a box of ribbons |
| Observation Deck | Cloud in the left shelf, ghost in the sky, smudges on desk and wall | Books and a bowl, clear sky, clean wood; an ink bottle with a quill |
| Observation Deck | Pale veil on the armchair in the dark | Gone (no picture needed, see below) |
| Core | Blurred keepsakes on every shelf and on the table | Teddy bear, knitwear, satchel, medal, toy turtle, hand lens, clock, lantern, shell, framed pictures and more |
| Cabinet | White strokes in niche, glass cabinet and desk, a green lump | Bell, jug, bottles, porcelain, dragon, gramophone, tied letters, purse, blotting mat, cactus |
| Tool case | Two flat drawings: resonance lens and lift key | Painted icons |
| Lists | Pear and map cut off as in the room | Whole pictures |

Every search target keeps its place, its hit mask and its look. `thank-you-letter`, `garden-gnome`, `blueprint-roll` and
`mounting-ring` belong to later acts and stay as they are.

## Pictures

All are beside the build script in `unclear-things/`, 1672×941, each made from one enlarged crop of the original room.
[spec.json](unclear-things/spec.json) holds the crop, the outlines and the checksum of every input; the prompts are in
[prompts](unclear-things/prompts/).

| Picture | Prompt | Notes |
| --- | --- | --- |
| workshop-table | ws-table | All targets visible, because spring and oil can stand on the repainted floor |
| workshop-table-without-spring-oil-can | ws-table-empty | Edit of the picture above, for the patches of both |
| workshop-toolbox, workshop-hatboxes | ws-crate, ws-back | |
| deck-shelf, deck-smudges, deck-ink | deck-shelf2, deck-smudge, deck-ink | A first shelf picture came back too dark and is not used |
| core-table, core-upper-shelves, core-lower-shelves | core-left, core-top, core-mid | |
| core-right-top, core-right-bottom | core-rt, core-rb2 | A first lower picture was rejected: its things were as unclear as before |
| cabinet-niche, -glass, -desk, -mat, -cactus | cab-niche, cab-glass, cab-desk, cab-mat, cab-plant | |
| icons | sheet | Four whole objects on green |

## Build

```
python assets-src/stillgrund/unclear-things/build.py <work folder outside the repository> [icons] [room ...]
python assets-src/stillgrund/cabinet-resonance/build.py <work folder outside the repository>
uv run tools/images/upscale_icons.py assets-src/stillgrund/unclear-things/small-icons.json
```

The first command needs about a minute and a half; separate rooms can run at the same time. It writes to
[repaints](../../tools/playtest-p1/repaints/). The second is only needed after a change to the Cabinet: it lays
`cabinet-layer.webp` over the Cabinet's earlier decor and keeps the change after the resonance from covering it.

1. **Clear the room first.** The input shows the room with the targets already patched out, so Codex neither moves nor
   repaints them. Where a target stands on something repainted, it stays in the input.
2. **Match the colours.** Codex returns everything a little darker and crisper. The script measures the offset where both
   pictures show the same and applies it to the new part as well.
3. **Cut along the change,** inside rough outlines, without holes, soft at the edges of the crop. `solid` takes a whole
   area where old and new look too much alike to tell.
4. **Keep the targets.** The decor lies below the patches and stays transparent behind each target's own silhouette (its
   sprite; the hit mask is far more generous). A target on something new gets a new patch in the box of the old one.

The veil on the armchair was no paint but a gap in the shade: `dark.webp` left out the blanket's old outline. One more box
in [layers.json](observation-deck/layers.json) closes it.

## Sharpness

[picture_sizes.mjs](../../tools/check/picture_sizes.mjs) found every new picture above the
[targets](../../docs/STILLGRUND-ART-DIRECTION.md#sharpness-targets): 1.08 to 1.22 picture pixels per screen pixel in the
normal view and 0.62 to 0.80 in close-ups. They have the resolution of their rooms; Codex painted them 1.2 to 1.7 times
larger.

It also found 20 older pictures below the target, nearly all icons. Fifteen icons and the beetle's sprite are now enlarged
with the owner's chosen model ([small-icons.json](unclear-things/small-icons.json)); the Cabinet's whole figures were large enough at
the source and only saved too small. The files in the mission pack stay small.

## Limits

- Checked by the coding agent in the preview, in every state of the four rooms. The owner has not judged the pictures yet.
- The scenes in the mission pack keep the old decor; the adventure lays the new one over them.
- Some decor of the Core stays loose brushwork, such as the cloths on the shelves.
