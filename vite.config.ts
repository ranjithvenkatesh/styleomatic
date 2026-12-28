import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { CSP } from './build/csp.ts'
import { cataloguePlugin } from './build/pack-catalogue.ts'

// The one place that sets the app's address. Every other address follows it.
const base = process.env.BASE_PATH ?? '/styleomatic/'

export default defineConfig({
  base,
  plugins: [react(), cataloguePlugin(fileURLToPath(new URL('./catalogue', import.meta.url)))],
  build: { assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  preview: { headers: { 'Content-Security-Policy': CSP } },
  test: { include: ['tests/unit/**/*.test.{ts,tsx}'], environment: 'node' },
})
