import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Konfigurasi Vite + Tailwind CSS v4 + PWA dasar untuk SHEEV
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo-sheev.jpg'],
      manifest: {
        name: 'SHEEV — Your Data, Your Format.',
        short_name: 'SHEEV',
        description: 'Platform pengelola spreadsheet, penyimpan tautan, pengimpor file, dan pengonversi format dokumen.',
        theme_color: '#15370D',
        background_color: '#FFF2B4',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/logo-sheev.jpg',
            sizes: '512x512',
            type: 'image/jpeg',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // Hanya cache app shell statis, jangan cache endpoint API/Firestore pribadi
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 3000,
  },
});
