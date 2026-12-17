import crypto from "crypto";
import Parser from "rss-parser";
import { NextResponse } from "next/server";
import {
  fetchActiveGeminiKey,
  fetchSources,
  fetchStories,
  saveCrawledStories,
  saveSyncedSourcesStatus,
  updateStoryTranslations,
} from "@/be/services/data-service";
import { isUrlSeen, markUrlSeen } from "@/be/services/redis";
import {
  inferTopicFallback,
  isPromotionalOrDealArticle,
  summarizeArticleWithGemini,
} from "@/be/services/gemini";
import { removeVietnameseAccents } from "@/shared/search-normalizer";
import { StoryPreview } from "@/shared/mock-data";

const parser = new Parser({ timeout: 8000 });
const VIET_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const FALLBACK_IMAGES: Record<string, string> = {
  education: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80",
  sports: "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=1200&q=80",
  health: "https://images.unsplash.com/photo-1505576399279-565b52d4ac71?auto=format&fit=crop&w=1200&q=80",
  world: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80",
  "ai-tech": "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80",
  saigon: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=80",
  career: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80",
  finance: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=80",
  culture: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80",
  gaming: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80",
};

function extractImageFromHtml(html?: string): string | null {
  if (!html) return null;
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] || null;
}

function stripHtml(input?: string): string {
  if (!input) return "";
  return input.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function slugify(title: string): string {
  return removeVietnameseAccents(title)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

interface PendingArticle {
  sourceId: string;
  sourceName: string;
  planetSlug: string;
  link: string;
  urlHash: string;
  title: string;
  rawSnippet: string;
  coverImageUrl: string;
}

export async function POST() {
  const sources = await fetchSources();
  const activeSources = sources.filter((s) => s.active);
  const perSourceLimit = activeSources.length > 8 ? 1 : 2;
  const { key: hasGeminiKey } = await fetchActiveGeminiKey();

  const pendingArticles: PendingArticle[] = [];
  let adsFilteredCount = 0;

  // Step A: Fetch all active RSS feeds in parallel & deduplicate URLs
  const updatedSources = await Promise.all(
    sources.map(async (src) => {
      if (!src.active) return src;
      try {
        const feed = await parser.parseURL(src.url);
        const items = (feed.items || []).slice(0, perSourceLimit);
        let queuedForSource = 0;

        for (const item of items) {
          const link = item.link?.trim();
          const title = item.title?.trim();
          if (!link || !title) continue;

          const urlHash = crypto.createHash("sha256").update(link).digest("hex").slice(0, 24);
          if (await isUrlSeen(urlHash)) continue;
          await markUrlSeen(urlHash);

          const rawSnippet = stripHtml(item.contentSnippet || item.content || item.summary || title);
          if (isPromotionalOrDealArticle({ title, snippet: rawSnippet, url: link })) {
            adsFilteredCount += 1;
            continue;
          }
          const extractedImg =
            (item.enclosure?.url as string | undefined) ||
            extractImageFromHtml(item.content) ||
            FALLBACK_IMAGES[src.planetSlug] ||
            FALLBACK_IMAGES["ai-tech"];

          pendingArticles.push({
            sourceId: src.id,
            sourceName: src.name,
            planetSlug: src.planetSlug,
            link,
            urlHash,
            title,
            rawSnippet,
            coverImageUrl: extractedImg,
          });
          queuedForSource += 1;
        }

        return {
          ...src,
          lastStatus: "200 OK",
          articleCount: src.articleCount + queuedForSource,
        };
      } catch {
        return {
          ...src,
          lastStatus: "ERROR",
        };
      }
    })
  );

  // Step B: Summarize & translate new articles in small batches of 2
  const createdEntries: Array<{ story: StoryPreview; sourceId: string }> = [];
  let aiSummarizedCount = 0;

  for (let i = 0; i < pendingArticles.length; i += 2) {
    const batch = pendingArticles.slice(i, i + 2);
    const batchResults = await Promise.all(
      batch.map(async (art) => {
        const aiSummary = hasGeminiKey
          ? await summarizeArticleWithGemini({
              title: art.title,
              snippet: art.rawSnippet,
              sourceName: art.sourceName,
              fallbackPlanetSlug: art.planetSlug,
            })
          : null;

        if (aiSummary?.isAdvertisement) {
          adsFilteredCount += 1;
          return null;
        }

        if (aiSummary) aiSummarizedCount += 1;

        const finalTitleVi = aiSummary?.titleVi || art.title;
        if (
          isPromotionalOrDealArticle({
            title: finalTitleVi,
            snippet: aiSummary?.eli5Vi || art.rawSnippet,
            url: art.link,
          })
        ) {
          adsFilteredCount += 1;
          return null;
        }
        const resolvedPlanet =
          aiSummary?.planetSlug ||
          inferTopicFallback(finalTitleVi, art.rawSnippet, art.planetSlug);
        const story: StoryPreview = {
          id: `live-${art.urlHash.slice(0, 10)}`,
          slug: `${slugify(finalTitleVi)}-${art.urlHash.slice(0, 6)}`,
          planetSlug: resolvedPlanet,
          title: finalTitleVi,
          titleEn: aiSummary?.titleEn || art.title,
          titleUnaccent: removeVietnameseAccents(finalTitleVi),
          coverImageUrl: art.coverImageUrl,
          heatScore: Number((85 + Math.random() * 14).toFixed(1)),
          sourceCount: 1,
          publishedAtLabel: "Vừa cập nhật",
          tldrVi: aiSummary?.tldrVi || [
            art.rawSnippet.slice(0, 160) || art.title,
            `Nguồn gốc đăng tải từ ${art.sourceName}.`,
          ],
          tldrEn: aiSummary?.tldrEn || [
            art.rawSnippet.slice(0, 160) || art.title,
            `Originally published by ${art.sourceName}.`,
          ],
          eli5Vi:
            aiSummary?.eli5Vi ||
            art.rawSnippet.slice(0, 220) ||
            "Bài viết mới được tổng hợp từ nguồn RSS chính thống.",
          eli5En:
            aiSummary?.eli5En ||
            art.rawSnippet.slice(0, 220) ||
            "Fresh story synced directly from verified RSS feed.",
          whyItMattersVi: aiSummary?.whyItMattersVi,
          whyItMattersEn: aiSummary?.whyItMattersEn,
          deepDiveVi: aiSummary?.deepDiveVi,
          deepDiveEn: aiSummary?.deepDiveEn,
          sources: [{ name: art.sourceName, url: art.link }],
        };
        return { story, sourceId: art.sourceId };
      })
    );
    createdEntries.push(
      ...batchResults.filter(
        (entry): entry is { story: StoryPreview; sourceId: string } => entry !== null
      )
    );

    if (hasGeminiKey && i + 2 < pendingArticles.length) {
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  await saveSyncedSourcesStatus(updatedSources);
  if (createdEntries.length > 0) {
    await saveCrawledStories(createdEntries);
  }

  // Step C: Auto-repair & enrich up to 6 existing stories missing Vietnamese translation or deepDive analysis
  let repairedCount = 0;
  if (hasGeminiKey) {
    const existing = await fetchStories();
    const untranslatedIndices: number[] = [];
    for (let idx = 0; idx < existing.length; idx += 1) {
      const st = existing[idx];
      const missingVi = st.title === st.titleEn && !VIET_DIACRITIC_RE.test(st.title);
      const missingDeepDive = !st.deepDiveVi?.facts?.length;
      if (missingVi || missingDeepDive) {
        untranslatedIndices.push(idx);
        if (untranslatedIndices.length >= 6) break;
      }
    }

    if (untranslatedIndices.length > 0) {
      const updatedStories = [...existing];
      const changedIds: string[] = [];
      for (let i = 0; i < untranslatedIndices.length; i += 2) {
        const idxBatch = untranslatedIndices.slice(i, i + 2);
        await Promise.all(
          idxBatch.map(async (idx) => {
            const st = updatedStories[idx];
            const aiSummary = await summarizeArticleWithGemini({
              title: st.titleEn || st.title,
              snippet: st.eli5En || st.eli5Vi || st.tldrEn.join(" "),
              sourceName: st.sources[0]?.name || "News",
              fallbackPlanetSlug: st.planetSlug,
            });
            if (aiSummary) {
              updatedStories[idx] = {
                ...st,
                planetSlug: aiSummary.planetSlug || st.planetSlug,
                title: aiSummary.titleVi,
                titleEn: aiSummary.titleEn || st.titleEn,
                titleUnaccent: removeVietnameseAccents(aiSummary.titleVi),
                tldrVi: aiSummary.tldrVi,
                tldrEn: aiSummary.tldrEn || st.tldrEn,
                eli5Vi: aiSummary.eli5Vi,
                eli5En: aiSummary.eli5En || st.eli5En,
                whyItMattersVi: aiSummary.whyItMattersVi,
                whyItMattersEn: aiSummary.whyItMattersEn,
                deepDiveVi: aiSummary.deepDiveVi,
                deepDiveEn: aiSummary.deepDiveEn,
              };
              changedIds.push(st.id);
              repairedCount += 1;
            }
          })
        );
        if (i + 2 < untranslatedIndices.length) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }
      if (repairedCount > 0) {
        await updateStoryTranslations(updatedStories, changedIds);
      }
    }
  }

  return NextResponse.json({
    success: true,
    data: {
      sourcesScanned: activeSources.length,
      newStoriesAdded: createdEntries.length,
      aiSummarizedCount,
      adsFilteredCount,
      repairedCount,
      usedGemini: Boolean(hasGeminiKey),
      sources: updatedSources,
    },
  });
}
