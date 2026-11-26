import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the console talks to admin-api through this proxy, so the
// refresh cookie stays same-origin. In production admin-api serves dist/.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3100,
    strictPort: true,
    proxy: { '/api': { target: process.env.ADMIN_API_URL || 'http://localhost:4100', changeOrigin: false } },
  },
  build: { outDir: 'dist', sourcemap: true },
});
