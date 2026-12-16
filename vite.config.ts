import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig(({ mode }) => ({
  build:
    mode === 'desktop'
      ? { outDir: 'desktop/web' }
      : mode === 'portable'
        ? { outDir: 'portable', copyPublicDir: false }
        : {},
  base: './',
  plugins: [
    react(),
    tailwind(),
    mode === 'portable'
      ? viteSingleFile()
      : mode !== 'desktop' &&
        VitePWA({
          registerType: 'autoUpdate',
          workbox: {
            maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
            globPatterns: ['**/*.{html,js,css,ttf,svg,txt}'],
          },
          manifest: {
            name: 'Mind Lite 思维导图',
            short_name: 'Mind Lite',
            lang: 'zh-CN',
            theme_color: '#7054ee',
            background_color: '#ffffff',
            icons: [{ src: 'logo.svg', sizes: 'any', type: 'image/svg+xml' }],
          },
        }),
  ],
  server: { port: 3000 },
}))
