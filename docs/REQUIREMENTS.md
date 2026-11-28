# Owner requirements (acceptance criteria)

The owner's decisions, close to their own words. Each line is checked by a test (file in brackets).
Never replace one of these with a different idea; ask first.

## Room screen
- The picture is as large as possible; no black bands (fill.spec.js, room-layout.spec.js).
- Bar position: compute the picture size with a LEFT side bar and with a bar below (no cropping); the larger
  picture wins. With the slim side bar this gives the left side bar on 16:9 (incl. fullscreen) and wider,
  the bottom bar on taller windows like 16:10 or 4:3 (layout.test.js, room-layout.spec.js).
- In the side bar only the item list scrolls; header, helper and inventory stay (room-layout.spec.js).
- No text in the bar is cut off; no scrollbars anywhere (text-fit.spec.js, room-layout.spec.js).
- Settings icon is a gear (Lucide icon set), never a sun.
- Helper says which item it points at ("Pip sucht: …") (room-play.spec.js).
- Selecting an inventory item shows where it belongs (glowing spot) or that it belongs to another room (room-play.spec.js).
- Music is quiet background music, pauses during spoken lines and when the tab is hidden.

## Menu (mission map)
- Continue, start over (asks first), replay a finished room by clicking its card, restart the current room (menu.spec.js).
- Nothing about restarting is hidden in the settings.

## Site
- English pages with English addresses, German pages with German addresses, including mission slugs (menu.spec.js).
- "/" redirects German browsers to /de/ unless English was chosen (site.spec.js).
- Footer: source code, privacy, legal notice (rightmost); legal pages are external (wi-wissen.de).
- Home page explains the collection to newcomers; returning players see Continue first; each mission once;
  the finds shelf shows only the latest finds, icons inside their tiles (site.spec.js).

## Content
- Rooms of a mission are different places with their own viewpoint, palette and light; items are painted into
  the scene (same style, size and light), names match what the picture shows; 10–12 items per room.
