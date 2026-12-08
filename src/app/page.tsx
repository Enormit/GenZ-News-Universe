"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { useLocale } from "@/components/providers/locale-provider";
import { MOCK_STORIES, PLANETS } from "@/lib/mock-data";
import { normalizeTelexQuery, removeVietnameseAccents } from "@/lib/search-normalizer";
import { ArrowUpRight, Flame, Lock, Share2, Sparkles, Tag } from "lucide-react";

export default function HomePage() {
  const { locale, t } = useLocale();
  const [selectedPlanet, setSelectedPlanet] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredStories = useMemo(() => {
    const { rawUnaccent, telexNormalized } = normalizeTelexQuery(searchQuery);

    return MOCK_STORIES.filter((story) => {
      if (selectedPlanet !== "all" && story.planetSlug !== selectedPlanet) {
        return false;
      }
      if (!rawUnaccent) return true;

      const haystack = removeVietnameseAccents(
        `${story.titleVi} ${story.titleEn} ${story.tldrVi.join(" ")} ${story.sources.join(" ")}`
      );
      return haystack.includes(rawUnaccent) || haystack.includes(telexNormalized);
    });
  }, [selectedPlanet, searchQuery]);

  const heroStory = filteredStories[0];
  const otherStories = filteredStories.slice(1);

  return (
    <div className="min-h-screen">
      <Navbar searchQuery={searchQuery} onSearchChange={setSearchQuery} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Planet Filter Bar */}
        <section className="mb-8 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedPlanet("all")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              selectedPlanet === "all"
                ? "bg-nebula text-white shadow-[0_0_18px_rgba(139,92,246,0.45)]"
                : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {t.feed.forYou}
          </button>
          {PLANETS.map((planet) => (
            <button
              key={planet.slug}
              type="button"
              onClick={() => setSelectedPlanet(planet.slug)}
              className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedPlanet === planet.slug
                  ? "border border-nebula/60 bg-nebula/20 text-white"
                  : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: planet.colorHex }}
              />
              {locale === "VI" ? planet.nameVi : planet.nameEn}
            </button>
          ))}
        </section>

        {/* Bento Grid + Sidebar */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {heroStory && (
              <article className="star-card relative overflow-hidden p-6 sm:p-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-supernova/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-supernova">
                      <Flame className="h-3 w-3" /> SUPERNOVA • {heroStory.heatScore}
                    </span>
                    <span className="font-mono text-xs text-zinc-400">
                      {heroStory.sourceCount} {t.feed.sourcesCount} • {heroStory.publishedAgo}
                    </span>
                  </div>
                  <span className="rounded-md border border-aurora/30 bg-aurora/10 px-2 py-0.5 font-mono text-[10px] text-aurora">
                    TIER: {heroStory.tier}
                  </span>
                </div>

                <h1 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
                  {locale === "VI" ? heroStory.titleVi : heroStory.titleEn}
                </h1>

                <ul className="mt-4 space-y-2 text-sm leading-relaxed text-zinc-300">
                  {(locale === "VI" ? heroStory.tldrVi : heroStory.tldrEn).map((bullet, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-starlight" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {heroStory.sources.map((src) => (
                      <span
                        key={src}
                        className="rounded-md bg-white/5 px-2 py-1 font-mono text-[11px] text-zinc-300"
                      >
                        {src}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-starlight/50"
                    >
                      <Tag className="h-3.5 w-3.5 text-starlight" />
                      {t.feed.tagFriend}
                    </Link>
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-nebula px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-nebula/90"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {t.feed.readMore}
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {/* Secondary Story Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {otherStories.map((story) => (
                <article key={story.id} className="star-card flex flex-col justify-between p-5">
                  <div>
                    <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-zinc-400">
                      <span>
                        {story.sourceCount} {t.feed.sourcesCount}
                      </span>
                      <span>{story.publishedAgo}</span>
                    </div>
                    <h2 className="font-display text-base font-semibold leading-snug text-white">
                      {locale === "VI" ? story.titleVi : story.titleEn}
                    </h2>
                    <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-zinc-400">
                      {(locale === "VI" ? story.tldrVi : story.tldrEn)[0]}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="font-mono text-[11px] text-starlight">
                      {story.sources.slice(0, 2).join(" • ")}
                    </span>
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1 text-xs font-medium text-nebula-glow hover:text-white"
                    >
                      360° <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Right Sidebar: Content Gate CTA & Telemetry */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="star-card border-nebula/30 bg-gradient-to-b from-nebula/15 to-starcard/90 p-6">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-nebula/20 text-nebula-glow">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">
                {t.feed.gatedTitle}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                {t.feed.gatedDesc}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Link
                  href="/login"
                  className="flex items-center justify-center rounded-xl bg-nebula py-2.5 text-xs font-semibold text-white transition hover:bg-nebula/90"
                >
                  {t.nav.login} (Google / Facebook / GitHub)
                </Link>
                <Link
                  href="/onboarding"
                  className="flex items-center justify-center rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
                >
                  {t.auth.demoNewUser}
                </Link>
              </div>
            </div>

            <div className="star-card p-5">
              <h3 className="font-display text-sm font-semibold text-white">
                {t.feed.topMovers}
              </h3>
              <div className="mt-4 space-y-3">
                {[
                  { tag: "#FullstackHCM2026", delta: "+340%" },
                  { tag: "#MetroSo1", delta: "+215%" },
                  { tag: "#GeminiFlash", delta: "+180%" },
                  { tag: "#ServerlessLowCost", delta: "+125%" },
                ].map((item) => (
                  <div
                    key={item.tag}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-zinc-200">{item.tag}</span>
                    <span className="font-mono text-aurora">{item.delta}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[11px] text-zinc-400">
                <span>Cosmic Share Card 9:16</span>
                <Share2 className="h-3.5 w-3.5 text-starlight" />
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
