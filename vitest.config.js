import { defineConfig } from 'vitest/config'

// App.jsx is imported whole (it touches window at load), so tests run in a browser-like DOM.
export default defineConfig({
  test: { environment: 'jsdom', include: ['tests/**/*.test.js'], testTimeout: 30000 },
})
