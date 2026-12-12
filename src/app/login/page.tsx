"use client";

import { useEffect, useState } from "react";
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
  KeyRound,
  Loader2,
} from "lucide-react";
import { Navbar } from "@/fe/components/layout/navbar";
import { StarfieldCanvas } from "@/fe/components/cosmic/starfield-canvas";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { useAuth } from "@/fe/components/providers/auth-provider";

const OAUTH_ERRORS: Record<string, string> = {
  google_not_configured: "Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.",
  oauth_state_invalid: "Phiên OAuth không hợp lệ. Vui lòng thử lại.",
  oauth_token_failed: "Không thể đổi mã xác thực với Google.",
  account_banned: "Tài khoản của bạn đã bị khóa.",
};

export default function LoginPage() {
  const { locale, t } = useLocale();
  const { refreshAuth } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // 2FA Step State
  const [tempToken, setTempToken] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");

  useEffect(() => {
    const errParam = new URLSearchParams(window.location.search).get("error");
    if (errParam) {
      setError(OAUTH_ERRORS[errParam] || "Đăng nhập Google thất bại. Vui lòng thử lại.");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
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
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      }).then((r) => r.json());

      if (!res?.success) {
        setError(res?.error || "Đăng nhập thất bại.");
        return;
      }

      if (res.data?.require2FA) {
        setTempToken(res.data.tempToken);
        return;
      }

      await refreshAuth();
      const user = res.data?.user;
      if (user?.role === "ADMIN") {
        router.push("/admin");
      } else if (!user?.onboardingCompleted) {
        router.push("/onboarding");
      } else {
        router.push("/");
      }
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tempToken || otpCode.trim().length < 6) {
      setError(locale === "VI" ? "Nhập mã 6 số hoặc mã dự phòng 8 ký tự." : "Enter 6-digit OTP or 8-char backup code.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tempToken, code: otpCode.trim() }),
      }).then((r) => r.json());

      if (!res?.success) {
        setError(res?.error || "Mã xác thực 2FA không đúng.");
        return;
      }
      await refreshAuth();
      const user = res.data?.user;
      router.push(user?.onboardingCompleted ? "/" : "/onboarding");
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demo: "user" | "admin") => {
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demo }),
      }).then((r) => r.json());

      if (!res?.success) {
        setError(res?.error || "Đăng nhập demo thất bại.");
        return;
      }
      await refreshAuth();
      router.push(demo === "admin" ? "/admin" : "/onboarding");
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 pt-10 sm:px-6 lg:grid-cols-12 lg:items-center lg:pt-14">
        {/* Left Feature Summary */}
        <section className="observatory-panel relative overflow-hidden rounded-[28px] p-8 sm:p-10 lg:col-span-6">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-cyan-500/15 blur-3xl" />

          <div className="relative z-10">
            <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-sky-500 via-cyan-400 to-indigo-500 text-slate-950 shadow-lg shadow-cyan-500/25">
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
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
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

        {/* Right Login Form / 2FA Step */}
        <section className="observatory-panel rounded-[28px] p-7 sm:p-9 lg:col-span-6">
          {tempToken ? (
            <form onSubmit={handleVerify2FA} className="space-y-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-500">
                <KeyRound className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                  {locale === "VI" ? "Xác thực 2 lớp (2FA)" : "Two-Factor Verification"}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {locale === "VI"
                    ? "Nhập mã 6 số từ Google Authenticator hoặc 1 mã dự phòng 8 ký tự."
                    : "Enter the 6-digit code from your authenticator app or an 8-char backup code."}
                </p>
              </div>
              <input
                type="text"
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="h-12 w-full rounded-full border border-slate-300 bg-white px-5 text-center font-mono text-lg tracking-widest focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
              {error && (
                <p role="alert" className="text-xs font-medium text-violet-600 dark:text-violet-300">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTempToken(null);
                    setOtpCode("");
                    setError("");
                  }}
                  className="h-11 flex-1 rounded-full border border-slate-300 text-sm font-semibold dark:border-slate-700 cursor-pointer"
                >
                  {locale === "VI" ? "Quay lại" : "Back"}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-full bg-cyan-500 text-sm font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{locale === "VI" ? "Xác nhận OTP" : "Verify OTP"}</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="mb-6">
                <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
                  {locale === "VI" ? "Đăng nhập" : "Sign in"}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {locale === "VI" ? "Chưa có tài khoản?" : "Don't have an account?"}{" "}
                  <Link
                    href="/register"
                    className="font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
                  >
                    {locale === "VI" ? "Đăng ký ngay" : "Sign up"}
                  </Link>
                </p>
              </div>

              {/* Real Google OAuth + Social Buttons */}
              <div className="grid grid-cols-3 gap-2.5">
                <a
                  href="/api/auth/google"
                  className="flex h-11 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-bold text-slate-800 transition-colors hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 cursor-pointer"
                >
                  Google
                </a>
                {["Facebook", "GitHub"].map((provider) => (
                  <button
                    key={provider}
                    type="button"
                    onClick={() =>
                      setError(
                        locale === "VI"
                          ? `OAuth ${provider} chưa bật khóa trong .env.local. Vui lòng dùng Google hoặc Email.`
                          : `${provider} OAuth is not configured yet. Please use Google or Email.`
                      )
                    }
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
                  <p role="alert" className="text-xs font-medium text-violet-600 dark:text-violet-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.auth.submit}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {/* Real Neon Demo Access */}
              <div className="mt-6 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {locale === "VI" ? "Truy cập nhanh" : "Quick Demo"}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin("user")}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                    <span>{t.auth.demoUser}</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin("admin")}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                    <span>{t.auth.demoAdmin}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
