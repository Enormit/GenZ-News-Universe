"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Flame,
  Sparkles,
  ExternalLink,
  Lock,
  Radio,
  ArrowRight,
  CheckCircle2,
  Bookmark,
  UserPlus,
  Share2,
  Zap,
  Compass,
  Telescope,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { StarfieldCanvas } from "@/components/cosmic/starfield-canvas";
import { SolarOrbitMap } from "@/components/cosmic/solar-orbit-map";
import { useLocale } from "@/components/providers/locale-provider";
import { MOCK_STORIES, PLANETS } from "@/lib/mock-data";
import { normalizeTelexQuery } from "@/lib/search-normalizer";

type ReadingTone = "TLDR" | "ELI5" | "DEEP";

export default function HomePage() {
  const { locale, t } = useLocale();
  const [selectedPlanet, setSelectedPlanet] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [activeStoryId, setActiveStoryId] = useState<string>(MOCK_STORIES[0].id);
  const [tone, setTone] = useState<ReadingTone>("TLDR");
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});

  const filteredStories = useMemo(() => {
    const { rawUnaccent, telexNormalized } = normalizeTelexQuery(query);
    return MOCK_STORIES.filter((story) => {
      const planetOk = selectedPlanet === "all" || story.planetSlug === selectedPlanet;
      if (!planetOk) return false;
      if (!rawUnaccent) return true;
      const haystack = `${story.titleUnaccent} ${story.titleEn.toLowerCase()} ${story.tldrVi.join(" ").toLowerCase()}`;
      return haystack.includes(rawUnaccent) || haystack.includes(telexNormalized);
    });
  }, [selectedPlanet, query]);

  const activeStory =
    filteredStories.find((s) => s.id === activeStoryId) || filteredStories[0] || null;

  const activePlanetObj = PLANETS.find((p) => p.slug === selectedPlanet);
  const { telexNormalized, rawUnaccent } = normalizeTelexQuery(query);
  const showTelexHint = query.trim().length > 1 && telexNormalized !== rawUnaccent;

  return (
    <div className="relative min-h-screen pb-24">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* SECTION 1: COSMIC OBSERVATORY HERO + INTERACTIVE SOLAR SYSTEM */}
        <section className="observatory-panel relative mb-10 overflow-hidden rounded-[28px] p-6 sm:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            {/* Left Copy & Search */}
            <div className="lg:col-span-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-300">
                <Telescope className="h-3.5 w-3.5" aria-hidden="true" />
                <span>LIVE NEWS</span>
              </div>

              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl sm:leading-[1.1]">
                {locale === "VI" ? (
                  <>
                    Cập nhật{" "}
                    <span className="bg-gradient-to-r from-amber-400 via-orange-400 to-cyan-400 bg-clip-text text-transparent">
                      Tin Nóng Đa Nguồn
                    </span>{" "}
                    trong 15 giây
                  </>
                ) : (
                  <>
                    Catch up on{" "}
                    <span className="bg-gradient-to-r from-amber-400 via-orange-400 to-cyan-400 bg-clip-text text-transparent">
                      Breaking News
                    </span>{" "}
                    in 15s
                  </>
                )}
              </h1>

              <p className="mt-3 max-w-lg text-base leading-relaxed text-slate-600 dark:text-slate-300">
                {t.hero.subtitle}
              </p>

              {/* Observatory Search Bar */}
              <div className="mt-6 max-w-xl">
                <label htmlFor="obs-search" className="sr-only">
                  {t.hero.searchPlaceholder}
                </label>
                <div className="relative flex items-center">
                  <Search
                    className="pointer-events-none absolute left-4 h-4 w-4 text-cyan-500"
                    aria-hidden="true"
                  />
                  <input
                    id="obs-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.hero.searchPlaceholder}
                    className="h-12 w-full rounded-full border border-slate-300 bg-white/95 pl-11 pr-5 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-cyan-500 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-white"
                  />
                </div>
                {showTelexHint && (
                  <p className="mt-2 flex items-center gap-1.5 pl-4 font-mono text-xs text-cyan-700 dark:text-cyan-400">
                    <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Telex: <strong>{telexNormalized}</strong>
                    </span>
                  </p>
                )}
              </div>

              {/* Action Buttons & Live Telemetry */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/onboarding"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition-all hover:brightness-110 cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{t.hero.ctaOnboard}</span>
                </Link>
                <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white/70 px-4 py-2 font-mono text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                    12 Feeds
                  </span>
                  <span className="text-slate-400">•</span>
                  <span>HOT 24.8 MB</span>
                </div>
              </div>
            </div>

            {/* Right Interactive Solar System Orbit Map */}
            <div className="flex flex-col items-center lg:col-span-5">
              <SolarOrbitMap
                selectedPlanet={selectedPlanet}
                onSelectPlanet={(slug) => setSelectedPlanet(slug)}
              />
              {activePlanetObj && (
                <p className="mt-1 font-mono text-xs font-medium text-cyan-600 dark:text-cyan-400">
                  {locale === "VI" ? activePlanetObj.nameVi : activePlanetObj.nameEn}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 2: SPLIT OBSERVATORY (LEFT FEED LIST + RIGHT 360° INSPECTOR) */}
        {activeStory ? (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT 5 COLS: Interactive Story Stream */}
            <div className="space-y-3 lg:col-span-5">
              <div className="flex items-center justify-between px-1">
                <h2 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                  <Compass className="h-4 w-4 text-cyan-500" aria-hidden="true" />
                  <span>
                    {locale === "VI"
                      ? `Tin mới nhất (${filteredStories.length})`
                      : `Latest News (${filteredStories.length})`}
                  </span>
                </h2>
                {selectedPlanet !== "all" && (
                  <button
                    type="button"
                    onClick={() => setSelectedPlanet("all")}
                    className="font-mono text-xs text-cyan-600 hover:underline dark:text-cyan-400 cursor-pointer"
                  >
                    {locale === "VI" ? "Xem tất cả" : "Show all"}
                  </button>
                )}
              </div>

              {filteredStories.map((story) => {
                const isSelected = story.id === activeStory.id;
                const planetMeta = PLANETS.find((p) => p.slug === story.planetSlug);
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => setActiveStoryId(story.id)}
                    className={`observatory-panel observatory-panel-hover group flex w-full gap-4 rounded-2xl p-4 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-cyan-500 ring-1 ring-cyan-500/40 dark:bg-[#0E1529]/95"
                        : "opacity-90 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={story.coverImageUrl}
                      alt=""
                      className="h-24 w-24 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: planetMeta?.colorHex || "#22D3EE" }}
                          />
                          {planetMeta
                            ? locale === "VI"
                              ? planetMeta.nameVi
                              : planetMeta.nameEn
                            : story.planetSlug}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          {story.heatScore}
                        </span>
                      </div>

                      <h3 className="line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 group-hover:text-cyan-700 dark:text-white dark:group-hover:text-cyan-300">
                        {locale === "VI" ? story.title : story.titleEn}
                      </h3>

                      <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500">
                        <span>
                          {story.sourceCount} {t.feed.sources}
                        </span>
                        <span>{story.publishedAtLabel}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* RIGHT 7 COLS: Sticky 360° Story Inspector Panel */}
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.article
                  key={activeStory.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="observatory-panel sticky top-20 overflow-hidden rounded-[24px]"
                >
                  {/* Visual Cover */}
                  <div className="relative aspect-[16/7] w-full overflow-hidden bg-slate-950">
                    <img
                      src={activeStory.coverImageUrl}
                      alt={locale === "VI" ? activeStory.title : activeStory.titleEn}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#03040A] via-[#03040A]/50 to-transparent" />
                    <div className="absolute bottom-4 left-6 right-6">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-950">
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          {activeStory.heatScore}
                        </span>
                        <span className="rounded-full border border-white/20 bg-black/60 px-2.5 py-0.5 font-mono text-[11px] text-cyan-300 backdrop-blur-md">
                          {activeStory.sourceCount} {t.feed.sources}
                        </span>
                      </div>
                      <h2 className="font-display text-xl font-bold leading-snug text-white sm:text-2xl">
                        {locale === "VI" ? activeStory.title : activeStory.titleEn}
                      </h2>
                    </div>
                  </div>

                  {/* Inspector Body */}
                  <div className="p-6">
                    {/* Tone Tabs + Action Buttons */}
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div
                        role="tablist"
                        aria-label="AI Reading Tone"
                        className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950"
                      >
                        {(["TLDR", "ELI5", "DEEP"] as ReadingTone[]).map((item) => (
                          <button
                            key={item}
                            role="tab"
                            type="button"
                            aria-selected={tone === item}
                            onClick={() => setTone(item)}
                            className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold transition-all cursor-pointer ${
                              tone === item
                                ? "bg-slate-950 text-white dark:bg-cyan-400 dark:text-slate-950"
                                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                            }`}
                          >
                            {item === "TLDR"
                              ? "Tóm tắt"
                              : item === "ELI5"
                              ? locale === "VI"
                                ? "Dễ hiểu"
                                : "Simple"
                              : locale === "VI"
                              ? "Phân tích sâu"
                              : "Deep Dive"}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setBookmarked((prev) => ({
                              ...prev,
                              [activeStory.id]: !prev[activeStory.id],
                            }))
                          }
                          aria-label="Bookmark"
                          className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                            bookmarked[activeStory.id]
                              ? "border-amber-500 bg-amber-500/15 text-amber-500"
                              : "border-slate-300 text-slate-600 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-300"
                          }`}
                        >
                          <Bookmark className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <Link
                          href="/login"
                          className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                          <span>{locale === "VI" ? "Tag bạn" : "Tag"}</span>
                        </Link>
                        <Link
                          href="/login"
                          className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                          <span>9:16</span>
                        </Link>
                      </div>
                    </div>

                    {/* Adaptive Tone Content */}
                    {tone === "TLDR" && (
                      <ul className="space-y-3 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
                        {(locale === "VI" ? activeStory.tldrVi : activeStory.tldrEn).map(
                          (bullet, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <CheckCircle2
                                className="mt-1 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400"
                                aria-hidden="true"
                              />
                              <span>{bullet}</span>
                            </li>
                          )
                        )}
                      </ul>
                    )}

                    {tone === "ELI5" && (
                      <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                        {locale === "VI" ? activeStory.eli5Vi : activeStory.eli5En}
                      </div>
                    )}

                    {tone === "DEEP" && (
                      <div className="rounded-2xl border border-cyan-500/30 bg-slate-100/80 p-5 dark:bg-slate-950/70">
                        <p className="cosmic-blur-gate text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {locale === "VI"
                            ? "Phân tích đối chiếu sự kiện từ nhiều tờ báo lớn và luồng bình luận cộng đồng, kèm hộp Chat AI trích dẫn trực tiếp từng nguồn tin..."
                            : "Cross-newsroom fact vs. opinion breakdown with citation-backed Gemini AI streaming chat..."}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            {t.feed.gatedTitle}
                          </span>
                          <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                          >
                            <span>{t.feed.gatedBtn}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    )}

                    {/* Verified Source Citations */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                          {locale === "VI" ? "Nguồn gốc:" : "Citations:"}
                        </span>
                        {activeStory.sources.map((src) => (
                          <a
                            key={src.name}
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                          >
                            <span>{src.name}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                      <span className="font-mono text-xs text-slate-500">
                        {activeStory.publishedAtLabel}
                      </span>
                    </div>
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>
          </section>
        ) : (
          <div className="observatory-panel rounded-3xl p-12 text-center">
            <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {locale === "VI"
                ? "Không tìm thấy bài viết phù hợp."
                : "No matching articles found."}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedPlanet("all");
              }}
              className="mt-4 rounded-full bg-amber-500 px-5 py-2 text-sm font-bold text-slate-950 cursor-pointer"
            >
              {locale === "VI" ? "Đặt lại bộ lọc" : "Reset filters"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
