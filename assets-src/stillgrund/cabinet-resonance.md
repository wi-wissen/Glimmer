# The painted Cabinet: decor, the change after the resonance and its twelve targets

[#44](https://github.com/mcguenther/Glimmer/issues/44), 2026-12-23. Only the adventure preview (and the published
Act I, which uses the same `Playtest.vue`) shows this. The released mission pack is untouched. Whether it is good enough
for a release is an owner decision.

Owner decisions of 2026-12-23 behind this version:

- The second Cabinet search (`stillgrund.cabinet.resonance`) has **exactly twelve targets**: the five story items, the
  five painted extras of the first version, and two new toys.
- The room may be cluttered, with about ten more painted objects, decoys welcome.
- Grey, washed-out decor gives away what is not clickable. Repaint it as normal coloured objects, in both states.
- The tall door at the lower right of the desk springs open in the changed state, with objects inside.
- Every open drawer or compartment holds at least two objects.

What the player sees:

- **First visit.** The pale decor is coloured: a blue-and-white vase on the wall shelf; green and amber bottles, a red
  book and a blue tin on the desk; a spool of red thread on the desk shelf; red and mustard cloths in the pigeonholes;
  coloured bottles and cups behind the upper glass of the glass cabinet and a green jar behind its right door. In the
  niche: a jade cat, amethysts, a red lacquer box with a blue-and-white bowl, a terracotta jug, an emerald bottle, a
  copper box, a brass candlestick and books with coloured spines; a rose-pink vase in the red cabinet.
- **After the resonance.** The desk door stands open (a jar of buttons and three books above, a wicker basket and a
  spinning top below). The glass cabinet's middle drawer holds a nesting doll, blue wool and a red pincushion; its lowest
  a carved elephant, lace and a small box. A secret door in the niche shows an hourglass and a red pouch. The slipped
  shelf's books have toppled. The chest's upper-left drawer holds a tin soldier and a checked handkerchief. On the floor
  lie the fallen roll, the tipped card box, Register's cards, a small violin and, at the bottom edge, a toy drum.
- When the second search is complete, Register has tidied up: the whole change fades out as before.

## Pictures

The owner approved eight. Five were used, all at the first attempt, with the ChatGPT plan (no API key, no credits). The
allowance went from 14% to 20% of the 5-hour window and from 81% to 82% of the week (whole percent only). They replace
the two pictures of the first version (`call-1-changed.png`, `call-2-removed.png`, in Git history).

| File | Input | Result |
| --- | --- | --- |
| [decor-left.png](cabinet-resonance/decor-left.png) | Crop 0,270 – 1440,1080 of the first visit, enlarged to 1672×941 | Wall shelf, desk and glass cabinet with the pale decor coloured. No slip |
| [decor-niche.png](cabinet-resonance/decor-niche.png) | Crop 1160,369 – 2400,1067 of the first visit | Niche and red cabinet with the pale decor coloured. No slip |
| [decor-left-without-quill.png](cabinet-resonance/decor-left-without-quill.png) | decor-left.png | The same without the quill, the only change |
| [changed.png](cabinet-resonance/changed.png) | Crop 580,748 – 1980,1536 of the returning room (decor, first finds patched out, story targets painted) | The changed state with the seven toys. Slip 0, ±1 px in two tiles |
| [changed-without-targets.png](cabinet-resonance/changed-without-targets.png) | changed.png | The same without the seven toys. Seven regions, 307 px clearly changed elsewhere |

After the owner's blind search (2026-12-24) the owner approved up to twelve more pictures for round two.

| File | Input | Result |
| --- | --- | --- |
| [figures.png](cabinet-resonance/figures.png) | `input-figures.png`: the seven toys and the quill cut from the room, each in a 418×470 cell on green | The eight objects whole and alone on flat green, at the first try |
| [decor-book.png](cabinet-resonance/decor-book.png) | `input-decor-book.png`: crop 160,900 – 1000,1372 of the first visit | The open book on the desk without the squashed spectacles on its left page, at the first try |

Two of the twelve were used. The allowance went from 0% to 2% of the 5-hour window and from 82% to 83% of the week.

Prompts: [cabinet-resonance/prompts/](cabinet-resonance/prompts/). Crops, outlines and the checksums of the inputs:
[outlines.json](cabinet-resonance/outlines.json). The first visit sent to Codex already had the five story targets
patched out, because they appear only with the change.

## Build

```
python assets-src/stillgrund/cabinet-resonance/build.py <work folder outside the repository>
```

It makes no Codex call. It rebuilds the inputs and checks them against their checksums, then writes every shipped file
and review pictures in `<work>/review/`. A second run reproduces the shipped files byte for byte.

| Shipped file | What it is |
| --- | --- |
| [decor.webp](../../tools/playtest-p1/cabinet/decor.webp) | The repainted decor, 2752×1536, transparent elsewhere (289 kB). Includes the later parts from [unclear-things.md](unclear-things.md); without them it is `decor-before.webp` beside the script |
| [resonance.webp](../../tools/playtest-p1/cabinet/resonance.webp) | The change, 2752×1536, transparent elsewhere (130 kB) |
| [items.json](../../tools/playtest-p1/cabinet/items.json) | The targets with pictures of the preview's own: the quill again, and the seven toys |
| `items/<id>/` | `mask.png` (half size), `patch.webp`, `sprite.webp`, `icon.webp` per target |

### Whole figures

