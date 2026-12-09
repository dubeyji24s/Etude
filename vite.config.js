import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build` emits ONE self-contained dist/index.html (JS + CSS inlined).
// `npm run build:site` (no VITE_ARTIFACT) emits normal files for the Étude website (scripts as files: the site's security rules allow no inline code).
export default defineConfig({
  plugins: [react(), tailwindcss(), ...(process.env.VITE_ARTIFACT ? [viteSingleFile()] : [])],
  build: { chunkSizeWarningLimit: 4000 },
})
