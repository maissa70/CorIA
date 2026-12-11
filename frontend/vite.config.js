import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Le front appelle /api/... sur sa propre origine : Vite relaie vers le backend FastAPI.
// Les cookies de session restent ainsi « same-origin » (SameSite=Lax, pas de CORS en développement).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: process.env.CORIA_API ?? 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  preview: {
    port: 4173,
    // Démonstration publique par tunnel Cloudflare (adresse https://….trycloudflare.com)
    allowedHosts: ['.trycloudflare.com'],
    proxy: { '/api': { target: process.env.CORIA_API ?? 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
})
