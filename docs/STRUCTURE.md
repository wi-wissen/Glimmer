# Project structure

Strict conventions: every file has exactly one place, names follow fixed rules, and the build or a test
fails when something does not match. Adding a mission means adding one folder, never touching engine code.

## Framework

**Astro** with **Vue islands**. Every page is static HTML generated at build time (indexable, no JavaScript
needed). Only the parts that live in the browser are Vue islands:

- the game itself (one island per mission page under `/play/…`),
- small islands on static pages that show the player's progress from the browser's save game.

Content collections with schemas validate every mission at build time. Output is a static site for GitHub Pages.

## Tree

```
glimmer/
├── .github/
│   └── workflows/
│       ├── deploy.yml            Build + tests, publish to GitHub Pages on push to main
│       └── ci.yml                Tests + build for manual runs
├── astro.config.mjs              Site URL, i18n (en default, de), integrations: vue, sitemap, PWA
├── vitest.config.js
├── package.json
├── package-lock.json
├── jsconfig.json                 Path aliases (@engine, @game, …)
├── CLAUDE.md                     Rules for Claude
├── README.md
├── .gitignore
│
├── public/                       Served as-is under the same path
│   ├── CNAME                     playglimmer.de
│   ├── favicon.svg
│   ├── favicon.ico
│   ├── apple-touch-icon.png
│   ├── icons/                    PWA icons: icon-192.png, icon-512.png, icon-maskable-512.png
│   ├── social/                   Default share image: og-default.png (1200×630)
│   └── missions/                 One folder per mission (see "Mission folder")
│
├── src/
│   ├── content.config.js         Content collections: missions, rooms, texts
│   ├── content/schemas.js        The content contract (zod), shared with tests/content
│   │
│   ├── pages/                    One file per route and language; each only picks its view and language
│   │   ├── index.astro                   / (English home, redirects German browsers to /de/)
│   │   ├── de/index.astro                /de/
│   │   ├── how-to-play.astro             /how-to-play/
│   │   ├── so-wird-gespielt.astro        /so-wird-gespielt/
│   │   ├── missions/[mission].astro      /missions/<id>/
│   │   ├── missionen/[mission].astro     /missionen/<id>/
│   │   ├── play/[mission].astro          /play/<id>/
│   │   ├── spielen/[mission].astro       /spielen/<id>/
│   │   └── 404.astro                     Bilingual not-found page (GitHub Pages serves /404.html)
│   │
│   ├── views/                    Page bodies shared by the English and German route files
│   │   ├── HomeView.astro                Collection home
│   │   ├── HowToPlayView.astro
│   │   ├── MissionView.astro             Static mission page (story teaser, rooms, screenshots)
│   │   └── PlayView.astro                Page shell + <Game client:only="vue">
│   │
│   ├── layouts/
│   │   ├── BaseLayout.astro      <html lang>, head, SEO meta, hreflang, social tags, fonts, theme
│   │   └── PageLayout.astro      Header + footer around static content pages
│   │
│   ├── components/               Static Astro components (no client JavaScript)
│   │   ├── SiteHeader.astro
│   │   ├── SiteFooter.astro
│   │   ├── Logo.astro
│   │   ├── LanguageSwitch.astro
│   │   ├── MissionCard.astro
│   │   ├── RoomCard.astro
│   │   └── SparkleField.astro    Background sparkles (brand motif)
│   │
│   ├── islands/                  Vue components mounted on static pages
│   │   ├── ContinuePlaying.vue   "Continue" card on the home page from the save games
│   │   ├── FindsShelf.vue        Found items across all missions
│   │   └── MissionProgress.vue   Progress sparkles of one mission
│   │
│   ├── game/                     The game app (inside the Game island)
│   │   ├── vueApp.js             Astro appEntrypoint for all Vue islands
│   │   ├── store.js              Reactive game state around engine/save.js
│   │   ├── Game.vue              Root: loads mission, theme, save game; switches screens
│   │   ├── screens/
│   │   │   ├── MissionMap.vue    Room overview inside the game
│   │   │   ├── Cutscene.vue      Narration with word-level subtitles
│   │   │   ├── Room.vue          Hidden-object scene
│   │   │   ├── Minigame.vue      Hosts one mini-game type from minigames/
│   │   │   └── Epilogue.vue
│   │   ├── ui/                   Generic game UI
│   │   │   ├── GameButton.vue
│   │   │   ├── ItemList.vue
│   │   │   ├── HintHelper.vue
│   │   │   ├── Inventory.vue
│   │   │   ├── Subtitles.vue
│   │   │   ├── Toast.vue
│   │   │   └── SettingsDialog.vue
│   │   └── minigames/            One folder per mini-game type, configured only by data
│   │       ├── conduits/         Connect conduits (ConduitsGame.vue + logic in engine)
│   │       └── tuning/           Tune frequencies (TuningGame.vue + logic in engine)
│   │
│   ├── engine/                   Pure logic: no Vue, no DOM. Every module has a test.
│   │   ├── language.js           Language detection and choice
│   │   ├── save.js               Versioned save games (localStorage)
│   │   ├── progress.js           Room unlocking, mission completion, inventory rules
│   │   ├── hitTest.js            Mask hit testing with tolerance
│   │   ├── hints.js              Generic hint helper (levels, target, recharge)
│   │   ├── layout.js             Room screen layout: largest 16:9 scene, item bar below or beside it
│   │   ├── theme.js              Manifest theme → CSS variables, font URLs
│   │   ├── audio.js              Music/voice/sfx mixing rules, loudness, ducking
│   │   ├── subtitles.js          Word timings → subtitle cues
│   │   └── minigames/
│   │       ├── conduits.js
│   │       └── tuning.js
│   │
│   ├── i18n/                     UI texts of site and engine (story texts live in the missions)
│   │   ├── en.json
│   │   ├── de.json
│   │   ├── routes.js             Localized paths and route keys (pure, also used by astro.config.mjs)
│   │   └── index.js              t(lang, key), re-exports routes.js
│   │
│   └── styles/
│       └── global.css            Tailwind + collection theme (light/dark), fonts
│
├── assets-src/                   Sources for generated assets (not shipped)
│   ├── brand/                    Logo sources and generator script
│   └── missions/
│       └── <mission-id>/
│           ├── prompts.json      Every prompt used, so each asset can be regenerated
│           └── raw/              Drafts and rejected attempts (git-ignored)
│
├── tools/                        Asset pipeline (Python), run offline
│   ├── README.md
│   ├── requirements.txt
│   ├── lib/                      Shared helpers (OpenRouter, ElevenLabs, ffmpeg, masks)
│   ├── images/                   Scene, item sheet, grid placement, masks/sprites/patches/icons, thumbnails
│   ├── audio/                    Voices (ElevenLabs), music (Lyria), loudness
│   └── check/                    Pre-flight checks before committing assets
│
├── tests/
│   ├── engine/                   One test file per engine module
│   ├── content/
│   │   └── missions.test.js      Checks every mission folder (see below)
│   └── e2e/                      Playwright: pages render, a room can be played
│
└── docs/
    ├── DESIGN.md                 Engine vs. content, hint helper, devices, theming
    ├── STRUCTURE.md              This file
    ├── MISSIONS.md               How to build a mission, step by step
    └── LEARNINGS.md              Findings from the asset spike
```

