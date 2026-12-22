import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

import { aspidaData } from './tools/data-compiler/vite-plugin'

const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev'
  } catch {
    return 'dev'
  }
})()
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

// https://vite.dev/config/
export default defineConfig({
  base: '/card-builder/',
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commit),
  },
  css: {
    // Lightning CSS (instead of PostCSS/esbuild) so `@custom-media --narrow (...)` breakpoints work; see docs/v2/css-audit.md
    transformer: 'lightningcss',
    lightningcss: {
      drafts: { customMedia: true },
      // Same floor as Vite's default build target (baseline widely available): Chrome 107, Firefox 104, Safari 16
      targets: { chrome: 107 << 16, edge: 107 << 16, firefox: 104 << 16, safari: 16 << 16 }
    }
  },
  build: {
    cssMinify: 'lightningcss',
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-mdui': ['mdui'],
          'firebase': ['firebase/app', 'firebase/firestore/lite']
        }
      }
    }
  },
  plugins: [
    aspidaData(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['shield.svg', 'icon-512.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Aspida: D&D Character Sheet Generator',
        short_name: 'Aspida',
        description: 'D&D 5e Character Sheet and RPG Card Builder',
        theme_color: '#121212',
        background_color: '#121212',
        display: 'standalone',
        orientation: 'any',
        scope: '/card-builder/',
        start_url: '/card-builder/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-512.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,json,woff,woff2}'],
        // Only devices with a player code need Firebase: they cache it when they first load it
        globIgnores: ['**/firebase-*.js'],
        runtimeCaching: [
          {
            urlPattern: /\/firebase-[^/]+\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'firebase-runtime-cache', expiration: { maxEntries: 2 } }
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-runtime-cache',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 30 * 24 * 60 * 60
              }
            }
          }
        ]
      }
    }),
  ],
  server: {
    watch: {
      ignored: ['!**/data/**']
    }
  }
})
