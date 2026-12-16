"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Orbit,
  Search,
  LogIn,
  LogOut,
  Globe,
  Sun,
  Moon,
  Flame,
  Compass,
  Users,
  Settings,
  LayoutDashboard,
  X,
  ArrowUpRight,
  Bell,
  CheckCheck,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { useTheme } from "@/fe/components/providers/theme-provider";
import { useAuth } from "@/fe/components/providers/auth-provider";
import { fetchWithPageCache, getCachedValue, setCachedValue } from "@/fe/lib/page-cache";
import { MOCK_STORIES, PLANETS, StoryPreview } from "@/shared/mock-data";
import { normalizeTelexQuery } from "@/shared/search-normalizer";

interface NavbarNotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationCachePayload {
  items: NavbarNotificationItem[];
  unreadCount: number;
}

const NOTIF_COOLDOWN_MS = 60_000;

function formatRelativeNotifTime(iso: string, locale: "VI" | "EN"): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return locale === "VI" ? `${diffMin}p trước` : `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return locale === "VI" ? `${diffHours}g trước` : `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return locale === "VI" ? `${diffDays}d trước` : `${diffDays}d ago`;
}

function renderNotifTypeIcon(type: string) {
  if (type === "SECURITY_ALERT" || type === "PASSWORD_90D") {
    return (
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-400">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (type === "STORY_TAG") {
    return (
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-400">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-400">
      <Users className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifState, setNotifState] = useState<NotificationCachePayload>(() =>
    user
      ? getCachedValue<NotificationCachePayload>(`notifications:${user.id}`) ?? {
          items: [],
          unreadCount: 0,
        }
      : { items: [], unreadCount: 0 }
  );
  const notifRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) {
      setNotifState({ items: [], unreadCount: 0 });
      setNotifOpen(false);
      return;
    }

    const cacheKey = `notifications:${user.id}`;
    const tsKey = `notifications:ts:${user.id}`;
    const syncFromCache = () => {
      const cached = getCachedValue<NotificationCachePayload>(cacheKey);
      if (cached) setNotifState(cached);
    };

    const refreshIfStale = (force = false) => {
      const lastTs = getCachedValue<number>(tsKey) ?? 0;
      if (!force && Date.now() - lastTs < NOTIF_COOLDOWN_MS) return;
      setCachedValue(tsKey, Date.now());
      fetchWithPageCache<NotificationCachePayload>(
        cacheKey,
        async () => {
          const res = await fetch("/api/notifications").then((r) => r.json());
          return res?.success && res.data ? res.data : undefined;
        },
        { force: true }
      )
        .then((data) => {
          if (data) setNotifState(data);
        })
        .catch(() => {});
    };

    const cached = getCachedValue<NotificationCachePayload>(cacheKey);
    if (cached) {
      setNotifState(cached);
    } else {
      refreshIfStale(true);
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshIfStale(false);
      }
    };

    window.addEventListener("gnu:notifications-updated", syncFromCache);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("gnu:notifications-updated", syncFromCache);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [user]);

  useEffect(() => {
    if (!notifOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener("mousedown", onMouseDown);
    return () => window.removeEventListener("mousedown", onMouseDown);
  }, [notifOpen]);

  const markAllNotificationsRead = () => {
    if (!user || notifState.unreadCount === 0) return;
    const next: NotificationCachePayload = {
      items: notifState.items.map((item) => ({ ...item, isRead: true })),
      unreadCount: 0,
    };
    setNotifState(next);
    setCachedValue(`notifications:${user.id}`, next);
    window.dispatchEvent(new Event("gnu:notifications-updated"));
    fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
  };

  const deleteNotificationItem = (id: string) => {
    if (!user) return;
    const target = notifState.items.find((n) => n.id === id);
    const nextItems = notifState.items.filter((n) => n.id !== id);
    const next: NotificationCachePayload = {
      items: nextItems,
      unreadCount: target && !target.isRead ? Math.max(0, notifState.unreadCount - 1) : notifState.unreadCount,
    };
    setNotifState(next);
    setCachedValue(`notifications:${user.id}`, next);
    window.dispatchEvent(new Event("gnu:notifications-updated"));
    fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  const clearReadNotifications = () => {
    if (!user) return;
    const nextItems = notifState.items.filter((n) => !n.isRead);
    const next: NotificationCachePayload = {
      items: nextItems,
      unreadCount: notifState.unreadCount,
    };
    setNotifState(next);
    setCachedValue(`notifications:${user.id}`, next);
    window.dispatchEvent(new Event("gnu:notifications-updated"));
    fetch("/api/notifications?mode=read", {
      method: "DELETE",
    }).catch(() => {});
  };

  const openNotificationItem = (item: NavbarNotificationItem) => {
    if (user && !item.isRead) {
      const nextItems = notifState.items.map((n) =>
        n.id === item.id ? { ...n, isRead: true } : n
      );
      const next: NotificationCachePayload = {
        items: nextItems,
        unreadCount: Math.max(0, notifState.unreadCount - 1),
      };
      setNotifState(next);
      setCachedValue(`notifications:${user.id}`, next);
      window.dispatchEvent(new Event("gnu:notifications-updated"));
      fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
    }
    setNotifOpen(false);
    router.push(item.actionUrl || "/settings?tab=notifications");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const searchableStories =
    getCachedValue<StoryPreview[]>("stories:list:auth") ??
    getCachedValue<StoryPreview[]>("stories:list:guest") ??
    MOCK_STORIES;
  const cmdResults = cmdQuery.trim()
    ? searchableStories.filter((s) => {
        const { rawUnaccent, telexNormalized } = normalizeTelexQuery(cmdQuery);
        const hay = `${s.titleUnaccent} ${s.titleEn.toLowerCase()}`;
        return hay.includes(rawUnaccent) || hay.includes(telexNormalized);
      })
    : searchableStories.slice(0, 3);

  const navLinks = [
    { href: "/", label: t.nav.feed, icon: Compass },
    { href: "/friends", label: locale === "VI" ? "Bạn bè" : "Friends", icon: Users },
    { href: "/settings", label: locale === "VI" ? "Cài đặt" : "Settings", icon: Settings },
    ...(user?.role === "ADMIN"
      ? [{ href: "/admin", label: "Admin", icon: LayoutDashboard }]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  return (
    <>
      {/* Floating Orbital Pill Dock */}
      <header className="sticky top-3 z-40 mx-auto max-w-6xl px-3 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-2 rounded-full border border-slate-300/80 bg-white/85 px-2.5 shadow-xl shadow-slate-900/5 backdrop-blur-2xl dark:border-slate-700/60 dark:bg-[#080C18]/85 dark:shadow-black/50 sm:px-4">
          {/* Brand */}
          <Link
            href="/"
            className="flex min-h-[40px] items-center gap-2.5 pl-1 cursor-pointer"
            aria-label="GenZ News Universe Home"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-sky-500 via-cyan-400 to-indigo-500 text-slate-950 shadow-md shadow-cyan-500/30">
              <Orbit className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
            </span>
            <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
              GenZ <span className="text-sky-600 dark:text-cyan-400">Universe</span>
            </span>
          </Link>

          {/* Center Pill Tabs */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950/80 md:flex"
          >
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white shadow-sm dark:bg-cyan-400 dark:text-slate-950"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Orbital Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open Command Search"
              className="flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-slate-100/80 px-3 text-xs text-slate-600 transition-colors hover:border-cyan-500 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
              <span className="hidden lg:inline">Ctrl K</span>
            </button>

            {user && (
              <div
                className={`hidden items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[11px] font-bold sm:flex ${
                  user.readToday
                    ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                    : "border-slate-300 bg-slate-100/80 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
                title={
                  locale === "VI"
                    ? user.readToday
                      ? `Đã giữ chuỗi hôm nay · ${user.streakCount} ngày liên tiếp`
                      : `Đọc 1 bài hôm nay để giữ chuỗi (${user.streakCount} ngày)`
                    : user.readToday
                    ? `Streak active today · ${user.streakCount} day streak`
                    : `Read 1 story today to keep your ${user.streakCount}d streak`
                }
              >
                <Flame
                  className={`h-3.5 w-3.5 ${user.readToday ? "text-cyan-400" : "text-slate-400"}`}
                  aria-hidden="true"
                />
                <span>{user.streakCount}d</span>
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:border-cyan-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLocale(locale === "VI" ? "EN" : "VI")}
              aria-label="Switch VI or EN language"
              className="flex h-9 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 font-mono text-[11px] font-bold text-slate-700 hover:border-cyan-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
              <span>{locale}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-1.5">
                <div ref={notifRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const nextOpen = !notifOpen;
                      setNotifOpen(nextOpen);
                      if (nextOpen && user) {
                        const tsKey = `notifications:ts:${user.id}`;
                        const lastTs = getCachedValue<number>(tsKey) ?? 0;
                        if (Date.now() - lastTs >= NOTIF_COOLDOWN_MS) {
                          setCachedValue(tsKey, Date.now());
                          fetchWithPageCache<NotificationCachePayload>(
                            `notifications:${user.id}`,
                            async () => {
                              const res = await fetch("/api/notifications").then((r) => r.json());
                              return res?.success && res.data ? res.data : undefined;
                            },
                            { force: true }
                          )
                            .then((data) => {
                              if (data) setNotifState(data);
                            })
                            .catch(() => {});
                        }
                      }
                    }}
                    aria-label={locale === "VI" ? "Thông báo" : "Notifications"}
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:border-cyan-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    <Bell className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                    {notifState.unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-cyan-400 px-1 font-mono text-[10px] font-bold text-slate-950">
                        {notifState.unreadCount > 9 ? "9+" : notifState.unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-slate-300 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-slate-700 dark:bg-[#080C18]/95 sm:w-96">
                      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {locale === "VI" ? "Thông báo" : "Notifications"}
                        </span>
                        <div className="flex items-center gap-2.5">
                          {notifState.items.some((n) => n.isRead) && (
                            <button
                              type="button"
                              onClick={clearReadNotifications}
                              className="text-xs font-medium text-slate-500 hover:text-violet-400 cursor-pointer"
                            >
                              {locale === "VI" ? "Xóa đã đọc" : "Clear read"}
                            </button>
                          )}
                          {notifState.unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllNotificationsRead}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400 cursor-pointer"
                            >
                              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{locale === "VI" ? "Đọc tất cả" : "Mark all read"}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="max-h-80 divide-y divide-slate-200/70 overflow-y-auto dark:divide-slate-800/80">
                        {notifState.items.length === 0 ? (
                          <p className="px-4 py-8 text-center text-xs text-slate-500">
                            {locale === "VI" ? "Chưa có thông báo mới." : "No notifications yet."}
                          </p>
                        ) : (
                          notifState.items.slice(0, 8).map((item) => (
                            <div
                              key={item.id}
                              className={`flex items-start gap-2 px-3 py-2.5 transition-colors hover:bg-cyan-500/10 ${
                                !item.isRead ? "bg-cyan-500/5" : ""
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => openNotificationItem(item)}
                                className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                              >
                                {renderNotifTypeIcon(item.type)}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                      {item.title}
                                    </p>
                                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                                      {formatRelativeNotifTime(item.createdAt, locale)}
                                    </span>
                                  </div>
                                  <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-400">
                                    {item.body}
                                  </p>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteNotificationItem(item.id)}
                                aria-label={locale === "VI" ? "Xóa thông báo" : "Delete notification"}
                                className="mt-1 shrink-0 rounded-full p-1 text-slate-400 hover:bg-violet-500/10 hover:text-violet-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="border-t border-slate-200 px-4 py-2.5 text-center dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            window.dispatchEvent(
                              new CustomEvent("gnu:settings-tab", { detail: "notifications" })
                            );
                            router.push("/settings?tab=notifications");
                          }}
                          className="text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400 cursor-pointer"
                        >
                          {locale === "VI" ? "Xem tất cả trong Cài đặt" : "View all in Settings"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/settings"
                  className="flex h-9 items-center gap-2 rounded-full border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white cursor-pointer"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.displayName}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-sky-500 to-cyan-400 font-display text-[11px] font-bold text-slate-950">
                      {user.displayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden max-w-[100px] truncate font-mono sm:inline">
                    @{user.username}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={locale === "VI" ? "Đăng xuất" : "Sign out"}
                  title={locale === "VI" ? "Đăng xuất" : "Sign out"}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-violet-500 hover:text-violet-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex h-9 items-center gap-1.5 rounded-full bg-slate-950 px-4 text-xs font-bold text-white transition-all hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-cyan-300 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.nav.login}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Command Palette Modal */}
      {cmdOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick Search"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-md"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#080C18]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
              <Search className="h-4 w-4 text-cyan-500" aria-hidden="true" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder={t.hero.searchPlaceholder}
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="max-h-[55vh] space-y-3 overflow-y-auto p-3">
              <div className="flex flex-wrap gap-1.5 px-2">
                {PLANETS.map((p) => (
                  <span
                    key={p.slug}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium dark:border-slate-800"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.colorHex }} />
                    {locale === "VI" ? p.nameVi : p.nameEn}
                  </span>
                ))}
              </div>
              {cmdResults.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    router.push(`/?story=${encodeURIComponent(story.id)}`);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-cyan-500/10 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {locale === "VI" ? story.title : story.titleEn}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {story.sourceCount} {t.feed.sources} · {story.heatScore}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2 font-mono text-[11px] text-slate-500 dark:border-slate-800">
              <span>{locale === "VI" ? "Hỗ trợ gõ không dấu" : "Smart search"}</span>
              <span>ESC</span>
            </div>
          </div>
        </div>
      )}
      {/* Mobile Bottom Navigation Dock */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around gap-1 rounded-full border border-slate-300/80 bg-white/90 p-1.5 shadow-xl shadow-slate-900/10 backdrop-blur-2xl dark:border-slate-700/70 dark:bg-[#080C18]/90 dark:shadow-black/60 md:hidden"
      >
        {navLinks.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-semibold transition-all cursor-pointer ${
                active
                  ? "bg-slate-900 text-white shadow-sm dark:bg-cyan-400 dark:text-slate-950"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
