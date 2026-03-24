import { useEffect, useState } from "react";
import api, { setAuthToken } from "../api/apiClient";
import { AuthContext } from "./AuthContextBase";

const STORAGE_KEY = "maths_daily_auth";

const getInitialAuth = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { token: null, user: null };
  } catch {
    return { token: null, user: null };
  }
};

export const AuthProvider = ({ children }) => {
  const [{ token, user }, setAuthState] = useState(getInitialAuth);

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const saveAuth = (next) => {
    setAuthState(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setAuthToken(next.token);
  };

  const signup = async (payload) => {
    const { data } = await api.post("/auth/signup", payload);
    saveAuth(data.data);
  };

  const login = async (payload) => {
    const { data } = await api.post("/auth/login", payload);
    saveAuth(data.data);
  };

  const logout = () => {
    setAuthState({ token: null, user: null });
    localStorage.removeItem(STORAGE_KEY);
    setAuthToken(null);
  };

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token),
    signup,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
