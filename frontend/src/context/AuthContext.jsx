import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, clearTokens, getAccessToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      // Remove any legacy shared localStorage tokens left over from older versions.
      localStorage.removeItem('pta_access_token');
      localStorage.removeItem('pta_refresh_token');
      if (!getAccessToken()) {
        if (active) setLoading(false);
        return;
      }
      try {
        const me = await api.getMe();
        if (active) setUser(me);
      } catch {
        clearTokens();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = async (username, password) => {
    await api.login(username, password);
    const me = await api.getMe();
    setUser(me);
    return me;
  };

  const register = async (payload) => {
    const data = await api.register(payload);
    setUser(data.user);
    return data.user;
  };

  const refreshUser = async () => {
    const me = await api.getMe();
    setUser(me);
    return me;
  };

  const logout = () => {
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: Boolean(user?.is_staff),
        login,
        register,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
