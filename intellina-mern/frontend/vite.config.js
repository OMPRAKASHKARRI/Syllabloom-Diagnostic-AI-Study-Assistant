import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API runs on :5000; the proxy avoids CORS entirely.
// In production set VITE_API_URL (e.g. https://your-api.onrender.com/api) at build time.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: true } } },
});
