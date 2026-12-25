# Speaking figures: Codex trial

Painted for the conversations of the adventure preview, 2026-12-22. The owner approved four pictures and all four calls
succeeded at the first attempt. The PNG files here are the unmodified tool output. Whether they are good enough for a
release is a separate owner decision.

| Picture | Size | Key colour | Used as |
| --- | --- | --- | --- |
| [register.png](register.png) | 1024×1536 | green | Register, hanging in the Cabinet |
| [ranke.png](ranke.png) | 1024×1536 | magenta | Ranke, growing in the Arboretum |
| [pip.png](pip.png) | 1536×1024 | magenta | Pip, guest beside the card |
| [horn.png](horn.png) | 1024×1536 | magenta | The ship: guest beside the card, and over the small horn in the lower corridor |
| [flick.png](flick.png) | 1536×1024 | magenta | Flick, the fabricator on the bench in the Workshop (2026-12-23) |
| [flick-bases.png](flick-bases.png) | 1536×1024 | magenta | The treadle frame and the wheel below Flick; the two other bases are not used |
| [eyelids.png](eyelids.png) | 1536×1024 | magenta | An upper and a lower eyelid each for Register, Pip and Flick (2026-12-25) |

Same tool and sign-in as the [lower corridor](../lower-corridor.md). The four calls moved the 5-hour window from 16% to 20%
and the weekly window from 73% to 74%. No API key, no credits.

Attached to each call: a flat sketch of the figure drawn in code, and a room as style reference (Cabinet, Arboretum,
Workshop). For the horn: an enlarged detail of `lower-corridor.png`. The sketches are not in the repository.

Flick followed on 2026-12-23. The owner approved three pictures for three styles of the same machine and one more for its
base. All four calls succeeded at the first attempt and moved the 5-hour window from 9% to 14%; the weekly window stayed
at 81%. The owner chose the second style ("the grand couturier") and the sewing-machine base, in brass instead of iron.
Attached to each call: a flat sketch of all parts, and a detail of the Workshop scene (for the base: `flick.png`).

