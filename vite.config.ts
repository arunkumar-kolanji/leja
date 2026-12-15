import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Frontend-only app: `npm run dev` serves it on http://localhost:3000. No backend or API proxy.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  cacheDir: path.join(os.tmpdir(), 'vite-leja'),
  server: { port: 3000 },
  preview: { port: 3000 },
  build: { outDir: 'dist', sourcemap: false },
});
