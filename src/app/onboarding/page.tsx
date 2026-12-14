"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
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
  ThumbsUp,
  ThumbsDown,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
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
import { MOCK_STORIES, PLANETS, StoryPreview } from "@/shared/mock-data";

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

interface SwipeRecord {
  storyId: string;
  planetSlug: string;
  action: "SWIPE_RIGHT" | "SWIPE_LEFT";
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OnboardingPage() {
  const { locale, t } = useLocale();
  const { user, planetSlugs, loading: authLoading, refreshAuth } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPlanets, setSelectedPlanets] = useState<string[]>(["ai-tech", "saigon", "career"]);
  const [tone, setTone] = useState<ToneOption>("TLDR");
  const [allStories, setAllStories] = useState<StoryPreview[]>(
    () =>
      getCachedValue<StoryPreview[]>("stories:list:auth") ??
      getCachedValue<StoryPreview[]>("stories:list:guest") ??
      MOCK_STORIES
  );
  const [swipeIndex, setSwipeIndex] = useState(0);
  const [recordedSwipes, setRecordedSwipes] = useState<SwipeRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    const cacheKey = user ? "stories:list:auth" : "stories:list:guest";
    const cached = getCachedValue<StoryPreview[]>(cacheKey);
    if (cached && cached.length > 0) {
      setAllStories(cached);
      return;
    }
    fetchWithPageCache<StoryPreview[]>(cacheKey, async () => {
      const res = await fetch("/api/stories").then((r) => r.json());
      return res?.success && Array.isArray(res.data) && res.data.length > 0
        ? res.data
        : undefined;
    })
      .then((loaded) => {
        if (loaded && loaded.length > 0) setAllStories(loaded);
      })
      .catch(() => {});
  }, [authLoading, user]);

  useEffect(() => {
    if (planetSlugs.length > 0) {
      setSelectedPlanets(planetSlugs);
    }
    if (user?.preferredTone) {
      setTone(user.preferredTone);
    }
  }, [planetSlugs, user]);

  const calibrationStories = useMemo(() => {
    const selectedSet = new Set(selectedPlanets);
    const byPlanet = new Map<string, StoryPreview[]>();
    for (const st of allStories) {
      if (!selectedSet.has(st.planetSlug)) continue;
      const list = byPlanet.get(st.planetSlug) ?? [];
      list.push(st);
      byPlanet.set(st.planetSlug, list);
    }

    const picked: StoryPreview[] = [];
    const pickedIds = new Set<string>();
    let round = 0;
    while (picked.length < 4 && round < 4) {
      let addedInRound = false;
      for (const slug of selectedPlanets) {
        const list = byPlanet.get(slug);
        if (list && list[round] && !pickedIds.has(list[round].id)) {
          picked.push(list[round]);
          pickedIds.add(list[round].id);
          addedInRound = true;
          if (picked.length >= 4) break;
        }
      }
      if (!addedInRound) break;
      round += 1;
    }

    if (picked.length < 3) {
      for (const st of allStories) {
        if (!pickedIds.has(st.id)) {
          picked.push(st);
          pickedIds.add(st.id);
          if (picked.length >= 4) break;
        }
      }
    }

    return picked.length > 0 ? picked : MOCK_STORIES.slice(0, 3);
  }, [allStories, selectedPlanets]);

  const togglePlanet = (slug: string) => {
    setSelectedPlanets((prev) =>
      prev.includes(slug) ? prev.filter((p) => p !== slug) : [...prev, slug]
    );
  };

  const handleSwipeChoice = async (action: "SWIPE_RIGHT" | "SWIPE_LEFT") => {
    const current = calibrationStories[swipeIndex];
    const nextSwipes = current
      ? [...recordedSwipes, { storyId: current.id, planetSlug: current.planetSlug, action }]
      : recordedSwipes;
    setRecordedSwipes(nextSwipes);

    if (swipeIndex < calibrationStories.length - 1) {
      setSwipeIndex((i) => i + 1);
      return;
    }

    setSaving(true);
    try {
      if (user) {
        const validSwipes = nextSwipes.filter((s) => UUID_RE.test(s.storyId));
        await fetch("/api/me/onboarding", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            planetSlugs: selectedPlanets,
            preferredTone: tone,
            swipes: validSwipes,
          }),
        });
        setCachedValue("home:tone", tone);
        invalidateCache("home:selectedPlanet");
        invalidateCache("home:manualFilter");
        await refreshAuth();
      }
    } finally {
      setSaving(false);
      router.push("/");
    }
  };

  const currentStory = calibrationStories[swipeIndex] || calibrationStories[0];
  const sampleStory = calibrationStories[0] || allStories[0] || MOCK_STORIES[0];

  return (
    <div className="relative min-h-screen pb-20">
      <StarfieldCanvas />
      <Navbar />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-10 sm:px-6">
        {/* Progress Stepper */}
        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === "VI" ? "CÁ NHÂN HÓA" : "PERSONALIZATION"}
            </span>
            <span>{step} / 3</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-2 rounded-full transition-colors duration-300 ${
                  s <= step ? "bg-gradient-to-r from-indigo-500 to-cyan-400" : "bg-slate-200 dark:bg-slate-800"
                }`}
              />
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {/* STEP 1: PLANETS */}
          {step === 1 && (
            <motion.section
              key="step1"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.25 }}
              className="star-card rounded-3xl p-6 sm:p-8"
            >
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                {t.onboarding.step1Title}
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {locale === "VI"
                  ? "Chọn tối thiểu 3 chủ đề để tùy chỉnh bảng tin của bạn."
                  : "Select at least 3 topics to customize your feed."}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {PLANETS.map((planet) => {
                  const Icon = PLANET_ICONS[planet.slug] || Sparkles;
                  const active = selectedPlanets.includes(planet.slug);
                  return (
                    <button
                      key={planet.slug}
                      type="button"
                      onClick={() => togglePlanet(planet.slug)}
                      aria-pressed={active}
                      className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all duration-150 cursor-pointer ${
                        active
                          ? "border-violet-500 bg-violet-600/12 shadow-md shadow-violet-600/10 dark:bg-violet-500/20"
                          : "border-slate-200 bg-white hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                          style={{ backgroundColor: planet.colorHex }}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {locale === "VI" ? planet.nameVi : planet.nameEn}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">/{planet.slug}</p>
                        </div>
                      </div>
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                          active
                            ? "border-violet-600 bg-violet-600 text-white"
                            : "border-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex items-center justify-between">
                <span className="font-mono text-xs text-slate-500">
                  {selectedPlanets.length} / 3 {locale === "VI" ? "tối thiểu" : "minimum"}
                </span>
                <button
                  type="button"
                  disabled={selectedPlanets.length < 3}
                  onClick={() => setStep(2)}
                  className="flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <span>{t.onboarding.next}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          )}

          {/* STEP 2: VIBE WITH LIVE PREVIEW */}
          {step === 2 && (
            <motion.section
              key="step2"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.25 }}
              className="star-card rounded-3xl p-6 sm:p-8"
            >
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
                {t.onboarding.step2Title}
              </h1>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { id: "TLDR" as ToneOption, icon: Zap, label: "TL;DR 15s" },
                  {
                    id: "ELI5" as ToneOption,
                    icon: Brain,
                    label: locale === "VI" ? "Giải ngố Gen Z" : "ELI5 Simple",
                  },
                  {
                    id: "DEEP" as ToneOption,
                    icon: Compass,
                    label: locale === "VI" ? "Góc nhìn 360°" : "360° Deep-Dive",
                  },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = tone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTone(opt.id)}
                      className={`flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                        active
                          ? "border-violet-500 bg-violet-600/15 dark:bg-violet-500/20"
                          : "border-slate-200 bg-white hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900/70"
                      }`}
                    >
                      <Icon className="h-5 w-5 text-violet-600 dark:text-cyan-400" aria-hidden="true" />
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Live Preview Box */}
              <div className="mt-5 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-5">
                <p className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  Live Preview · {locale === "VI" ? sampleStory.title : sampleStory.titleEn}
                </p>
                {tone === "TLDR" && (
                  <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-200">
                    {(locale === "VI" ? sampleStory.tldrVi : sampleStory.tldrEn).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
                {tone === "ELI5" && (
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {locale === "VI" ? sampleStory.eli5Vi : sampleStory.eli5En}
                  </p>
                )}
                {tone === "DEEP" && (
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {locale === "VI"
                      ? sampleStory.deepDiveVi?.facts?.[0] || sampleStory.eli5Vi
                      : sampleStory.deepDiveEn?.facts?.[0] || sampleStory.eli5En}
                  </p>
                )}
              </div>

              <div className="mt-8 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{locale === "VI" ? "Quay lại" : "Back"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSwipeIndex(0);
                    setRecordedSwipes([]);
                    setStep(3);
                  }}
                  className="flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 text-sm font-semibold text-white hover:brightness-110 cursor-pointer"
                >
                  <span>{t.onboarding.next}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          )}

          {/* STEP 3: INTERACTIVE SWIPE CALIBRATION */}
          {step === 3 && currentStory && (
            <motion.section
              key="step3"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.25 }}
              className="star-card rounded-3xl p-6 sm:p-8"
            >
              <div className="mb-5 flex items-center justify-between">
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {t.onboarding.step3Title}
                </h1>
                <span className="rounded-lg bg-violet-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-violet-700 dark:text-violet-300">
                  {swipeIndex + 1} / {calibrationStories.length}
                </span>
              </div>

              <motion.div
                key={currentStory.id}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 90) handleSwipeChoice("SWIPE_RIGHT");
                  else if (info.offset.x < -90) handleSwipeChoice("SWIPE_LEFT");
                }}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700/80 dark:bg-slate-900/90 cursor-grab active:cursor-grabbing"
              >
                <div className="relative aspect-[16/8] w-full bg-slate-900">
                  <img
                    src={currentStory.coverImageUrl}
                    alt={locale === "VI" ? currentStory.title : currentStory.titleEn}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                  <h2 className="absolute bottom-3 left-4 right-4 font-display text-lg font-bold text-white">
                    {locale === "VI" ? currentStory.title : currentStory.titleEn}
                  </h2>
                </div>
                <div className="p-5">
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {locale === "VI" ? currentStory.eli5Vi : currentStory.eli5En}
                  </p>
                </div>
              </motion.div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSwipeChoice("SWIPE_LEFT")}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition-colors hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  <ThumbsDown className="h-4 w-4" aria-hidden="true" />
                  <span>{locale === "VI" ? "Bỏ qua" : "Skip"}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSwipeChoice("SWIPE_RIGHT")}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 text-sm font-semibold text-white shadow-md transition-all hover:brightness-110 cursor-pointer"
                >
                  <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? "..." : locale === "VI" ? "Quan tâm" : "Interested"}</span>
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