The eyelids followed on 2026-12-25 ([#123](https://github.com/mcguenther/Glimmer/issues/123)). The owner approved six
calls; four were used. The first failed because the attached pictures had relative paths: Codex needs absolute ones. The
second painted the lids curved the wrong way, although the text named the direction, so the next ones got a flat sketch
of the six outlines. Of the two usable drafts, seen in place on the figures, the owner chose the calmer one. The calls
moved the 5-hour window from 1% to 6% and the weekly window from 87% to 88%. Attached: the sketch, `register.png`,
`pip.png` and `flick.png`.

## Cutting

From the repository root. `<out>` is a new folder; the results are the files in `tools/playtest-p1/figures/`
(`horn-body.webp` is `horn.webp` there). Register's hanging arm was split on 2026-12-23 from the same picture: the ball
turns with the lower rod and hides the end of the upper one.

```bash
python tools/images/codex_cutout.py assets-src/stillgrund/figures/register.png green <out> register \
  "arm-left:40,760 180,760 262,930 285,935 303,952 303,975 262,1080 290,1260 200,1260 40,900|!c=295,948,25" \
  "arm-right:680,680 940,680 940,1030 740,1030 700,985 686,965 686,935 712,925 740,890 690,880|!c=694,951,25" \
  "head:c=495,574,208|686,500 700,470 690,340 880,340 880,520 740,520 720,550 690,545|!430,745 560,745 560,785 430,785|!475,362 545,362 545,400 475,400" \
  "rod-upper:400,0 700,0 700,110 640,158 584,184 560,190 400,60" \
  "rod-lower:c=627,200,50|480,372 575,225 660,240 560,380"
python tools/images/codex_cutout.py assets-src/stillgrund/figures/ranke.png magenta <out> ranke \
  "arm-left:215,770 380,775 470,830 512,882 490,890 400,925 215,850|!c=496,880,15" \
  "arm-right:524,856 523,822 550,745 590,690 800,700 800,760 660,870 545,862|!c=532,854,14" \
  "head:150,20 870,20 870,375 725,395 725,520 645,612 560,621 440,621 350,602 280,520 280,375 150,375"
python tools/images/codex_cutout.py assets-src/stillgrund/figures/pip.png magenta <out> pip \
  "rotor-left:290,165 765,165 765,239 290,239" "rotor-right:768,165 1240,165 1240,239 768,239"
python tools/images/codex_cutout.py assets-src/stillgrund/figures/horn.png magenta <out> horn
```

Flick's parts lie side by side in the picture, so each file holds only its part; `--trim` prints where it was, and
[flick.js](../../../tools/playtest-p1/figures/flick.js) puts it in its place. The pedestal with the ribbon ("old-foot") is
left out. [tone.mjs](../../../tools/images/tone.mjs) mutes the colours a little (owner decision) and turns the iron into brass.

```bash
python tools/images/codex_cutout.py assets-src/stillgrund/figures/flick.png magenta <out> flick \
  "head:530,40 1005,40 1005,328 530,328" "old-foot:570,797 970,797 970,1015 570,1015" \
  "upper-left:60,80 310,80 310,180 60,180" "fore-left:70,230 370,230 370,350 70,350" \
  "upper-right:1070,80 1400,80 1400,180 1070,180" "fore-right:1080,220 1460,220 1460,360 1080,360" \
  "nozzle:170,410 330,410 330,680 170,680" "tray:50,770 500,770 500,890 50,890" \
  "spool:1100,400 1390,400 1390,680 1100,680" "hat:1060,750 1430,750 1430,960 1060,960"
python tools/images/codex_cutout.py assets-src/stillgrund/figures/flick-bases.png magenta <out> base \
  "treadle:110,590 660,590 660,950 110,950" "wheel:1040,660 1260,660 1260,885 1040,885"
for part in body head upper-left fore-left upper-right fore-right nozzle tray spool hat; do
  node tools/images/tone.mjs <out>/flick-$part.webp tools/playtest-p1/figures/flick-$part.webp --saturation .952 --brightness .976 --trim
done
for part in treadle wheel; do
  node tools/images/tone.mjs <out>/base-$part.webp tools/playtest-p1/figures/flick-$part.webp --brass --saturation .952 --brightness .976 --trim
done
```

The eyelids lie side by side, too. Flick's get the same muted colours as the rest of him. `EyeLids.vue` holds the
printed sizes and stretches each lid over its eye:

```bash
python tools/images/codex_cutout.py assets-src/stillgrund/figures/eyelids.png magenta <out> lids \
  "register-upper:60,5 740,5 740,341 60,341" "register-lower:790,60 1470,60 1470,290 790,290" \
  "pip-upper:60,345 740,345 740,722 60,722" "pip-lower:790,400 1470,400 1470,660 790,660" \
  "flick-upper:60,727 740,727 740,1015 60,1015" "flick-lower:790,740 1470,740 1470,1000 790,1000"
for lid in upper lower; do
  for figure in register pip; do
    node tools/images/tone.mjs <out>/lids-$figure-$lid.webp tools/playtest-p1/figures/$figure-lid-$lid.webp --trim
  done
  node tools/images/tone.mjs <out>/lids-flick-$lid.webp tools/playtest-p1/figures/flick-lid-$lid.webp --saturation .952 --brightness .976 --trim
done
```

## Everything else is code

- Joints, eyes, mouth lights and motion: `SceneFigure.vue`. Places in the rooms and the camera: `stage.js`.
- The lids slide over the eyes in `EyeLids.vue`, which also draws their soft shadow. How far they close is part of each
  mood (`poses.js`, `flick.js`). An upper lid that hangs low or tilts steeply towards the card looks grim. Keep it above the pupil
  and let the lower lid smile instead: the figures should look funny rather than stern (owner, 2026-12-25).
- Schwelle is the painted Core door. Only her eyes and her handle are drawn in code.
- The horn in the lower corridor covers the painted one. Its foot fades into the painting just above the armrest, because
  the painted foot already stands behind the armrest with the right shadow.
- The crystal in the Core is part of the room picture. `CrystalLight.vue` lights up its painted facets.
  `crystal.js` blends the light into small canvases once; the animation only fades and moves them, because blend modes in
  the page made the whole game stutter.
- Flick (`FlickFigure.vue`, joints and poses in `flick.js`) covers the small fabricator that is painted on the bench. The
  card leaning beside it is patched over with the patch the room already has for it (`hidden` in `fixture.json`).
- Flick prints one thumb hat during the whole act: only the brim at first, more once the bench is clear, all of it once the
  lens is in the transmitter. With the line about the finished hat he takes it out and shows it. The top hat found on the
  bench sits on his hood from then on; it is the search item's own picture.

## Prompts

### Register

```text
Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Tall portrait format 2:3.

Paint ONE single game character as an isolated cut-out figure on a perfectly flat, uniform, pure green background (#00FF00).

Image 1 is a rough flat sketch of the character. Keep its design, proportions, pose and the position of every part. Replace the flat vector look completely with rich painting.
Image 2 is the room the character belongs to. Use it only for the way things are painted: brushwork, aged brass, warm wood, shading, warm lamp light from above. Do not paint the room.

The character: Register, a small, fussy, lovable archivist machine that hangs from the ceiling. From top to bottom:
- a jointed brass arm that comes down from the very top edge of the picture, bends once at a ball joint and holds the head;
- a round brass head like an old magnifying lens or a ship's porthole, with one very large round lens. The lens is plain, dark, empty glass: no pupil, no iris, no light, no reflection of a face, only a faint soft sheen at the rim. A small brass eyelid shade covers its upper edge and gives a slightly strict look. A small extra magnifying glass on a short hinge at the upper right of the head;
- a short brass neck with three small speaker slits;
- a body that is a small, worn wooden card-index cabinet with brass edges: two narrow brass-rimmed slots at the top, a blank card sticking out of the left one, and two little drawers with blank label frames and round knobs;
- two thin jointed brass arms. The left one hangs down and holds a large white quill. The right one is raised and holds one blank cream card.

Important for cutting the figure into moving parts: both arms, the quill and the card stand clearly away from the body, with green background visible between them and the body. Nothing overlaps except at the shoulder joints. The whole figure is visible with a small margin at the left, right and bottom.

Background: only flat #00FF00, no gradient, no floor, no shadow on the background, no glow, no texture. No green anywhere on the figure. Clean, crisp outer edges.

Avoid: photorealism, 3D render look, black ink outlines, flat vector shapes, human face, second eye, writing on cards or labels, frames, borders.
```

### Ranke

```text
Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Tall portrait format 2:3.

Paint ONE single game character as an isolated cut-out figure on a perfectly flat, uniform, pure magenta background (#FF00FF).

Image 1 is a rough flat sketch of the character. Keep its design, proportions, pose and the position of every part. Replace the flat vector look completely with rich painting.
Image 2 is the room the character belongs to. Use it only for the way things are painted: brushwork, foliage, copper, soft yellow-green daylight from above. Do not paint the room.

The character: Ranke, a patient, curious garden machine that has grown together with a plant. From top to bottom:
- a crown of five fresh green leaves behind the head;
- a rounded, dented old copper head made from the rose of a large watering can. Its front is one oval, dark copper-brown plate with a ring of small sprinkler holes along the rim. The middle of the plate is completely plain and empty: no eyes, no mouth, no light. A little green patina and a few tiny moss tufts on the copper;
- a sturdy, gently curved green vine as neck and body, with a thin copper pipe winding around it;
- two large leaves in the upper half of the vine that work like arms, one stretched to the left, one raised to the right;
- two smaller leaves and a few fine curling tendrils further down. The vine ends in a clean cut at the lower edge of the picture.

Important for cutting the figure into moving parts: the two arm leaves stand clearly away from the head and from each other, with magenta background visible between them and the head. The whole figure is visible with a small margin at the left, right and top.

Background: only flat #FF00FF, no gradient, no pot, no soil, no floor, no shadow on the background, no glow, no texture. No pink or purple anywhere on the figure. Clean, crisp outer edges.

Avoid: photorealism, 3D render look, black ink outlines, flat vector shapes, human face, flower petals, eyes, frames, borders.
```

### Pip

```text
Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Landscape format 3:2.

Paint ONE single game character as an isolated cut-out figure on a perfectly flat, uniform, pure magenta background (#FF00FF).

Image 1 is a rough flat sketch of the character. Keep its design, colours, proportions and the position of every part. Replace the flat vector look completely with rich painting.
Image 2 is a room of the same ship. Use it only for the way things are painted: brushwork, metal surfaces, shading. Do not paint the room.

The character: Pip, a small, cheeky, self-important flying scanner drone, a companion everybody likes. He consists of:
- a plump, egg-shaped body lying on its side, dark navy-blue enamelled metal with a few friendly scratches, small rivets and one slightly crooked patch plate;
- a bright turquoise band running around the front of the body like a rim;
- in the middle one very large round lens in a steel ring. The lens is plain, dark, empty glass: no pupil, no iris, no light, only a faint soft sheen at the rim;
- three tiny turquoise signal lamps in a row below the lens;
- two short steel masts on top, each with one flat rotor seen from the side, as thin solid metal blades with small hubs, not blurred.

He is seen straight from the front. The rotors stand clearly above the body, with magenta background visible between rotors and body. The whole figure is visible with a small margin on all sides.

Background: only flat #FF00FF, no gradient, no floor, no shadow on the background, no glow, no motion blur, no texture. No pink or purple anywhere on the figure. Clean, crisp outer edges.

Avoid: photorealism, 3D render look, black ink outlines, flat vector shapes, human face, second eye, arms, legs, frames, borders.
```

### The ship's horn

```text
Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Tall portrait format 2:3.

Paint ONE single object as an isolated cut-out on a perfectly flat, uniform, pure magenta background (#FF00FF).

Image 1 is an enlarged, blurry detail of an existing painting. It shows a brass speaking horn on a wall. Paint exactly this horn again in high resolution: same shape, same angle, same proportions, same golden brass colour, same painting style. Leave out everything else in the detail: no wall, no cushions, no bench, no books, no shelf.

The horn, through which a friendly old spaceship speaks to its guests:
- a large, elegant funnel opening to the right, seen at an angle as an upright oval, with a thick rolled rim;
- the inside of the funnel is dark, warm brass that fades into deep shadow. It is plain and empty: no light, no glow, no turquoise, no stripes;
- behind the funnel a curved neck with a collar, and a round loop-shaped tube as a handle at the left;
- below the collar a thick, fluted, S-shaped brass stem with one small curled ornament at the left. The stem runs down to the lower edge of the picture;
- fine painted detail: soft highlights, a few dents, slightly darker brass in the grooves.

The whole object is visible with a small margin at the left, right and top. Magenta background is visible inside the loop-shaped handle.

Background: only flat #FF00FF, no gradient, no shadow on the background, no glow, no texture. No pink or purple reflections on the brass. Clean, crisp outer edges.

Avoid: photorealism, 3D render look, black ink outlines, flat vector shapes, gramophone box, musical instrument keys, frames, borders.
```

### Flick

```text
Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Landscape format 3:2.

Paint the separate parts of ONE single game character, laid out for a puppet, on a perfectly flat, uniform, pure magenta background (#FF00FF).

Image 1 is a rough flat sketch of all the parts. Keep the design, the size, the position and the direction of every part exactly, and the wide magenta gaps between them. Replace the flat vector look completely with rich painting.
Image 2 is the workshop the character belongs to. Use it only for the way things are painted: brushwork, enamelled and brushed metal, shading, cool blue-grey light from the left and warm lamp light from the upper right. Paint with the same loose, soft, visible brush strokes and the same calm, slightly muted colours as in image 2, not smoother and not glossier. Do not paint the room.

The character: Flick, an eccentric, vain and charming little machine that fabricates tiny hats, the grand couturier of the workshop. It is an elegant antique tabletop fabricator, a lovable old 3D printer with the grace of a cast-iron sewing machine and an Art Nouveau shop window. Curved lines, slender waist, theatrical. Not a humanoid robot. It is seen straight from the front.

The ten parts, with nothing else in the picture:
1. Top centre: the hood of the machine, which works as its head. A softly domed bell shape in honey-yellow enamel with fine painted ornamental lines, a narrow brass moulding along its lower edge and a tiny brass finial on top. In its front two round lenses in finely turned brass rings, the left one clearly larger than the right one. Both lenses are plain, dark, empty glass: no pupil, no iris, no light, only a faint soft sheen at the rim. On the right slope of the dome sits a tiny brick-red bowler hat with a cream band, worn at a rakish angle.
2. Centre: the body, one piece. At its top a short dark rubber bellows. Below it a rounded honey-yellow enamelled housing with an arched top and fine ornamental lines, and in it a large open print chamber with an arched brass frame like a small stage: spotless, dark and empty, with one horizontal steel rail across its upper part. Below the housing a slender cast-metal pedestal that narrows to a waist and flares out into two small curled feet. In the pedestal a closed little oval service flap, tied shut with a brick-red felt ribbon and a bow, as if nobody had opened it for years. The enamel is old and crazed with gently worn edges, the brass is lovingly polished.
3. Top left: an upper arm, a slim brushed-steel rod lying horizontally, with a brass ball joint at each end.
4. Below it: a forearm, a slim brushed-steel rod lying horizontally, with a brass ball joint at the left end and a delicate three-fingered brass gripper at the right end.
5. Left, middle: a small print head, a steel block with a pointed brass nozzle below.
6. Bottom left: a flat, shallow, polished steel tray seen from the front.
7. Top right: a second, slightly longer upper arm like part 3.
8. Below it: a second, slightly longer forearm like part 4, its gripper opened wider.
9. Right, middle: a round spool seen from its flat side, dark steel spokes and a brass hub, wound with teal felt ribbon.
10. Bottom right: a finished tiny bowler hat made of teal felt with a cream ribbon, seen from the front, neat and lovingly made.

Important for the puppet: every part is complete, stands alone and does not touch or overlap any other part. Magenta background is visible all around each of them. No cables or threads between the parts.

Background: only flat #FF00FF, no gradient, no floor, no shadow on the background, no glow, no texture. No pink, magenta or purple anywhere on the parts, and no magenta reflections on the metal. Clean, crisp outer edges.

Avoid: photorealism, 3D render look, black ink outlines, flat vector shapes, human face, mouth, legs, eyes with pupils, screens, buttons with symbols, paper, scrolls, top hats, frames, borders.
```

The two styles that were not chosen used the same prompt with another description of the machine and are not in the
repository.

### Flick's base

```text
Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No people, no text, no letters, no labels, no numbers anywhere. Landscape format 3:2.

Paint FOUR separate objects on a perfectly flat, uniform, pure magenta background (#FF00FF): three alternative bases for the machine in image 2, and one small wheel.

Image 1 is a rough flat sketch of the four objects. Keep the design, the size, the position and the outline of each object, and the wide magenta gaps between them. Replace the flat vector look completely with rich painting.
Image 2 shows the machine that will stand on one of these bases: Flick, an elegant, vain little fabricator of tiny hats. Use it only for the way things are painted, so that every base looks as if it had always belonged to this machine: the same honey-yellow enamel with fine reddish-brown ornamental lines and gently worn edges, the same polished old brass, the same visible brush strokes, the same teal felt, the same cool blue-grey light from the left and warm lamp light from the upper right. Do not paint the machine itself. No ribbon and no bow anywhere.

The four objects, all seen straight from the front at the height of a tabletop:
1. Top left: an elegant milliner's hat stand. A flat round brass plate on top, below it a slender turned column in honey-yellow enamel with one round bulge and polished brass rings, flowing into a wide, low, round foot with a brass edge. Calm and graceful, with only a few fine ornamental lines.
2. Top right: a round hat box, a sturdy little drum. Its body has broad vertical stripes in muted teal and warm cream, which get narrower towards both sides because the box is round. A flat cream lid with a thin brick-red edge, a narrow brass band around the bottom. Gently worn, soft paper-covered cardboard. No ribbon, no label, no handle.
3. Bottom left: the small frame of an antique treadle sewing machine. A narrow brass plate on top, below it two mirrored, gracefully curved legs of dark cast iron with open scrollwork, little brass feet, and a small ribbed foot pedal between them at the bottom. In the middle hangs a short iron bracket that ends in the air; the wheel is missing. Magenta background is visible through all the openings of the scrollwork.
4. Bottom right: the wheel that belongs to it. A small, round, dark cast-iron flywheel with six thin spokes and a polished brass hub, seen exactly from the front. Magenta background is visible between the spokes.

Every object is complete, stands alone and does not touch any other object. Magenta background is visible all around each of them.

Background: only flat #FF00FF, no gradient, no floor, no shadow on the background, no glow, no texture. No pink, magenta or purple anywhere on the objects, and no magenta reflections on the metal. Clean, crisp outer edges.

Avoid: photorealism, 3D render look, black ink outlines, flat vector shapes, faces, eyes, drawers, doors, flaps, keyholes, paper, scrolls, hats, frames, borders.
```

### Eyelids

The second usable draft asked for more gold, wear and thicker rims and is not in the repository.

```text
Hand-painted digital illustration typical of premium hidden-object adventure games, soft painterly brushwork, warm cinematic lighting, high detail. No text anywhere. Landscape format 3:2 (1536x1024).

Paint six separate mechanical eyelids for three machines, as parts for a cut-out puppet, on a perfectly flat, uniform, pure magenta background (#FF00FF).

Image 1 is a flat sketch of the six parts. Keep the outline, the size, the position and the direction of every curve exactly as in image 1. Replace the flat vector look completely with rich painting.
Images 2, 3 and 4 show the three machines. Use them only for material, colour, brushwork, warm light from above and level of wear. Do not paint the machines themselves.

Left column: three upper eyelids. The top is straight, the sides are vertical, and the lower edge BULGES DOWNWARD: it is lowest in the middle and higher at both ends, like the belly of a bowl. It is never an arch.
Right column: the three matching lower eyelids. The bottom is straight, and the upper edge BULGES UPWARD: it is highest in the middle and lower at both ends, like a low hill.
Only these curved edges carry a thin, darker, rolled metal rim. The straight edges have no rim, no border and no worn frame: the painted metal simply runs on to the edge and ends there.

Row 1: aged golden-brown brass with fine brushed strokes, exactly like the domed hood above the single eye in image 2, with a brass rim.
Row 2: dark navy-blue enamelled metal like the shell in image 3, just as dark and muted, with very few fine scratches, and a dull steel rim.
Row 3: muted honey-yellow enamel like the dome in image 4, with a few very fine hairline cracks and one or two tiny worn spots at the rim, and a brass rim.

Each part is a smooth, slightly convex shell of sheet metal seen straight from the front. Soft, broad, calm painted shading: a little darker towards the top and the sides, a wide soft sheen above the rim. No small bright hot spot.

Background: only flat #FF00FF, no gradient, no shadow, no glow, no texture, no magenta reflections on the metal. Clean, crisp outer edges. Nothing touches.

Avoid: eyes, lashes, faces, screws, rivets, ornaments, lettering, other objects, photorealism, 3D render look, black ink outlines, flat vector shapes, frames, borders.
```
