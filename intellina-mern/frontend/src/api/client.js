import axios from 'axios';

const TOKEN_KEY = 'intellina_token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 120000, // AI endpoints (quiz grading, past-paper analysis) can take a while
});

api.interceptors.request.use((cfg) => {
  const t = tokenStore.get();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && !url.startsWith('/auth/login') && !url.startsWith('/auth/register')) {
      tokenStore.clear();
      window.dispatchEvent(new Event('auth:expired'));
    }
    err.userMessage =
      err.response?.data?.message ||
      (err.code === 'ECONNABORTED' ? 'The request timed out. Please try again.' : err.request && !err.response ? 'Cannot reach the server. Check your connection and try again.' : 'Something went wrong. Please try again.');
    return Promise.reject(err);
  }
);

export const errorMessage = (e) => e?.userMessage || e?.message || 'Something went wrong';
export default api;
