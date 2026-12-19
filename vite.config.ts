import { defineConfig } from 'vitest/config'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    // One ~540 kB chunk (175 kB gzipped, mostly React and Motion), cached by the service worker.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      // Radix, Motion and Lucide mark modules "use client" for React Server Components. This is a
      // client-only app, so the directive is meaningless here; hide that one warning, keep the rest.
      onwarn(warning, warn) {
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return
        warn(warning)
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
})
