import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Separa las librerías en archivos propios: el navegador las guarda en caché
        // y el código de la app se descarga más rápido.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          ui: ['reactstrap', 'lucide-react'],
          graficas: ['recharts'],
        },
      },
    },
  },
});
