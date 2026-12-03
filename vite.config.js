import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  server: {
    port: 5713,
    proxy: {
      '/api': 'http://127.0.0.1:8009',
    },
  },
  plugins: [react()],
  build: {
    outDir: 'build',
  },
});
