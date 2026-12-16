"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AuthUserDTO } from "@/be/services/auth";
import { clearUserScopedCache, invalidateCache } from "@/fe/lib/page-cache";

interface EngagementUpdatePayload {
  streakCount?: number;
  readToday?: boolean;
  updatedPlanet?: { slug: string; weight: number } | null;
}

interface AuthContextValue {
  user: AuthUserDTO | null;
  twoFaEnabled: boolean;
  passwordAgeDays: number | null;
  passwordExpired90d: boolean;
  planetSlugs: string[];
  planetWeights: Record<string, number>;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  applyEngagementUpdate: (payload?: EngagementUpdatePayload) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [passwordAgeDays, setPasswordAgeDays] = useState<number | null>(null);
  const [passwordExpired90d, setPasswordExpired90d] = useState(false);
  const [planetSlugs, setPlanetSlugs] = useState<string[]>([]);
  const [planetWeights, setPlanetWeights] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const previousUserIdRef = useRef<string | null>(null);
  const authInFlightRef = useRef<Promise<void> | null>(null);

  const refreshAuth = useCallback(async () => {
    if (authInFlightRef.current) {
      return authInFlightRef.current;
    }

    const request = (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json());
        if (res?.success && res.data) {
          const nextUser: AuthUserDTO | null = res.data.user || null;
          const nextUserId = nextUser?.id ?? null;
          if (previousUserIdRef.current && previousUserIdRef.current !== nextUserId) {
            clearUserScopedCache(previousUserIdRef.current);
          }
          previousUserIdRef.current = nextUserId;

          setUser(nextUser);
          setTwoFaEnabled(Boolean(res.data.twoFaEnabled));
          setPasswordAgeDays(res.data.passwordAgeDays ?? null);
          setPasswordExpired90d(Boolean(res.data.passwordExpired90d));
          setPlanetSlugs(Array.isArray(res.data.planetSlugs) ? res.data.planetSlugs : []);
          setPlanetWeights(
            res.data.planetWeights && typeof res.data.planetWeights === "object"
              ? res.data.planetWeights
              : {}
          );
        }
      } catch {
        // Keep current state on network errors
      } finally {
        authInFlightRef.current = null;
        setLoading(false);
      }
    })();

    authInFlightRef.current = request;
    return request;
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const applyEngagementUpdate = useCallback((payload?: EngagementUpdatePayload) => {
    if (!payload) return;
    if (typeof payload.streakCount === "number") {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              streakCount: payload.streakCount!,
              readToday: payload.readToday ?? prev.readToday,
            }
          : prev
      );
    }
    if (payload.updatedPlanet?.slug && typeof payload.updatedPlanet.weight === "number") {
      const { slug, weight } = payload.updatedPlanet;
      setPlanetWeights((prev) => ({ ...prev, [slug]: weight }));
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    clearUserScopedCache(previousUserIdRef.current ?? undefined);
    invalidateCache("home:");
    previousUserIdRef.current = null;
    setUser(null);
    setTwoFaEnabled(false);
    setPasswordAgeDays(null);
    setPasswordExpired90d(false);
    setPlanetSlugs([]);
    setPlanetWeights({});
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        twoFaEnabled,
        passwordAgeDays,
        passwordExpired90d,
        planetSlugs,
        planetWeights,
        loading,
        refreshAuth,
        applyEngagementUpdate,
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
