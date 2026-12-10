import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { licences } from './scripts/lib/licences.ts';
import { LICENCES_FILE, RUNTIME_CACHE } from './src/config/offline.ts';
import { surface } from './src/ui/tokens.ts';

const PAPER = surface.paper;
const LICENCES = licences();

export default defineConfig({
  // GitHub Pages serves the app under /<repository>/; the deploy workflow sets BASE_PATH
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'Stezhka',
        short_name: 'Stezhka',
        description: 'A pocket naturalist’s notebook for Warsaw and central Poland.',
        lang: 'en',
        display: 'standalone',
        background_color: PAPER,
        theme_color: PAPER,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // The shell is precached. Models are cached by src/clients/models.ts after a
        // checksum check, so the service worker leaves /models/ alone.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}', LICENCES_FILE],
        globIgnores: ['models/**'],
        navigateFallbackDenylist: [/\/models\//],
        runtimeCaching: [
          {
            // ONNX Runtime's WebAssembly: tens of MB, cached on first use rather than on install
            urlPattern: ({ url }) => url.pathname.endsWith('.wasm'),
            handler: 'CacheFirst',
            options: { cacheName: RUNTIME_CACHE },
          },
        ],
      },
    }),
    LICENCES.app,
  ],
  build: {
    rolldownOptions: {
      input: { main: 'index.html', spikes: 'spikes/index.html' },
    },
  },
  worker: { format: 'es', plugins: () => [LICENCES.worker] },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
});
