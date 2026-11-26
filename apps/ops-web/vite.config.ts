import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the console talks to ops-api through this proxy, so the
// refresh cookie stays same-origin. In production ops-api serves dist/.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3200,
    strictPort: true,
    proxy: { '/api': { target: process.env.OPS_API_URL || 'http://localhost:4200', changeOrigin: false } },
  },
  build: { outDir: 'dist', sourcemap: true },
});
