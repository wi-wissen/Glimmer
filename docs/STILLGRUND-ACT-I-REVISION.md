# Stillgrund — Act I adventure revision

> **Status:** the current plan for Act I, continued in [#28](https://github.com/mcguenther/Glimmer/issues/28) and
> [#29](https://github.com/mcguenther/Glimmer/issues/29). The arrival (#27), item handovers (#20), the lower
> deck (#28), the second Cabinet search (#42) and the upper deck with the ending (#29) are built in the isolated preview.
> Owner decisions in [EXPANDED-SEARCHES.md](EXPANDED-SEARCHES.md) override it.
>
> **Owner decision 2026-12-23:** Act I is a complete story without a cliffhanger. It assumes that the ship and Stillgrund have never met, and no line may suggest an earlier meeting. Stillgrund answers with music only. The new
> ending is written in [#77](https://github.com/mcguenther/Glimmer/issues/77) and replaces the reply below. The previous
> transition is kept in the [parked transition](STILLGRUND-ACT-II-TRANSITION.md).

**Complete creative draft · updated 2026-12-18 · pending read-through and playtest**

References: [#17](https://github.com/mcguenther/Glimmer/issues/17), [story flow and Windturm backstory](STILLGRUND-STORY-FLOW.md), [character cards](STILLGRUND-CHARACTERS.md), P5.2 [fixture](../tools/playtest-p1/fixture.json), [owner requirements](REQUIREMENTS.md). This is a revised creative design for Act I, not an instruction to rewrite the current experiment. Do not start implementation, generate assets, change main or deploy. The running minimal multiple-choice prototype and the blocked #18 remain separate.

## 1. Owner feedback and design principles

- Keep two independently pursueable repair paths: prepare the greeting's sound and repair the transmitter. Start in a small arrival vestibule adjoining the lower corridor; the upper deck may initially be inaccessible, provided a comprehensible adventure puzzle opens the lift. **Do not require completion of the sound path before opening the lift.** One later exception: the lens waits for the monocle, which follows calibration (#42).
- Hidden-object searches are a core Glimmer mechanic, not just individual pickups of quest inventory. Several objects per search should matter. A character can reasonably request help tidying, sorting, locating scattered supplies or clearing access before offering an important clue. A complete search may be a meaningful prerequisite. Do not impose identical full-list gates on all rooms.
- Combine searches with point-and-click inspection, conversations, applying objects to physical targets, showing objects to characters without consumption, inventory combinations and compact puzzles. Some knowledge comes through choices, but a player who understands an action may legitimately perform it directly. Search completion may reveal a separate reward that was not itself a listed target. Explain the discovery in dialogue and physically reveal it (e.g. the cell beneath sorted tools), instead of an unexplained reward. A character can also grant an inventory item during dialogue, without any search preceding it. Reuse acquisition animation with the giver as origin where possible; see #20. Treat the dialogue event as the single grant source, not a simultaneous separate search reward.
- German terminology: avoid player-facing **„Lied stimmen“** and prefer **„Klangkonsole“** rather than „Liedkonsole“. The overall goal is „Die Begrüßung vorbereiten“; the technical task is „Klang einstellen“ / „Klangkonsole kalibrieren“. The tuning fork supplies a reference tone. Internal existing IDs (e.g. `song-console`, `tuning`) need not change.
- **Creative script work is German only for now.** Draft all spoken dialogue, player choices, object responses and story clues in natural German. Do not translate each draft into EN in parallel; the game still requires both playable languages later, and existing approved technical prototype's language scope is unchanged. Repository planning prose stays English per AGENTS.md. Avoid constant short portentous lines.
- Ranke's watering-can/lantern-bloom puzzle is worth testing. Both corridors should eventually have distinct coherent illustrations matching the existing five room scenes. See [art direction and one arrival concept brief](STILLGRUND-ART-DIRECTION.md). Prototype existing geometry/art and temporary hotspots first. One concept image may be commissioned in a future explicitly dispatched slice; no generation in this planning pass.
- Stillgrund's reply: see section 5.

Preserve the five rooms, existing case and interactions, concealed painted targets, removal masks/patches, music, hint conventions and optional puzzle assistance. The [release requirements](REQUIREMENTS.md) still call for 10–12 painted items per room. Shorter contextual searches may operate on subsets; do not quietly change the room counts. The new small corridor tutorial is a suggested exception in a navigation scene; explicitly review its final count rather than changing the general requirement. No random reset of found objects or saved milestones. No premature Act II letter, garden tag or archive evidence. The owner wants room for more extensive searches (suggested 8–12 active finds in ordinary searches and 12–16+ in suitable dense scenes) and layered/overlapping or newly revealed painted props, which need verified masks and removal priority. This is expansion potential, not a silent change to release requirements. Record local editorial opportunities in the structured script for the Workbench; #21 covers future gameplay/content exploration.

## 2. Spatial layout

A small arrival vestibule (proposed extra navigation background, or a separately framed crop of the lower corridor if it works) is the first playable location. Pip greets the visitor and helps them open the inner hatch. The ship speaks for the first time on entering the lower corridor. It connects the Cabinet and Core and a visibly disabled lift. The upper corridor connects the Workshop, Arboretum and Observation Deck. The lift connects the two; all visited rooms remain returnable, except the already agreed brief Act II conversation with Schwelle.

```mermaid
flowchart BT
  subgraph U[Upper deck — after the lift puzzle]
    G[Arboretum: Ranke] --- UH[Upper corridor]
    UH --- D[Observation Deck]
    UH --- W[Workshop: Flick]
  end
  subgraph L[Lower deck — start]
    A[Arrival vestibule — Pip tutorial] --- LH[Lower corridor]
    K[Cabinet: Register] --- LH
    LH --- C[Core: Klangkonsole]
  end
  LH --- E[[Lift: initially locked for maintenance]]
  E --- UH
```

The prototype shows both corridors (`tools/playtest-p1/corridor/`) and the arrival vestibule (`tools/playtest-p1/arrival/`) as painted trial backgrounds. Final design proposal: two separate hand-painted backgrounds with consistent materials/proportions, light, palette and recognisable door/lift language matching Glimmer's existing art.

- **Arrival vestibule:** small maintenance/visitor shelf area, closed hatch to the lower corridor; several naturally painted search items. Pip remains in the companion slot. Keep scope small; one concept for review.
- **Lower corridor:** entry/transfer area, door to Cabinet, Core entrance (Schwelle), lift and accessible maintenance grille/panel. No clutter obscuring navigation.
- **Upper corridor:** lighter and more purposeful passage to the garden, observatory and workshop, with distinctive doors/signals and the same lift appearance. Make directions intuitive; no requirement for another full search here.
- Use current corridor art and labeled overlays in the prototype. New painted props/masks/patches (scanner cell and service key, small tutorial items, any newly visible target) need later approved artwork; geometry and accessibility need visual review. Not a request for paid generation now.

## 3. Revised quest beats

### I-01 — Pip welcomes the visitor (arrival vestibule)

Pip establishes in his first two lines that the visitor answered the call for help while everyone else was busy with hobbies, and that the ship wants to answer a signal from a distant planet but has technical trouble. The ship itself does not speak until the visitor reaches the lower corridor. The entrance needs a visitor registration; Pip's scanner is missing its cell. Pip can talk and move without it.

The actual German draft, including dialogue, stable IDs, event order and an optional numbered conversation after the ship's welcome, lives in [act-i.de.json](stillgrund-script/act-i.de.json). It is not a runtime schema or implementation dispatch. The ship names Stillgrund once they enter the lower corridor; no prior visit or historical spoilers.

### I-02 — Mini tutorial: find tools, install Pip's cell, enter

- Ten search targets: screwdriver, paintbrush, cloth, oil can, torch, roll of tape, pincers, whistle, notebook, bicycle bell. Twenty other painted things are never collected, so clicking everything in sight does not solve the search (owner decision 2026-12-23). Pip's green toolbox stays closed during the search. On completion he opens it to put his things away, and the missing cell lies inside: the one place he never looked, because there are never any tools in it (owner decision 2026-12-23). It closes again once the cell is out. Tools are sorted, not placed in the inventory; the cell enters the case once. A find flies to its order in the list, the cell into the case. The pointer never turns into a hand over a target, because that would give it away. The visitor's inventory is always called „Koffer“, their own luggage; only Pip's green box is a „Werkzeugkasten“ (owner decision 2026-12-23). Pip then says where he waits and how to hand him the cell from the case, while his button and the case light up (owner decisions 2026-12-23).
- Pip should be a persistent identifiable companion in the bottom-left control area across rooms (not overlapping scene targets). The existing preview has a Pip hint button in the instrument panel; at present clicking opens a hint modal, not a character/item target. Convention: click Pip for a hint; with a carried item selected, click Pip to apply or show it. Both are one button (owner decision 2026-12-23). Mouse/touch follow the established case conventions.
- Install the cell by using it on Pip, consume it once and light his scanner. It enables visitor registration and opens the inner hatch. Incorrect item use is harmless and retains the item. Most later item-show interactions simply retain the item and produce a contextual reaction; explicit installation is the exception.
- Enter the lower corridor; ship welcomes visitor, names Stillgrund and sets sound and sender goals. The optional preliminary conversation can include a silly cake question and return to choices. The visitor is silent outside explicit chosen replies. Cabinet and Core are immediately available; lift is visibly out of service. Preserve tutorial and hatch state on revisit.
- The separate compact arrival scene / cropped vestibule is an editorial suggestion, not a locked new full-size room; confirm production scope after one concept and prototype.

### I-03 — Register and the lower-deck search (Cabinet)

Register is halfway through cataloguing a set of objects and cannot find several. Help complete a meaningful Wimmelbild task (proposed 5–7 targets, chosen from actual painted objects). The search and discussion can be started whether the visitor first inspects Core, lift or Cabinet. Register can then lend the needed objects or offer a related clue.

The [German script draft](stillgrund-script/act-i.de.json) specifies six real painted item IDs: `tuning-fork`, `lodestone`, `chess-knight`, `quill`, `clockwork-beetle` and `fossil-shell`. Register has changed its filing system from size to provenance and cannot find the missing objects. After completing its inventory, it lends the tuning fork for the ship if the player has already learned at the console in the Core that it is needed, and Pip asks to borrow the magnet as an investigation tool. If the console has not been inspected yet, nobody mentions the fork: Register files it, and the player can ask for it in a later talk. The other four objects are filed by Register, not added to the case. Catalogue completion opens the handover dialogue; the tuning fork is granted on Register's first loan line, the magnet on its agreement. Pip's monocle comes from the second, required Cabinet search ([#42](https://github.com/mcguenther/Glimmer/issues/42)). All grants are once-only and do not duplicate a completion reward; preserve removal patches. Existing target boxes are known; verify visual grouping, accessibility and patch overlap against actual art.

Optional numbered dialogue offers a question about the fork, a question about the lift (once inspected), and a silly request to become an exhibit; each returns to the choices. Choosing the inventory list starts the search; the direct physical list interaction is an alternative. Once the list is complete Register says his usual line, and whatever has not been asked yet can still be asked, such as the lift the player has only just found broken. A question about something is never on offer before the player has seen it, nor once it is settled. Register and Pip have optional item-show reactions; showing does not transfer or consume the item. These are German drafts, not an implementation contract.

The Act II letter, plant/maintenance keys and sealed record are not exposed by this search.

### I-04 — The lift has a missing service key (lower corridor)

**New working puzzle:** the lift is in maintenance mode, and its removable service key has slipped behind a small metal grille/maintenance opening. It is visibly there but out of reach; no inaccessible door is arbitrarily dependent on a memory or unrelated item.

- Inspect lift panel and grille. Pip hints something small and magnetic might help, with progressively explicit optional hints, not an immediate full solution.
- Get the existing `lodestone` (Magnetstein) from the Cabinet search. Carry it onto the grille to draw out the service key. The magnet is a non-consuming tool (retained; never silently respawns). The service key is granted once.
- Use the recovered key at the lift's labeled control. It remains physically installed (leaves the case). The lift is now available in both directions. The visual panel status persists; preserve trapped/carried/installed states even on revisit. Applying the magnet directly without first inspecting the grille is legal. Pip has optional progressive hints and a specific reaction when shown the magnet after inspection.

The key is a new quest object/overlay in the corridor; do not repurpose the existing `music-box-key` in the Cabinet in a way that creates a duplicate or changes the unrelated keepsake. A minimal placeholder suffices to test the logic. If the magnet retrieval is more complexity than needed, the smaller fallback is an ordinary service key held by Register after its cataloguing search. Recommendation: test magnet because it makes a useful intermediate inventory action, rather than a key simply appearing.

**Critical:** the visitor may unlock the lift immediately after the Cabinet search, before calibrating the Klangkonsole. The upper repair path and lower tone path are not a strict sequence. The mandatory tutorial gates only the start, not the following act's room order.

### I-05 — Sound path: calibrate the Klangkonsole (Core)

The ship's greeting needs a clean reference tone. Core is a cluttered personal space; the existing console cover is blocked by objects from the ship's preparation/keepsakes. A small contextual Wimmelbild search uses the existing compact preview's `prototype-wing`, `folded-map`, `origami-star` and clears the work area. These are a draft first pass, not a production reduction in item count. This is a perfectly reasonable mandatory room search, provided the picture and dialogue support the obstruction. Pip directs the player to help clear it, not to click arbitrary unrelated distant items for a magic reward.

> **Schiff:** „Irgendetwas stimmt heute mit dem Klang meiner Begrüßung nicht. Ich würde gern mit einem sauberen Referenzton anfangen. Im Kabinett müsste die passende Stimmgabel liegen.“

Use the fork on the cleared console. It stays installed. Keep the existing wave/three-slider calibration puzzle (pitch, warmth, loudness), partial progression and optional assistance. Use the German objective „Klang einstellen“ rather than „Lied stimmen“. This solves only the sound path; the sender cannot be ready yet, because its lens needs the monocle from the second Cabinet search. An optional short conversation includes questions about the ship's humming and keepsakes plus a joke about drinking water; the questions return to the menu. The small voice comments quietly on the finished sound, without explaining its significance. Nobody introduces or explains it (owner decision 2026-12-23).

After calibration, solved or assisted, Pip reports that something rattled in the Cabinet. On the next entry the room is changed: the rear compartments have sprung open and Register's index cards lie on the floor. Register asks for help with a **required** second search ([#42](https://github.com/mcguenther/Glimmer/issues/42)): `monocle`, `music-box-key`, `starflower`, `pocket-orrery` and `ship-in-bottle`. They are not in the picture before. The search starts like the first one, through Register or the inventory list. When it is complete, the winding key cues the origin of the ship's name: two hundred years ago it wanted to wake a tour group with its song and was so nervous that it started in the middle of the night, much too loud. They took it for the fire alarm and sat in the escape pods in their pyjamas: merely a small misunderstanding. Since then the golden beetle from the first search ticks the beat and calms it. The story plays once and can be replayed. Register hands over key and beetle for the greeting, then Pip's monocle (owner decisions 2026-12-23 and 2026-12-24; the tour group replaces the delegation of `shard.name`). Prior finds stay removed and loans are not repeated. Lift repair, calibration and exploring the upper deck stay independent; only the lens waits for this search. The preview shows the change as a painted layer over the existing room ([#44](https://github.com/mcguenther/Glimmer/issues/44)); the five targets keep their painted places.

### I-06 — Explore the upper deck

Once the lift is unlocked, all three upper rooms are accessible. The ship and Pip say that the transmitter stands in the Workshop, and Flick says at the first visit that its lens is missing (owner decision 2026-12-23). Workshop-first exposes the empty mount and Flick's clue to the Observation Deck. The task then names the mount, afterwards the prism, and falls back to exploring once the dark corner shows that light is missing. Flick only says that something sparkled there; the lens was whole yesterday, so nobody can know where its prism lies. Pip and Flick do not send the player for a bloom or a prism that is already in the case. Observation-Deck-first reveals the glint and the need for local light. Garden-first can yield the portable bloom before either clue. Existing blinding/glow artwork and exact navigation targets need visual review. Use the same logical rooms when their states change.

### I-07 — Ranke's light and the dark corner

Ranke wants to know whether the lantern bloom grows better in the shade. Find the watering can, copper trowel, sandal, fallen pear, goat bell, painted snail and dragonfly among the existing painted targets. The watering can is granted on its own find. Ranke wants to finish tidying before anyone waters the bloom, so all seven are required (owner decision 2026-12-24). Leave the gnome available for Act II.

Water the lantern bloom in the bush on the left. It lights up and Ranke loans it after the line in the [German script](stillgrund-script/act-i.de.json). A preview without #20 can use one direct pickup after the same offer. Both paths describe the same physical item, so use one grant source. The can needs no refill and stays available. Ranke's questions stay open after the watering. Keep the empty plant spot on reentry.

On first entry the ship asks to keep the shutters in the dark rear half closed; the big window with the planet is open from the start. The ship has been drafting its speech here and asks for help tidying up: nine things in the bright half come first. Then inspecting the glint gives a clue to Ranke. The player can also place the bloom in the corner directly. The pot leaves the case and remains in the scene. Its light opens a second list with the constellation marble, the reading glasses and the `focusing-prism`. Once all three are found, Pip puts the prism into the case. All changes are visible after reentry (owner decision 2026-12-24). Pip's list of suspects starts with the first proof that somebody did it on purpose: the missing lens in the Workshop (entry Flick) or the hidden prism (entry goat), whichever comes first; the other one is entry two. The twisted lines bring entry three, the visitor, crossed out at once (owner decision 2026-12-23).

### I-08 — Flick's workbench and the sender

Flick's taken over the bench for miniature hats. Take stock of the tiny top hat, coil spring, magnifying visor, oil can, spanner, measuring tape, soldering iron, spirit level, chipped teacup and door shim to help tidy the workshop. The search can be completed independently of the prism and tone calibration. Reserve the blueprint roll for Act II. Ten since 2026-12-24, based on existing painted assets. Check masks, visibility and proximity to the workbench.

Show the prism to Flick for the detachable-rim clue, or combine it directly with Pip's monocle in the case. Showing retains the item. The existing lens recipe consumes both parts into the assembled lens. Fit it to the cleared sender, then solve the existing conduit puzzle. Keep all previously cleared props, the mounted lens and circuit progress on reentry. Since the monocle comes after calibration, the sound is always ready here and the powered sender can be inspected immediately.

### I-09 — The player finds out, and the ship chooses to send

Nobody tells the player the solution (owner decision 2026-12-24). Both repair flags converge on the first interaction with the ready sender. The ship changes the subject: it only has to tidy up the Observation Deck, which was tidied just before. Pip gets suspicious and Flick hands over the finished hat for the thumb. Until then nobody explains the lines. There is no Send control, talk with the ship or beetle in the Workshop. The player walks to the deck.

On the deck the ship says that there is nothing to see, least of all on the desk. Only now the papers on the desk at the front left can be clicked. They are not the speeches from the search there but three excuses for not answering. Being busy and a hungry goat are crossed out. The broken lens is not, and a note in the margin says: take the lens apart first. Pip asks who took it apart, and the player names the ship. The goat and Flick are jokes and return to the replies. Leaving or reloading costs nothing; the papers can be read again.

The ship then only says why: it wanted to check the lens and enjoyed the delay, it twisted the lines, too, and it has stage fright. Nothing suggests a deeper or unknown cause. Pip keeps the goat on the list for now and asks for the next excuse, but the ship has run out of good ones. From the optional responses, offer to wait (leave the menu and come back freely), suggest asking the goat (a joke and return to choices), or ask whether the ship wants to try. The ship then asks for its beat. Winding up the beetle with the key in the case, on the deck, makes it ready; earlier or elsewhere the beetle stops again at once. Both stay in the case. Only explicit visitor activation of the visible Send control in the big window starts the transmission.

Show both outgoing greeting and incoming reply with visual/text cues. After Send the rear shutters open. The song plays, still with a slight wobble. Stillgrund answers with a slightly crooked, nervous chord. Then it is quiet for about two seconds, and nobody explains the chord. The player says what it sounded like, with one of three replies. Every reply leads to the last lines, in which Pip crosses the goat off the list, and to a clear completion. The player stays on the deck and can walk about. The song and the reply stay available to replay there. No investigation starts.

Saves of the current revision from before this ending continue in it. Whoever has heard the ship's confession in the Workshop skips the papers and goes on at the deck.

## 4. Dependency and Wimmelbild overview

```mermaid
flowchart TD
  Start[Pip in arrival vestibule]
  Start --> Tutorial[Mini search: kit / cell]
  Tutorial --> Activate[Use cell on Pip]
  Activate --> Corridor[Enter lower corridor; ship welcomes]
  Corridor --> Cabinet[Register: cataloguing search]
  Corridor --> Core[Core: clear console]
  Cabinet --> Fork[Loan fork]
  Cabinet --> Magnet[Loan magnet]
  Sound --> Ring[Second Cabinet search: monocle]
  Core --> Sound[Insert fork and calibrate Klangkonsole]
  Fork --> Sound
  Magnet --> Lift[Retrieve service key; use on lift]
  Lift --> Garden[Ranke: find watering can, water, borrow bloom]
  Lift --> Deck[Inspect dark corner]
  Lift --> Workshop[Inspect / clear sender with Flick]
  Garden --> Light[Place lantern bloom on deck]
  Deck -. clue .-> Light
  Light --> Prism[Find prism]
  Prism --> Lens[Combine with monocle]
  Ring --> Lens
  Workshop --> Install[Mount lens; reconnect power]
  Lens --> Install
  Sound --> Ready[Both tasks ready]
  Install --> Ready
  Ready --> Drafts[Ship dodges; player finds its excuses on the deck and names it]
  Drafts --> Consent[Ship says why; the wound-up beetle calms it]
  Consent --> Send[Player sends the greeting]
  Send --> Reply[Musical reply and epilogue — story complete]
```

| Scene | Wimmelbild task / purpose | Inventory/action outcome |
| --- | --- | --- |
| Arrival vestibule | Ten targets: Pip's scattered kit, mini tutorial | Cell revealed and installed on Pip; scanner ready; hatch opens |
| Lower corridor | No mandatory search | Ship welcomes and establishes both goals |
| Cabinet | Six missing objects in Register's catalogue | Fork and magnet loaned through dialogue |
| Cabinet after calibration | Five things from the rear compartments | Winding key anecdote, then Register hands over the monocle |
| Core | Short meaningful clearing of the console area | Access to reference slot and calibration |
| Lift | Direct targeted action, no obligatory Wimmelbild here | Magnet retrieves key, key unlocks passage |
| Arboretum | Seven targets, all required | Water plant, borrow portable bloom from Ranke |
| Observation Deck | Nine targets in the bright half, three more in the light | Place bloom, Pip hands over the prism; later the papers on the desk, the beetle and Send |
| Workshop | Ten targets around the workbench | Combine lens, install, reconnect power |

Numbers are experimental active-list sizes, not a lowering of the 10–12 painted-item production requirement (for a release it applies to every room state, see [requirements](REQUIREMENTS.md#content)). Production artwork needs coherent grouping at both scales, meaningful search variety, and preserved finds; do not count inactive painted clutter as the sole answer to the Wimmelbild pacing question. Aim for more than merely finding one key per room. Exact target lists and whether some rewards appear on individual find vs. upon a completed motivated search are review topics.

**Legal path examples:** after tutorial, Cabinet-first or Core-first. Obtain the magnet through the Cabinet search, and the fork with it (Core-first) or later by asking Register (Cabinet-first). (a) Clear Core and calibrate → second Cabinet search → unlock lift → garden/deck/workshop → send. (b) Unlock lift first → garden/deck, clear the workbench → return to calibrate and do the second Cabinet search → return to Workshop, fit the lens, go to the deck and send. (c) Explore upper rooms in any order; make an additional lower-deck trip for the monocle/fork only if necessary. No room gate depends on the second Cabinet search or arbitrary failure to inspect the prism. Previously solved minigames and installations persist.

## 5. A6 — reply

Stillgrund answers with music only: a chord, slightly crooked and very nervous (owner decision 2026-12-23). The text and epilogue are in [the German script draft](stillgrund-script/act-i.de.json), scene `stillgrund.act1.ending` ([#77](https://github.com/mcguenther/Glimmer/issues/77)).

The reply in words that the owner chose on 2026-12-18 is no longer part of Act I. It is kept for Act II in the [parked transition](STILLGRUND-ACT-II-TRANSITION.md).

## 6. First Act I playtest scope

The German editorial draft now covers all beats from Pip's entrance through the first reply. Its events and asset references were checked as authoring data. The proposed flow still needs a read-through and a human playtest.

| Route to exercise | Expected outcome |
| --- | --- |
| Cabinet → tune Core → Cabinet again → lift → start upstairs at the Arboretum | Direct flower use on the deck, direct lens assembly allowed, consent available once sender has power. |
| Core-first → Cabinet → lift → start upstairs in Workshop before tuning | Early clearing stays complete. The mount stays empty until the player has tuned and finished the second Cabinet search. Return to Workshop to fit the lens, then follow the ship to the deck and send. |
| Upper deck starts at Observation Deck | Glint and closed shutters point to Ranke. After tidying, the lamp can also be placed without the initial inspection. |
| Leave a search or revisit after an item pickup | Found items and room state persist. Unfinished lists on the upper deck continue where they stopped. Item handovers occur once. |
| Leave the deck before naming the ship | The papers on the desk can be read again. Nobody confesses before. |
| Wait at consent and come back, or choose the goat joke | The player may leave and return with the same repairs complete. Only consent followed by Send gives the reply. |

Review from a fresh start, which now reaches the lens and the circuit without a prepared state. Ask whether players discover the light-to-prism-to-lens chain, understand what they can do independently, and feel that the story is complete after the reply. Existing case UI, fixture assets and panels are the economical first choice. For the bloom, one pickup after Ranke's line is enough until #20 is available. If art placement or a local cue is unclear, record it for human review rather than commissioning a full second room.

Future room variants (#21), bigger searches, both corridor illustrations, final voicing and localization stay subject to review. Stop the Act I trial after the epilogue. #18 remains separately gated and does not become an Act I implementation ticket.

**Verification limits:** review of design, line references, and proposed search IDs only. Timing, on-screen placement, input, and persistence still require playtesting. The visual state cues and exact grouping of existing targets are proposed.