A sprite cut from the room under the mask showed only what the room shows: the tin soldier ended at the drawer's edge,
the drum at the picture's edge, and every cutout carried bits of drawer and floor. So the flying picture and the list
icon looked cut off. Codex painted the eight objects whole on green ([figures.png](cabinet-resonance/figures.png)). The
build keys out the green, keeps only the object's own run of rows and columns (a stray stroke stood beside the
hourglass), and fits each figure onto the object in the room: scale and position come from the left and right edges of
the upper part of the hit mask, because drawers and the picture's edge hide objects only from below. Mean edge error
3–7 px; elephant 20 and violin 23 (both partly behind other things). The fitted box is the item's `flight`; the find
flight starts from it (`Room.vue`, `item.flight ?? item.bbox`), so the whole figure rises out of the drawer. Mask and
patch are unchanged: what can be clicked and what the room shows after a find stay as they were.

| Target | Whole figure (scene px) | Shown in the room |
| --- | --- | --- |
| nesting-doll | 70×121 | upper 92 px |
| tin-soldier | 44×153 with its stand | upper 97 px |
| wooden-elephant | 126×118 | almost all |
| spinning-top | 49×73 | all |
| hourglass | 52×106 | all |
| violin | 215×152 | upper 135 px |
| toy-drum | 96×94 | upper 72 px |
| quill | 116×154 with its nib | the feather |

The five story items keep their released sprites; nothing hides them.

### Decor layer

- Region: what Codex changed (difference above 25 after a blur of 2, closed, grown by 14 px, blurred by 5), inside the
  area of each crop.
- `Room.vue` draws it directly above the background and **below** every patch. Collecting a target therefore always shows
  what its patch shows, never the old grey paint. It keeps clear of every target patch grown by 8 px; measured alpha
  over the released patches that can still show: 0.
- The quill stands inside a repainted area. It got its own patch, mask and sprite, cut from `decor-left.png` and
  `decor-left-without-quill.png`; [items.json](../../tools/playtest-p1/cabinet/items.json) overrides the pack's quill.
- Seams (crop pixels, 0–255): left mean 10.3, 95th percentile 22; niche mean 10.6, 95th percentile 26; book mean 13.3,
  95th percentile 33.
- **The book.** The released scene has a squashed pair of spectacles on the open book's left page (scene about
  415–555 × 1105–1152). Players took it for something to find. The third part, `book`, paints the page clean in every
  state. Its area ends at scene x 566, so it leaves the change crop (from x 580) exactly as it was sent to Codex. No
  patch carries the spectacles: the tuning fork's patch is transparent there, even grown by 8 px. Dark pixels in the
  spectacles' box went from 1888 to 349, the pen's and the book's own shadows.

### Change layer

- Outline: `change.outline` in [outlines.json](cabinet-resonance/outlines.json). It follows the original desk drawer's
  slanted lower edge (Codex had shrunk that drawer) and takes in the chest's left column down to the table (Codex had
  moved its drawers).
- Transparent over every story target's patch grown by 8 px (measured 0).
- Seam: mean 18.5, 95th percentile 47 (crop pixels). Higher than the decor because the outline crosses busy furniture.

### The seven toys

Mask: what the removal changed (difference above 20 after a blur of 2, grown), inside the toy's outline, so no two masks
share a pixel. Patch: everything the removal changed within 60 crop px of the outline, softly kept clear of the other
toys' masks, blurred by 3. A patch cut at the outline left a visible step where Codex had also repainted the inside of a
drawer. The patches of targets marked `sign` are drawn inside the change layer and fade with it.

| Target | DE | EN | Where | Object (scene px) | Short side |
| --- | --- | --- | --- | --- | --- |
| spinning-top | Kreisel | Spinning top | desk cupboard, lower shelf | 53×77 | **53** |
| nesting-doll | Matroschka | Nesting doll | middle drawer of the glass cabinet | 83×89 | 83 |
| wooden-elephant | Holzelefant | Carved elephant | lowest drawer | 142×130 | 130 |
| hourglass | Sanduhr | Hourglass | secret cubby in the niche | 54×109 | **54** |
| tin-soldier | Zinnsoldat | Tin soldier | chest, upper-left drawer | 59×89 | **59** |
| violin | Kleine Geige | Tiny violin | floor among the cards | 211×128 | 128 |
| toy-drum | Spielzeugtrommel | Toy drum | floor at the bottom edge, cut by it | 115×73 | 73 |

The story targets keep their released boxes: monocle, music-box key (short side about 95), pressed flower, pocket orrery,
ship in a bottle. Bold: under the 70 px of the [size rule](../../docs/EXPANDED-SEARCHES.md#layered-finds); a human must
judge whether they can be found.

## Code

- [loadFixture.js](../../tools/playtest-p1/loadFixture.js) merges `items.json` into the room (`painted` in
  [fixture.json](../../tools/playtest-p1/fixture.json)) and takes the new names from it.
- [paintedItems.js](../../tools/playtest-p1/cabinet/paintedItems.js) gives their files to Vite; `Game.vue`'s `asset()`
  prefers them over the mission pack.
- `Room.vue` draws the decor layer (`decor`) and the `sign` patches inside the change.

## Limits

- Codex's brushwork is a little smoother than the original's.
- The lower niche compartment (a grey vase, a figure, rolls) and some objects behind the lower glass of the glass cabinet
  stay pale in the first visit; there was no budget left for a third decor picture that was worth it.
- The old jar lid is tucked under the original desk drawer, which the change keeps.
- The toy drum is cut by the picture's bottom edge in the room; its sprite is whole.
- **Before a release:** a save of the published game (`main`) that has finished the old five-target search is
  rejected as `inconsistent save` by this version, because its finds no longer complete the search (checked with
  `restore()` on a `memory` checkpoint without the seven new finds). The save revision (`act-1`) was not changed. A
  release needs a migration (for example: count the new targets as found once the search's completion is recorded).
- When the search is complete, the whole change fades away, with its open drawers.
