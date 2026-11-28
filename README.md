# Glimmer

A collection of cozy hidden-object missions for the browser: find things in hand-painted scenes,
follow a fully voiced story, no ads. Plays on desktop and tablets, installable and offline-capable (PWA).

Live: https://playglimmer.de/

Mission 1: **Merely A Small Misunderstanding** (German: *Eigentlich Nur Ein Kleines Missverständnis*), a
light-hearted sci-fi story aboard a vast, slightly nervous ship.

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # Vitest: engine and content checks
npm run build    # static site in dist/
```

Stack: Astro (static pages) with Vue 3 islands (Options API), Tailwind CSS 4, Vitest, PWA.
Every push to `main` is tested and deployed to GitHub Pages (`.github/workflows/deploy.yml`).

## Documentation

- [docs/DESIGN.md](docs/DESIGN.md): engine vs. mission content, hint helper, devices, theming, assets
- [docs/STRUCTURE.md](docs/STRUCTURE.md): folder structure, naming rules, content checks
- [docs/LEARNINGS.md](docs/LEARNINGS.md): what the asset spike found out (images, item placement, voices, music)
- [tools/README.md](tools/README.md): asset generation scripts

All assets are generated offline with AI models and committed as files. The game never calls an AI service.
