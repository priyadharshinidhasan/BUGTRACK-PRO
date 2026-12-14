import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server proxies /api to the Express backend so the auth cookie is first-party (same origin).
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { output: { manualChunks: { vendor: ['react', 'react-dom', 'react-router-dom', 'axios'], charts: ['recharts'], dnd: ['@dnd-kit/core'] } } } },
  server: { port: 5173, proxy: { '/api': { target: process.env.VITE_API_TARGET || 'http://localhost:5000', changeOrigin: false } } },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js', css: false },
});
