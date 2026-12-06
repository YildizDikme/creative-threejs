import { defineConfig } from 'vite';

export default defineConfig({
  // göreli yollar: dist/ her statik sunucuda (GitHub Pages alt klasörü dahil) çalışır
  base: './',
  server: { host: '127.0.0.1', port: 5196, strictPort: true },
  preview: { host: '127.0.0.1', port: 5196 },
  build: { target: 'es2020', chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
});
