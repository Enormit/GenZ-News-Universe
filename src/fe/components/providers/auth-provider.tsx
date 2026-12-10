"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { AuthUserDTO } from "@/be/services/auth";

interface AuthContextValue {
  user: AuthUserDTO | null;
  twoFaEnabled: boolean;
  passwordAgeDays: number | null;
  passwordExpired90d: boolean;
  planetSlugs: string[];
  loading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [passwordAgeDays, setPasswordAgeDays] = useState<number | null>(null);
  const [passwordExpired90d, setPasswordExpired90d] = useState(false);
  const [planetSlugs, setPlanetSlugs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json());
      if (res?.success && res.data) {
        setUser(res.data.user || null);
        setTwoFaEnabled(Boolean(res.data.twoFaEnabled));
        setPasswordAgeDays(res.data.passwordAgeDays ?? null);
        setPasswordExpired90d(Boolean(res.data.passwordExpired90d));
        setPlanetSlugs(Array.isArray(res.data.planetSlugs) ? res.data.planetSlugs : []);
      }
    } catch {
      // Keep current state on network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setTwoFaEnabled(false);
    setPasswordAgeDays(null);
    setPasswordExpired90d(false);
    setPlanetSlugs([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        twoFaEnabled,
        passwordAgeDays,
        passwordExpired90d,
        planetSlugs,
        loading,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
