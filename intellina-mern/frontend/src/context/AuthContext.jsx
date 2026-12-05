import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api';
import { tokenStore } from '../api/client';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get())); // restore session after refresh

  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi.me().then((r) => setUser(r.user)).catch(() => tokenStore.clear()).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const accept = useCallback((r) => { tokenStore.set(r.token); setUser(r.user); }, []);
  const value = useMemo(() => ({
    user, loading, setUser,
    login: async (body) => accept(await authApi.login(body)),
    register: async (body) => accept(await authApi.register(body)),
    acceptToken: (token) => tokenStore.set(token),
    logout: async () => {
      try { await authApi.logout(); } catch { /* token may already be invalid – still clear locally */ }
      tokenStore.clear();
      setUser(null);
    },
  }), [user, loading, accept]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
