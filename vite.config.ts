import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { CSP } from './build/csp.ts'
import { cataloguePlugin } from './build/pack-catalogue.ts'

// The one place that sets the app's address. Every other address follows it.
const base = process.env.BASE_PATH ?? '/styleomatic/'

export default defineConfig({
  base,
  plugins: [
    react(),
    cataloguePlugin(fileURLToPath(new URL('./catalogue', import.meta.url))),
    VitePWA({
      // A new version waits until the teen accepts it.
      registerType: 'prompt',
      injectRegister: null,
      // Other apps share the domain, so everything is limited to this app's path.
      scope: base,
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        name: 'Styleomatic',
        short_name: 'Styleomatic',
        description: 'Outfits mixen und ansehen. Mix outfits and see how they look.',
        lang: 'de',
        dir: 'ltr',
        display: 'standalone',
        background_color: '#fbf8f3',
        theme_color: '#fbf8f3',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cacheId: 'styleomatic',
        // The whole catalogue, so styling works offline after one visit.
        globPatterns: ['**/*.{html,js,css,json,svg,png}'],
        cleanupOutdatedCaches: true,
        navigateFallback: `${base}index.html`,
        // This page comes from the server, never from the app.
        navigateFallbackDenylist: [new RegExp(`^${base}healthz`)],
      },
    }),
  ],
  build: { assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  preview: { headers: { 'Content-Security-Policy': CSP } },
  test: { include: ['tests/unit/**/*.test.{ts,tsx}'], environment: 'node' },
})
