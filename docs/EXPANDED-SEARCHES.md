# Longer searches, changing rooms and layered finds

**Decision proposal for [#21](https://github.com/mcguenther/Glimmer/issues/21).** Reviewed against `dev` at `0adb7ca` on 2026-12-22. Updated 2026-12-23: the second Cabinet search ([#42](https://github.com/mcguenther/Glimmer/issues/42)) is built in the isolated preview with existing art. The owner played it and approved it with its German dialogue the same day. Other proposals here are not built unless GitHub says so.

## Recommendation

1. **Build one persistent room change first:** the Cabinet after the sound is calibrated, as a second search in the same room that the main story requires. Start with targets that are already painted and a temporary marker. Commission artwork only if the return visit is worth playing.
2. **Keep every active list at 12 targets or fewer.** Reach 12–16 or more finds per room through a second search, not through one long list.
3. **Allow static partial occlusion now** as an art rule. It needs no engine change.
4. **Defer movable covers** until the room change has been played. They are feasible with a small engine extension, but no shipped picture contains a hidden object to reveal.

The former compact echo (one winding key) remains the fallback if the playtest fails.

### Owner decisions, 2026-12-22

| # | Decision |
| --- | --- |
| 1 | The changed Cabinet is the first experiment. |
| 2 | The second search is **not optional**. It yields a needed item or is a condition for continuing. |
| 3 | The [10–12 items rule](REQUIREMENTS.md#content) counts per room state. Four or five targets are accepted for the preview test, not for a release. |
| 4 | The spare Cabinet targets go to the second search, not to a longer first catalogue. |
| 5 | The Core search grows from 3 to 8 targets if possible. |
| 6 | Pip's monocle is the reward of the second search. Another painted object, `chess-knight`, takes its place in the first catalogue. |
| 7 | Codex is tested on the lower corridor: at most three drafts, then owner review. |
| 8 | A search need not show every target at once. The preview lists six orders and each find brings the next one ([#41](https://github.com/mcguenther/Glimmer/issues/41)). This replaces recommendation 2 and the rejection of one list revealed in waves, below. A target which is not listed yet still counts when found. |

### Still open

| Question | When |
| --- | --- |
| Changed Cabinet artwork and movable covers | #42 is played and stays; see #44 and #45 |

## Starting point, before #42

| Area | Finding | Source |
| --- | --- | --- |
| Finds | Stored once per room as a list of item IDs. Collected items stay removed on revisits. | [roomVisit.js](../src/engine/roomVisit.js) |
| Room change | One hard-coded case: when the tuning puzzle has a result, `roomForVisit` adds a single `echoItem`. The saved-run loader repeats the special case. | [roomVisit.js](../src/engine/roomVisit.js), [runs.js](../tools/playtest-p1/runs.js) |
| Completion | Always means "every item currently in the room". There is no notion of two separate searches. | `allItemsFound` in [progress.js](../src/engine/progress.js) |
| Gating a find | An interaction can `unlock` an item (`dark-corner` frees the prism). It always consumes an inventory item. | [progress.js](../src/engine/progress.js), [schemas.js](../src/content/schemas.js) |
| Rendering | One background, then one removal patch per found item in list order. No picture layer for a changed state. | [Room.vue](../src/game/screens/Room.vue) |
| Hit priority | An exact hit beats a near miss. Within each group the first item in the list wins, not the topmost or nearest one. | [hitTest.js](../src/engine/hitTest.js) |
| Artwork tool | Paints all items "fully visible, none overlapping", removes them and derives masks and patches from the difference. Export deletes the room's item folders and overwrites its scene. | [paint_room.py](../tools/images/paint_room.py) |
| Artwork sources | Raw images and hand-edited label caches are not in the repository. Shipped rooms cannot be re-exported from a fresh checkout. | [LEARNINGS.md](LEARNINGS.md#round-7-qa-fixes-for-masks-and-room-completion) |

### Measurements

Taken from the shipped assets and the running builds with throwaway scripts. Browser results are emulated Chromium, not real devices. Nobody judged the pictures by eye for this document.

**List length.** The mission screen was tested at eight window sizes in both languages with real item names. The adventure preview was tested at six sizes in English.

| Active targets | Mission screen, mouse | Mission screen, touch 1180×820 and 1024×768 | Adventure preview |
| --- | --- | --- | --- |
| 4 and 10 | Fits | Fits, 44 px rows | Fits, 52 px rows |
| 12 | Fits, except that the side list scrolls at 2560×1080 in English | Fits, 44 px rows | Two entries fall outside the bar at most sizes. Rows shrink to 35–39 px |
| 14 | Side list scrolls at some sizes | Scrolls; 6–9 entries start outside the bar | Not measured |
| 16 | Side list scrolls at all four 16:9 sizes | Scrolls; 8–10 entries start outside the bar | Up to six entries outside the bar |

The preview bar is fixed to five columns and two rows, so **10 is its current limit**. Twelve is the limit of the mission screen on tablets.

**Overlaps.** Some shipped neighbours already overlap. Collecting one paints background over part of the other:

| Room | Collecting | Clearly changes this share of the neighbour's mask area |
| --- | --- | --- |
| Cabinet | `ship-in-bottle` | 19 % of `chess-knight` |
| Cabinet | `chess-knight` | 10 % of `ship-in-bottle` |
| Core | `old-name-plate` | 15 % of `beach-pebble` |
| Core | `beach-pebble` | 6 % of `old-name-plate` |

Smaller effects exist with `polishing-cloth`. Masks can include some background, so a person must check how visible this is. It affects the current mission as well as any larger search.

**Rules.** Direct calls to the engine showed:

- If a second search opens before the first is finished, the first search's reward is withheld until both are complete. This cannot happen on today's route, but any general solution must avoid it.
- Asking for a hint about an uncollectable item silently points to a different item.
- A tap on the visible edge of a gated item can select a neighbour within the 18 px touch tolerance.
- An interaction without a required item is recognised as usable, but the state change is rejected because nothing can be consumed.

## Longer searches

| Size | Use | Difficulty and readability | Art and authoring |
| --- | --- | --- | --- |
| 3–4 | Tutorial or one clear task | Quick. Needs a story reason or it feels like an errand. | Existing targets suffice. |
| 8–12 | Regular search | Room for easy, medium and hard finds. Fits the mission screen. The preview needs a layout change above 10. | Core can grow from 3 to 8 with existing targets, subject to the overlap fix. |
| 12–16+ | Large composition | More scanning and more list reading. A flat list breaks the tablet layout from 14. | Usually a new painting. Every new target needs a mask, patch, sprite, icon and two names. |

These sizes are editorial guidance, not release requirements.

**Ways to reach a larger total**

| Option | Assessment |
| --- | --- |
| One flat list of 12–16+ | Rejected for now. It scrolls on tablets, against the [no-scrollbar rule](REQUIREMENTS.md#room-screen). |
| One picture, list revealed in waves | Feasible, but the player gets no story reason for the next wave. Keep as an alternative. |
| **Two searches in one room, separated by a visible change** | **Recommended.** Each list stays short, and the change gives the return a purpose. |

**Spare painted targets.** Counts compare the shipped rooms with the [Act I draft](stillgrund-script/act-i.de.json).
The three upper rooms are up to date since [#91](https://github.com/mcguenther/Glimmer/issues/91).

| Room | Painted | Used in Act I | Spare, after known reservations |
| --- | --- | --- | --- |
| Cabinet | 12 | 7 | `starflower`, `pocket-orrery`, `chess-knight`, `ship-in-bottle`. `brass-bezel` is left out because it is the old mission's lens part. |
| Core | 10 | 3 | `toy-rocket`, `polishing-cloth`, `beach-pebble`, `childs-drawing`, `old-name-plate`. `thank-you-letter` and `mounting-ring` stay reserved. |
| Arboretum | 11 | 7, plus the bloom as a gift | `birds-nest` stays decoration. `garden-gnome` is reserved and `seed-crystal` stays hidden (owner decision 2026-12-24). |
| Workshop | 12 | 10 | None. `blueprint-roll` is reserved and `sorry-card` stays hidden (owner decision 2026-12-24). `door-shim` is tidied away and never goes into the case. |
| Observation Deck | 12 | 12 | None. Nine come before the light, three in it. |

## Persistent room changes

| Option | Benefit | Cost and risk |
| --- | --- | --- |
| A. Keep the single echo item | Already works | One find. No visible change to the room. |
| **B. Same picture plus a local picture layer and a second target set** | **Recommended.** Existing masks and removals outside the layer stay valid. Works with a temporary marker before any art exists. | Needs a small general rule for search sets. The layer must not cover unfinished targets or later evidence. |
| C. Second full background | Largest visual change | Every surviving target needs new masks and patches. Image edits shift about 20 % of all pixels slightly, so old patches would not match. Adds about 0.6 MB of scene images. |
| D. Second room ID | Simple to render | Rejected. It duplicates the room, its finds and its navigation. |

Option B composites only the changed region onto the original scene. The pipeline already does this for single items to avoid drift.

### Concept: Cabinet after the resonance

This is built in the preview, except for the artwork ([`stillgrund.expansion.cabinet-resonance`](stillgrund-script/act-i.de.json)).

- **Trigger.** The sound is calibrated, whether solved or assisted, **and** the first Cabinet search is complete. The second condition always holds on the drafted route because Register lends the tuning fork only after that search. State it anyway to protect rewards.
- **Appearance.** The five story targets are patched out of the picture until the change, so they really turn up. Until the search is done, a painted layer shows the desk door and drawers sprung open and filled, a secret door in the niche, seven toys and Register's index cards on the floor ([#44](https://github.com/mcguenther/Glimmer/issues/44), [note](../assets-src/stillgrund/cabinet-resonance.md)). It replaced the drawn cards of #42.
- **Targets.** Twelve (owner decision, 2026-12-23): `monocle`, `music-box-key`, `starflower`, `pocket-orrery` and `ship-in-bottle`, plus seven toys painted into the change: `nesting-doll`, `hourglass`, `violin`, `spinning-top`, `tin-soldier`, `wooden-elephant`, `toy-drum`. `chess-knight` belongs to the first catalogue. The pale decor of the whole room is repainted, so it no longer gives away what is not a target.
- **Start.** Like the first search: talk to Register or open the inventory list.
- **Reuse.** Any preview room can have `laterSearches: [{ id, after, items }]` in [fixture.json](../tools/playtest-p1/fixture.json), with `after` as `{ puzzle: true }`, `{ room, interaction }` or `{ room, item }`. `inView: true` leaves its things in the picture before that, as in the dark half of the Observation Deck; without it they are patched out until the search begins. The rules are in [roomVisit.js](../src/engine/roomVisit.js); story beats refer to a search with `opened`, `unfinished` and `finished`.
- **Story need.** The monocle is no longer lent after the first search. Pip already says he has looked for it everywhere. It turns up in the disorder, and Register hands it over once the player has helped. Combined with the prism it makes the lens, without which the greeting cannot be sent.
- **Anecdote.** The winding key still brings the existing name anecdote. It plays when the search is complete, not on the find, so no dialogue interrupts the search. Register hands over the key and the beetle, which the ship needs before sending. The monocle handover follows directly.
- **Order.** Lift repair and calibration stay independent. The upper deck can be explored first, but the lens now needs calibration. There is no dead end, because calibration only needs the fork and the Core search.

This replaces the former optional echo and the monocle loan after the first search. Pip's optional use of the monocle on the fork before calibration is lost.

**State rules**

| State | Behaviour |
| --- | --- |
| Room identity | Remains `cabinet` with one list of finds. |
| Which state is shown | Calculated from saved facts that never reverse: calibration result and first-search finds. No separate flag that could disagree with them. |
| When it appears | On entering the room. It never changes while the player is searching. |
| Earlier finds | Stay removed, never return to a list and cannot be collected again. |
| First search | Its completion counts only its own targets. The second search cannot reopen it or hold back its reward. |
| Loans and inventory | The fork and lodestone are granted once after the first search, the monocle once after the second. |
| Installed and used items | Unchanged. A used loan still counts as received. |
| Quest flags | Announcement, anecdote and handover play once on their own. The anecdote stays replayable. |
| Leaving midway | Partial finds persist. The room reopens in the same state with the remaining targets. |
| Reload and checkpoints | The loader replays the first search, then calibration, then the second search. It rejects second-search finds without calibration. |

**How it could be described in data.** Illustrative only; #42 decides the format.

```json
{
  "searches": [
    { "id": "stillgrund.cabinet.catalogue", "targets": ["tuning-fork", "lodestone", "chess-knight", "quill", "clockwork-beetle", "fossil-shell"] },
    { "id": "stillgrund.cabinet.resonance", "targets": ["monocle", "nesting-doll", "music-box-key", "hourglass", "starflower", "violin",
      "spinning-top", "pocket-orrery", "tin-soldier", "wooden-elephant", "ship-in-bottle", "toy-drum"],
      "after": { "search": "stillgrund.cabinet.catalogue", "puzzle": "solved-or-assisted" } }
  ]
}
```

## Layered finds

| Option | Assessment |
| --- | --- |
| **Static partial occlusion** | **Recommended as an art rule.** An object peeks out from behind scenery. The mask covers only its visible part, and one tap collects it. Works today. |
| **Movable cover** | **Recommended later.** Tapping a cloth or lid moves it aside for good and reveals a target. Extends the existing `unlocks` rule. |
| Collecting one target reveals another | Possible, but it ties the hidden target to list order and makes the first find feel compulsory. |
| Dragging or physics | Rejected. Difficult on touch, out of scope and unnecessary. |

**Static occlusion rule.** Enough of the object must show to recognise it by name. Flag for human review any visible part with a short side under 69 scene pixels, the smallest shipped target (`paper-crane`, about 26 px on a 1024 px wide scene).

**Movable cover behaviour**

- A visible clue is mandatory: a corner, a glint or a bulge. The player never has to tap at random.
- One tap or click moves the cover. A second tap collects the target. There is no drag and no hidden timing.
- The cover is an interaction without a required item. Its use is saved like any other, so it stays moved after a revisit or reload.
- Priority under the pointer: collectable target, cover, still-hidden target, miss. A tap on the peeking part moves the cover.
- The hidden object's name is in the list from the start. A hint for it points to the cover until it has moved.
- One cover hides one target. No stacks.
- The cover's patch must show the hidden object, and that object's patch must show the empty background. The removal tool can produce both pictures in sequence, but export currently uses one final background for all patches.

**Visual risks.** Mismatched light or shadow where the cover was, cut edges from tight masks and overlapping patches. Review all four combinations of cover and target, at both image sizes.

## Costs and uncertainty

| Work | Known | Uncertain |
| --- | --- | --- |
| Cabinet experiment without art | No generation cost. Touches engine, preview loader, bar and tests. | Whether five targets, a marker and the needed item make the return worthwhile. |
| Changed Cabinet artwork | A 2K image cost about $0.055. The five shipped rooms recorded $0.17, $0.26, $0.29, $0.33 and $0.45 in total. | A local layer probably lands in the same range, about $0.11–0.45. Current prices were not checked. Manual mask work and review are the larger cost, and nobody recorded that time. |
| Working from shipped images | The published 2752×1536 scene is available. | It is a compressed WebP, not the original. Quality after another edit is untested. |
| Movable cover | Small extension of existing rules. | Needs new art and an export change. Discoverability is untested. |
| New spoken lines | Twelve new and two changed German lines with English proposals, written for the experiment. | German approved 2026-12-23. English follows in [#76](https://github.com/mcguenther/Glimmer/issues/76), recording later. |

## Smallest experiment

**[#42](https://github.com/mcguenther/Glimmer/issues/42), in the isolated preview, with existing art.**

It succeeds if, in the owner's playtest:

- the player can say what changed in the Cabinet, why, and what the search was good for;
- the player returns without being told where to go beyond the normal cue;
- the second search feels like a new discovery, not leftover tidying;
- no earlier find reappears, and no reward is missing or duplicated.

If the return feels like an errand, return to the single echo item and the original monocle loan. If only the visible change is too weak, consider the artwork.

## Implementation tickets

GitHub holds the current scope, dependencies and acceptance criteria.

| Ticket | Result | Waits for |
| --- | --- | --- |
| [#40](https://github.com/mcguenther/Glimmer/issues/40) | Collecting an item leaves its neighbours intact | Nothing |
| [#43](https://github.com/mcguenther/Glimmer/issues/43) | Painted lower corridor and Codex trial | A local session |
| [#41](https://github.com/mcguenther/Glimmer/issues/41) | Lists of up to 12 and a Core search with 8 targets | #40 |
| [#42](https://github.com/mcguenther/Glimmer/issues/42) | Changed Cabinet with a search the story needs | #28 |
| [#44](https://github.com/mcguenther/Glimmer/issues/44) | Painted Cabinet after the resonance | #40, #43 and a positive review of #42 |
| [#45](https://github.com/mcguenther/Glimmer/issues/45) | Movable cover | Positive review of #42 and approved art |

## Fit with existing tickets

| Ticket | Relationship |
| --- | --- |
| [#13](https://github.com/mcguenther/Glimmer/issues/13), [#14](https://github.com/mcguenther/Glimmer/issues/14) | They own the Workbench views. No extra Workbench ticket is proposed. |
| [#28](https://github.com/mcguenther/Glimmer/issues/28) | Delivered the first Cabinet search and loans. #42 builds on it and replaces the compact echo. |
| [#29](https://github.com/mcguenther/Glimmer/issues/29), [#18](https://github.com/mcguenther/Glimmer/issues/18) | The lens requires calibration. The Core letter and other Act II evidence stay reserved. |
| [#35](https://github.com/mcguenther/Glimmer/issues/35) | The right place to approve any new Register lines. |

**Authoring IDs for #13 and #14**

| Concept | Existing ID | Status today |
| --- | --- | --- |
| Room | `cabinet` | Implemented |
| Trigger | `stillgrund.core`, event `sound-ready` | Implemented through the tuning result |
| Second search | `stillgrund.cabinet.resonance` | Implemented in the preview. Replaces `stillgrund.cabinet.echo`. |
| Painted room change | `stillgrund.expansion.cabinet-resonance` | Painted in the preview (#44) |
| Longer Cabinet catalogue | `stillgrund.expansion.cabinet-catalogue` | Planned. Competes for the same spare targets. |
| Larger Core search | `stillgrund.expansion.core-search` | Planned |
| Picture layers | `tools/playtest-p1/cabinet/resonance.webp`, `decor.webp`, `items.json` | Painted in #44, preview only |

A concept stays **planned** until its search exists in the game data. It becomes **implemented** then, and **verified** only when a recorded legal run has passed through it. The Workbench should derive the last two from game data and traces, not from a hand-set label.

The story documents now describe the required second search. The requirements document carries the clarified wording from decision 3.
