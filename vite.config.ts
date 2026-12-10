import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      includeAssets: ['emberfit-icon.svg', 'emberfit-180.png', 'emberfit-192.png', 'emberfit-512.png', 'emberfit-maskable.png'],
      manifest: {
        name: "emberfit",
        short_name: "emberfit",
        description: "Offline-first fitness, workouts, Ghost Lift, hydration, pantry & voice logging PWA.",
        theme_color: "#06070B",
        background_color: "#06070B",
        display: "standalone",
        orientation: "portrait",
        id: "/",
        start_url: "/?app",
        scope: "/",
        icons: [
          { src: "/emberfit-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/emberfit-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/emberfit-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          {
            src: "/emberfit-icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any"
          }
        ]
      }
    })
  ]
})
