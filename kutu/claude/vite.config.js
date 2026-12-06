import { defineConfig } from 'vite';

export default defineConfig({
  // göreli yollar: dist/ klasörü GitHub Pages gibi alt dizinlerde de çalışır
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5190,
    strictPort: true,
  },
  build: {
    target: 'es2020', // eski iOS Safari'ler de açabilsin
    chunkSizeWarningLimit: 900, // three.js tek parça ~670 kB (gzip ~180 kB)
  },
});
