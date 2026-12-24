# Arrival airlock: painted with Codex

Start room of the Stillgrund adventure, where Pip greets the player, 2026-12-23. It continues the Codex trial
([#43](https://github.com/mcguenther/Glimmer/issues/43)), which the owner released for this room.
[arrival-room.png](arrival-room.png) is draft 3, chosen by the owner, with two later changes (see below).
The adventure preview uses these files (`tools/playtest-p1/ArrivalScene.vue`, positions in `arrival/places.js`;
`flashlight-whole.webp` is the flashlight in flight). Steps and tools: [codex.md](../../tools/images/codex.md).
The owner accepted the pictures on 2026-12-23.

## Continue editing

Everything needed to carry on is in the repository; the original chat is not needed. In [arrival-room/](arrival-room/):

| File | Content |
| --- | --- |
| `draft-3.png` | The chosen draft exactly as the tool returned it |
| `edit-5-cleared.png` … `edit-10-toolbox-closed.png` | The unmodified results of calls 5 to 10 |
| `prompts/call-1.txt` … `call-10.txt` | The complete prompt of every call, ready for `codex_image.sh` |
| `outlines.json` | All outlines in picture pixels: objects, hatch, sign, lamp, cell, cuts and what was painted in later |
| `build.py` | Rebuilds the original, all WebP files and pictures for review. It makes no Codex call |

```
python assets-src/stillgrund/arrival-room/build.py <work folder outside the repository>
```

1. Read this note first, above all the owner's wishes and the known limits. Every further Codex call needs a new
   release from the owner; the first 10 calls and the 4 for the two changes were one-time budgets.
2. Write the new prompt as `prompts/call-11.txt`. Ask for one change and copy the closing "Keep everything else"
   paragraph from call 6 or 7.
3. Edit from `arrival-room.png`, or from `all-cleared.png` in the work folder when the change must fit the emptied
   room. Never edit from an earlier edit: every call repaints the whole picture slightly.
4. `python tools/images/measure.py changes <original> <edit>` lists what changed. `measure.py grid` enlarges a part
   with pixel coordinates for tracing the outline.
5. Save the edit here, add its outline to `outlines.json` and a line for it in `build.py`, then run the script. It
   reports patches that share pixels, leave part of their object visible or change anything else.
6. Show the owner the review pictures from the work folder, and add the call to the table below.

**When the original itself changes**, for example because a distractor is replaced, patches near that place may no
longer fit. `build.py` rewrites `arrival-room.png` from draft 3, so build the change into its `repair` step. Then
repeat the removal of the search objects it touches, starting from the new original.

## The owner's wishes for this room

- Closed round hatch at the back right with an empty sign and an unlit lamp above it, visitor registration beside it.
  Workbench, shelf and toolbox on the left. The toolbox is closed until all things are found, then open with the cell in its free compartment. Hatch and toolbox in the upper half.
- No search object at the bottom left, where Pip stands. Search objects at least 80 pixels wide and high,
  distractors just as conspicuous.
- Light sage green, ivory and copper. Cool light from the outer door, warm light at the hatch.
- Cluttered, but with calm and cosy brushwork. Objects may overlap or peek out of a drawer or chest.
- Believable proportions, and pipes that lead somewhere.
- Not in the picture: batteries or energy cells (except the `cell` patch), monocles, magnifiers, keys, figures,
  lettering, digits, planets or space, lanterns, coat hooks, cups.

## Tool and size

- Codex desktop app, built-in `image_gen` tool, through `tools/images/codex_image.sh`. No API key, no credits.
- Picture size: **1671×941**, one column narrower than the corridors (1672×941). Use 1671 when turning the positions
  below into percent.
- The edits came back 1670 to 1672 pixels wide; `codex_patch.py` scaled them to the original where needed.

## Calls

**10 calls, no failures: 8 of 10 allowed for the room, 2 of 4 for the changes of the screwdriver and the toolbox.** The weekly allowance went from 77% before the first call to 79% after the last
(whole percent only, may include other use of the account).

| Call | Input pictures | Result |
| --- | --- | --- |
| 1 | lower corridor (style) | Draft 1. Composition liked; too empty, brushwork too restless |
| 2 | draft 1, cabinet (style) | Draft 2. Fuller and calmer; some proportions and one pipe wrong |
| 3 | draft 2 | Draft 3, **chosen** |
| 4 | cabinet (style) | Draft 4, a completely new view. Not chosen |
| 5 | draft 3 | All ten search objects removed at once |
| 6 | repaired original with all ten removal patches | Power cell in the toolbox |
| 7 | repaired original, lower corridor | Hatch open |
| 8 | repaired original | Sponge removed, hidden lower end of the flashlight added |
| 9 | original without the screwdriver | Screwdriver flat on the table |
| 10 | original | Toolbox closed |

Prompts: [arrival-room/prompts/](arrival-room/prompts/). The cabinet picture was
`public/missions/small-misunderstanding/rooms/cabinet/scene.webp`, reduced to 1672 pixels width. Drafts 1, 2 and 4 are not in the
repository. They are not needed to continue, but call 3 cannot be repeated without draft 2.

## Two changes to draft 3

- **Screwdriver.** In draft 3 it lay across the mallet, with its handle in front of the wall, and seemed to float. It also
  hid a mallet with two offset heads. The one-piece mallet from call 5 replaces that spot, and the screwdriver from call 9
  lies flat on the table beside it.
- **Toolbox.** Draft 3 shows it open and empty, so the cell seemed to come from nowhere after the search. Now the original
  has the closed box from call 10, and `toolbox-open` brings back the open box of draft 3.

Both patches that undo these changes (`screwdriver-gone`, `toolbox-open`) are the unchanged pixels of the earlier picture,
so they have no seam of their own.

## What is in the room

- Ten search objects, all of them to be found: screwdriver, paintbrush, cleaning cloth, oil can, flashlight, tape
  roll, pincers, whistle, notebook, bicycle bell. Notebook and whistle were possible reserves; the owner decided on
  2026-12-23 to use them as well. Ten meets the rule of 10–12 items per room state, without a reserve.
- Twenty distractors that are never collected, among them spoon, whisk, glove, bellows, horseshoe, spinning top,
  mallet, sponge, umbrella and boot.

No search object covers another one, so every removal patch works alone and in any combination. No extra
"one gone, both gone" variants are needed. The pincers lie on the spoon handle; the removal patch shows the handle whole.
If a distractor became a search object, this would have to be checked again.

## Files and patch positions

Positions are pixels of the picture, as `x0, y0 – x1, y1` with the right and bottom edge excluded. All files are in
`tools/playtest-p1/arrival/`, WebP quality 92.

**The preview ships an enlarged copy** ([#86](https://github.com/mcguenther/Glimmer/issues/86), 2026-12-23): the room is
2752×1550 and the patches are larger by the same factor, WebP quality 86. Positions and sizes here stay in pixels of the
1671×941 picture. `build.py` writes the small files again, all of them from `edit-*.png`, so enlarge after running it:

```
uv run tools/images/upscale.py assets-src/stillgrund/arrival-room.png --apply plksr --out <folder> --patch <file>@<x0>,<y0> ...
```

Pass each `*-gone` patch, `toolbox-open` and `hatch-open` with its corner from the table, and copy `arrival-room.webp` to
`room.webp`. `cell` lies in the open toolbox: enlarge it in a second run with
`<work folder>/all-cleared-box-open.png` as the picture and keep only `cell.webp` from that run. `flashlight-whole` and
`cell-icon` stay as `build.py` writes them.

| File | Position | Size | Seam difference (mean / 95th percentile) |
| --- | --- | --- | --- |
| `room.webp` | whole picture | 1671×941 | — |
| `flashlight-gone.webp` | 314, 91 – 456, 230 | 142×139 | 10.5 / 35 |
| `oil-can-gone.webp` | 683, 104 – 832, 236 | 149×132 | 8.3 / 34 |
| `tape-gone.webp` | 678, 273 – 788, 381 | 110×108 | 19.3 / 75 |
| `notebook-gone.webp` | 871, 245 – 995, 372 | 124×127 | 12.9 / 48 |
| `pincers-gone.webp` | 355, 504 – 555, 641 | 200×137 | 10.7 / 34 |
| `paintbrush-gone.webp` | 512, 488 – 712, 617 | 200×129 | 8.7 / 23 |
| `screwdriver-gone.webp` | 776, 452 – 984, 569 | 208×117 | none |
| `cloth-gone.webp` | 554, 737 – 763, 850 | 209×113 | 12.3 / 40 |
| `bell-gone.webp` | 825, 653 – 960, 768 | 135×115 | 18.9 / 52 |
| `whistle-gone.webp` | 1322, 706 – 1492, 842 | 170×136 | 17.1 / 43 |
| `toolbox-open.webp` | 192, 278 – 525, 507 | 333×229 | none |
| `cell.webp` | 318, 369 – 467, 457 | 149×88 | 11.2 / 42 |
| `hatch-open.webp` | 1139, 109 – 1471, 475 | 332×366 | 19.3 / 59 |
| `flashlight-whole.webp` | 317, 110 – 438, 249 | 121×139 | free cut-out, not a patch |

- `*-gone` patches go on `room.webp` when the object is taken. No two patches share a visible pixel; only the
  bounding boxes of pincers and paintbrush overlap. Outside the patches no pixel changes.
- `cell` lies in the free compartment of the toolbox and needs `toolbox-open` below it. `hatch-open` replaces the closed disc inside the copper ring.
  Both fit any state of the search.
- `cell-icon` (115×60) is the cell without the toolbox, cut from edit 6. The tool case shows it enlarged
  ([unclear-things.md](unclear-things.md#sharpness)).
- `flashlight-whole` is the complete flashlight on transparency, for the flight to the list. In the
  room its lower end is hidden behind the sponge. The other nine objects are fully visible and can be cut from the
  original along their outlines.
- Light in the lamp above the hatch and any glow of the cell come from code.
- The outlines used for cutting are in [outlines.json](arrival-room/outlines.json) under `cuts` and `states`.

## Outlines of the clickable objects

Points in picture pixels, traced by eye on enlarged crops; also in `outlines.json` under `objects` and `room`.
`hatch-ring` includes the copper ring, `hatch-disc` is the ivory door alone. The outline of the flashlight covers
only its visible part.

| Object | Bounding box |
| --- | --- |
| flashlight | 347, 109 – 437, 216 |
| oil-can | 696, 120 – 815, 222 |
| tape | 694, 287 – 773, 367 |
| notebook | 903, 268 – 979, 357 |
| pincers | 379, 520 – 539, 622 |
| paintbrush | 531, 504 – 694, 599 |
| screwdriver | 797, 472 – 962, 552 |
| cloth | 573, 749 – 746, 832 |
| bell | 841, 668 – 943, 751 |
| whistle | 1340, 722 – 1474, 825 |
| hatch-ring | 1131, 96 – 1492, 470 |
| hatch-disc | 1164, 129 – 1447, 459 |
| sign | 1213, 15 – 1423, 97 |
| lamp | 1435, 15 – 1517, 119 |
| cell | 335, 386 – 446, 442 |

```
flashlight   378,120 383,112 393,109 407,112 420,122 430,133 437,146 435,155 422,170 410,172 383,216 375,207 365,201 347,195 372,147 371,138 373,130
oil-can      815,120 815,125 807,126 793,128 780,133 768,142 758,157 763,160 762,172 773,178 781,188 780,212 783,222 713,220 713,217 716,215 715,208 705,199 696,183 696,170 702,157 713,149 725,149 735,157 742,157 742,148 748,146 753,152 763,137 780,125 805,120
tape         694,313 697,303 703,297 720,290 732,287 743,290 757,302 768,320 773,338 770,353 758,363 748,366 728,367 717,362 705,351 696,333
notebook     903,274 911,268 953,269 958,272 979,342 978,346 968,355 930,357 925,353
pincers      379,536 381,527 389,522 396,520 410,521 431,528 442,539 472,549 498,559 531,579 539,591 535,600 523,600 466,569 443,564 441,571 457,585 486,602 490,612 486,622 476,622 445,610 426,589 413,566 392,559 381,548
paintbrush   531,510 539,505 557,504 571,508 592,524 608,531 635,535 654,545 686,561 694,570 690,579 621,599 612,595 590,576 576,562 572,549 551,535 534,524
screwdriver  797,488 800,477 810,472 822,472 837,480 848,490 857,497 870,497 882,502 885,508 884,513 907,522 927,531 935,533 945,533 960,542 962,548 953,552 942,549 932,543 923,538 900,528 878,522 873,527 863,527 855,520 840,515 827,513 815,508 803,500 798,495
cloth        573,790 579,781 609,768 623,767 631,752 640,749 656,752 675,749 702,755 722,768 746,790 741,804 728,809 714,807 712,815 695,821 675,824 662,821 649,823 638,830 623,832 603,823 583,821 573,813
bell         841,705 844,690 857,675 865,668 872,669 890,669 902,674 912,687 922,689 925,680 934,677 943,686 937,697 926,695 916,695 916,700 902,709 912,717 922,727 916,734 915,745 900,751 886,745 877,742 870,736 871,730 857,735 847,726 849,720
whistle      1340,797 1380,740 1394,727 1411,722 1432,727 1451,739 1457,746 1471,759 1474,773 1469,789 1454,803 1441,803 1424,805 1405,804 1392,812 1375,825 1348,813
hatch-ring   1131,293 1134,247 1143,213 1160,180 1182,154 1200,140 1223,124 1251,107 1279,98 1310,96 1341,99 1369,107 1400,122 1425,140 1451,167 1471,198 1484,231 1492,272 1492,303 1487,341 1474,380 1453,416 1428,446 1407,470 1366,468 1289,463 1218,459 1195,439 1171,411 1151,375 1137,336
hatch-disc   1164,293 1167,258 1177,224 1193,192 1216,164 1245,143 1277,131 1312,129 1346,134 1378,148 1406,171 1427,201 1441,236 1447,274 1447,312 1439,350 1424,385 1402,416 1375,440 1344,455 1312,459 1280,454 1249,440 1220,418 1196,389 1178,357 1167,325
sign         1213,67 1215,54 1221,43 1230,35 1240,32 1390,15 1402,16 1413,23 1420,34 1423,47 1421,61 1414,73 1402,81 1240,97 1229,95 1220,87 1214,77
lamp         1468,20 1473,16 1486,15 1492,17 1502,16 1512,22 1517,33 1516,45 1509,53 1512,70 1510,84 1503,95 1495,103 1495,108 1483,113 1478,119 1471,118 1467,112 1455,108 1453,102 1442,92 1436,80 1435,68 1440,56 1449,47 1448,42 1456,34 1468,30
cell         335,421 337,411 343,404 351,402 357,401 362,403 407,393 409,389 416,386 423,386 430,388 435,393 440,394 445,401 446,407 444,413 440,418 437,424 430,428 424,428 418,425 371,436 368,440 358,442 349,441 340,434 336,427
```

By eye, without a traced outline: visitor registration box about 1505, 190 – 1632, 315; free toolbox compartment about
290, 368 – 505, 447.

## Known limits

- The notebook is 76 pixels wide, just under the wanted 80.
- The bright whistle stands out on the pale upholstery and is probably the easiest find.
- A small keyhole is left on the lock of the wooden chest, although the room should not hint at a key.
- Faint traces remain after removal when enlarged: a soft shadow on the seat (whistle) and on the chest lid (bell),
  slightly darker patches on the wall (tape, oil can, flashlight).
- The open hatch shows mugs on a shelf in the corridor behind it. The room itself has no cups.
- The warm glow on the ring and the steps is painted in and also shows while the hatch is closed.
- The corridor behind the hatch is an impression of the lower corridor, not its exact view.

## What removing everything at once taught us

- One call removed all ten objects in 66 seconds. A comparison found exactly ten clearly changed regions, all at the
  objects, and no shift of the picture. No second call was needed.
- The rest of the picture still drifts slightly (mean difference 6 of 255). The edited picture must not be used as a
  whole; patches remain necessary.
- The first cuts followed some objects too closely and left pieces of their shadows on the table, the wall and the
  seat. The outline has to include the shadow, not only the object.
- Neighbouring cuts need a gap of several pixels because of the soft edge. Pincers and paintbrush first shared 11 pixels.
- Look at what appears behind each object. That is how the double mallet head was found, a fault that the object
  had hidden in the draft.
- An object that is partly hidden can be removed cleanly but cannot be cut out whole. Place search objects fully
  visible, or plan one more call.
