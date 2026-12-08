"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Lock, User, AtSign, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { StarfieldCanvas } from "@/components/cosmic/starfield-canvas";
import { useLocale } from "@/components/providers/locale-provider";

export default function RegisterPage() {
  const { locale } = useLocale();
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const strength =
    (password.length >= 8 ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/[0-9]/.test(password) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(password) ? 1 : 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push("/onboarding");
  };

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-lg px-4 pt-12 sm:px-6">
        <section className="observatory-panel rounded-[28px] p-7 sm:p-9">
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
            {locale === "VI" ? "Tạo tài khoản mới" : "Create an account"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {locale === "VI" ? "Đã có tài khoản?" : "Already have an account?"}{" "}
            <Link
              href="/login"
              className="font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
            >
              {locale === "VI" ? "Đăng nhập" : "Sign in"}
            </Link>
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium">
                {locale === "VI" ? "Tên hiển thị" : "Display name"}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nguyễn Minh Đức"
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-user" className="mb-1.5 block text-sm font-medium">
                Username
              </label>
              <div className="relative">
                <AtSign className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-user"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="minhduc_dev"
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 font-mono text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-pass" className="mb-1.5 block text-sm font-medium">
                {locale === "VI" ? "Mật khẩu" : "Password"}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 text-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              {/* Password strength meter */}
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((lvl) => (
                  <div
                    key={lvl}
                    className={`h-1.5 rounded-full transition-colors ${
                      lvl <= strength
                        ? strength >= 3
                          ? "bg-emerald-500"
                          : "bg-amber-500"
                        : "bg-slate-200 dark:bg-slate-800"
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110 cursor-pointer"
            >
              <span>{locale === "VI" ? "Đăng ký" : "Create account"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
