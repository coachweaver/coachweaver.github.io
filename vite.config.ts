import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // The sign-in helper in public/__/auth must load from the network, never as the cached app.
      workbox: { navigateFallbackDenylist: [/^\/__\//], globIgnores: ['__/**'] },
      includeAssets: ['favicon.ico', 'icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Pit Crew Planner',
        short_name: 'Pit Crew',
        description: 'Plan pep rallies and home game events weeks ahead.',
        start_url: '/',
        display: 'standalone',
        background_color: '#f3f7fc',
        theme_color: '#073383',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
