import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev mode: /api calls automatically go to your Express server (server.js on port 3000)
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } }
});
