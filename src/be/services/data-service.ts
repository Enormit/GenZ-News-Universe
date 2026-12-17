import crypto from "crypto";
import { and, count, desc, eq, gte, inArray } from "drizzle-orm";
import { getDb } from "@/be/db";
import {
  aiUsageLogs,
  planets,
  sourceArticles,
  sources,
  storyClusters,
  systemSettings,
} from "@/be/db/schema";
import { decryptSecret, encryptSecret } from "./crypto";
import { isPromotionalOrDealArticle } from "./gemini";
import { StoryPreview } from "@/shared/mock-data";
import {
  clearAdminGeminiKey,
  getActiveGeminiKey as getLocalActiveGeminiKey,
  getSources as getLocalSources,
  getStories as getLocalStories,
  getStoreSnapshot,
  incrementAiCalls as incrementLocalAiCalls,
  prependStories as prependLocalStories,
  replaceStories as replaceLocalStories,
  RssSourceConfig,
  saveAdminGeminiKey,
  saveSources as saveLocalSources,
} from "./store";

const GEMINI_SETTING_KEY = "GEMINI_API_KEY_ENCRYPTED";

function formatRelativeTimeVi(date: Date): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - date.getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ngày trước`;
}

// ─── Gemini Key & Usage ───────────────────────────────────────────────────────
export async function fetchActiveGeminiKey(): Promise<{
  key: string | null;
  source: "admin_encrypted" | "env" | "none";
}> {
  const db = getDb();
  if (!db) {
    return getLocalActiveGeminiKey();
  }

  try {
    const rows = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, GEMINI_SETTING_KEY))
      .limit(1);

    if (rows[0]?.valueEncrypted) {
      try {
        const decrypted = decryptSecret(rows[0].valueEncrypted).trim();
        if (decrypted) {
          return { key: decrypted, source: "admin_encrypted" };
        }
      } catch {
        // Fallback to env if decryption fails
      }
    }
  } catch {
    return getLocalActiveGeminiKey();
  }

  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey) {
    return { key: envKey, source: "env" };
  }
  return { key: null, source: "none" };
}

export async function persistAdminGeminiKey(plainKey: string): Promise<void> {
  const db = getDb();
  if (!db) {
    saveAdminGeminiKey(plainKey);
    return;
  }

  const encrypted = encryptSecret(plainKey.trim());
  await db
    .insert(systemSettings)
    .values({
      key: GEMINI_SETTING_KEY,
      valueEncrypted: encrypted,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        valueEncrypted: encrypted,
        updatedAt: new Date(),
      },
    });
}

export async function removeAdminGeminiKey(): Promise<void> {
  const db = getDb();
  if (!db) {
    clearAdminGeminiKey();
    return;
  }

  await db.delete(systemSettings).where(eq(systemSettings.key, GEMINI_SETTING_KEY));
}

function getStartOfUtcDay(): Date {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  return startOfDay;
}

export async function logAiUsage(
  operation: "SUMMARIZE" | "EMBED" | "CHAT" | "TRANSLATE" | "QUERY_REWRITE",
  model: string,
  meta?: { userId?: string; promptTokens?: number; completionTokens?: number }
): Promise<void> {
  const db = getDb();
  if (!db) {
    incrementLocalAiCalls(1);
    return;
  }

  try {
    await db.insert(aiUsageLogs).values({
      operation,
      model,
      userId: meta?.userId ?? null,
      promptTokens: meta?.promptTokens ?? 0,
      completionTokens: meta?.completionTokens ?? 0,
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function fetchAiCallsTodayCount(): Promise<number> {
  const db = getDb();
  if (!db) {
    return getStoreSnapshot().aiCallsToday;
  }

  try {
    const [row] = await db
      .select({ value: count() })
      .from(aiUsageLogs)
      .where(gte(aiUsageLogs.createdAt, getStartOfUtcDay()));
    return row?.value ?? 0;
  } catch {
    return getStoreSnapshot().aiCallsToday;
  }
}

export async function fetchUserChatCallsToday(userId: string): Promise<number> {
  const db = getDb();
  if (!db) return 0;

  try {
    const [row] = await db
      .select({ value: count() })
      .from(aiUsageLogs)
      .where(
        and(
          eq(aiUsageLogs.userId, userId),
          eq(aiUsageLogs.operation, "CHAT"),
          gte(aiUsageLogs.createdAt, getStartOfUtcDay())
        )
      );
    return row?.value ?? 0;
  } catch {
    return 0;
  }
}

export async function fetchGlobalChatCallsToday(): Promise<number> {
  const db = getDb();
  if (!db) return 0;

  try {
    const [row] = await db
      .select({ value: count() })
      .from(aiUsageLogs)
      .where(
        and(
          eq(aiUsageLogs.operation, "CHAT"),
          gte(aiUsageLogs.createdAt, getStartOfUtcDay())
        )
      );
    return row?.value ?? 0;
  } catch {
    return 0;
  }
}

// ─── RSS Sources ──────────────────────────────────────────────────────────────
export async function fetchSources(): Promise<RssSourceConfig[]> {
  const db = getDb();
  if (!db) {
    return getLocalSources();
  }

  try {
    const rows = await db
      .select({
        id: sources.id,
        name: sources.name,
        url: sources.feedUrl,
        planetSlug: planets.slug,
        active: sources.isActive,
        lastStatus: sources.lastStatus,
      })
      .from(sources)
      .innerJoin(planets, eq(sources.planetId, planets.id))
      .orderBy(sources.createdAt);

    if (rows.length === 0) {
      return getLocalSources();
    }

    const counts = await db
      .select({
        sourceId: sourceArticles.sourceId,
        total: count(),
      })
      .from(sourceArticles)
      .groupBy(sourceArticles.sourceId);

    const countMap = new Map(counts.map((c) => [c.sourceId, Number(c.total)]));

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      url: r.url,
      planetSlug: r.planetSlug,
      active: r.active,
      lastStatus: r.lastStatus || "READY",
      articleCount: countMap.get(r.id) ?? 0,
    }));
  } catch {
    return getLocalSources();
  }
}

export async function createSource(input: {
  name: string;
  url: string;
  planetSlug: string;
}): Promise<RssSourceConfig> {
  const db = getDb();
  if (!db) {
    const current = getLocalSources();
    const created: RssSourceConfig = {
      id: `src-${Date.now()}`,
      name: input.name.trim(),
      url: input.url.trim(),
      planetSlug: input.planetSlug,
      active: true,
      lastStatus: "READY",
      articleCount: 0,
    };
    saveLocalSources([created, ...current]);
    return created;
  }

  const planetRows = await db
    .select()
    .from(planets)
    .where(eq(planets.slug, input.planetSlug))
    .limit(1);

  const fallbackPlanet =
    planetRows[0] || (await db.select().from(planets).limit(1))[0];

  if (!fallbackPlanet) {
    throw new Error("Chưa có dữ liệu bảng planets. Hãy chạy npm run db:seed trước.");
  }

  let domain = "rss.local";
  try {
    domain = new URL(input.url).hostname;
  } catch {
    // keep default
  }

  const [inserted] = await db
    .insert(sources)
    .values({
      name: input.name.trim(),
      domain,
      feedUrl: input.url.trim(),
      sourceType: "RSS",
      planetId: fallbackPlanet.id,
      isActive: true,
      lastStatus: "READY",
    })
    .returning();

  return {
    id: inserted.id,
    name: inserted.name,
    url: inserted.feedUrl,
    planetSlug: fallbackPlanet.slug,
    active: inserted.isActive,
    lastStatus: inserted.lastStatus || "READY",
    articleCount: 0,
  };
}

export async function toggleSourceActive(
  id: string,
  explicitActive?: boolean
): Promise<RssSourceConfig[]> {
  const db = getDb();
  if (!db) {
    const current = getLocalSources();
    const updated = current.map((s) =>
      s.id === id
        ? { ...s, active: typeof explicitActive === "boolean" ? explicitActive : !s.active }
        : s
    );
    saveLocalSources(updated);
    return updated;
  }

  const [target] = await db.select().from(sources).where(eq(sources.id, id)).limit(1);
  if (target) {
    const nextActive = typeof explicitActive === "boolean" ? explicitActive : !target.isActive;
    await db.update(sources).set({ isActive: nextActive }).where(eq(sources.id, id));
  }
  return fetchSources();
}

export async function deleteSource(id: string): Promise<RssSourceConfig[]> {
  const db = getDb();
  if (!db) {
    const next = getLocalSources().filter((s) => s.id !== id);
    saveLocalSources(next);
    return next;
  }

  await db.delete(sources).where(eq(sources.id, id));
  return fetchSources();
}

export async function saveSyncedSourcesStatus(
  updatedSources: RssSourceConfig[]
): Promise<void> {
  const db = getDb();
  if (!db) {
    saveLocalSources(updatedSources);
    return;
  }

  await Promise.all(
    updatedSources.map((src) =>
      db
        .update(sources)
        .set({
          lastStatus: src.lastStatus,
          lastCrawledAt: new Date(),
        })
        .where(eq(sources.id, src.id))
    )
  );
}

// ─── Stories & Articles ───────────────────────────────────────────────────────
export async function fetchStories(): Promise<StoryPreview[]> {
  const db = getDb();
  if (!db) {
    return getLocalStories().filter(
      (s) =>
        !isPromotionalOrDealArticle({
          title: s.title,
          snippet: `${s.titleEn} ${s.eli5Vi}`,
          url: s.sources[0]?.url,
        })
    );
  }

  try {
    const clusterRows = await db
      .select({
        id: storyClusters.id,
        slug: storyClusters.slug,
        planetSlug: planets.slug,
        title: storyClusters.title,
        titleUnaccent: storyClusters.titleUnaccent,
        coverImageUrl: storyClusters.coverImageUrl,
        tldrBullets: storyClusters.tldrBullets,
        eli5Summary: storyClusters.eli5Summary,
        whyItMatters: storyClusters.whyItMatters,
        deepDiveJson: storyClusters.deepDiveJson,
        translationsJson: storyClusters.translationsJson,
        heatScore: storyClusters.heatScore,
        sourceCount: storyClusters.sourceCount,
        publishedAt: storyClusters.publishedAt,
      })
      .from(storyClusters)
      .innerJoin(planets, eq(storyClusters.planetId, planets.id))
      .where(eq(storyClusters.status, "PUBLISHED"))
      .orderBy(desc(storyClusters.publishedAt), desc(storyClusters.updatedAt))
      .limit(80);

    if (clusterRows.length === 0) {
      return getLocalStories();
    }

    const clusterIds = clusterRows.map((c) => c.id);
    const articleRows = await db
      .select({
        clusterId: sourceArticles.clusterId,
        sourceName: sources.name,
        originalUrl: sourceArticles.originalUrl,
      })
      .from(sourceArticles)
      .innerJoin(sources, eq(sourceArticles.sourceId, sources.id))
      .where(inArray(sourceArticles.clusterId, clusterIds));

    const linksByCluster = new Map<string, { name: string; url: string }[]>();
    for (const art of articleRows) {
      const list = linksByCluster.get(art.clusterId) || [];
      list.push({ name: art.sourceName, url: art.originalUrl });
      linksByCluster.set(art.clusterId, list);
    }

    return clusterRows
      .map((c) => {
        const en = c.translationsJson?.en;
        const links = linksByCluster.get(c.id) || [];
        return {
          id: c.id,
          slug: c.slug,
          planetSlug: c.planetSlug,
          title: c.title,
          titleEn: en?.title || c.title,
          titleUnaccent: c.titleUnaccent,
          coverImageUrl:
            c.coverImageUrl ||
            "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80",
          heatScore: Number(c.heatScore),
          sourceCount: Math.max(c.sourceCount, links.length || 1),
          publishedAtLabel: formatRelativeTimeVi(new Date(c.publishedAt)),
          tldrVi: c.tldrBullets,
          tldrEn: en?.tldrBullets || c.tldrBullets,
          eli5Vi: c.eli5Summary,
          eli5En: en?.eli5Summary || c.eli5Summary,
          whyItMattersVi: c.whyItMatters,
          whyItMattersEn: en?.whyItMatters || c.whyItMatters,
          deepDiveVi: c.deepDiveJson
            ? {
                facts: c.deepDiveJson.facts || [],
                perspectives: c.deepDiveJson.perspectives || [],
                outlook: c.deepDiveJson.outlook || "",
              }
            : undefined,
          deepDiveEn: en?.deepDiveJson
            ? {
                facts: en.deepDiveJson.facts || [],
                perspectives: en.deepDiveJson.perspectives || [],
                outlook: en.deepDiveJson.outlook || "",
              }
            : undefined,
          sources: links,
        };
      })
      .filter(
        (s) =>
          !isPromotionalOrDealArticle({
            title: s.title,
            snippet: `${s.titleEn} ${s.eli5Vi}`,
            url: s.sources[0]?.url,
          })
      );
  } catch {
    return getLocalStories();
  }
}

export async function saveCrawledStories(
  newStories: Array<{ story: StoryPreview; sourceId: string }>
): Promise<void> {
  if (newStories.length === 0) return;

  const db = getDb();
  if (!db) {
    prependLocalStories(newStories.map((item) => item.story));
    return;
  }

  const planetRows = await db.select().from(planets);
  const planetIdBySlug = new Map(planetRows.map((p) => [p.slug, p.id]));
  const fallbackPlanetId = planetRows[0]?.id;
  if (!fallbackPlanetId) return;

  for (const { story, sourceId } of newStories) {
    const planetId = planetIdBySlug.get(story.planetSlug) || fallbackPlanetId;
    const inserted = await db
      .insert(storyClusters)
      .values({
        slug: story.slug,
        planetId,
        title: story.title.slice(0, 240),
        titleUnaccent: story.titleUnaccent,
        coverImageUrl: story.coverImageUrl,
        tldrBullets: story.tldrVi,
        eli5Summary: story.eli5Vi,
        whyItMatters: story.whyItMattersVi || story.eli5Vi,
        deepDiveJson: story.deepDiveVi,
        translationsJson: {
          en: {
            title: story.titleEn,
            tldrBullets: story.tldrEn,
            eli5Summary: story.eli5En,
            whyItMatters: story.whyItMattersEn || story.eli5En,
            deepDiveJson: story.deepDiveEn,
          },
        },
        heatScore: story.heatScore,
        sourceCount: story.sourceCount,
        status: "PUBLISHED",
        tier: "HOT",
      })
      .onConflictDoNothing({ target: storyClusters.slug })
      .returning({ id: storyClusters.id });

    const clusterId = inserted[0]?.id;
    const firstSource = story.sources[0];
    if (clusterId && firstSource?.url) {
      const urlHash = crypto.createHash("sha256").update(firstSource.url).digest("hex").slice(0, 64);
      await db
        .insert(sourceArticles)
        .values({
          clusterId,
          sourceId,
          originalTitle: story.titleEn || story.title,
          originalUrl: firstSource.url,
          urlHash,
        })
        .onConflictDoNothing({ target: sourceArticles.originalUrl });
    }
  }
}

export async function updateStoryTranslations(
  updatedStories: StoryPreview[],
  changedIds: string[]
): Promise<void> {
  if (changedIds.length === 0) return;

  const db = getDb();
  if (!db) {
    replaceLocalStories(updatedStories);
    return;
  }

  const planetRows = await db.select().from(planets);
  const planetIdBySlug = new Map(planetRows.map((p) => [p.slug, p.id]));

  const changedSet = new Set(changedIds);
  for (const st of updatedStories) {
    if (!changedSet.has(st.id)) continue;
    const mappedPlanetId = planetIdBySlug.get(st.planetSlug);
    await db
      .update(storyClusters)
      .set({
        ...(mappedPlanetId ? { planetId: mappedPlanetId } : {}),
        title: st.title.slice(0, 240),
        titleUnaccent: st.titleUnaccent,
        tldrBullets: st.tldrVi,
        eli5Summary: st.eli5Vi,
        whyItMatters: st.whyItMattersVi || st.eli5Vi,
        deepDiveJson: st.deepDiveVi,
        translationsJson: {
          en: {
            title: st.titleEn,
            tldrBullets: st.tldrEn,
            eli5Summary: st.eli5En,
            whyItMatters: st.whyItMattersEn || st.eli5En,
            deepDiveJson: st.deepDiveEn,
          },
        },
        updatedAt: new Date(),
      })
      .where(eq(storyClusters.id, st.id));
  }
}
