"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  User,
  ShieldCheck,
  Smartphone,
  Bell,
  LogOut,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Laptop,
  Lock,
  Sparkles,
  Check,
  CheckCheck,
  RefreshCw,
  ExternalLink,
  Trash2,
  BarChart3,
  BookOpen,
  Bookmark,
  Flame,
  Clock,
} from "lucide-react";
import { Navbar } from "@/fe/components/layout/navbar";
import { StarfieldCanvas } from "@/fe/components/cosmic/starfield-canvas";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { useAuth } from "@/fe/components/providers/auth-provider";
import {
  fetchWithPageCache,
  getCachedValue,
  invalidateCache,
  setCachedValue,
} from "@/fe/lib/page-cache";
import { PLANETS } from "@/shared/mock-data";
import type { PeakHourSlot, UserReadingHabitsDTO } from "@/be/services/analytics";

type TabId = "profile" | "topics" | "security" | "devices" | "notifications";

interface DeviceSession {
  id: string;
  deviceName: string;
  location: string | null;
  ipAddress: string | null;
  lastUsedAt: string;
  isCurrent: boolean;
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationPayload {
  items: NotificationItem[];
  unreadCount: number;
}

export default function SettingsPage() {
  const { locale, setLocale } = useLocale();
  const {
    user,
    planetSlugs,
    twoFaEnabled,
    passwordExpired90d,
    loading,
    refreshAuth,
  } = useAuth();

  const [tab, setTab] = useState<TabId>("profile");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [preferredTone, setPreferredTone] = useState<"TLDR" | "ELI5" | "DEEP">("TLDR");
  const [savingTopics, setSavingTopics] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // 2FA Setup state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [otpInput, setOtpInput] = useState("");

  // Password Change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [logoutOthersOnPw, setLogoutOthersOnPw] = useState(true);

  // Sessions state
  const [devices, setDevices] = useState<DeviceSession[]>(() =>
    user ? getCachedValue<DeviceSession[]>(`sessions:${user.id}`) ?? [] : []
  );

  // Notifications state
  const [notifData, setNotifData] = useState<NotificationPayload>(() =>
    user
      ? getCachedValue<NotificationPayload>(`notifications:${user.id}`) ?? {
          items: [],
          unreadCount: 0,
        }
      : { items: [], unreadCount: 0 }
  );
  const [notifFilter, setNotifFilter] = useState<"all" | "unread">("all");
  const [refreshingNotifs, setRefreshingNotifs] = useState(false);

  // Personal Reading Habits state
  const [profileStats, setProfileStats] = useState<UserReadingHabitsDTO | null>(() =>
    user ? getCachedValue<UserReadingHabitsDTO>(`profile-stats:${user.id}`) ?? null : null
  );
  const [refreshingProfileStats, setRefreshingProfileStats] = useState(false);

  useEffect(() => {
    const paramTab = new URLSearchParams(window.location.search).get("tab") as TabId | null;
    if (
      paramTab &&
      ["profile", "topics", "security", "devices", "notifications"].includes(paramTab)
    ) {
      setTab(paramTab);
    }
    const onTabEvent = (e: Event) => {
      const nextTab = (e as CustomEvent<TabId>).detail;
      if (nextTab) setTab(nextTab);
    };
    window.addEventListener("gnu:settings-tab", onTabEvent);
    return () => window.removeEventListener("gnu:settings-tab", onTabEvent);
  }, []);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setUsername(user.username);
      setBio(user.bio || "");
      setPreferredTone(user.preferredTone || "TLDR");
    }
    setSelectedTopics(planetSlugs || []);
  }, [user, planetSlugs]);

  const loadDevices = async (force = false) => {
    if (!user) return;
    const cacheKey = `sessions:${user.id}`;
    const cached = !force ? getCachedValue<DeviceSession[]>(cacheKey) : undefined;
    if (cached) {
      setDevices(cached);
      return;
    }
    const rows = await fetchWithPageCache<DeviceSession[]>(
      cacheKey,
      async () => {
        const res = await fetch("/api/auth/sessions").then((r) => r.json());
        return res?.success && Array.isArray(res.data) ? res.data : undefined;
      },
      { force }
    );
    if (rows) setDevices(rows);
  };

  const loadNotifications = async (force = false) => {
    if (!user) return;
    const cacheKey = `notifications:${user.id}`;
    const cached = !force ? getCachedValue<NotificationPayload>(cacheKey) : undefined;
    if (cached) {
      setNotifData(cached);
      return;
    }
    if (force) setRefreshingNotifs(true);
    try {
      const data = await fetchWithPageCache<NotificationPayload>(
        cacheKey,
        async () => {
          const res = await fetch("/api/notifications").then((r) => r.json());
          return res?.success && res.data ? res.data : undefined;
        },
        { force }
      );
      if (data) {
        setNotifData(data);
        setCachedValue(`notifications:ts:${user.id}`, Date.now());
        window.dispatchEvent(new Event("gnu:notifications-updated"));
      }
    } finally {
      if (force) setRefreshingNotifs(false);
    }
  };

  useEffect(() => {
    if (user && tab === "devices") {
      loadDevices(false).catch(() => {});
    }
    if (user && tab === "notifications") {
      loadNotifications(false).catch(() => {});
    }
    if (user && tab === "profile") {
      loadProfileStats(false).catch(() => {});
    }
  }, [user, tab]);

  const loadProfileStats = async (force = false) => {
    if (!user) return;
    const cacheKey = `profile-stats:${user.id}`;
    const cached = !force ? getCachedValue<UserReadingHabitsDTO>(cacheKey) : undefined;
    if (cached) {
      setProfileStats(cached);
      return;
    }
    if (force) setRefreshingProfileStats(true);
    try {
      const data = await fetchWithPageCache<UserReadingHabitsDTO>(
        cacheKey,
        async () => {
          const res = await fetch("/api/me/stats").then((r) => r.json());
          return res?.success && res.data ? res.data : undefined;
        },
        { force }
      );
      if (data) setProfileStats(data);
    } finally {
      if (force) setRefreshingProfileStats(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    const syncNotifs = () => {
      const cached = getCachedValue<NotificationPayload>(`notifications:${user.id}`);
      if (cached) setNotifData(cached);
    };
    window.addEventListener("gnu:notifications-updated", syncNotifs);
    return () => window.removeEventListener("gnu:notifications-updated", syncNotifs);
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch("/api/me/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, username, bio, preferredLocale: locale }),
    }).then((r) => r.json());
    if (res?.success) {
      await refreshAuth();
      setStatusMsg({ ok: true, text: locale === "VI" ? "Đã lưu hồ sơ!" : "Profile saved!" });
    } else {
      setStatusMsg({ ok: false, text: res?.error || "Failed to save" });
    }
  };

  const start2faSetup = async () => {
    setStatusMsg(null);
    const res = await fetch("/api/auth/2fa/setup", { method: "POST" }).then((r) => r.json());
    if (res?.success) {
      setQrDataUrl(res.data.qrDataUrl);
      setBackupCodes(res.data.backupCodes || []);
    } else {
      setStatusMsg({ ok: false, text: res?.error || "Failed to setup 2FA" });
    }
  };

  const confirm2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch("/api/auth/2fa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: otpInput.trim() }),
    }).then((r) => r.json());
    if (res?.success) {
      setQrDataUrl(null);
      setOtpInput("");
      await refreshAuth();
      loadNotifications(true).catch(() => {});
      setStatusMsg({ ok: true, text: locale === "VI" ? "Đã bật 2FA!" : "2FA enabled!" });
    } else {
      setStatusMsg({ ok: false, text: res?.error || "Invalid OTP" });
    }
  };

  const disable2fa = async () => {
    setStatusMsg(null);
    const res = await fetch("/api/auth/2fa/disable", { method: "POST" }).then((r) => r.json());
    if (res?.success) {
      setQrDataUrl(null);
      setBackupCodes([]);
      await refreshAuth();
      loadNotifications(true).catch(() => {});
      setStatusMsg({ ok: true, text: locale === "VI" ? "Đã tắt 2FA." : "2FA disabled." });
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch("/api/auth/password", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword,
        newPassword,
        logoutOthers: logoutOthersOnPw,
      }),
    }).then((r) => r.json());
    if (res?.success) {
      setCurrentPassword("");
      setNewPassword("");
      if (logoutOthersOnPw && user) {
        invalidateCache(`sessions:${user.id}`);
      }
      await refreshAuth();
      loadNotifications(true).catch(() => {});
      setStatusMsg({
        ok: true,
        text: locale === "VI" ? "Đã đổi mật khẩu thành công!" : "Password updated!",
      });
    } else {
      setStatusMsg({ ok: false, text: res?.error || "Failed to update password" });
    }
  };

  const revokeDevice = async (id: string) => {
    const res = await fetch(`/api/auth/sessions?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).then((r) => r.json());
    if (res?.success) await loadDevices(true);
  };

  const logoutOtherDevices = async () => {
    const res = await fetch("/api/auth/sessions?others=true", {
      method: "DELETE",
    }).then((r) => r.json());
    if (res?.success) await loadDevices(true);
  };

  const markNotifRead = (id: string) => {
    if (!user) return;
    const next: NotificationPayload = {
      items: notifData.items.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      unreadCount: Math.max(0, notifData.unreadCount - 1),
    };
    setNotifData(next);
    setCachedValue(`notifications:${user.id}`, next);
    window.dispatchEvent(new Event("gnu:notifications-updated"));
    fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  };

  const markAllNotifsRead = () => {
    if (!user || notifData.unreadCount === 0) return;
    const next: NotificationPayload = {
      items: notifData.items.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    };
    setNotifData(next);
    setCachedValue(`notifications:${user.id}`, next);
    window.dispatchEvent(new Event("gnu:notifications-updated"));
    fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
  };

  const deleteNotif = (id: string) => {
    if (!user) return;
    const target = notifData.items.find((n) => n.id === id);
    const next: NotificationPayload = {
      items: notifData.items.filter((n) => n.id !== id),
      unreadCount:
        target && !target.isRead ? Math.max(0, notifData.unreadCount - 1) : notifData.unreadCount,
    };
    setNotifData(next);
    setCachedValue(`notifications:${user.id}`, next);
    window.dispatchEvent(new Event("gnu:notifications-updated"));
    fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  const clearReadNotifs = () => {
    if (!user) return;
    const next: NotificationPayload = {
      items: notifData.items.filter((n) => !n.isRead),
      unreadCount: notifData.unreadCount,
    };
    setNotifData(next);
    setCachedValue(`notifications:${user.id}`, next);
    window.dispatchEvent(new Event("gnu:notifications-updated"));
    fetch("/api/notifications?mode=read", {
      method: "DELETE",
    }).catch(() => {});
  };

  const toggleTopic = (slug: string) => {
    setSelectedTopics((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const saveTopics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTopics.length === 0) return;
    setSavingTopics(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/me/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planetSlugs: selectedTopics,
          preferredTone,
        }),
      }).then((r) => r.json());

      if (res?.success) {
        setCachedValue("home:tone", preferredTone);
        invalidateCache("home:selectedPlanet");
        invalidateCache("home:manualFilter");
        await refreshAuth();
        setStatusMsg({
          ok: true,
          text:
            locale === "VI"
              ? "Đã lưu chủ đề quan tâm & phong cách đọc tin!"
              : "Topics & AI reading tone saved!",
        });
      } else {
        setStatusMsg({
          ok: false,
          text: res?.error || (locale === "VI" ? "Không thể lưu chủ đề." : "Failed to save topics."),
        });
      }
    } finally {
      setSavingTopics(false);
    }
  };

  const tabs = [
    { id: "profile" as TabId, icon: User, label: locale === "VI" ? "Hồ sơ" : "Profile" },
    {
      id: "topics" as TabId,
      icon: Sparkles,
      label: locale === "VI" ? "Chủ đề quan tâm" : "Topics",
    },
    { id: "security" as TabId, icon: ShieldCheck, label: locale === "VI" ? "Bảo mật & 2FA" : "Security & 2FA" },
    { id: "devices" as TabId, icon: Smartphone, label: locale === "VI" ? "Thiết bị" : "Devices" },
    { id: "notifications" as TabId, icon: Bell, label: locale === "VI" ? "Thông báo" : "Notifications" },
  ];

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="font-display text-3xl font-bold text-slate-950 dark:text-white">
            {locale === "VI" ? "Cài đặt tài khoản" : "Account Settings"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {locale === "VI"
              ? "Quản lý thông tin cá nhân, bảo mật 2FA, phiên đăng nhập và thông báo hoạt động."
              : "Manage profile details, 2FA security, active sessions, and activity notifications."}
          </p>
        </div>

        {!loading && !user ? (
          <div className="observatory-panel rounded-[28px] p-10 text-center">
            <Lock className="mx-auto mb-3 h-8 w-8 text-cyan-500" />
            <h2 className="font-display text-xl font-bold">
              {locale === "VI" ? "Vui lòng đăng nhập để quản lý tài khoản" : "Sign in to manage settings"}
            </h2>
            <Link
              href="/login"
              className="mt-5 inline-flex h-11 items-center rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 px-6 text-sm font-bold text-slate-950"
            >
              {locale === "VI" ? "Đi tới trang Đăng nhập" : "Go to Sign in"}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Tab Sidebar */}
            <aside className="observatory-panel h-fit rounded-[24px] p-3 lg:col-span-3">
              <nav className="space-y-1">
                {tabs.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setStatusMsg(null);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-950 text-white dark:bg-cyan-400 dark:text-slate-950"
                          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Right Content Panel */}
            <section className="observatory-panel rounded-[28px] p-6 sm:p-8 lg:col-span-9">
              {statusMsg && (
                <div
                  className={`mb-5 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                    statusMsg.ok
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                      : "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{statusMsg.text}</span>
                </div>
              )}

              {/* TAB 1: PROFILE */}
              {tab === "profile" && (
                <div className="space-y-6">
                  {/* Personal Reading Habits Card */}
                  <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-cyan-500/[0.07] via-slate-50/90 to-indigo-500/[0.08] p-5 dark:via-slate-950/60">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BarChart3 className="h-5 w-5 text-cyan-500" aria-hidden="true" />
                        <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {locale === "VI" ? "Thống kê thói quen cá nhân" : "Personal Reading Habits"}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2">
                        {profileStats && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {(() => {
                                const slotMap: Record<PeakHourSlot, { vi: string; en: string }> = {
                                  MORNING: { vi: "Đọc tin buổi sáng", en: "Morning Briefer" },
                                  MIDDAY: { vi: "Cập nhật giữa ngày", en: "Midday Scanner" },
                                  EVENING: { vi: "Đọc sâu buổi tối", en: "Evening Reader" },
                                  NIGHT: { vi: "Cú đêm vũ trụ", en: "Cosmic Night Owl" },
                                  NEW: { vi: "Tân binh khám phá", en: "New Explorer" },
                                };
                                const label =
                                  locale === "VI"
                                    ? slotMap[profileStats.peakHourSlot].vi
                                    : slotMap[profileStats.peakHourSlot].en;
                                return profileStats.peakHourVn !== null
                                  ? `${label} · ${String(profileStats.peakHourVn).padStart(2, "0")}:00`
                                  : label;
                              })()}
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={refreshingProfileStats}
                          onClick={() => loadProfileStats(true)}
                          aria-label={locale === "VI" ? "Làm mới thống kê" : "Refresh stats"}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-600 hover:border-cyan-400 hover:text-cyan-500 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${refreshingProfileStats ? "animate-spin" : ""}`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* 4 KPI Mini-Cards */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{locale === "VI" ? "Chuỗi đọc" : "Streak"}</span>
                          <Flame className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                        </div>
                        <p className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-white">
                          {profileStats?.streakCount ?? user?.streakCount ?? 0}{" "}
                          <span className="text-xs font-medium text-slate-500">
                            {locale === "VI" ? "ngày" : "days"}
                          </span>
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-cyan-600 dark:text-cyan-400">
                          {profileStats?.readToday
                            ? locale === "VI"
                              ? "Đã đọc hôm nay"
                              : "Read today"
                            : locale === "VI"
                            ? `${profileStats?.activeDays7d ?? 0}/7 ngày tuần này`
                            : `${profileStats?.activeDays7d ?? 0}/7 active days`}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{locale === "VI" ? "Bài đã đọc" : "Articles Read"}</span>
                          <BookOpen className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                        </div>
                        <p className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-white">
                          {profileStats?.totalReads ?? 0}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                          +{profileStats?.reads7d ?? 0}{" "}
                          {locale === "VI" ? "trong 7 ngày" : "in 7 days"}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{locale === "VI" ? "Đã lưu" : "Saved"}</span>
                          <Bookmark className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                        </div>
                        <p className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-white">
                          {profileStats?.totalBookmarks ?? 0}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                          {profileStats?.totalShares ?? 0}{" "}
                          {locale === "VI" ? "lượt chia sẻ" : "shares"}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{locale === "VI" ? "Hỏi đáp AI" : "AI Chats"}</span>
                          <Sparkles className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                        </div>
                        <p className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-white">
                          {profileStats?.totalAiChats ?? 0}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                          {locale === "VI" ? "Gu: " : "Tone: "}
                          {(profileStats?.preferredTone ?? preferredTone) === "TLDR"
                            ? locale === "VI"
                              ? "Tóm tắt"
                              : "TL;DR"
                            : (profileStats?.preferredTone ?? preferredTone) === "ELI5"
                            ? locale === "VI"
                              ? "Dễ hiểu"
                              : "Simple"
                            : locale === "VI"
                            ? "Phân tích sâu"
                            : "Deep Dive"}
                        </p>
                      </div>
                    </div>

                    {/* 2-Column Insight Sub-Grid: 7-Day Rhythm + Top Topics */}
                    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                      {/* 7-Day Reading Rhythm */}
                      <div className="rounded-xl border border-slate-200/80 bg-white/80 p-4 dark:border-slate-800 dark:bg-slate-900/70">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {locale === "VI" ? "Nhịp độ 7 ngày qua" : "7-Day Reading Rhythm"}
                          </p>
                          <span className="font-mono text-[10px] text-slate-500">
                            {profileStats?.activeDays7d ?? 0}/7{" "}
                            {locale === "VI" ? "ngày tích cực" : "active"}
                          </span>
                        </div>

                        <div className="grid grid-cols-7 gap-1.5">
                          {(profileStats?.weeklyActivity ?? []).map((dayItem, idx) => {
                            const maxSignals = Math.max(
                              1,
                              ...(profileStats?.weeklyActivity ?? []).map((d) => d.totalSignals)
                            );
                            const barHeightPct =
                              dayItem.totalSignals > 0
                                ? Math.max(20, Math.round((dayItem.totalSignals / maxSignals) * 100))
                                : 10;
                            const shortDay =
                              idx === 6
                                ? locale === "VI"
                                  ? "Nay"
                                  : "Today"
                                : dayItem.day.split(" ")[0];
                            return (
                              <div
                                key={dayItem.date}
                                title={`${dayItem.day}: ${dayItem.reads} đọc, ${dayItem.bookmarks} lưu, ${dayItem.aiChats} AI`}
                                className="flex flex-col items-center gap-1"
                              >
                                <span className="font-mono text-[10px] text-slate-500">
                                  {dayItem.totalSignals > 0 ? dayItem.totalSignals : ""}
                                </span>
                                <div className="flex h-16 w-full items-end justify-center rounded-lg bg-slate-100/80 p-1 dark:bg-slate-950/70">
                                  <div
                                    className={`w-full rounded-md transition-all ${
                                      dayItem.active
                                        ? "bg-gradient-to-t from-cyan-500 to-indigo-500"
                                        : "bg-slate-200 dark:bg-slate-800"
                                    }`}
                                    style={{ height: `${barHeightPct}%` }}
                                  />
                                </div>
                                <span className="font-mono text-[10px] font-semibold text-slate-500">
                                  {shortDay}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {profileStats && (
                          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200/80 pt-2.5 font-mono text-[10px] text-slate-500 dark:border-slate-800">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                              {locale === "VI" ? "Sáng" : "AM"}: {profileStats.slotCounts.morning}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                              {locale === "VI" ? "Trưa" : "Mid"}: {profileStats.slotCounts.midday}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                              {locale === "VI" ? "Tối" : "Eve"}: {profileStats.slotCounts.evening}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                              {locale === "VI" ? "Đêm" : "Night"}: {profileStats.slotCounts.night}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Top Topic Affinity */}
                      <div className="rounded-xl border border-slate-200/80 bg-white/80 p-4 dark:border-slate-800 dark:bg-slate-900/70">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {locale === "VI" ? "Chủ đề quan tâm nhất" : "Top Topic Affinity"}
                          </p>
                          <button
                            type="button"
                            onClick={() => setTab("topics")}
                            className="font-mono text-[10px] font-semibold text-cyan-600 hover:underline dark:text-cyan-400 cursor-pointer"
                          >
                            {locale === "VI" ? "Tùy chỉnh" : "Customize"}
                          </button>
                        </div>

                        <div className="space-y-2.5">
                          {(profileStats?.topTopics ?? []).map((topic) => (
                            <div key={topic.slug} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: topic.colorHex }}
                                  />
                                  <span>{locale === "VI" ? topic.nameVi : topic.nameEn}</span>
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  {topic.readCount} {locale === "VI" ? "đọc" : "reads"} ·{" "}
                                  {topic.bookmarkCount} {locale === "VI" ? "lưu" : "saved"} ·{" "}
                                  {topic.weight.toFixed(2)}x
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all"
                                  style={{ width: `${topic.affinityPct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                          {(!profileStats || profileStats.topTopics.length === 0) && (
                            <p className="py-4 text-center text-xs text-slate-500">
                              {locale === "VI"
                                ? "Đọc thêm vài bài viết để hệ thống phân tích gu tin tức của bạn."
                                : "Read a few stories to unlock your topic affinity breakdown."}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Personal Profile Edit Form */}
                  <form onSubmit={saveProfile} className="space-y-5 border-t border-slate-200 pt-5 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold">
                      {locale === "VI" ? "Thông tin cá nhân" : "Personal Profile"}
                    </h2>
                    {user && (
                      <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs font-bold text-cyan-600 dark:text-cyan-300">
                        ID: {user.publicId}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">
                        {locale === "VI" ? "Tên hiển thị" : "Display Name"}
                      </label>
                      <input
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="h-11 w-full rounded-full border border-slate-300 bg-white px-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium">Username</label>
                      <input
                        value={username}
                        onChange={(e) =>
                          setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                        }
                        className="h-11 w-full rounded-full border border-slate-300 bg-white px-4 font-mono text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">Bio</label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      {locale === "VI" ? "Ngôn ngữ hiển thị" : "Display Language"}
                    </label>
                    <div className="inline-flex rounded-full border border-slate-300 p-1 dark:border-slate-700">
                      {(["VI", "EN"] as const).map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setLocale(l)}
                          className={`rounded-full px-4 py-1.5 font-mono text-xs font-bold cursor-pointer ${
                            locale === l
                              ? "bg-cyan-500 text-slate-950"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {l === "VI" ? "Tiếng Việt (VI)" : "English (EN)"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="h-11 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 px-6 text-sm font-bold text-slate-950 hover:brightness-110 cursor-pointer"
                  >
                    {locale === "VI" ? "Lưu thay đổi" : "Save changes"}
                  </button>
                  </form>
                </div>
              )}

              {/* TAB: CUSTOMIZE TOPICS & READING TONE */}
              {tab === "topics" && (
                <form onSubmit={saveTopics} className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold">
                        {locale === "VI" ? "Tùy chỉnh chủ đề quan tâm" : "Customize Preferred Topics"}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {locale === "VI"
                          ? "Các bài viết thuộc những chủ đề bạn chọn sẽ ưu tiên xuất hiện trong mục Dành cho bạn."
                          : "Stories matching your selected topics will be prioritized in your For You feed."}
                      </p>
                    </div>
                    <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs font-bold text-cyan-600 dark:text-cyan-300">
                      {selectedTopics.length} / {PLANETS.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {PLANETS.map((planet) => {
                      const active = selectedTopics.includes(planet.slug);
                      return (
                        <button
                          key={planet.slug}
                          type="button"
                          onClick={() => toggleTopic(planet.slug)}
                          aria-pressed={active}
                          className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                            active
                              ? "border-cyan-400 bg-cyan-500/15 shadow-sm"
                              : "border-slate-200 bg-white/70 hover:border-cyan-400 dark:border-slate-800 dark:bg-slate-950/70"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full"
                              style={{ backgroundColor: planet.colorHex }}
                            />
                            <div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                {locale === "VI" ? planet.nameVi : planet.nameEn}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">/{planet.slug}</p>
                            </div>
                          </div>
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                              active
                                ? "border-cyan-500 bg-cyan-500 text-slate-950"
                                : "border-slate-300 dark:border-slate-700"
                            }`}
                          >
                            {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      {locale === "VI" ? "Phong cách đọc tin AI mặc định" : "Default AI Reading Tone"}
                    </label>
                    <div className="inline-flex flex-wrap gap-2">
                      {(
                        [
                          { id: "TLDR", label: locale === "VI" ? "Tóm tắt" : "TL;DR" },
                          { id: "ELI5", label: locale === "VI" ? "Dễ hiểu" : "Simple" },
                          { id: "DEEP", label: locale === "VI" ? "Phân tích sâu" : "Deep Dive" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPreferredTone(opt.id)}
                          className={`rounded-full px-4 py-1.5 font-mono text-xs font-bold transition-colors cursor-pointer ${
                            preferredTone === opt.id
                              ? "bg-cyan-500 text-slate-950"
                              : "border border-slate-300 text-slate-600 hover:border-cyan-400 dark:border-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={selectedTopics.length === 0 || savingTopics}
                    className="h-11 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 px-6 text-sm font-bold text-slate-950 hover:brightness-110 disabled:opacity-40 cursor-pointer"
                  >
                    {savingTopics
                      ? locale === "VI"
                        ? "Đang lưu..."
                        : "Saving..."
                      : locale === "VI"
                      ? "Lưu tùy chỉnh chủ đề"
                      : "Save Topics"}
                  </button>
                </form>
              )}

              {/* TAB 2: SECURITY & 2FA & 90D PASSWORD */}
              {tab === "security" && (
                <div className="space-y-6">
                  <h2 className="font-display text-xl font-bold">
                    {locale === "VI" ? "Bảo mật & Xác thực 2 lớp (2FA)" : "Security & 2FA"}
                  </h2>

                  {passwordExpired90d && (
                    <div className="flex items-start gap-3 rounded-2xl border border-violet-500/40 bg-violet-500/10 p-4">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-violet-500" />
                      <div className="text-sm">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {locale === "VI"
                            ? "Mật khẩu của bạn đã quá hạn 90 ngày"
                            : "Your password has exceeded 90 days"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {locale === "VI"
                            ? "Vui lòng cập nhật mật khẩu mới bên dưới để đảm bảo an toàn tài khoản."
                            : "Please update your password below to keep your account secure."}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* 2FA Toggle Box */}
                  <div className="rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <KeyRound className="mt-0.5 h-5 w-5 text-cyan-500" />
                        <div>
                          <p className="font-semibold">
                            {locale === "VI"
                              ? "Xác thực 2 yếu tố (TOTP)"
                              : "Two-Factor Authentication (TOTP)"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {twoFaEnabled
                              ? locale === "VI"
                                ? "Đang bật — Bảo vệ tài khoản bằng Google Authenticator."
                                : "Enabled — Protected with Google Authenticator."
                              : locale === "VI"
                              ? "Dùng Google Authenticator hoặc Authy kèm 8 mã dự phòng."
                              : "Use Google Authenticator or Authy with 8 backup codes."}
                          </p>
                        </div>
                      </div>
                      {twoFaEnabled ? (
                        <button
                          type="button"
                          onClick={disable2fa}
                          className="h-10 rounded-full border border-violet-500/40 bg-violet-500/10 px-5 text-xs font-bold text-violet-500 cursor-pointer"
                        >
                          {locale === "VI" ? "Tắt 2FA" : "Disable 2FA"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={start2faSetup}
                          className="h-10 rounded-full bg-cyan-500 px-5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                        >
                          {locale === "VI" ? "Thiết lập 2FA" : "Setup 2FA"}
                        </button>
                      )}
                    </div>

                    {qrDataUrl && !twoFaEnabled && (
                      <div className="mt-5 grid grid-cols-1 gap-5 border-t border-slate-200 pt-5 dark:border-slate-800 sm:grid-cols-2">
                        <div className="flex flex-col items-center rounded-2xl bg-white p-4">
                          <img src={qrDataUrl} alt="2FA QR Code" className="h-44 w-44" />
                        </div>
                        <div className="space-y-3">
                          <p className="text-xs font-semibold">
                            {locale === "VI"
                              ? "8 mã dự phòng (lưu lại ở nơi an toàn):"
                              : "8 Backup Recovery Codes:"}
                          </p>
                          <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
                            {backupCodes.map((c) => (
                              <span
                                key={c}
                                className="rounded-lg border border-slate-300 px-2 py-1 text-center dark:border-slate-700"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                          <form onSubmit={confirm2fa} className="flex gap-2 pt-2">
                            <input
                              value={otpInput}
                              onChange={(e) => setOtpInput(e.target.value)}
                              placeholder="Nhập 6 số OTP"
                              className="h-10 flex-1 rounded-full border border-slate-300 bg-white px-4 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                            <button
                              type="submit"
                              className="h-10 rounded-full bg-cyan-500 px-4 text-xs font-bold text-slate-950 cursor-pointer"
                            >
                              {locale === "VI" ? "Kích hoạt" : "Verify"}
                            </button>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Change Password Form */}
                  <form
                    onSubmit={changePassword}
                    className="space-y-4 border-t border-slate-200 pt-5 dark:border-slate-800"
                  >
                    <h3 className="font-display text-base font-bold">
                      {locale === "VI" ? "Đổi mật khẩu" : "Change Password"}
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {user?.hasPassword && (
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder={locale === "VI" ? "Mật khẩu hiện tại" : "Current password"}
                          className="h-11 rounded-full border border-slate-300 bg-white px-4 text-sm dark:border-slate-700 dark:bg-slate-950"
                        />
                      )}
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={locale === "VI" ? "Mật khẩu mới (>= 8 ký tự)" : "New password (>= 8 chars)"}
                        className="h-11 rounded-full border border-slate-300 bg-white px-4 text-sm dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={logoutOthersOnPw}
                        onChange={(e) => setLogoutOthersOnPw(e.target.checked)}
                      />
                      <span>
                        {locale === "VI"
                          ? "Đăng xuất khỏi tất cả thiết bị khác sau khi đổi mật khẩu"
                          : "Sign out all other devices after updating password"}
                      </span>
                    </label>
                    <button
                      type="submit"
                      className="h-10 rounded-full bg-slate-950 px-5 text-xs font-bold text-white dark:bg-white dark:text-slate-950 cursor-pointer"
                    >
                      {locale === "VI" ? "Cập nhật mật khẩu" : "Update password"}
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 3: ACTIVE DEVICES & REMOTE LOGOUT */}
              {tab === "devices" && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-bold">
                        {locale === "VI" ? "Thiết bị đang đăng nhập" : "Active Sessions"}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {locale === "VI"
                          ? "Thu hồi phiên tức thì qua Redis khi phát hiện thiết bị lạ."
                          : "Revoke sessions immediately via Redis if you spot unrecognized devices."}
                      </p>
                    </div>
                    {devices.length > 1 && (
                      <button
                        type="button"
                        onClick={logoutOtherDevices}
                        className="flex h-10 items-center gap-1.5 rounded-full border border-violet-500/40 bg-violet-500/10 px-4 text-xs font-bold text-violet-500 hover:bg-violet-500/20 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>
                          {locale === "VI" ? "Đăng xuất tất cả thiết bị khác" : "Log out other devices"}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {devices.map((d) => (
                      <div
                        key={d.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-500">
                            {d.deviceName.includes("iOS") || d.deviceName.includes("Android") ? (
                              <Smartphone className="h-5 w-5" />
                            ) : (
                              <Laptop className="h-5 w-5" />
                            )}
                          </div>
                          <div>
                            <p className="flex items-center gap-2 text-sm font-semibold">
                              <span>{d.deviceName}</span>
                              {d.isCurrent && (
                                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-500">
                                  CURRENT
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              {d.location || "Vietnam"} · IP {d.ipAddress || "127.0.0.1"}
                            </p>
                          </div>
                        </div>
                        {!d.isCurrent && (
                          <button
                            type="button"
                            onClick={() => revokeDevice(d.id)}
                            className="rounded-full border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-violet-500 hover:text-violet-500 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            {locale === "VI" ? "Đăng xuất" : "Revoke"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: IN-APP ACTIVITY NOTIFICATIONS */}
              {tab === "notifications" && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-bold">
                        {locale === "VI" ? "Thông báo hoạt động" : "Activity Notifications"}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {locale === "VI"
                          ? "Lời mời kết bạn, bài viết được bạn bè tag và cập nhật tài khoản."
                          : "Friend requests, tagged stories, and account updates."}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={refreshingNotifs}
                        onClick={() => loadNotifications(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${refreshingNotifs ? "animate-spin" : ""}`} />
                        <span>{locale === "VI" ? "Làm mới" : "Refresh"}</span>
                      </button>
                      {notifData.items.some((n) => n.isRead) && (
                        <button
                          type="button"
                          onClick={clearReadNotifs}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3.5 text-xs font-semibold text-slate-600 hover:border-violet-400 hover:text-violet-400 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{locale === "VI" ? "Xóa đã đọc" : "Clear read"}</span>
                        </button>
                      )}
                      {notifData.unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotifsRead}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-cyan-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>{locale === "VI" ? "Đọc tất cả" : "Mark all read"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {(
                      [
                        { id: "all", label: locale === "VI" ? "Tất cả" : "All" },
                        {
                          id: "unread",
                          label:
                            locale === "VI"
                              ? `Chưa đọc (${notifData.unreadCount})`
                              : `Unread (${notifData.unreadCount})`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setNotifFilter(f.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          notifFilter === f.id
                            ? "bg-cyan-500 text-slate-950"
                            : "border border-slate-300 text-slate-600 hover:border-cyan-400 dark:border-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    {(notifFilter === "unread"
                      ? notifData.items.filter((n) => !n.isRead)
                      : notifData.items
                    ).map((item) => (
                      <div
                        key={item.id}
                        className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 transition-colors ${
                          item.isRead
                            ? "border-slate-200 dark:border-slate-800"
                            : "border-cyan-400/50 bg-cyan-500/10"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {!item.isRead && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                            )}
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {item.title}
                            </p>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            {item.body}
                          </p>
                          <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                            {new Date(item.createdAt).toLocaleString(locale === "VI" ? "vi-VN" : "en-US")}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {!item.isRead && (
                            <button
                              type="button"
                              onClick={() => markNotifRead(item.id)}
                              className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              {locale === "VI" ? "Đã đọc" : "Mark read"}
                            </button>
                          )}
                          {item.actionUrl && (
                            <Link
                              href={item.actionUrl}
                              onClick={() => {
                                if (!item.isRead) markNotifRead(item.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-600 hover:bg-cyan-500/25 dark:text-cyan-300"
                            >
                              <span>{locale === "VI" ? "Mở" : "Open"}</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteNotif(item.id)}
                            aria-label={locale === "VI" ? "Xóa thông báo" : "Delete notification"}
                            className="rounded-full p-1.5 text-slate-400 hover:bg-violet-500/10 hover:text-violet-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {(notifFilter === "unread"
                      ? notifData.items.filter((n) => !n.isRead)
                      : notifData.items
                    ).length === 0 && (
                      <p className="rounded-2xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500 dark:border-slate-700">
                        {locale === "VI"
                          ? "Không có thông báo nào."
                          : "No notifications to display."}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
