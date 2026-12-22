import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API runs on :5000; the proxy avoids CORS entirely.
// In production set VITE_API_URL (e.g. https://your-api.onrender.com/api) at build time.
export default defineConfig(({ mode }) => {
  const { VITE_API_URL: apiUrl } = loadEnv(mode, process.cwd(), 'VITE_');

  if (mode === 'production') {
    let parsedApiUrl;
    try {
      parsedApiUrl = new URL(apiUrl);
    } catch {
      throw new Error('Set VITE_API_URL to the deployed HTTPS API origin before building for production.');
    }

    const hostname = parsedApiUrl.hostname.toLowerCase().replace(/\.$/, '');
    if (
      parsedApiUrl.protocol !== 'https:' ||
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname === '::1' ||
      hostname === '[::1]' ||
      /^127(?:\.\d{1,3}){3}$/.test(hostname)
    ) {
      throw new Error('VITE_API_URL must use HTTPS and cannot point to a loopback host in production.');
    }
  }

  return {
    plugins: [react()],
    server: { port: 5173, proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: true } } },
  };
});
