# Project structure

Rules a file listing does not show. A new mission is a new folder of data and assets, never engine code.
Every page is static HTML; only the game and the progress widgets run in the browser (Vue islands).

## Where new things belong

| Area | What goes there |
| --- | --- |
| `src/engine/` | Game rules, pure: no Vue, no DOM. Tests in `tests/engine/`. |
| `src/game/` | The game island: screens, generic `ui/`, one folder per mini-game type under `minigames/`, store, audio |
| `src/pages/`, `src/views/` | One route file per route and language; it picks a shared view and a language |
| `src/layouts/`, `src/components/`, `src/islands/` | Page shells, static Astro parts, Vue parts on static pages |
| `src/i18n/` | UI texts and localized routes. Story texts belong to the mission. |
| `src/content/`, `src/content.config.js` | The content contract (zod), shared with `tests/content/` |
| `public/` | Shipped as is, including `missions/`. No notes or review files. |
| `docs/images/` | Pictures shown in the README |
| `assets-src/missions/<mission-id>/` | Generation sources, not shipped |
| `tools/images/`, `audio/`, `check/`, `lib/` | Offline asset pipeline (Python) |
| `tools/playtest-p1/` | Act I. The site plays it through `Adventure.vue` and `adventurePlugin.js`; the preview (`npm run dev:p1`) adds test entries, which `releasedStory()` leaves out of the site |
| `tools/script-reader/` | Dialogue reader and editor, with entries into the adventure preview (`npm run dev:reader` starts both) |
| `tests/e2e/` | Playwright browser tests |
| `docs/` | Design, requirements, story drafts; `archive/` is history, not guidance |

## Mission folder

```
public/missions/<mission-id>/
├── mission.json              Titles, slugs, theme, cast, room order, cutscenes, voices, music tracks
├── cover.webp                1600×900
├── social.webp               1200×630
├── helper.svg                The hint helper
├── text/
│   ├── names.json            Room and item names, the only place for them
│   ├── <room-id>.json        Lines of one room
│   └── story.json            Intro, epilogue, shards, helper barks
├── rooms/<room-id>/
│   ├── room.json             Items with boxes, interactions (box and painted outline), mini-game
│   ├── scene.webp            2752×1536
│   ├── scene-1376.webp       1376×768
│   ├── thumb.webp
│   └── items/<item-id>/      mask.png (1376×768, white = item), sprite.webp, patch.webp, icon.webp
└── audio/
    ├── voice/<lang>/         <line-id>.mp3 + <line-id>.words.json
    └── music/<track-id>.mp3
```

Text file shapes:

- `names.json`: `{ "rooms": { id: { en, de } }, "items": { id: { en, de } } }`
- `<room-id>.json`: `{ "lines": { line-id: { speaker, text: { en, de } } } }` for every `<room>.…`,
  `<room>-enter.…` and `<room>-leave.…` line
- `story.json`: everything else (intro, epilogue, shards, the helper's barks)

Each `cast` entry in `mission.json` has a `look` for the speech card: a `color`, a `symbol` (names in
`src/content/schemas.js`; a new one also needs its icon in `src/game/ui/SpeechCard.vue`) and optionally `quiet` for
words in italics. No two speakers share a colour or symbol.

The adventure preview shows figures instead of the symbol. `tools/playtest-p1/figures/stage.js` says who has a figure in
which scene, who joins as a guest, and where the camera goes; originals are in `assets-src/stillgrund/figures/`.
`figures/moods.json` holds what they feel, sentence by sentence (format in `moods.js`); a line without an entry looks neutral.

`assets-src/missions/<mission-id>/` holds `plan.json` (ids, picture descriptions and briefs, no names),
`music.json`, `voices.json`, `voices.lock.json`, `cutouts.json` (corrections for `tools/images/cutout.py`), per-room state in `rooms/` and `raw/` (git-ignored).

## Naming

- Ids (missions, rooms, items, tracks, cutscenes): lowercase ASCII, kebab-case. Folder name = id.
  Item ids are unique within a mission.
- Line ids: `<context>.<name>`, e.g. `intro.ship-welcome`, `cabinet.clue-case`.
- Vue and Astro components PascalCase, one per file; JS modules camelCase.
- Every user-visible text exists in `en` and `de`. Components and pages use keys, not literal text.
- Theme: colours as hex, fonts by display name (fonts.bunny.net), radii as Tailwind steps (`none` … `full`).
- Images WebP (masks PNG), audio MP3; voices −18 LUFS, music −22 LUFS.

## Routes

| English | German | Page |
| --- | --- | --- |
| `/` | `/de/` | Collection home |
| `/how-to-play/` | `/so-wird-gespielt/` | How to play |
| `/missions/<slug>/` | `/missionen/<slug>/` | Mission page |
| `/play/<slug>/` | `/spielen/<slug>/` | The game (noindex, not in the sitemap) |
| `/linear/en/` | `/linear/de/` | Test builds only: the retired room-by-room game with the old story. No test uses it any more |

`<slug>` is set per language in `mission.json` and defaults to the id. A page's route key is its English
path with the id; `src/i18n/routes.js` maps keys to paths. Only the English home redirects German visitors
(stored choice `glimmer:lang`, else browser language) to `/de/`.

## Two ways to play

`play` in `mission.json` picks the game: `rooms` (default, `Game.vue`, retired) or `adventure` (free travel). An adventure keeps
its run under `glimmer:adventure:<mission-id>`; the old save under `glimmer:save:<mission-id>` stays untouched.
Its saves carry `SAVE_REVISION` instead of a Git revision, so an update does not end a run. Raise it only
when older runs can no longer be continued. The player's own saves lie next to it under `…:slots`
(`src/engine/saveSlots.js`). A transferred save is a link to the game page with the whole run after `#save=`
(`src/engine/saveCode.js`); QR code, link and file hold the same address, and no server is involved. The code refers to
words by their position in `tools/playtest-p1/saveWords.json`: only ever add words at its end.
What only the closing log counts (`tools/playtest-p1/closing/counts.js`) lies beside the save like the conversations, so a
missing or broken count never makes a run unreadable. The pages outside the game read progress through `src/engine/missionProgress.js`.

Import pictures in the adventure with `?url`: without it Astro returns an object instead of an address.

`npm run build` includes the test pages, `npm run build:site` makes the published site.

## What the checks enforce

The build (`src/content.config.js`) rejects mission, room and text files that do not match
`src/content/schemas.js`. `npm test` (`tests/content/missions.test.js`) also requires:

- every referenced file exists and no file in a mission folder is unused;
- every room, item, cutscene line and interaction line has its text, and every speaker is in the cast;
- a playable mission is voiced in both languages, and each `words.json` matches its line word by word;
- playable rooms have 10–12 items, inside the scene, each with mask, sprite, patch and icon;
- inventory items come from an earlier room than their use, and every one of them is used.
