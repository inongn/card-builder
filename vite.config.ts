import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

import { aspidaData } from './tools/data-compiler/vite-plugin'

// https://vite.dev/config/
export default defineConfig({
  base: '/card-builder/',
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-mdui': ['mdui'],
          'vendor-markdown': ['react-markdown', 'remark-gfm']
        }
      }
    }
  },
  plugins: [
    aspidaData(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'shield.svg', 'icon-512.svg'],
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
          {
            src: 'shield.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          {
            src: 'icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,svg,json,woff,woff2}'],
        globIgnores: ['**/*pattern.png', '**/node_modules/**'],
        runtimeCaching: [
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
