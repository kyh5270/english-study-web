import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

const csp = "default-src 'self'; connect-src 'self' https://api.github.com; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'"

export default defineConfig({
  base: '/english-study-web/',
  plugins: [
    react(),
    { name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }] },
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'English Study', short_name: 'English Study', lang: 'ko', display: 'standalone',
        background_color: '#F1F3F9', theme_color: '#3A3FE0',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], maximumFileSizeToCacheInBytes: 4_000_000,
        /** 사진은 처음 볼 때 받아 두고, 다음부터는 인터넷 없이도 보인다. */
        runtimeCaching: [{ urlPattern: /\/assets\/.+\.webp$/, handler: 'CacheFirst', options: { cacheName: 'photos', expiration: { maxEntries: 60 }, cacheableResponse: { statuses: [200] } } }] },
    }),
  ],
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version) },
  build: { target: 'es2023', manifest: true },
  test: { include: ['tests/*.test.ts'], environment: 'node' },
})
