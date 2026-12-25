# Owner requirements (acceptance criteria)

The owner's decisions, close to their own words. Each line is checked by a test (file in brackets).
Never replace one of these with a different idea; ask first.

The room-by-room game with its mission map, side bar and mini-game screens is retired (owner decision 2026-12-23).
Its requirements are gone from this list; Act I is the game.

## Room screen
- The picture is as large as possible; no black bands (layout.test.js, p1-playtest.spec.js).
- Bar position: compute the picture size with a LEFT side bar and with a bar below (no cropping); the larger picture
  wins, in rooms and corridors alike. This gives the left side bar on 16:9 (incl. fullscreen) and wider, the bottom bar
  on taller windows like 16:10 or 4:3 (owner decision, layout.test.js, side-bar.spec.js).
- No text in the bar is cut off; no scrollbars anywhere (p1-orders.spec.js, p1-case.spec.js, corridor.spec.js).
- Settings icon is a gear (Lucide icon set), never a sun.
- Pip on a control is the painted Pip of the dialogues, at rest. In the bar he blinks now and then, but never hovers or
  turns his rotors, and he does not blink during a conversation or with reduced motion (owner choice 2026-12-23).
- Adventure preview only: Pip and the hint are one button. Without an item in hand it gives a hint, with one it gives or
  shows Pip the item (owner decision 2026-12-23, arrival.spec.js, p1-rooms.spec.js).
- Adventure preview only: outside a search the hint is a conversation with Pip. He sums up the last success in one line,
  names at most two open problems and asks what to help with; the replies are exactly the open problems. With a single
  one he asks whether the player would like a hint. Each problem has three tips, one step more helpful each time. A tip
  always fits the state of the game, so it never sends the player for something they do not have or are done with
  (owner decision 2026-12-25, pipTalk.test.js, p1-rooms.spec.js, lower-deck.spec.js).
- Helper says which item it points at ("Pip sucht: …") (p1-playtest.spec.js).
- Selecting an inventory item shows where it belongs (glowing spot) (p1-playtest.spec.js).
- Music is quiet background music, pauses during spoken lines and when the tab is hidden.
- Never black bands, on any screen: space the picture cannot cover shows a blurred extension of it.
- That extension is an ambient light, the same in the rooms and the painted corridors: the picture's edge colours,
  blurred, glow into the mission's background colour and breathe very slightly (still with reduced motion).
  Blur 70 % and dimming 65 % of the reviewed mockup
  (owner choice 2026-12-22, p1-ambient-light.spec.js, corridor.spec.js).
- The bar has the same size in every room (p1-playtest.spec.js).
- Hints come in three steps on the same item, in every search including the arrival airlock: a large circle around the
  area, a tighter one, then exactly the item. A ring around Pip shows how far he has recovered from the last hint
  (side-bar.spec.js, hints.test.js).
- Adventure preview only: a search need not list everything at once, so its size does not limit the choice of
  objects. Six orders are open; each find brings the next one. A target which is not listed yet can be
  found too, and flies to the list as well. Each name sits in the middle of its slip, well clear of the edges (p1-orders.spec.js).
- Adventure preview only: the neighbouring places load ahead, what they need when they open (such as the
  background and a figure). Only neighbours, and only once the current room is fully loaded
  (p1-preload.spec.js). This also holds for places and pictures added later
  (preload.test.js).
- Adventure preview only: a change of place is calm. Through a painted door the new room grows softly out
  of the door while the old picture darkens (0.7 s). Without a door the new picture fades in over the old one
  (0.5 s), never through black. With reduced motion every change is that fade (p1-travel.spec.js).

