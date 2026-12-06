import { defineConfig } from 'vite';

export default defineConfig({
  // göreli yollar: dist/ her statik sunucuda (GitHub Pages dahil) alt klasörden çalışır
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5195,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5195,
  },
  build: {
    // eski iOS Safari sürümleri için
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
});
