import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { AstroPWAIntegration as AstroPWA } from '@vite-pwa/astro';
import fs from 'node:fs';
import { LANGS, localizedPath, routeOf, registerMissions } from './src/i18n/routes.js';

// The config runs outside Vite: register the mission slugs for the sitemap by reading the manifests.
registerMissions(fs.readdirSync('./public/missions').map((d) => JSON.parse(fs.readFileSync(`./public/missions/${d}/mission.json`, 'utf8'))));

const SITE = 'https://playglimmer.de';

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'de'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    vue({ appEntrypoint: '/src/game/vueApp.js' }),
    // German pages have German slugs (src/i18n/routes.js), so the alternates come from the route map.
    // Game pages are noindex and stay out of the sitemap.
    sitemap({
      filter: (url) => !/^\/(play|spielen)\//.test(new URL(url).pathname),
      serialize(item) {
        const { key } = routeOf(new URL(item.url).pathname);
        return { ...item, links: LANGS.map((lang) => ({ lang, url: new URL(localizedPath(lang, key), SITE).href })) };
      },
    }),
    AstroPWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Glimmer',
        short_name: 'Glimmer',
        description: 'A collection of cozy hidden-object missions.',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#fbf7f1',
        theme_color: '#2b2128',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      generateSW: {
        navigateFallback: null,
        // Only hashed build files are precached; pages and mission data must never be served stale.
        globPatterns: ['**/*.{js,css,woff2}'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          // Pages: always fresh from the network, the cached copy only when offline.
          { urlPattern: ({ request }) => request.mode === 'navigate', handler: 'NetworkFirst',
            options: { cacheName: 'pages', networkTimeoutSeconds: 4 } },
          // Mission data (manifest, texts, rooms, subtitles): fresh when online, cached for offline play.
          { urlPattern: /\/missions\/.*\.json$/, handler: 'NetworkFirst',
            options: { cacheName: 'mission-data', networkTimeoutSeconds: 4 } },
          // Images and audio: instant from cache, refreshed in the background.
          { urlPattern: /\.(?:webp|png|svg|mp3)$/, handler: 'StaleWhileRevalidate',
            options: { cacheName: 'media', expiration: { maxEntries: 3000 } } },
        ],
      },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
