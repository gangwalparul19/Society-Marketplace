/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import app from './app.config.json' with { type: 'json' }

const description = `${app.tagline}. For residents of ${app.societyName}, ${app.societyArea}.`

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Fills index.html from app.config.json, so a rename needs no source edits. */
function htmlFromConfig(): Plugin {
  const values: Record<string, string> = {
    APP_NAME: app.appName,
    APP_SHORT_NAME: app.shortName,
    APP_TAGLINE: app.tagline,
    APP_DESCRIPTION: description,
    THEME_COLOR: app.theme.backgroundLight,
  }
  const { primary, onPrimary, accent, backgroundLight, backgroundDark } = app.theme
  const themeCss = `:root{--brand:${primary};--on-brand:${onPrimary};--accent:${accent};--page-light:${backgroundLight};--page-dark:${backgroundDark}}`

  return {
    name: 'html-from-config',
    transformIndexHtml(html) {
      return {
        html: html.replace(/%([A-Z_]+)%/g, (match, key: string) =>
          key in values ? escapeHtml(values[key]) : match,
        ),
        tags: [{ tag: 'style', children: themeCss, injectTo: 'head' }],
      }
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    htmlFromConfig(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: app.appName,
        short_name: app.shortName,
        description,
        lang: 'en-IN',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: app.theme.backgroundLight,
        background_color: app.theme.backgroundLight,
        categories: ['shopping', 'food', 'lifestyle'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Phone notifications.
        importScripts: ['push-sw.js'],
        // Latin and Latin Extended (for the rupee sign) are the only font subsets the app needs offline.
        globPatterns: ['**/*.{js,css,html,svg}', '**/*-latin-*.woff2'],
        // Pictures are saved as they are viewed, so installing the app stays small.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/photos/'),
            handler: 'CacheFirst',
            options: { cacheName: 'photos', expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    // Screens wait up to 4 s for a cold first load (src/test/setup.ts), so a test needs more than 5 s.
    testTimeout: 15_000,
    // Tests never talk to a real server, whatever is in .env.local.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_VAPID_PUBLIC_KEY: '' },
  },
})
