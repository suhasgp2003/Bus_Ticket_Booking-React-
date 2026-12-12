import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Vitest (npm test): browser-like DOM, plus jest-dom matchers from the setup file.
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
})
