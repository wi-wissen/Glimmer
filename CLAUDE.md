# Glimmer – notes for Claude

- Work directly on `main`: no feature branches, no pull requests. Push after each finished, tested step.
- Chat with the owner in German. Everything in the repository is English: code, comments, docs, commit messages.
- Stack: Astro (every page static) with Vue 3 islands, **Options API** (no `<script setup>`), Tailwind CSS 4, Vitest.
  Game logic lives in pure modules under `src/engine/` with Vitest tests; components stay thin. No Pinia: the game
  state is a small reactive module plus `src/engine/save.js` (versioned saves with migrations).
- The engine is generic; missions are content packs (data + assets). No mission-specific code in the engine.
- Theming: mission manifests give colours as hex, fonts by display name (loaded from fonts.bunny.net),
  radii as Tailwind steps (`none` … `full`). The engine turns them into CSS variables that Tailwind utilities
  (`bg-accent`, `text-muted`, `rounded-theme`, …) read. Collection fonts are bundled.
- Folder structure and naming rules: `docs/STRUCTURE.md`. Follow them strictly.
- Language: English default, German if any browser language is German; manual choice is stored.
- Targets: desktop and tablets (landscape). Phones are out of scope for now. PWA, offline once loaded.
- Assets are generated offline (scripts in `tools/`, findings in `docs/LEARNINGS.md`); the game never calls AI services.
- Hidden-object rooms have 10–12 items each. Content is checked by `src/content/schemas.js` (build) and
  `tests/content/missions.test.js`; keep both green.
- Scenes must vary: each room its own viewpoint, palette and light; a motif like a round window at most once per mission.
- Music is per mission (a few tracks), not per room, with pauses between tracks.
- Voice recording happens last, once texts are final.
- Owner requirements: `docs/REQUIREMENTS.md`. They are binding; never swap one for your own idea without asking.
- Before every push: `npm test`, `npm run build` and `npm run test:e2e` (Playwright, real window sizes). Any visible
  change (layout, icons, bars, pages) gets a browser test in `tests/e2e/`; look at screenshots before showing the owner.
- Never commit screenshots or other scratch output; write them to a scratch folder outside the repo.
