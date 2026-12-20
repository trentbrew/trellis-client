/**
 * Hub-readonly mode (turtleos ADR 0034). A separate Nuxt root so the embedded
 * kernel, its seeding, write routes and the load-all entity store are not in the
 * build at all. Dependencies and the Tailwind theme come from apps/web.
 *
 * Build and run: see hub/README.md.
 */
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  devServer: { host: '127.0.0.1', port: 1415 },
  ssr: false,
  modules: ['@nuxtjs/color-mode'],
  colorMode: { classSuffix: '', storageKey: 'trellis-color-mode', preference: 'dark' },
  css: [fileURLToPath(new URL('../app/assets/css/tailwind.css', import.meta.url))],
  experimental: { appManifest: false },
  nitro: { preset: 'node-server', ignore: ['**/*.test.*'] },
  vite: { plugins: [tailwindcss()] },
})
