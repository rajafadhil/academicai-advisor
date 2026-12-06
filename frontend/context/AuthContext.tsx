"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { AuthUser } from "@/types/academic";
import {
  apiFetch,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
  clearStoredAuth,
} from "@/lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  aiMode: string;
  aiModel: string;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [aiMode, setAiMode] = useState<string>("checking");
  const [aiModel, setAiModel] = useState<string>("");

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) return;
    try {
      const res = await apiFetch<{ success: boolean; user: AuthUser }>("/api/auth/me");
      if (res.user) {
        setUser(res.user);
        setStoredAuth(activeToken, res.user);
      }
    } catch {
      // Token invalid/expired handled in apiFetch
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function init() {
      // Check backend health / AI mode
      apiFetch<{ aiMode?: string; aiModel?: string }>("/api/health")
        .then((res) => {
          if (isMounted && res?.aiMode) {
            setAiMode(res.aiMode);
          }
          if (isMounted && res?.aiModel) {
            setAiModel(res.aiModel);
          }
        })
        .catch(() => {
          if (isMounted) setAiMode("offline");
        });

      const storedToken = getStoredToken();
      const storedUser = getStoredUser();

      if (storedToken) {
        setToken(storedToken);
        if (storedUser) setUser(storedUser);
        try {
          const res = await apiFetch<{ success: boolean; user: AuthUser }>("/api/auth/me");
          if (isMounted && res.user) {
            setUser(res.user);
            setStoredAuth(storedToken, res.user);
          }
        } catch {
          if (isMounted) {
            clearStoredAuth();
            setToken(null);
            setUser(null);
          }
        }
      }

      if (isMounted) setIsLoading(false);
    }

    init();
    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback((newToken: string, newUser: AuthUser) => {
    setStoredAuth(newToken, newUser);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    router.push("/login");
  }, [router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        aiMode,
        aiModel,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
