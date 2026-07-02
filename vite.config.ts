/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' so the built site works from any path (GitHub Pages, WIX iframe embed)
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/engine/**/*.test.ts', 'src/app/**/*.test.ts'],
  },
})
