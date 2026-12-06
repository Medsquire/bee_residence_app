import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  envPrefix: ['VITE_', 'web_apis', 'rest_apis'],
  server: {
    host: true,
    port: 3000,
    open: false
  }
});
