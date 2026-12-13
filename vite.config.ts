import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build output names use underscores and hex hashes only,
// so no file the owner handles contains a dash (Hard rule 1).
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        hashCharacters: 'hex',
        entryFileNames: 'assets/[name]_[hash].js',
        chunkFileNames: 'assets/[name]_[hash].js',
        assetFileNames: 'assets/[name]_[hash][extname]',
      },
    },
  },
})
