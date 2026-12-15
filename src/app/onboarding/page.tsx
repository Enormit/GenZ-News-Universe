"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Cpu,
  MapPin,
  Landmark,
  Briefcase,
  Film,
  Gamepad2,
  GraduationCap,
  Trophy,
  HeartPulse,
  Globe2,
  Zap,
  Brain,
  Compass,
  ArrowRight,
  Check,
  Sparkles,
  Loader2,
} from "lucide-react";
import { Navbar } from "@/fe/components/layout/navbar";
import { StarfieldCanvas } from "@/fe/components/cosmic/starfield-canvas";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { useAuth } from "@/fe/components/providers/auth-provider";
import { invalidateCache, setCachedValue } from "@/fe/lib/page-cache";
import { PLANETS } from "@/shared/mock-data";

const PLANET_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "ai-tech": Cpu,
  saigon: MapPin,
  finance: Landmark,
  career: Briefcase,
  education: GraduationCap,
  culture: Film,
  gaming: Gamepad2,
  sports: Trophy,
  health: HeartPulse,
  world: Globe2,
};

type ToneOption = "TLDR" | "ELI5" | "DEEP";

export default function OnboardingPage() {
  const { locale, t } = useLocale();
  const { user, planetSlugs, loading: authLoading, refreshAuth } = useAuth();
  const router = useRouter();
  const submittingRef = useRef(false);

  const [selectedPlanets, setSelectedPlanets] = useState<string[]>(["ai-tech", "saigon", "career"]);
  const [tone, setTone] = useState<ToneOption>("TLDR");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.onboardingCompleted && !submittingRef.current) {
      router.replace(user.role === "ADMIN" ? "/admin" : "/");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (planetSlugs.length > 0) {
      setSelectedPlanets(planetSlugs);
    }
    if (user?.preferredTone) {
      setTone(user.preferredTone);
    }
  }, [planetSlugs, user]);

  const togglePlanet = (slug: string) => {
    setSelectedPlanets((prev) =>
      prev.includes(slug) ? prev.filter((p) => p !== slug) : [...prev, slug]
    );
  };

  const handleComplete = async () => {
    if (selectedPlanets.length === 0 || saving) return;
    submittingRef.current = true;
    setSaving(true);
    try {
      await fetch("/api/me/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planetSlugs: selectedPlanets,
          preferredTone: tone,
        }),
      });
      setCachedValue("home:tone", tone);
      invalidateCache("home:selectedPlanet");
      invalidateCache("home:manualFilter");
      await refreshAuth();
    } finally {
      setSaving(false);
      router.replace("/");
    }
  };

  const handleSkip = async () => {
    if (saving) return;
    submittingRef.current = true;
    setSaving(true);
    try {
      await fetch("/api/me/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skip: true }),
      });
      await refreshAuth();
    } finally {
      setSaving(false);
      router.replace("/");
    }
  };

  if (authLoading || !user || (user.onboardingCompleted && !submittingRef.current)) {
    return (
      <div className="relative min-h-screen pb-20">
        <StarfieldCanvas />
        <Navbar />
        <main className="relative z-10 flex min-h-[60vh] items-center justify-center px-4">
          <Loader2 className="h-7 w-7 animate-spin text-cyan-400" aria-label="Loading" />
        </main>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        <section className="observatory-panel rounded-[28px] p-6 sm:p-8">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] font-bold uppercase text-cyan-600 dark:text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === "VI" ? "THIẾT LẬP LẦN ĐẦU" : "FIRST-TIME SETUP"}
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
              {t.onboarding.step1Title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {locale === "VI"
                ? "Chọn các chủ đề bạn muốn ưu tiên hiển thị. Bạn có thể thay đổi bất cứ lúc nào trong Cài đặt."
                : "Pick the topics you want prioritized in your feed. You can change them anytime in Settings."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PLANETS.map((planet) => {
              const Icon = PLANET_ICONS[planet.slug] || Sparkles;
              const active = selectedPlanets.includes(planet.slug);
              return (
                <button
                  key={planet.slug}
                  type="button"
                  onClick={() => togglePlanet(planet.slug)}
                  aria-pressed={active}
                  className={`flex items-center justify-between rounded-2xl border p-3.5 text-left transition-all duration-150 cursor-pointer ${
                    active
                      ? "border-cyan-400 bg-cyan-500/15 shadow-sm"
                      : "border-slate-200 bg-white/70 hover:border-cyan-400 dark:border-slate-800 dark:bg-slate-950/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: planet.colorHex }}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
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

          <div className="mt-7 border-t border-slate-200/80 pt-6 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              {t.onboarding.step2Title}
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  id: "TLDR" as ToneOption,
                  icon: Zap,
                  label: locale === "VI" ? "Tóm tắt 15s" : "15s TL;DR",
                  desc: locale === "VI" ? "3 gạch đầu dòng ngắn gọn" : "3 concise bullet points",
                },
                {
                  id: "ELI5" as ToneOption,
                  icon: Brain,
                  label: locale === "VI" ? "Giải thích dễ hiểu" : "Simple ELI5",
                  desc: locale === "VI" ? "Giọng gần gũi, dễ nắm bắt" : "Casual, beginner-friendly",
                },
                {
                  id: "DEEP" as ToneOption,
                  icon: Compass,
                  label: locale === "VI" ? "Phân tích sâu 360°" : "360° Deep Dive",
                  desc: locale === "VI" ? "Đa góc nhìn & dự báo" : "Context, upsides & outlook",
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = tone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTone(opt.id)}
                    className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-cyan-400 bg-cyan-500/15"
                        : "border-slate-200 bg-white/70 hover:border-cyan-400 dark:border-slate-800 dark:bg-slate-950/70"
                    }`}
                  >
                    <Icon className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {opt.label}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={handleSkip}
              className="h-11 rounded-full border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {locale === "VI" ? "Bỏ qua" : "Skip"}
            </button>

            <button
              type="button"
              disabled={selectedPlanets.length === 0 || saving}
              onClick={handleComplete}
              className="flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 px-6 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {locale === "VI" ? "Hoàn tất & Vào đọc tin" : "Finish & Start Reading"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
