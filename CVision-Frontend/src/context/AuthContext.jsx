/* eslint-disable react-refresh/only-export-components */
/**
 * Authentication state for the whole app.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import { requestGoogleAccessToken } from "../lib/google";

const AuthContext = createContext(null);
const TOKEN_KEY = "token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(() => !!localStorage.getItem(TOKEN_KEY));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const startSession = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.access_token);
    setToken(data.access_token);
    setUser(data.user);
  }, []);

  // On load, check the saved token. Only a real "not authorized" answer logs you out;
  // if the server is briefly unreachable, keep the session and let pages retry.
  useEffect(() => {
    const saved = localStorage.getItem(TOKEN_KEY);
    if (!saved) return;
    let cancelled = false;
    api("/api/auth/me", { token: saved, timeout: 8000 })
      .then((me) => !cancelled && setUser(me))
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) clearSession();
        else setUser({ id: null, email: "", full_name: "", offline: true });
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const wrap = async (fn) => {
    try {
      startSession(await fn());
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  // Passwordless: step 1 emails a code (throws ApiError on failure), step 2 trades it for a session.
  const requestCode = (email, purpose, fullName) =>
    api("/api/auth/request-code", { method: "POST", body: { email, purpose, full_name: fullName || null } });

  const verifyCode = async (email, code) => {
    startSession(await api("/api/auth/verify-code", { method: "POST", body: { email, code } }));
  };

  const loginWithGoogle = () =>
    wrap(async () => {
      const accessToken = await requestGoogleAccessToken();
      return api("/api/auth/google", { method: "POST", body: { access_token: accessToken } });
    });

  // Throws ApiError on failure: the account still exists. On success, call logout().
  const deleteAccount = () => api("/api/auth/me", { method: "DELETE", token, timeout: 30000 });

  const value = {
    user,
    token,
    requestCode,
    verifyCode,
    loginWithGoogle,
    logout: clearSession,
    deleteAccount,
    loading,
    isAuthenticated: !!user && !!token,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
