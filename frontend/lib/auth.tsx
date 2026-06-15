'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchMe,
  getStoredUser,
  getToken,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  setUnauthorizedHandler,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from './api';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  login: (input: LoginInput) => Promise<AuthUser>;
  register: (input: RegisterInput) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  // React to 401s on authenticated requests (e.g. token expired mid-session):
  // api.ts has already cleared the token, so just reset local auth state and
  // let AppShell redirect to /login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setStatus('unauthenticated');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // On mount, hydrate from a stored token and validate it against the API.
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setStatus('unauthenticated');
      return;
    }
    // Optimistically show the cached user while we revalidate.
    setUser(getStoredUser());
    let cancelled = false;
    fetchMe()
      .then((me) => {
        if (cancelled) return;
        setUser((prev) => ({ ...prev, ...me }));
        setStatus('authenticated');
      })
      .catch(() => {
        if (cancelled) return;
        apiLogout();
        setUser(null);
        setStatus('unauthenticated');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const me = await apiLogin(input);
    setUser(me);
    setStatus('authenticated');
    return me;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const me = await apiRegister(input);
    setUser(me);
    setStatus('authenticated');
    return me;
  }, []);

  const logout = useCallback(() => {
    apiLogout();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  return (
    <AuthContext.Provider value={{ user, status, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
