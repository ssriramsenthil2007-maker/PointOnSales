import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { UserPublic } from '../types.ts';

interface RegisterPayload {
  fullName: string;
  mobile: string;
  email?: string;
  city: string;
  password: string;
}

interface AuthContextValue {
  user: UserPublic | null;
  authReady: boolean;
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  login: (identifier: string, password: string) => Promise<UserPublic>;
  register: (payload: RegisterPayload) => Promise<UserPublic>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function parseApiJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) {
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      res.status === 404
        ? 'Backend API not found (404). Make sure the server /api routes are deployed.'
        : `Server returned an unexpected response (${res.status}).`
    );
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const tokenRef = useRef<string | null>(null);

  const apiFetch = useCallback(async (input: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (tokenRef.current && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${tokenRef.current}`);
    }
    if (init.body && !headers.has('Content-Type') && typeof init.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, {
      ...init,
      headers,
      credentials: 'include',
    });
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data: { user?: UserPublic | null }) => {
        if (active) {
          setUser(data.user ?? null);
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setAuthReady(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ identifier, password }),
    });
    const data = await parseApiJson<{ user?: UserPublic; token?: string; error?: string }>(res);
    if (!res.ok || !data.user) {
      throw new Error(data.error || 'Unable to sign in.');
    }
    tokenRef.current = data.token || null;
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const data = await parseApiJson<{ user?: UserPublic; token?: string; error?: string }>(res);
    if (!res.ok || !data.user) {
      throw new Error(data.error || 'Unable to create account.');
    }
    tokenRef.current = data.token || null;
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    tokenRef.current = null;
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      authReady,
      apiFetch,
      login,
      register,
      logout,
    }),
    [user, authReady, apiFetch, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
