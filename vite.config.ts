import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // three.js is ~1 MB minified; it is already split out and lazy-loaded
  build: { chunkSizeWarningLimit: 1200 },
})
