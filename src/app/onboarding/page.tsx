"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/components/providers/locale-provider";
import { MOCK_STORIES, PLANETS } from "@/lib/mock-data";
import { Check, Orbit, ThumbsDown, ThumbsUp } from "lucide-react";

type Tone = "TLDR" | "ELI5" | "DEEP";

export default function OnboardingPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPlanets, setSelectedPlanets] = useState<string[]>(["ai-tech", "saigon-life", "career-intern"]);
  const [tone, setTone] = useState<Tone>("TLDR");
  const [votes, setVotes] = useState<Record<string, "LIKE" | "SKIP">>({});

  const togglePlanet = (slug: string) => {
    setSelectedPlanets((prev) =>
      prev.includes(slug) ? prev.filter((p) => p !== slug) : [...prev, slug]
    );
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="star-card w-full max-w-2xl p-6 sm:p-10">
        {/* Progress Header */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-xs text-starlight">
            <Orbit className="h-4 w-4" />
            <span>ORBIT CALIBRATION • STEP {step}/3</span>
          </div>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="text-xs text-zinc-400 hover:text-white"
          >
            {t.onboarding.skip}
          </button>
        </div>

        <div className="mb-8 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-nebula to-starlight transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {/* Step 1: Select Planets */}
        {step === 1 && (
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {t.onboarding.step1Title}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">{t.onboarding.step1Desc}</p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PLANETS.map((planet) => {
                const active = selectedPlanets.includes(planet.slug);
                return (
                  <button
                    key={planet.slug}
                    type="button"
                    onClick={() => togglePlanet(planet.slug)}
                    className={`flex items-start justify-between rounded-xl border p-4 text-left transition ${
                      active
                        ? "border-nebula bg-nebula/15 text-white"
                        : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: planet.colorHex }}
                        />
                        <span className="font-semibold text-sm">
                          {locale === "VI" ? planet.nameVi : planet.nameEn}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-zinc-400">
                        {locale === "VI" ? planet.descriptionVi : planet.descriptionEn}
                      </p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-nebula-glow" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Select Default Reading Vibe */}
        {step === 2 && (
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {t.onboarding.step2Title}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">{t.onboarding.step2Desc}</p>

            <div className="mt-6 space-y-3">
              {(
                [
                  {
                    id: "TLDR",
                    title: "TL;DR 15s",
                    descVi: "3 gạch đầu dòng ngắn gọn nhất, nắm ý chính trong 15 giây.",
                    descEn: "3 concise bullet points to capture the core facts in 15 seconds.",
                  },
                  {
                    id: "ELI5",
                    title: "Giải ngố Gen Z (ELI5)",
                    descVi: "Giải thích thuật ngữ phức tạp bằng ngôn ngữ đời thường + tác động thực tế.",
                    descEn: "Plain-language breakdown explaining why it matters to your daily life.",
                  },
                  {
                    id: "DEEP",
                    title: "Góc nhìn 360° (Deep Dive)",
                    descVi: "Tách biệt dữ kiện đã kiểm chứng và luồng tranh luận đa chiều từ nhiều nguồn.",
                    descEn: "Separates verified facts from contrasting perspectives across sources.",
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTone(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                    tone === item.id
                      ? "border-starlight bg-starlight/10 text-white"
                      : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"
                  }`}
                >
                  <div>
                    <p className="font-display text-sm font-bold">{item.title}</p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {locale === "VI" ? item.descVi : item.descEn}
                    </p>
                  </div>
                  {tone === item.id && <Check className="h-4 w-4 text-starlight" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: 3-Card Calibration */}
        {step === 3 && (
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {t.onboarding.step3Title}
            </h1>
            <p className="mt-2 text-sm text-zinc-400">{t.onboarding.step3Desc}</p>

            <div className="mt-6 space-y-3">
              {MOCK_STORIES.slice(0, 3).map((story) => {
                const vote = votes[story.id];
                return (
                  <div
                    key={story.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center"
                  >
                    <p className="text-sm font-medium text-zinc-100">
                      {locale === "VI" ? story.titleVi : story.titleEn}
                    </p>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setVotes((v) => ({ ...v, [story.id]: "SKIP" }))}
                        className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                          vote === "SKIP"
                            ? "border-red-500/60 bg-red-500/20 text-red-300"
                            : "border-white/10 bg-void/60 text-zinc-400 hover:text-white"
                        }`}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setVotes((v) => ({ ...v, [story.id]: "LIKE" }))}
                        className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                          vote === "LIKE"
                            ? "border-aurora/60 bg-aurora/20 text-aurora"
                            : "border-white/10 bg-void/60 text-zinc-400 hover:text-white"
                        }`}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5"
            >
              {t.onboarding.back}
            </button>
          ) : (
            <span className="font-mono text-xs text-zinc-500">
              {selectedPlanets.length} / 3+ selected
            </span>
          )}

          {step < 3 ? (
            <button
              type="button"
              disabled={step === 1 && selectedPlanets.length < 3}
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              className="rounded-xl bg-nebula px-5 py-2 text-xs font-semibold text-white transition hover:bg-nebula/90 disabled:opacity-40"
            >
              {t.onboarding.continue}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-xl bg-gradient-to-r from-nebula to-starlight px-6 py-2 text-xs font-semibold text-white transition hover:opacity-90"
            >
              {t.onboarding.finish}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
