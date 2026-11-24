/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Tests check hours and days, so they must run in a known timezone on every computer (CI is in UTC).
// Test processes inherit this; it doesn't affect the app itself.
process.env.TZ = 'Europe/Warsaw'

export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy: in `pnpm dev` the browser asks Vite for /api/..., Vite passes it to the backend.
    // Same address for frontend and API -> no CORS setup. On the server Caddy does the same.
    proxy: { '/api': 'http://localhost:8000' },
  },
  test: {
    environment: 'jsdom', // a fake browser in Node, so tests can render components
  },
})
