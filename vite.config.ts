import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: '[name].js',
        assetFileNames: (assetInfo) => (
          assetInfo.names.some((name) => name.endsWith('.css'))
            ? 'style.css'
            : '[name][extname]'
        ),
      },
    },
  },
});
