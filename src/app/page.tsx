"use client";

import { useEffect, useMemo, useState } from "react";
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
  Send,
  Loader2,
  Lightbulb,
  Scale,
  TrendingUp,
  Layers,
  Orbit,
  Star,
} from "lucide-react";
import { Navbar } from "@/fe/components/layout/navbar";
import { StarfieldCanvas } from "@/fe/components/cosmic/starfield-canvas";
import { SolarOrbitMap } from "@/fe/components/cosmic/solar-orbit-map";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { useAuth } from "@/fe/components/providers/auth-provider";
import { MOCK_STORIES, PLANETS, StoryPreview } from "@/shared/mock-data";
import { normalizeTelexQuery } from "@/shared/search-normalizer";

type ReadingTone = "TLDR" | "ELI5" | "DEEP";

export default function HomePage() {
  const { locale, t } = useLocale();
  const { user, planetSlugs } = useAuth();
  const [stories, setStories] = useState<StoryPreview[]>(MOCK_STORIES);
  const [selectedPlanet, setSelectedPlanet] = useState<string>("all");
  const [manualFilter, setManualFilter] = useState(false);
  const [showOrbitMap, setShowOrbitMap] = useState(false);
  const [query, setQuery] = useState("");
  const [activeStoryId, setActiveStoryId] = useState<string>(MOCK_STORIES[0].id);
  const [tone, setTone] = useState<ReadingTone>("TLDR");
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatAnswer, setChatAnswer] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatQuota, setChatQuota] = useState<{
    usedToday: number;
    dailyLimit: number;
    remainingToday: number;
    maxChars: number;
    cooldownSec: number;
  } | null>(null);
  const [chatCooldown, setChatCooldown] = useState(0);
  const [chatCached, setChatCached] = useState(false);

  const [tagPanelOpen, setTagPanelOpen] = useState(false);
  const [tagFriends, setTagFriends] = useState<
    Array<{ userId: string; displayName: string; username: string; publicId: string }>
  >([]);
  const [tagFriendId, setTagFriendId] = useState("");
  const [tagNote, setTagNote] = useState("");
  const [tagLoading, setTagLoading] = useState(false);
  const [tagFeedback, setTagFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!manualFilter && user && planetSlugs.length > 0) {
      setSelectedPlanet("for-you");
    }
    if (user?.preferredTone) {
      setTone(user.preferredTone);
    }
  }, [user, planetSlugs, manualFilter]);

  useEffect(() => {
    if (!user) {
      setChatQuota(null);
      return;
    }
    fetch("/api/stories/chat")
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res.data?.authenticated) {
          setChatQuota({
            usedToday: res.data.usedToday,
            dailyLimit: res.data.dailyLimit,
            remainingToday: res.data.remainingToday,
            maxChars: res.data.maxChars,
            cooldownSec: res.data.cooldownSec,
          });
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    setChatAnswer(null);
    setChatError(null);
    setChatCached(false);
    setTagFeedback(null);
  }, [activeStoryId]);

  useEffect(() => {
    if (!user || !tagPanelOpen) return;
    fetch("/api/friends")
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data?.friends)) {
          setTagFriends(res.data.friends);
          if (res.data.friends.length > 0 && !tagFriendId) {
            setTagFriendId(res.data.friends[0].userId);
          }
        }
      })
      .catch(() => {});
  }, [user, tagPanelOpen, tagFriendId]);

  useEffect(() => {
    if (chatCooldown <= 0) return;
    const timer = setTimeout(() => {
      setChatCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [chatCooldown]);

  useEffect(() => {
    fetch("/api/stories")
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          setStories(res.data);
          const storyParam = new URLSearchParams(window.location.search).get("story");
          const matched = storyParam
            ? res.data.find((s: StoryPreview) => s.id === storyParam)
            : null;
          if (matched) {
            setManualFilter(true);
            setSelectedPlanet("all");
            setActiveStoryId(matched.id);
          } else {
            setActiveStoryId(res.data[0].id);
          }
        }
      })
      .catch(() => {});
  }, []);

  const preferredSet = useMemo(() => new Set(planetSlugs), [planetSlugs]);

  const orderedPlanets = useMemo(() => {
    if (preferredSet.size === 0) return PLANETS;
    const mine = PLANETS.filter((p) => preferredSet.has(p.slug));
    const others = PLANETS.filter((p) => !preferredSet.has(p.slug));
    return [...mine, ...others];
  }, [preferredSet]);

  const selectTopic = (slug: string) => {
    setManualFilter(true);
    setSelectedPlanet(slug);
  };

  const filteredStories = useMemo(() => {
    const { rawUnaccent, telexNormalized } = normalizeTelexQuery(query);
    const base = stories.filter((story) => {
      const planetOk =
        selectedPlanet === "all" ||
        selectedPlanet === "for-you" ||
        story.planetSlug === selectedPlanet;
      if (!planetOk) return false;
      if (!rawUnaccent) return true;
      const haystack = `${story.titleUnaccent} ${story.titleEn.toLowerCase()} ${story.tldrVi.join(" ").toLowerCase()}`;
      return haystack.includes(rawUnaccent) || haystack.includes(telexNormalized);
    });

    if (selectedPlanet === "for-you" && preferredSet.size > 0) {
      const matched = base.filter((s) => preferredSet.has(s.planetSlug));
      return matched.length > 0 ? matched : base;
    }

    return base;
  }, [stories, selectedPlanet, query, preferredSet]);

  const askStoryAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !user ||
      !activeStory ||
      chatLoading ||
      chatCooldown > 0 ||
      !chatInput.trim() ||
      (chatQuota !== null && chatQuota.remainingToday <= 0)
    ) {
      return;
    }
    setChatLoading(true);
    setChatError(null);
    setChatAnswer(null);
    setChatCached(false);
    try {
      const res = await fetch("/api/stories/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: activeStory.id,
          question: chatInput.trim(),
          locale,
        }),
      }).then((r) => r.json());

      if (res?.success) {
        setChatAnswer(res.data.answer);
        setChatCached(Boolean(res.data?.cached));
        if (typeof res.data?.remainingToday === "number") {
          setChatQuota((prev) => ({
            usedToday: res.data.usedToday ?? prev?.usedToday ?? 0,
            dailyLimit: res.data.dailyLimit ?? prev?.dailyLimit ?? 10,
            remainingToday: res.data.remainingToday,
            maxChars: prev?.maxChars ?? 240,
            cooldownSec: res.data.cooldownSec ?? prev?.cooldownSec ?? 5,
          }));
        }
        setChatCooldown(res.data?.cooldownSec ?? 5);
        setChatInput("");
      } else {
        setChatError(res?.error || (locale === "VI" ? "Không thể kết nối AI" : "AI request failed"));
        if (typeof res?.data?.remainingToday === "number") {
          setChatQuota((prev) => ({
            usedToday: res.data.usedToday ?? prev?.usedToday ?? 0,
            dailyLimit: res.data.dailyLimit ?? prev?.dailyLimit ?? 10,
            remainingToday: res.data.remainingToday,
            maxChars: prev?.maxChars ?? 240,
            cooldownSec: prev?.cooldownSec ?? 5,
          }));
        }
        if (typeof res?.data?.retryAfterSec === "number") {
          setChatCooldown(res.data.retryAfterSec);
        }
      }
    } catch {
      setChatError(locale === "VI" ? "Lỗi kết nối máy chủ" : "Server connection error");
    } finally {
      setChatLoading(false);
    }
  };

  const submitTagFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeStory || !tagFriendId || tagLoading) return;
    setTagLoading(true);
    setTagFeedback(null);
    try {
      const res = await fetch("/api/stories/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: activeStory.id,
          friendUserId: tagFriendId,
          note: tagNote.trim(),
        }),
      }).then((r) => r.json());

      if (res?.success) {
        setTagNote("");
        setTagFeedback({
          ok: true,
          text:
            locale === "VI"
              ? "Đã tag bạn bè vào bài viết này!"
              : "Tagged your friend in this story!",
        });
      } else {
        setTagFeedback({
          ok: false,
          text: res?.error || (locale === "VI" ? "Không thể tag bạn." : "Failed to tag friend."),
        });
      }
    } catch {
      setTagFeedback({
        ok: false,
        text: locale === "VI" ? "Lỗi kết nối máy chủ." : "Server error.",
      });
    } finally {
      setTagLoading(false);
    }
  };

  const activeStory =
    filteredStories.find((s) => s.id === activeStoryId) || filteredStories[0] || null;

  const activePlanetObj = PLANETS.find((p) => p.slug === selectedPlanet);
  const { telexNormalized, rawUnaccent } = normalizeTelexQuery(query);
  const showTelexHint = query.trim().length > 1 && telexNormalized !== rawUnaccent;

  return (
    <div className="relative min-h-screen pb-24">
      <StarfieldCanvas />
      <Navbar />

      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
        {/* SECTION 1: COMPACT TOP BAR (LATEST STORIES IMMEDIATELY VISIBLE ABOVE-THE-FOLD) */}
        <section className="observatory-panel mb-5 rounded-[22px] px-5 py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                <Radio className="h-3 w-3" aria-hidden="true" />
                LIVE
              </span>
              <h1 className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white sm:text-xl">
                {t.hero.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Compact Search */}
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <label htmlFor="obs-search" className="sr-only">
                  {t.hero.searchPlaceholder}
                </label>
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cyan-500"
                  aria-hidden="true"
                />
                <input
                  id="obs-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.hero.searchPlaceholder}
                  className="h-9 w-full rounded-full border border-slate-300 bg-white/95 pl-9 pr-4 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-white"
                />
              </div>

              <Link
                href="/onboarding"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 text-xs font-bold text-slate-950 transition-all hover:brightness-110 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.hero.ctaOnboard}</span>
              </Link>

              <button
                type="button"
                onClick={() => setShowOrbitMap((v) => !v)}
                aria-expanded={showOrbitMap}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  showOrbitMap
                    ? "border-cyan-500 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300"
                    : "border-slate-300 bg-white text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                }`}
              >
                <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === "VI" ? "Bản đồ Quỹ đạo" : "Orbit Map"}</span>
              </button>
            </div>
          </div>

          {showTelexHint && (
            <p className="mt-2 flex items-center gap-1.5 font-mono text-xs text-cyan-700 dark:text-cyan-400">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Telex: <strong>{telexNormalized}</strong>
              </span>
            </p>
          )}

          {/* Collapsible Solar Orbit Map */}
          <AnimatePresence>
            {showOrbitMap && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-t border-slate-200/80 pt-5 mt-4 dark:border-slate-800"
              >
                <div className="flex flex-col items-center">
                  <SolarOrbitMap
                    selectedPlanet={selectedPlanet === "for-you" ? "all" : selectedPlanet}
                    onSelectPlanet={(slug) => selectTopic(slug)}
                  />
                  {activePlanetObj && (
                    <p className="mt-1 font-mono text-xs font-medium text-cyan-600 dark:text-cyan-400">
                      {locale === "VI" ? activePlanetObj.nameVi : activePlanetObj.nameEn}
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* SMART TOPIC FILTER BAR (USER INTERESTS FIRST + FOR YOU TAB) */}
        <section aria-label="Topics Filter" className="mb-5 flex items-center gap-2 overflow-x-auto pb-2">
          {user && planetSlugs.length > 0 && (
            <button
              type="button"
              onClick={() => selectTopic("for-you")}
              className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer ${
                selectedPlanet === "for-you"
                  ? "border-amber-500 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-sm"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:border-amber-500 dark:text-amber-300"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === "VI" ? "Dành cho bạn" : "For You"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => selectTopic("all")}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all cursor-pointer ${
              selectedPlanet === "all"
                ? "border-cyan-400 bg-cyan-500 text-slate-950 shadow-sm"
                : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === "VI" ? "Mới nhất" : "Latest"}</span>
          </button>

          {orderedPlanets.map((planet) => {
            const active = selectedPlanet === planet.slug;
            const isPreferred = preferredSet.has(planet.slug);
            return (
              <button
                key={planet.slug}
                type="button"
                onClick={() => selectTopic(planet.slug)}
                className={`flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                    : isPreferred
                    ? "border-amber-500/40 bg-amber-500/5 text-slate-800 hover:border-amber-400 dark:text-amber-100"
                    : "border-slate-300 bg-white/80 text-slate-700 hover:border-cyan-400 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: planet.colorHex }}
                />
                <span>{locale === "VI" ? planet.nameVi : planet.nameEn}</span>
                {isPreferred && (
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                )}
              </button>
            );
          })}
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
                const isInterest = preferredSet.has(story.planetSlug);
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
                        <div className="flex items-center gap-1.5">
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
                          {isInterest && (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-600 dark:text-amber-300">
                              {locale === "VI" ? "Hợp gu" : "For you"}
                            </span>
                          )}
                        </div>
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
                        {user ? (
                          <button
                            type="button"
                            onClick={() => {
                              setTagPanelOpen((prev) => !prev);
                              setTagFeedback(null);
                            }}
                            className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                              tagPanelOpen
                                ? "border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                : "border-slate-300 text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-200"
                            }`}
                          >
                            <UserPlus className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                            <span>{locale === "VI" ? "Tag bạn" : "Tag"}</span>
                          </button>
                        ) : (
                          <Link
                            href="/login"
                            className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-cyan-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <UserPlus className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                            <span>{locale === "VI" ? "Tag bạn" : "Tag"}</span>
                          </Link>
                        )}
                        <Link
                          href="/login"
                          className="flex h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                          <span>9:16</span>
                        </Link>
                      </div>
                    </div>

                    {/* Inline Tag Friend Panel */}
                    {user && tagPanelOpen && (
                      <div className="mb-5 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                            {locale === "VI"
                              ? "Kéo bạn bè vào hóng tin này"
                              : "Tag a friend into this story"}
                          </span>
                          <Link
                            href="/friends"
                            className="font-mono text-[11px] text-cyan-600 hover:underline dark:text-cyan-400"
                          >
                            {locale === "VI" ? "Quản lý bạn bè →" : "Manage friends →"}
                          </Link>
                        </div>

                        {tagFriends.length === 0 ? (
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {locale === "VI"
                              ? "Bạn chưa có bạn bè nào. Hãy vào mục Bạn bè để kết nối qua QR hoặc @username trước nhé!"
                              : "You have no friends yet. Visit Friends to connect via QR or @username first!"}
                          </p>
                        ) : (
                          <form onSubmit={submitTagFriend} className="space-y-2.5">
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <select
                                value={tagFriendId}
                                onChange={(e) => setTagFriendId(e.target.value)}
                                className="h-10 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-800 focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              >
                                {tagFriends.map((f) => (
                                  <option key={f.userId} value={f.userId}>
                                    {f.displayName} (@{f.username})
                                  </option>
                                ))}
                              </select>
                              <input
                                value={tagNote}
                                onChange={(e) => setTagNote(e.target.value)}
                                maxLength={280}
                                placeholder={
                                  locale === "VI"
                                    ? "Lời nhắn kèm theo (không bắt buộc)..."
                                    : "Optional note for your friend..."
                                }
                                className="h-10 flex-1 rounded-full border border-slate-300 bg-white px-4 text-xs focus:border-cyan-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                              />
                              <button
                                type="submit"
                                disabled={tagLoading || !tagFriendId}
                                className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-cyan-500 px-4 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
                              >
                                {tagLoading ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" />
                                )}
                                <span>{locale === "VI" ? "Gửi tag" : "Send tag"}</span>
                              </button>
                            </div>
                          </form>
                        )}

                        {tagFeedback && (
                          <p
                            className={`mt-2 text-xs font-medium ${
                              tagFeedback.ok
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {tagFeedback.text}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Adaptive Tone Content — 3 Distinct Depths */}
                    {tone === "TLDR" && (
                      <div className="space-y-3">
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                          {locale === "VI" ? "Điểm tin nhanh trong 10 giây" : "10-Second Key Takeaways"}
                        </p>
                        <ul className="space-y-2.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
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
                      </div>
                    )}

                    {tone === "ELI5" && (
                      <div className="space-y-3">
                        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-[15px] leading-relaxed text-slate-800 dark:text-slate-200">
                          <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{locale === "VI" ? "Giải thích dễ hiểu" : "Plain Explanation"}</span>
                          </p>
                          <p>{locale === "VI" ? activeStory.eli5Vi : activeStory.eli5En}</p>
                        </div>

                        {(activeStory.whyItMattersVi || activeStory.whyItMattersEn) && (
                          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                            <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                              {locale === "VI" ? "Ảnh hưởng gì tới bạn?" : "Why It Matters To You"}
                            </p>
                            <p>
                              {locale === "VI"
                                ? activeStory.whyItMattersVi || activeStory.eli5Vi
                                : activeStory.whyItMattersEn || activeStory.eli5En}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {tone === "DEEP" &&
                      (user ? (
                        <div className="space-y-4">
                          {/* Block 1: Facts & Root Cause */}
                          <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
                            <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>
                                {locale === "VI"
                                  ? "Bối cảnh & Nguyên nhân chuyên sâu"
                                  : "Context & Root Causes"}
                              </span>
                            </p>
                            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                              {(locale === "VI"
                                ? activeStory.deepDiveVi?.facts || activeStory.tldrVi
                                : activeStory.deepDiveEn?.facts || activeStory.tldrEn
                              ).map((fact, idx) => (
                                <li key={idx}>{fact}</li>
                              ))}
                            </ul>
                          </div>

                          {/* Block 2: Multi-Perspectives */}
                          {((locale === "VI"
                            ? activeStory.deepDiveVi?.perspectives
                            : activeStory.deepDiveEn?.perspectives
                          )?.length ?? 0) > 0 && (
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                              <p className="mb-2.5 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                <Scale className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                                <span>
                                  {locale === "VI" ? "Góc nhìn đa chiều" : "Multiple Perspectives"}
                                </span>
                              </p>
                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {(locale === "VI"
                                  ? activeStory.deepDiveVi!.perspectives
                                  : activeStory.deepDiveEn!.perspectives
                                ).map((p, idx) => (
                                  <div
                                    key={idx}
                                    className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                                  >
                                    {p}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Block 3: Outlook */}
                          {(locale === "VI"
                            ? activeStory.deepDiveVi?.outlook
                            : activeStory.deepDiveEn?.outlook) && (
                            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                              <p className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {locale === "VI" ? "Dự báo xu hướng" : "Upcoming Outlook"}
                                </span>
                              </p>
                              <p>
                                {locale === "VI"
                                  ? activeStory.deepDiveVi?.outlook
                                  : activeStory.deepDiveEn?.outlook}
                              </p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-cyan-500/30 bg-slate-100/80 p-5 dark:bg-slate-950/70">
                          <p className="cosmic-blur-gate text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {locale === "VI"
                              ? "Phân tích đối chiếu sự kiện từ nhiều tờ báo lớn, góc nhìn Cơ hội vs. Thách thức và dự báo xu hướng trong 6 tháng tới..."
                              : "Cross-newsroom fact vs. opinion breakdown, opportunities vs. risks, and 6-month trend outlook..."}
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
                      ))}

                    {/* Inline Gemini AI Q&A Box */}
                    <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                      {!user ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <Lock className="h-3.5 w-3.5 text-cyan-500" aria-hidden="true" />
                            <span>
                              {locale === "VI"
                                ? "Đăng nhập để hỏi Gemini AI về bài viết này (10 lượt/ngày)"
                                : "Sign in to ask Gemini AI about this story (10/day)"}
                            </span>
                          </span>
                          <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                          >
                            <span>{locale === "VI" ? "Đăng nhập" : "Sign in"}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      ) : (
                        <>
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 font-mono font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{locale === "VI" ? "Hỏi Gemini AI" : "Ask Gemini AI"}</span>
                            </span>
                            <div className="flex items-center gap-2 font-mono">
                              {chatQuota && (
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                                    chatQuota.remainingToday === 0
                                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                      : chatQuota.remainingToday <= 2
                                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                                      : "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                  }`}
                                >
                                  {locale === "VI"
                                    ? `Còn ${chatQuota.remainingToday}/${chatQuota.dailyLimit} lượt hôm nay`
                                    : `${chatQuota.remainingToday}/${chatQuota.dailyLimit} left today`}
                                </span>
                              )}
                              <span className="text-slate-400">
                                {chatInput.length}/{chatQuota?.maxChars ?? 240}
                              </span>
                            </div>
                          </div>

                          <form onSubmit={askStoryAi} className="flex items-center gap-2">
                            <input
                              value={chatInput}
                              onChange={(e) => setChatInput(e.target.value)}
                              maxLength={chatQuota?.maxChars ?? 240}
                              disabled={
                                chatLoading || (chatQuota !== null && chatQuota.remainingToday <= 0)
                              }
                              placeholder={
                                chatQuota !== null && chatQuota.remainingToday <= 0
                                  ? locale === "VI"
                                    ? "Bạn đã hết lượt hỏi AI hôm nay."
                                    : "You have used all AI questions today."
                                  : locale === "VI"
                                  ? "Hỏi Gemini AI thêm về bài viết này..."
                                  : "Ask Gemini AI about this story..."
                              }
                              className="h-10 flex-1 rounded-full border border-slate-300 bg-white px-4 text-xs focus:border-cyan-500 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              type="submit"
                              disabled={
                                chatLoading ||
                                chatCooldown > 0 ||
                                !chatInput.trim() ||
                                (chatQuota !== null && chatQuota.remainingToday <= 0)
                              }
                              aria-label="Send AI question"
                              className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-cyan-500 px-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
                            >
                              {chatLoading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : chatCooldown > 0 ? (
                                <span className="font-mono">{chatCooldown}s</span>
                              ) : (
                                <Send className="h-4 w-4" />
                              )}
                            </button>
                          </form>
                          {chatAnswer && (
                            <div className="mt-3 space-y-1">
                              {chatCached && (
                                <span className="inline-block rounded-full bg-slate-200 px-2 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {locale === "VI"
                                    ? "Từ bộ nhớ đệm · không tốn lượt"
                                    : "Cached answer · 0 quota used"}
                                </span>
                              )}
                              <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                                {chatAnswer}
                              </p>
                            </div>
                          )}
                          {chatError && (
                            <p className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                              {chatError}
                            </p>
                          )}
                        </>
                      )}
                    </div>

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
