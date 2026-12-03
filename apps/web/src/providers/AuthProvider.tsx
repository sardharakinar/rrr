'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '@/lib/api/auth.api';
import { ApiClientError } from '@/lib/api/client';
import type { LoginInput, RegisterInput, UserDto } from '@/shared';

export type AuthStatus = 'loading' | 'authenticated' | 'guest' | 'unavailable';

interface AuthContextValue {
  status: AuthStatus;
  user: UserDto | null;
  login: (input: LoginInput) => Promise<UserDto>;
  register: (input: RegisterInput) => Promise<UserDto>;
  logout: () => Promise<void>;
  setUser: (user: UserDto) => void;
  clearSession: () => void;
  signedOutByUser: boolean;
  refresh: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<UserDto | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [refreshKey, setRefreshKey] = useState(0);
  const [signedOutByUser, setSignedOutByUser] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    authApi
      .session(controller.signal)
      .then((current) => {
        setUserState(current);
        setStatus(current ? 'authenticated' : 'guest');
      })
      .catch(() => {
        if (controller.signal.aborted) {
          return;
        }
        setUserState(null);
        setStatus('unavailable');
      });
    return () => controller.abort();
  }, [refreshKey]);

  const setUser = useCallback((next: UserDto) => {
    setUserState(next);
    setStatus('authenticated');
    setSignedOutByUser(false);
  }, []);

  const clearSession = useCallback(() => {
    setUserState(null);
    setStatus('guest');
    setSignedOutByUser(true);
  }, []);

  const login = useCallback(
    async (input: LoginInput) => {
      const current = await authApi.login(input);
      setUser(current);
      return current;
    },
    [setUser],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const current = await authApi.register(input);
      setUser(current);
      return current;
    },
    [setUser],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (error) {
      if (!(error instanceof ApiClientError)) {
        throw error;
      }
    }
    clearSession();
  }, [clearSession]);

  const refresh = useCallback(() => {
    setStatus('loading');
    setRefreshKey((value) => value + 1);
  }, []);

  const value = useMemo(
    () => ({ status, user, login, register, logout, setUser, clearSession, signedOutByUser, refresh }),
    [status, user, login, register, logout, setUser, clearSession, signedOutByUser, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
