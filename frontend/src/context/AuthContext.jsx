import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setUnauthorizedHandler, TOKEN_KEY, USER_ROLE_KEY } from '../api/client.js';
import { authApi } from '../api/services.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_ROLE_KEY);
    setUser(null);
  }, []);

  const persistSession = useCallback((token, loggedInUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_ROLE_KEY, loggedInUser.role);
    setUser(loggedInUser);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((previousRole) => {
      setUser(null);
      const target = previousRole === 'admin' ? '/admin/login' : '/login';
      if (window.location.pathname !== target) {
        window.location.replace(target);
      }
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }

    authApi
      .me()
      .then((currentUser) => {
        localStorage.setItem(USER_ROLE_KEY, currentUser.role);
        setUser(currentUser);
      })
      .catch(() => {
        clearSession();
      })
      .finally(() => {
        setLoading(false);
      });
  }, [clearSession]);

  const registerStudent = useCallback(
    async (payload) => {
      const { token, user: newUser } = await authApi.register(payload);
      persistSession(token, newUser);
      return newUser;
    },
    [persistSession]
  );

  const loginStudent = useCallback(
    async ({ email, password }) => {
      const { token, user: loggedInUser } = await authApi.login({ email, password });
      persistSession(token, loggedInUser);
      return loggedInUser;
    },
    [persistSession]
  );

  const loginAdmin = useCallback(
    async ({ username, password }) => {
      const { token, user: loggedInUser } = await authApi.login({ username, password });
      persistSession(token, loggedInUser);
      return loggedInUser;
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        registerStudent,
        loginStudent,
        loginAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
