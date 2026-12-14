"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
} from "lucide-react";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { useTheme } from "@/fe/components/providers/theme-provider";
import { useAuth } from "@/fe/components/providers/auth-provider";
import { getCachedValue } from "@/fe/lib/page-cache";
import { MOCK_STORIES, PLANETS, StoryPreview } from "@/shared/mock-data";
import { normalizeTelexQuery } from "@/shared/search-normalizer";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t } = useLocale();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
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

            <div
              className="hidden items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 font-mono text-[11px] font-bold text-cyan-700 dark:text-cyan-300 xl:flex"
              title="Light-Streak"
            >
              <Flame className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
              <span>{user ? `${user.streakCount}d` : "5d"}</span>
            </div>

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
