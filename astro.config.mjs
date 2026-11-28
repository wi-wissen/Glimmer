import { defineConfig } from 'astro/config';
import vue from '@astrojs/vue';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { AstroPWAIntegration as AstroPWA } from '@vite-pwa/astro';

export default defineConfig({
  site: 'https://playglimmer.de',
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'de'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    vue({ appEntrypoint: '/src/game/vueApp.js' }),
    sitemap({ i18n: { defaultLocale: 'en', locales: { en: 'en', de: 'de' } } }),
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
        globPatterns: ['**/*.{html,js,css,woff2,svg}'],
        // Mission assets are cached on first use, so a mission plays offline once loaded.
        runtimeCaching: [{
          urlPattern: /\/missions\/.*\.(?:webp|png|mp3|json)$/,
          handler: 'CacheFirst',
          options: { cacheName: 'mission-assets', expiration: { maxEntries: 3000 } },
        }],
      },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
