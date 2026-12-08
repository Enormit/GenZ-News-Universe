"use client";

import Link from "next/link";
import { useLocale } from "@/components/providers/locale-provider";
import { Orbit, Search, Flame, Users, Shield, Globe } from "lucide-react";

export function Navbar({
  searchQuery,
  onSearchChange,
}: {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}) {
  const { locale, setLocale, t } = useLocale();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-void/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-nebula to-starlight text-white shadow-[0_0_20px_rgba(139,92,246,0.45)]">
            <Orbit className="h-5 w-5" />
          </div>
          <div className="hidden sm:block">
            <p className="font-display text-sm font-bold tracking-tight text-white">
              {t.brand}
            </p>
            <p className="font-mono text-[10px] text-starlight">ORBIT LIVE • SERVERLESS</p>
          </div>
        </Link>

        {onSearchChange && (
          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery ?? ""}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-9 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-nebula/60 focus:outline-none"
            />
          </div>
        )}

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/onboarding"
            className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white lg:flex"
          >
            <Flame className="h-3.5 w-3.5 text-supernova" />
            Onboarding
          </Link>
          <Link
            href="/login"
            className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white md:flex"
          >
            <Users className="h-3.5 w-3.5 text-starlight" />
            {t.nav.friends}
          </Link>
          <button
            type="button"
            onClick={() => setLocale(locale === "VI" ? "EN" : "VI")}
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-xs text-zinc-200 transition hover:border-nebula/50"
            title="Switch Language VI / EN"
          >
            <Globe className="h-3.5 w-3.5 text-nebula-glow" />
            {locale}
          </button>
          <Link
            href="/login"
            className="flex items-center gap-1.5 rounded-xl bg-nebula px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-nebula/90"
          >
            <Shield className="h-3.5 w-3.5" />
            {t.nav.login}
          </Link>
        </nav>
      </div>
    </header>
  );
}