## Mission folder

Everything of a mission lives in one folder under `public/missions/<mission-id>/`. The content collections
read and validate the JSON files from there; the game loads assets from the same URLs.

```
public/missions/<mission-id>/
├── mission.json                  Id, titles, description, theme, cast, room order, music per room
├── cover.webp                    1600×900
├── social.webp                   1200×630 share image
├── helper.svg                    The mission's hint helper
├── text/
│   ├── en.json                   Every line, item name, hint, memory shard, by line id
│   └── de.json
├── rooms/
│   └── <room-id>/
│       ├── room.json             Items with boxes, inventory links, mini-game config
│       ├── scene.webp            2752×1536
│       ├── scene-1376.webp       1376×768
│       ├── thumb.webp            640×360
│       └── items/
│           └── <item-id>/
│               ├── mask.png  (scene mask at 1376×768, white = item)
│               ├── sprite.webp
│               ├── patch.webp
│               └── icon.webp
└── audio/
    ├── voice/
    │   ├── en/<line-id>.mp3 + <line-id>.words.json
    │   └── de/<line-id>.mp3 + <line-id>.words.json
    ├── music/<track-id>.mp3
    └── sfx/<sound-id>.mp3
```

## Routes

| Route | Page | Kind |
|---|---|---|
| `/`, `/de/` | Collection home | static + islands (continue, finds) |
| `/how-to-play/`, `/so-wird-gespielt/` | How to play | static |
| `/missions/<id>/`, `/missionen/<id>/` | Mission page | static + island (progress) |
| `/play/<id>/`, `/spielen/<id>/` | The game | static shell + game island |

English pages have English slugs, German pages German slugs; neither has a language prefix, only the German
home is `/de/`. Mission ids are the same in both languages. Every page is identified by its route key (its
English path); `src/i18n/routes.js` maps keys to paths and back (links, language switch, hreflang, sitemap).
The English home redirects to `/de/` before paint when the stored choice (`glimmer:lang`) is German, or when
none is stored and a browser language is German. No other page redirects. Game pages are not in the sitemap.

## Naming rules

- Ids (missions, rooms, items, lines, tracks): lowercase ASCII, kebab-case, unique within their parent.
  Folder name = id. Line ids: `<context>.<name>`, e.g. `intro.ship-welcome`, `cabinet.pip-clue`.
- Vue components PascalCase, one component per file; Astro components PascalCase; JS modules camelCase.
- Every user-visible text exists in `en` and `de`. Components and pages contain no literal text, only keys.
- Theme colours as hex, fonts by display name (fonts.bunny.net), radii as Tailwind steps (`none` … `full`).
- Images WebP (masks PNG), audio MP3; voices −18 LUFS, music −22 LUFS.

## What the checks enforce

`src/content.config.js` (build fails):
- `mission.json`, `room.json` and `text/*.json` match their schemas.

`tests/content/missions.test.js`:
- Every file a manifest refers to exists, and no file in a mission folder is unused.
- Every line id exists in both languages; every voiced line has an mp3 and a words.json per language.
- Every room has 10–12 items; every item has mask, sprite, patch and icon; item boxes lie inside the scene.
- Inventory links point to existing items and rooms; no item is needed before it can be found.

Legal notice and privacy policy are not part of the site: the footer links to
https://wi-wissen.de/impressum.html, https://wi-wissen.de/datenschutz.html and the GitHub repository.
