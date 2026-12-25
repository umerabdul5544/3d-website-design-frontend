import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 600, rollupOptions: { input: { main: 'index.html', notFound: '404.html' }, output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } } },
});