## Dialogue
- Everyone who speaks uses the same card, always at the bottom centre of the picture: round symbol, name, words.
  A speaker keeps one name, colour and symbol everywhere (scene-dialogue-look.spec.js).
  Covering items during a dialogue is fine; the normal scene follows (issue #50).
- Lines before and after a search run in the room's own picture, without a separate dimmed screen. The search
  rests until the last line is over (scene-dialogue-look.spec.js).
- Lines triggered by a click during a search have no controls and never block the search (p1-playtest.spec.js).
- No dialogue card has buttons (no Next, Listen again or Skip). The whole line is there from the start, greyed out, and
  its words light up as they are spoken. A click while they still run lights them all and ends the recording; a click on
  a complete line moves on to the next one. Replies follow a complete line at once (scene-dialogue.spec.js).
- Wherever a line with a matching recording is shown, it is heard: also Pip's remarks in the tool case and his tips inside
  a puzzle (owner decision 2026-12-25, p1-item-reactions.spec.js). As in a conversation, its words are greyed out first and
  light up as they are spoken. Closing the panel or showing another line ends it.
  The two general notes of the case are spoken once per page visit and only shown after that.
- In the tool case Pip's text stays in view at the bottom and only the items scroll (owner decision 2026-12-25). An arrow
  shows that more items lie below, and a newly built item scrolls into view.
- Adventure preview only: a found or received item has no button either; a click anywhere sends it to the tool case
  (p1-case.spec.js).
- Adventure preview only: whoever speaks is visible, so the card has no round symbol. A figure of the room stays in its
  place and the camera comes close while it speaks. Everyone else (Pip, the ship) joins at the left of the card, and the
  camera widens for them. Whoever takes part stays visible until the end, also while listening; when the ship's horn and
  Pip are both there, Pip is at the right. In the Core the crystal speaks for the ship and rests while others speak.
  The small voice tints the picture. Remarks in a room show the same figures, but the camera stays still.
  No guest touches the card (scene-figures.spec.js, scene-dialogue-look.spec.js). Guests stay small: Pip takes at most a
  sixth of the picture's height, the horn a good third (owner decision 2026-12-25).
- Adventure preview only: the figures show moods that fit each sentence and react to what others say, the same in both
  languages ([moods.js](../tools/playtest-p1/figures/moods.js), figures.test.js). It stays subtle: no camera shakes,
  flashes, darkening, extra sounds or props. With reduced motion the moods change without movement (owner decision
  2026-12-25).
- Adventure preview only: a button for a figure or a way out belongs to its place in the picture and moves and grows with
  it while the camera comes close or draws back (scene-figures.spec.js). Nobody has such a button while their room is being
  searched; it returns with the last find (p1-rooms.spec.js, lower-deck.spec.js).
- Adventure preview only: trying things out is rewarded. Two items which do nothing together get a remark by Pip, and a figure
  that is shown an item answers in its own words, with one plain line for anything it has no answer to. Nothing is used up
  ([lines](ITEM-REACTIONS.md), p1-item-reactions.spec.js).
- In conversations the card sits directly above the numbered replies (scene-dialogue-look.spec.js).

## Ending of Act I (owner decision 2026-12-24)
- Nobody simply tells the solution. The player walks to the Observation Deck, reads the ship's excuses and names the
  ship. Only then does the ship say why (upperDeck.test.js, p1-rooms.spec.js).
- The player presses Send on the deck. No place changes by itself during the ending (p1-travel.spec.js).
- After the chord it is quiet for about two seconds. Then the player says what the reply sounded like, and no other line
  explains it before (p1-rooms.spec.js).
- After the last line a closing screen opens by itself. It can be opened again in the room where the act ends, and a
  finished run from before it has the button too (closing.spec.js).
- Page 1 is Register's closing log: whom the player met, what was found out of everything there is to find, and some
  curious counts. A missing thing shows only its outline. It is never read aloud, because the numbers vary, and it gives
  no points, grades or times (closing.test.js, closing.spec.js).
- Page 2 names who took part: the figures, the makers (for now "Weihnachtswichtel" for everything) and the AI tools.
- The song and its reply sound together once when the screen opens by itself. Nothing depends on hearing it.
- Neither page scrolls or cuts anything off, also with more than sixty things to find (closing.spec.js).

## Menu
- Continue, start over (asks first) (published-adventure.spec.js).
- Nothing about restarting is hidden in the settings.
- The picture behind the menu fades in softly over a blurred preview of itself. Once it is there, the place where the game
  starts or goes on loads ahead, so that the game opens on its picture and never on black (published-adventure.spec.js).

## Saves (adventure)
- Six tiles on one screen. The automatic save is always the first one, five slots belong to the player (saves.spec.js).
- Every save has its actions on its own tile: continue or load, transfer, save over it, delete. Load starts the game at
  once, without a second button (saves.spec.js).
- Saving over an existing save always asks first, also for a save from another device (saves.spec.js).
- A save which arrives from another device never picks a slot by itself. The player always chooses one, so full slots
  are the player's decision (saves.spec.js).

## Site
- English pages with English addresses, German pages with German addresses, including mission slugs (site.spec.js).
- "/" redirects German browsers to /de/ unless English was chosen (site.spec.js).
- Footer: source code, privacy, legal notice (rightmost); legal pages are external (wi-wissen.de).
- Home page explains the collection to newcomers; returning players see Continue first; each mission once;
  the finds shelf shows only the latest finds, icons inside their tiles (site.spec.js).
- Published adventure: players see no skip arrow. It appears after `?debug` in the address of the play page or after
  typing "debug" there, and lasts until the page is reloaded (published-adventure.spec.js).

## Content
- Rooms of a mission are different places with their own viewpoint, palette and light; items are painted into
  the scene (same style, size and light), names match what the picture shows.
- Each room state of a released mission offers 10–12 items to find; a room that visibly changes and starts a new
  search is a new state. Preview tests may use fewer. Exceptions such as a tutorial or a single targeted find need
  the owner's approval (missions.test.js; no shipped room has a second state yet).
- Approved for Act I (2026-12-24): the Core (8), the first Cabinet search (6) and the Arboretum (7) stay below ten.
  The Observation Deck offers its twelve in two parts, nine before the light and three in it. Everything on these
  lists has to be found (upperDeck.test.js).
