import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/VocabMaster/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [],
      manifest: {
        name: 'VocabMaster',
        short_name: 'VocabMaster',
        description: 'Persönlicher Englisch-Vokabeltrainer',
        theme_color: '#3157d5',
        background_color: '#f5f7fb',
        display: 'standalone',
        start_url: '/VocabMaster/',
        icons: [
  {
    src: '/VocabMaster/icon-192.png',
    sizes: '192x192',
    type: 'image/png'
  },
  {
  src: '/VocabMaster/icon-512.png',
  sizes: '512x512',
  type: 'image/png',
  purpose: 'any'
  }
]
      }
    })
  ]
})
