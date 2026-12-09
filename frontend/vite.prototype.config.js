// Compilation de la maquette D seule (mesures Lighthouse) : npx vite build -c vite.prototype.config.js
import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config.js'

export default mergeConfig(base, defineConfig({
  build: { outDir: 'dist-prototype-d', emptyOutDir: true, rollupOptions: { input: 'prototype-d/index.html' } },
}))
