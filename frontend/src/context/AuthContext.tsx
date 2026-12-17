import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  clearStoredSession,
  getStoredAdmin,
  getStoredToken,
  registerUnauthorizedHandler,
  setStoredSession,
} from '../services/api';
import { authService, type AdminUser, type LoginPayload } from '../services/auth.service';
import { useToast } from './ToastContext';

interface AuthContextValue {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  updateSession: (token: string, admin: AdminUser) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(() => getStoredAdmin<AdminUser>());
  const [isInitializing, setIsInitializing] = useState<boolean>(() => Boolean(getStoredToken()));
  const toast = useToast();

  const handleForceLogout = useCallback(() => {
    clearStoredSession();
    setAdmin(null);
    toast.error('Session expired', 'Please sign in again to continue.');
  }, [toast]);

  useEffect(() => {
    registerUnauthorizedHandler(handleForceLogout);
  }, [handleForceLogout]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsInitializing(false);
      return;
    }

    let cancelled = false;
    authService
      .getMe()
      .then((profile) => {
        if (!cancelled) {
          setAdmin(profile);
          setStoredSession(token, profile);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredSession();
          setAdmin(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsInitializing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await authService.login(payload);
    setStoredSession(result.token, result.admin);
    setAdmin(result.admin);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await authService.logout();
      }
    } catch {
      // Ignore network/token errors during logout cleanup
    } finally {
      clearStoredSession();
      setAdmin(null);
    }
  }, []);

  const updateSession = useCallback((token: string, updatedAdmin: AdminUser) => {
    setStoredSession(token, updatedAdmin);
    setAdmin(updatedAdmin);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated: Boolean(admin && getStoredToken()),
        isInitializing,
        login,
        logout,
        updateSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
