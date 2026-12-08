"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Orbit,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  QrCode,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { StarfieldCanvas } from "@/components/cosmic/starfield-canvas";
import { useLocale } from "@/components/providers/locale-provider";

export default function LoginPage() {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) {
      setError(locale === "VI" ? "Email không hợp lệ." : "Invalid email address.");
      return;
    }
    if (password.length < 6) {
      setError(
        locale === "VI" ? "Mật khẩu tối thiểu 6 ký tự." : "Password must be at least 6 characters."
      );
      return;
    }
    setError("");
    router.push("/onboarding");
  };

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 pt-10 sm:px-6 lg:grid-cols-12 lg:items-center lg:pt-14">
        {/* Left Feature Summary */}
        <section className="observatory-panel relative overflow-hidden rounded-[28px] p-8 sm:p-10 lg:col-span-6">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />

          <div className="relative z-10">
            <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-cyan-400 text-slate-950 shadow-lg shadow-amber-500/25">
              <Orbit className="h-6 w-6 stroke-[2.3]" aria-hidden="true" />
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              {t.auth.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
              {t.auth.subtitle}
            </p>

            <div className="mt-8 space-y-3">
              {[
                {
                  icon: Sparkles,
                  title: locale === "VI" ? "Bảng tin cá nhân hóa" : "Personalized feed",
                  desc:
                    locale === "VI"
                      ? "Chọn chủ đề yêu thích và phong cách đọc tin phù hợp."
                      : "Pick your topics and preferred summary style.",
                },
                {
                  icon: Smartphone,
                  title: locale === "VI" ? "Bảo mật 2FA & Quản lý thiết bị" : "2FA & Device control",
                  desc:
                    locale === "VI"
                      ? "Theo dõi phiên đăng nhập, đăng xuất từ xa và nhắc đổi mật khẩu 90 ngày."
                      : "Track sessions, log out remotely, and 90-day password reminders.",
                },
                {
                  icon: QrCode,
                  title: locale === "VI" ? "Kết bạn QR & Tag tin nóng" : "QR friends & story tags",
                  desc:
                    locale === "VI"
                      ? "Tìm bạn qua mã QR hoặc @username để thảo luận riêng tư."
                      : "Connect via QR or @handle and discuss stories privately.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white/60 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Login Form */}
        <section className="observatory-panel rounded-[28px] p-7 sm:p-9 lg:col-span-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                {locale === "VI" ? "Đăng nhập" : "Sign in"}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {locale === "VI"
                  ? "Chưa có tài khoản?"
                  : "Don't have an account?"}{" "}
                <Link
                  href="/register"
                  className="font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
                >
                  {locale === "VI" ? "Đăng ký ngay" : "Sign up"}
                </Link>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {["Google", "Facebook", "GitHub"].map((provider) => (
              <button
                key={provider}
                type="button"
                onClick={() => router.push("/onboarding")}
                className="flex h-11 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-bold text-slate-800 transition-colors hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 cursor-pointer"
              >
                {provider}
              </button>
            ))}
          </div>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="font-mono text-[11px] uppercase text-slate-500">
              {locale === "VI" ? "Hoặc Email" : "Or Email"}
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                {t.auth.email}
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/90 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                {t.auth.password}
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950/90 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:brightness-110 cursor-pointer"
            >
              <span>{t.auth.submit}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {/* Demo Access */}
          <div className="mt-6 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
            <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {locale === "VI" ? "Truy cập nhanh" : "Quick Demo"}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Link
                href="/onboarding"
                className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                <span>{t.auth.demoUser}</span>
              </Link>
              <Link
                href="/admin"
                className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>{t.auth.demoAdmin}</span>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
