import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { notificationService, type NotificationItem } from '../services/notification.service';
import { useAuth } from './AuthContext';

interface NotificationContextValue {
  unreadCount: number;
  recentNotifications: NotificationItem[];
  refreshNotifications: () => Promise<void>;
  markOneRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState<NotificationItem[]>([]);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      setRecentNotifications([]);
      return;
    }
    try {
      const res = await notificationService.list({ page: 1, limit: 6 });
      setUnreadCount(res.unreadCount);
      setRecentNotifications(res.notifications);
    } catch {
      // Avoid interrupting navigation on transient poll errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshNotifications();
    if (!isAuthenticated) return;
    const interval = setInterval(refreshNotifications, 60000);
    return () => clearInterval(interval);
  }, [isAuthenticated, refreshNotifications]);

  const markOneRead = useCallback(
    async (id: string) => {
      await notificationService.markRead(id);
      await refreshNotifications();
    },
    [refreshNotifications]
  );

  const markAllRead = useCallback(async () => {
    await notificationService.markAllRead();
    await refreshNotifications();
  }, [refreshNotifications]);

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        recentNotifications,
        refreshNotifications,
        markOneRead,
        markAllRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return ctx;
}
