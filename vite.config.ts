import { readdirSync, statSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Lists the files of the public folder for the loading screen (src/systems/preload.ts), so it can fetch
 * all of them and show true progress. Fonts are left out: the style sheet brings those.
 */
function publicFiles(): Plugin {
  const folders = ['earth', 'images', 'models', 'captions', 'audio', 'museum']
  const id = '\0virtual:files'
  return {
    name: 'publicFiles',
    resolveId: (source) => (source === 'virtual:files' ? id : undefined),
    load(asked) {
      if (asked !== id) return
      const root = new URL('./public/', import.meta.url)
      const list = folders.flatMap((f) => readdirSync(new URL(f, root)).filter((n) => !n.startsWith('.')).map((n) => [`/${f}/${n}`, statSync(new URL(`${f}/${n}`, root)).size]))
      return `export default ${JSON.stringify(list)}`
    },
  }
}

// Build output names use underscores and hex hashes only,
// so no file the owner handles contains a dash (Hard rule 1).
export default defineConfig({
  plugins: [react(), publicFiles()],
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
