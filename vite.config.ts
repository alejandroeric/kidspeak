/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Identifica cada publicación: la app compara la suya con version.json para avisar que hay una nueva.
const VERSION = process.env.GITHUB_SHA ?? `local-${Date.now()}`

/** Escribe version.json junto a la app al construirla. */
function archivoDeVersion(): Plugin {
  return {
    name: 'archivo-de-version',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION }) })
    },
  }
}

export default defineConfig({
  // En GitHub Pages la app vive en /<repo>/; la CI pasa BASE. En local queda en "/".
  base: process.env.BASE ?? '/',
  plugins: [react(), tailwindcss(), archivoDeVersion()],
  define: { __VERSION__: JSON.stringify(VERSION) },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
