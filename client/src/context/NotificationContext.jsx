import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { notificationService } from '../services/resources';
import { useAuth } from './AuthContext';

const Ctx = createContext({ unreadCount: 0, refresh: () => {} });
export const useNotifications = () => useContext(Ctx);

// Database-backed notifications, refreshed by polling (Socket.IO real-time is a documented future improvement).
export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const refresh = useCallback(async () => {
    try { const d = await notificationService.list({ limit: 1, unread: 'true' }); setUnreadCount(d.unreadCount); } catch { /* ignore transient errors */ }
  }, []);
  useEffect(() => {
    if (!user) { setUnreadCount(0); return undefined; }
    refresh();
    const t = setInterval(refresh, 45000);
    return () => clearInterval(t);
  }, [user, refresh]);
  const value = useMemo(() => ({ unreadCount, refresh, setUnreadCount }), [unreadCount, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
