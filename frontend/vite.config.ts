import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'node:path'

// SINGLE=1 gera um único index.html (usado para a pré-visualização publicada)
export default defineConfig({
  plugins: [react(), ...(process.env.SINGLE ? [viteSingleFile()] : [])],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  // Em desenvolvimento, /api é repassado ao back local (evita CORS).
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  build: process.env.SINGLE ? { outDir: 'dist-single' } : {},
})
