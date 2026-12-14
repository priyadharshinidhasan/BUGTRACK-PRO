import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');

  useEffect(() => {
    authService.me().then((d) => setUser(d.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  // Fired by the Axios interceptor when a protected call returns 401 (expired / revoked session).
  useEffect(() => {
    const onExpired = (e) => { setUser(null); setSessionMessage(e.detail || 'Your session has expired. Please sign in again.'); };
    window.addEventListener('bt:unauthorized', onExpired);
    return () => window.removeEventListener('bt:unauthorized', onExpired);
  }, []);

  const login = useCallback(async (body) => { const d = await authService.login(body); setSessionMessage(''); setUser(d.user); return d.user; }, []);
  const register = useCallback(async (body) => { const d = await authService.register(body); setUser(d.user); return d.user; }, []);
  const logout = useCallback(async () => { try { await authService.logout(); } finally { setUser(null); } }, []);
  const refreshUser = useCallback(async () => { const d = await authService.me(); setUser(d.user); return d.user; }, []);

  const value = useMemo(() => ({ user, loading, sessionMessage, login, register, logout, refreshUser, setUser }), [user, loading, sessionMessage, login, register, logout, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
