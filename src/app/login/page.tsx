"use client";

import Link from "next/link";
import { useLocale } from "@/components/providers/locale-provider";
import { Orbit, ShieldCheck, KeyRound, Smartphone } from "lucide-react";

export default function LoginPage() {
  const { t } = useLocale();

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* Left Cosmic Showcase */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-starcard/60 p-12 lg:flex">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-nebula to-starlight text-white">
            <Orbit className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold text-white">{t.brand}</span>
        </Link>

        <div className="max-w-md space-y-6">
          <h1 className="font-display text-4xl font-bold leading-tight text-white">
            {t.auth.title}
          </h1>
          <p className="text-sm leading-relaxed text-zinc-300">{t.auth.subtitle}</p>
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <ShieldCheck className="h-4 w-4 text-aurora" />
              <span>TOTP 2FA (Google Authenticator) + 8 Backup Codes</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <Smartphone className="h-4 w-4 text-starlight" />
              <span>Active Device Tracking & Instant Remote Logout (Redis)</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <KeyRound className="h-4 w-4 text-nebula-glow" />
              <span>90-Day Password Rotation Policy & History Check</span>
            </div>
          </div>
        </div>

        <p className="font-mono text-xs text-zinc-500">
          SERVERLESS POLYGLOT ARCHITECTURE • NEON + REDIS + R2 + GEMINI
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="star-card w-full max-w-md p-8">
          <h2 className="font-display text-2xl font-bold text-white">{t.auth.signIn}</h2>
          <p className="mt-1 text-xs text-zinc-400">{t.auth.securityNote}</p>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
            >
              {t.auth.google}
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
            >
              {t.auth.facebook}
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
            >
              {t.auth.github}
            </button>
          </div>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10" />
            <span className="font-mono text-[11px] text-zinc-500">{t.auth.orEmail}</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <form className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                {t.auth.email}
              </label>
              <input
                type="email"
                placeholder="astronaut@genznews.app"
                className="w-full rounded-xl border border-white/10 bg-void/80 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-nebula focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                {t.auth.password}
              </label>
              <input
                type="password"
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-white/10 bg-void/80 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-nebula focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-nebula py-2.5 text-sm font-semibold text-white transition hover:bg-nebula/90"
            >
              {t.auth.signIn}
            </button>
          </form>

          {/* 1-Click Demo Access for Recruiters */}
          <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
            <Link
              href="/onboarding"
              className="block w-full rounded-xl border border-starlight/30 bg-starlight/10 py-2 text-center text-xs font-medium text-starlight transition hover:bg-starlight/20"
            >
              {t.auth.demoNewUser}
            </Link>
            <Link
              href="/"
              className="block w-full rounded-xl border border-white/10 bg-white/5 py-2 text-center text-xs font-medium text-zinc-300 transition hover:bg-white/10"
            >
              {t.auth.demoAdmin}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
