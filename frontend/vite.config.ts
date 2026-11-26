import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // En desarrollo, las llamadas /api van al backend local
    proxy: { '/api': 'http://localhost:3000' },
  },
});
