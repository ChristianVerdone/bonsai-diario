import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pacchetto from './package.json' with { type: 'json' };

// Percorso su GitHub Pages. Cambiarlo dopo l'installazione fa perdere i dati sul telefono.
const BASE = '/bonsai-diario/';

export default defineConfig({
  base: BASE,
  define: { __VERSIONE__: JSON.stringify(pacchetto.version) },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        id: BASE,
        name: 'Bonsai Diario',
        short_name: 'Bonsai',
        description: 'Diario, foto e lavori stagionali per i tuoi bonsai.',
        lang: 'it',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f4ee',
        theme_color: '#2f5d3a',
        icons: [
          { src: 'icone/icona-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone/icona-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icone/icona-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,webmanifest}'] },
    }),
  ],
});
