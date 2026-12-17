import { and, count, desc, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { getDb } from "@/be/db";
import {
  aiUsageLogs,
  bookmarks,
  planets,
  sourceArticles,
  sources,
  storyChatMessages,
  storyClusters,
  userInteractions,
  userPlanets,
  users,
} from "@/be/db/schema";
import { getSources as getLocalSources, getStories as getLocalStories, getStoreSnapshot } from "./store";

export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const VN_WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

export interface VnDayBucket {
  dateKey: string;
  label: string;
  startUtc: Date;
  endUtc: Date;
}

export interface DailyAnalyticsPoint {
  date: string;
  day: string;
  views: number;
  interactions: number;
  shares: number;
  newStories: number;
  aiCalls: number;
}

export interface TopicBreakdownItem {
  slug: string;
  nameVi: string;
  nameEn: string;
  storyCount: number;
  interactionCount: number;
  bookmarkCount: number;
}

export interface TopStoryItem {
  id: string;
  title: string;
  planetSlug: string;
  planetNameVi: string;
  planetNameEn: string;
  views: number;
  interactions: number;
  bookmarks: number;
  sourceCount: number;
  heatScore: number;
  publishedAt: string;
}

export interface AdminAnalyticsDTO {
  generatedAt: string;
  source: "neon" | "memory";
  kpis: {
    totalUsers: number;
    adminCount: number;
    bannedCount: number;
    activeUsers24h: number;
    activeUsers7d: number;
    newUsers7d: number;
    totalStories: number;
    publishedStories: number;
    pinnedStories: number;
    storiesToday: number;
    totalSources: number;
    activeSources: number;
    totalSourceArticles: number;
    totalBookmarks: number;
    totalChatMessages: number;
    totalInteractions7d: number;
    views7d: number;
    shares7d: number;
    aiCallsToday: number;
    aiCalls7d: number;
    aiCallsTotal: number;
    aiDailyQuota: number;
    tokensToday: number;
    tokens7d: number;
    promptTokens7d: number;
    completionTokens7d: number;
    tiers: {
      hot: number;
      warm: number;
      cold: number;
      vectorCount: number;
    };
  };
  byOperation7d: Array<{ operation: string; calls: number; tokens: number }>;
  dailySeries: DailyAnalyticsPoint[];
  topicBreakdown: TopicBreakdownItem[];
  topStories: TopStoryItem[];
}

export type PeakHourSlot = "MORNING" | "MIDDAY" | "EVENING" | "NIGHT" | "NEW";

export interface UserWeeklyActivityPoint {
  date: string;
  day: string;
  reads: number;
  bookmarks: number;
  aiChats: number;
  shares: number;
  totalSignals: number;
  active: boolean;
}

export interface UserTopicAffinityItem {
  slug: string;
  nameVi: string;
  nameEn: string;
  colorHex: string;
  readCount: number;
  bookmarkCount: number;
  weight: number;
  affinityPct: number;
}

export interface UserReadingHabitsDTO {
  generatedAt: string;
  streakCount: number;
  readToday: boolean;
  activeDays7d: number;
  totalReads: number;
  reads7d: number;
  totalBookmarks: number;
  totalShares: number;
  totalAiChats: number;
  preferredTone: "TLDR" | "ELI5" | "DEEP";
  memberSince: string | null;
  peakHourSlot: PeakHourSlot;
  peakHourVn: number | null;
  slotCounts: {
    morning: number;
    midday: number;
    evening: number;
    night: number;
  };
  weeklyActivity: UserWeeklyActivityPoint[];
  topTopics: UserTopicAffinityItem[];
}

export function getVnDateKey(date: Date): string {
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vn.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getStartOfVnDayUtc(now: Date = new Date()): Date {
  const vn = new Date(now.getTime() + VN_OFFSET_MS);
  vn.setUTCHours(0, 0, 0, 0);
  return new Date(vn.getTime() - VN_OFFSET_MS);
}

/**
 * Builds 7 contiguous calendar day buckets in Vietnam timezone (UTC+7) ending today.
 */
export function buildVnLast7DaysWindow(now: Date = new Date()): VnDayBucket[] {
  const todayStartUtc = getStartOfVnDayUtc(now);
  const buckets: VnDayBucket[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const startUtc = new Date(todayStartUtc.getTime() - offset * DAY_MS);
    const endUtc = new Date(startUtc.getTime() + DAY_MS);
    const vn = new Date(startUtc.getTime() + VN_OFFSET_MS);
    const dateKey = getVnDateKey(startUtc);
    const dd = String(vn.getUTCDate()).padStart(2, "0");
    const mm = String(vn.getUTCMonth() + 1).padStart(2, "0");
    const weekday = VN_WEEKDAYS[vn.getUTCDay()];
    buckets.push({
      dateKey,
      label: `${weekday} ${dd}/${mm}`,
      startUtc,
      endUtc,
    });
  }

  return buckets;
}

/**
 * Computes updated daily reading streak in Vietnam timezone (UTC+7).
 */
export function computeNextStreak(
  prevActiveAt: Date | null,
  currentStreak: number,
  now: Date = new Date()
): number {
  const currentDayIdx = Math.floor((now.getTime() + VN_OFFSET_MS) / DAY_MS);
  if (!prevActiveAt) return Math.max(1, currentStreak);

  const prevDayIdx = Math.floor((prevActiveAt.getTime() + VN_OFFSET_MS) / DAY_MS);
  if (currentDayIdx === prevDayIdx) {
    return Math.max(1, currentStreak);
  }
  if (currentDayIdx - prevDayIdx === 1) {
    return Math.max(1, currentStreak + 1);
  }
  return 1;
}

/**
 * Computes consecutive daily reading streak in Vietnam timezone (UTC+7)
 * from active day indices (each day = Math.floor((ts + VN_OFFSET_MS) / DAY_MS)).
 */
export function calculateReadingStreakFromDays(
  activeDayIndices: Iterable<number>,
  now: Date = new Date()
): { streakCount: number; readToday: boolean } {
  const todayIdx = Math.floor((now.getTime() + VN_OFFSET_MS) / DAY_MS);
  const daySet = new Set<number>(activeDayIndices);
  const readToday = daySet.has(todayIdx);

  if (!readToday && !daySet.has(todayIdx - 1)) {
    return { streakCount: 0, readToday: false };
  }

  let cursor = readToday ? todayIdx : todayIdx - 1;
  let streakCount = 0;
  while (daySet.has(cursor)) {
    streakCount += 1;
    cursor -= 1;
  }

  return { streakCount, readToday };
}

/**
 * Synchronizes users.streakCount from real reading/engagement tables
 * (user_interactions, bookmarks, story_chat_messages) without letting logins break streaks.
 */
export async function syncUserReadingStreak(
  userId: string,
  now: Date = new Date(),
  opts?: { touchLastActive?: boolean; currentDbStreak?: number }
): Promise<{ streakCount: number; readToday: boolean }> {
  const db = getDb();
  if (!db) {
    return { streakCount: 0, readToday: false };
  }

  try {
    const cutoffUtc = new Date(now.getTime() - 120 * DAY_MS);
    const [interactionRows, bookmarkRows, chatRows] = await Promise.all([
      db
        .select({ createdAt: userInteractions.createdAt })
        .from(userInteractions)
        .where(and(eq(userInteractions.userId, userId), gte(userInteractions.createdAt, cutoffUtc))),
      db
        .select({ createdAt: bookmarks.createdAt })
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, userId), gte(bookmarks.createdAt, cutoffUtc))),
      db
        .select({ createdAt: storyChatMessages.createdAt })
        .from(storyChatMessages)
        .where(
          and(
            eq(storyChatMessages.userId, userId),
            eq(storyChatMessages.role, "user"),
            gte(storyChatMessages.createdAt, cutoffUtc)
          )
        ),
    ]);

    const indices: number[] = [];
    for (const r of interactionRows) {
      indices.push(Math.floor((new Date(r.createdAt).getTime() + VN_OFFSET_MS) / DAY_MS));
    }
    for (const r of bookmarkRows) {
      indices.push(Math.floor((new Date(r.createdAt).getTime() + VN_OFFSET_MS) / DAY_MS));
    }
    for (const r of chatRows) {
      indices.push(Math.floor((new Date(r.createdAt).getTime() + VN_OFFSET_MS) / DAY_MS));
    }

    const result = calculateReadingStreakFromDays(indices, now);

    if (opts?.touchLastActive) {
      await db
        .update(users)
        .set({
          streakCount: result.streakCount,
          lastActiveAt: now,
          updatedAt: now,
        })
        .where(eq(users.id, userId));
    } else if (
      typeof opts?.currentDbStreak !== "number" ||
      result.streakCount !== opts.currentDbStreak
    ) {
      await db
        .update(users)
        .set({ streakCount: result.streakCount })
        .where(eq(users.id, userId));
    }

    return result;
  } catch {
    return { streakCount: opts?.currentDbStreak ?? 0, readToday: false };
  }
}

/**
 * Adjusts user_planets.weight for a followed topic (clamped to [0.4, 2.5]).
 */
export async function boostUserPlanetWeight(
  userId: string,
  planetId: string,
  delta: number
): Promise<{ slug: string; weight: number } | null> {
  const db = getDb();
  if (!db) return null;

  try {
    const [row] = await db
      .select({ slug: planets.slug, weight: userPlanets.weight })
      .from(userPlanets)
      .innerJoin(planets, eq(userPlanets.planetId, planets.id))
      .where(and(eq(userPlanets.userId, userId), eq(userPlanets.planetId, planetId)))
      .limit(1);

    if (!row) return null;

    const nextWeight =
      Math.round(Math.min(2.5, Math.max(0.4, Number(row.weight) + delta)) * 100) / 100;

    await db
      .update(userPlanets)
      .set({ weight: nextWeight })
      .where(and(eq(userPlanets.userId, userId), eq(userPlanets.planetId, planetId)));

    return { slug: row.slug, weight: nextWeight };
  } catch {
    return null;
  }
}

export async function fetchAdminAnalytics(): Promise<AdminAnalyticsDTO> {
  const now = new Date();
  const window7d = buildVnLast7DaysWindow(now);
  const startOf7dUtc = window7d[0].startUtc;
  const startOfTodayVnUtc = window7d[6].startUtc;
  const cutoff24h = new Date(now.getTime() - DAY_MS);
  const todayKey = window7d[6].dateKey;

  const db = getDb();
  if (!db) {
    const snapshot = getStoreSnapshot();
    const localStories = getLocalStories();
    const localSources = getLocalSources();
    return {
      generatedAt: now.toISOString(),
      source: "memory",
      kpis: {
        totalUsers: 0,
        adminCount: 0,
        bannedCount: 0,
        activeUsers24h: 0,
        activeUsers7d: 0,
        newUsers7d: 0,
        totalStories: localStories.length,
        publishedStories: localStories.length,
        pinnedStories: 0,
        storiesToday: 0,
        totalSources: localSources.length,
        activeSources: localSources.filter((s) => s.active).length,
        totalSourceArticles: 0,
        totalBookmarks: 0,
        totalChatMessages: 0,
        totalInteractions7d: 0,
        views7d: 0,
        shares7d: 0,
        aiCallsToday: snapshot.aiCallsToday,
        aiCalls7d: snapshot.aiCallsToday,
        aiCallsTotal: snapshot.aiCallsToday,
        aiDailyQuota: 1500,
        tokensToday: 0,
        tokens7d: 0,
        promptTokens7d: 0,
        completionTokens7d: 0,
        tiers: {
          hot: localStories.length,
          warm: 0,
          cold: 0,
          vectorCount: 0,
        },
      },
      byOperation7d: [],
      dailySeries: window7d.map((b) => ({
        date: b.dateKey,
        day: b.label,
        views: 0,
        interactions: 0,
        shares: 0,
        newStories: 0,
        aiCalls: b.dateKey === todayKey ? snapshot.aiCallsToday : 0,
      })),
      topicBreakdown: [],
      topStories: [],
    };
  }

  const [
    [totalUsersRow],
    [adminUsersRow],
    [bannedUsersRow],
    [active24hRow],
    [active7dRow],
    [newUsers7dRow],
    [totalStoriesRow],
    [publishedStoriesRow],
    [pinnedStoriesRow],
    [storiesTodayRow],
    [totalSourcesRow],
    [activeSourcesRow],
    [totalArticlesRow],
    [totalBookmarksRow],
    [totalChatRow],
    [vectorCountRow],
    [aiTotalRow],
    tierRows,
    aiRows7d,
    interactionRows7d,
    storyRows7d,
    planetRows,
    storyCountByPlanet,
    bookmarkCountByPlanet,
    interactionCountByPlanet,
    recentStories,
    viewCountsByCluster,
    bookmarkCountsByCluster,
  ] = await Promise.all([
    db.select({ value: count() }).from(users),
    db.select({ value: count() }).from(users).where(eq(users.role, "ADMIN")),
    db.select({ value: count() }).from(users).where(eq(users.isBanned, true)),
    db.select({ value: count() }).from(users).where(gte(users.lastActiveAt, cutoff24h)),
    db.select({ value: count() }).from(users).where(gte(users.lastActiveAt, startOf7dUtc)),
    db.select({ value: count() }).from(users).where(gte(users.createdAt, startOf7dUtc)),
    db.select({ value: count() }).from(storyClusters),
    db.select({ value: count() }).from(storyClusters).where(eq(storyClusters.status, "PUBLISHED")),
    db.select({ value: count() }).from(storyClusters).where(eq(storyClusters.isPinned, true)),
    db.select({ value: count() }).from(storyClusters).where(gte(storyClusters.publishedAt, startOfTodayVnUtc)),
    db.select({ value: count() }).from(sources),
    db.select({ value: count() }).from(sources).where(eq(sources.isActive, true)),
    db.select({ value: count() }).from(sourceArticles),
    db.select({ value: count() }).from(bookmarks),
    db.select({ value: count() }).from(storyChatMessages).where(eq(storyChatMessages.role, "user")),
    db.select({ value: count() }).from(storyClusters).where(isNotNull(storyClusters.embedding)),
    db.select({ value: count() }).from(aiUsageLogs),
    db.select({ tier: storyClusters.tier, total: count() }).from(storyClusters).groupBy(storyClusters.tier),
    db
      .select({
        operation: aiUsageLogs.operation,
        promptTokens: aiUsageLogs.promptTokens,
        completionTokens: aiUsageLogs.completionTokens,
        createdAt: aiUsageLogs.createdAt,
      })
      .from(aiUsageLogs)
      .where(gte(aiUsageLogs.createdAt, startOf7dUtc)),
    db
      .select({
        action: userInteractions.action,
        createdAt: userInteractions.createdAt,
      })
      .from(userInteractions)
      .where(gte(userInteractions.createdAt, startOf7dUtc)),
    db
      .select({ publishedAt: storyClusters.publishedAt })
      .from(storyClusters)
      .where(gte(storyClusters.publishedAt, startOf7dUtc)),
    db
      .select({
        id: planets.id,
        slug: planets.slug,
        nameVi: planets.nameVi,
        nameEn: planets.nameEn,
      })
      .from(planets)
      .orderBy(planets.sortOrder),
    db
      .select({ planetId: storyClusters.planetId, total: count() })
      .from(storyClusters)
      .groupBy(storyClusters.planetId),
    db
      .select({ planetId: storyClusters.planetId, total: count() })
      .from(bookmarks)
      .innerJoin(storyClusters, eq(bookmarks.clusterId, storyClusters.id))
      .groupBy(storyClusters.planetId),
    db
      .select({ planetId: storyClusters.planetId, total: count() })
      .from(userInteractions)
      .innerJoin(storyClusters, eq(userInteractions.clusterId, storyClusters.id))
      .groupBy(storyClusters.planetId),
    db
      .select({
        id: storyClusters.id,
        title: storyClusters.title,
        planetSlug: planets.slug,
        planetNameVi: planets.nameVi,
        planetNameEn: planets.nameEn,
        sourceCount: storyClusters.sourceCount,
        heatScore: storyClusters.heatScore,
        publishedAt: storyClusters.publishedAt,
      })
      .from(storyClusters)
      .innerJoin(planets, eq(storyClusters.planetId, planets.id))
      .orderBy(desc(storyClusters.heatScore), desc(storyClusters.publishedAt))
      .limit(50),
    db
      .select({
        clusterId: userInteractions.clusterId,
        action: userInteractions.action,
        total: count(),
      })
      .from(userInteractions)
      .where(inArray(userInteractions.action, ["VIEW", "SWIPE_RIGHT", "LIKE", "SHARE"]))
      .groupBy(userInteractions.clusterId, userInteractions.action),
    db
      .select({ clusterId: bookmarks.clusterId, total: count() })
      .from(bookmarks)
      .groupBy(bookmarks.clusterId),
  ]);

  const seriesMap = new Map<string, DailyAnalyticsPoint>(
    window7d.map((b) => [
      b.dateKey,
      {
        date: b.dateKey,
        day: b.label,
        views: 0,
        interactions: 0,
        shares: 0,
        newStories: 0,
        aiCalls: 0,
      },
    ])
  );

  let views7d = 0;
  let shares7d = 0;
  for (const row of interactionRows7d) {
    const key = getVnDateKey(new Date(row.createdAt));
    const bucket = seriesMap.get(key);
    if (bucket) {
      bucket.interactions += 1;
      if (row.action === "VIEW") {
        bucket.views += 1;
        views7d += 1;
      } else if (row.action === "SHARE") {
        bucket.shares += 1;
        shares7d += 1;
      }
    }
  }

  for (const row of storyRows7d) {
    const key = getVnDateKey(new Date(row.publishedAt));
    const bucket = seriesMap.get(key);
    if (bucket) {
      bucket.newStories += 1;
    }
  }

  let aiCallsToday = 0;
  let tokensToday = 0;
  let promptTokens7d = 0;
  let completionTokens7d = 0;
  const opMap = new Map<string, { operation: string; calls: number; tokens: number }>();

  for (const row of aiRows7d) {
    const rowDate = new Date(row.createdAt);
    const key = getVnDateKey(rowDate);
    const bucket = seriesMap.get(key);
    if (bucket) {
      bucket.aiCalls += 1;
    }
    const pTokens = Number(row.promptTokens || 0);
    const cTokens = Number(row.completionTokens || 0);
    const totalTokens = pTokens + cTokens;
    promptTokens7d += pTokens;
    completionTokens7d += cTokens;

    if (key === todayKey) {
      aiCallsToday += 1;
      tokensToday += totalTokens;
    }

    const existingOp = opMap.get(row.operation) ?? {
      operation: row.operation,
      calls: 0,
      tokens: 0,
    };
    existingOp.calls += 1;
    existingOp.tokens += totalTokens;
    opMap.set(row.operation, existingOp);
  }

  const tiers = { hot: 0, warm: 0, cold: 0, vectorCount: Number(vectorCountRow?.value ?? 0) };
  for (const row of tierRows) {
    if (row.tier === "HOT") tiers.hot = Number(row.total);
    else if (row.tier === "WARM") tiers.warm = Number(row.total);
    else if (row.tier === "COLD") tiers.cold = Number(row.total);
  }

  const storyPlanetMap = new Map(storyCountByPlanet.map((r) => [r.planetId, Number(r.total)]));
  const bmPlanetMap = new Map(bookmarkCountByPlanet.map((r) => [r.planetId, Number(r.total)]));
  const intPlanetMap = new Map(interactionCountByPlanet.map((r) => [r.planetId, Number(r.total)]));

  const topicBreakdown: TopicBreakdownItem[] = planetRows
    .map((p) => ({
      slug: p.slug,
      nameVi: p.nameVi,
      nameEn: p.nameEn,
      storyCount: storyPlanetMap.get(p.id) ?? 0,
      interactionCount: intPlanetMap.get(p.id) ?? 0,
      bookmarkCount: bmPlanetMap.get(p.id) ?? 0,
    }))
    .sort((a, b) => b.storyCount - a.storyCount || b.interactionCount - a.interactionCount);

  const clusterViewMap = new Map<string, number>();
  const clusterInteractionMap = new Map<string, number>();
  for (const r of viewCountsByCluster) {
    const n = Number(r.total);
    clusterInteractionMap.set(r.clusterId, (clusterInteractionMap.get(r.clusterId) ?? 0) + n);
    if (r.action === "VIEW") {
      clusterViewMap.set(r.clusterId, (clusterViewMap.get(r.clusterId) ?? 0) + n);
    }
  }
  const clusterBmMap = new Map(bookmarkCountsByCluster.map((r) => [r.clusterId, Number(r.total)]));

  const topStories: TopStoryItem[] = recentStories
    .map((s) => {
      const views = clusterViewMap.get(s.id) ?? 0;
      const interactions = clusterInteractionMap.get(s.id) ?? 0;
      const bm = clusterBmMap.get(s.id) ?? 0;
      return {
        id: s.id,
        title: s.title,
        planetSlug: s.planetSlug,
        planetNameVi: s.planetNameVi,
        planetNameEn: s.planetNameEn,
        views,
        interactions,
        bookmarks: bm,
        sourceCount: s.sourceCount,
        heatScore: Number(s.heatScore),
        publishedAt: new Date(s.publishedAt).toISOString(),
        _score: interactions * 3 + bm * 5 + Number(s.heatScore) * 0.01,
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 5)
    .map(({ _score, ...rest }) => rest);

  return {
    generatedAt: now.toISOString(),
    source: "neon",
    kpis: {
      totalUsers: Number(totalUsersRow?.value ?? 0),
      adminCount: Number(adminUsersRow?.value ?? 0),
      bannedCount: Number(bannedUsersRow?.value ?? 0),
      activeUsers24h: Number(active24hRow?.value ?? 0),
      activeUsers7d: Number(active7dRow?.value ?? 0),
      newUsers7d: Number(newUsers7dRow?.value ?? 0),
      totalStories: Number(totalStoriesRow?.value ?? 0),
      publishedStories: Number(publishedStoriesRow?.value ?? 0),
      pinnedStories: Number(pinnedStoriesRow?.value ?? 0),
      storiesToday: Number(storiesTodayRow?.value ?? 0),
      totalSources: Number(totalSourcesRow?.value ?? 0),
      activeSources: Number(activeSourcesRow?.value ?? 0),
      totalSourceArticles: Number(totalArticlesRow?.value ?? 0),
      totalBookmarks: Number(totalBookmarksRow?.value ?? 0),
      totalChatMessages: Number(totalChatRow?.value ?? 0),
      totalInteractions7d: interactionRows7d.length,
      views7d,
      shares7d,
      aiCallsToday,
      aiCalls7d: aiRows7d.length,
      aiCallsTotal: Number(aiTotalRow?.value ?? 0),
      aiDailyQuota: 1500,
      tokensToday,
      tokens7d: promptTokens7d + completionTokens7d,
      promptTokens7d,
      completionTokens7d,
      tiers,
    },
    byOperation7d: Array.from(opMap.values()).sort((a, b) => b.calls - a.calls),
    dailySeries: window7d.map((b) => seriesMap.get(b.dateKey)!),
    topicBreakdown,
    topStories,
  };
}

export async function fetchUserReadingHabits(userId: string): Promise<UserReadingHabitsDTO> {
  const now = new Date();
  const window7d = buildVnLast7DaysWindow(now);
  const startOf7dUtc = window7d[0].startUtc;

  const emptyWeekly: UserWeeklyActivityPoint[] = window7d.map((b) => ({
    date: b.dateKey,
    day: b.label,
    reads: 0,
    bookmarks: 0,
    aiChats: 0,
    shares: 0,
    totalSignals: 0,
    active: false,
  }));

  const db = getDb();
  if (!db) {
    return {
      generatedAt: now.toISOString(),
      streakCount: 0,
      readToday: false,
      activeDays7d: 0,
      totalReads: 0,
      reads7d: 0,
      totalBookmarks: 0,
      totalShares: 0,
      totalAiChats: 0,
      preferredTone: "TLDR",
      memberSince: null,
      peakHourSlot: "NEW",
      peakHourVn: null,
      slotCounts: { morning: 0, midday: 0, evening: 0, night: 0 },
      weeklyActivity: emptyWeekly,
      topTopics: [],
    };
  }

  const [
    [userRow],
    streak,
    interactionRows,
    bookmarkRows,
    chatRows,
    followedPlanets,
  ] = await Promise.all([
    db
      .select({
        preferredTone: users.preferredTone,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
    syncUserReadingStreak(userId, now, { touchLastActive: false }),
    db
      .select({
        action: userInteractions.action,
        createdAt: userInteractions.createdAt,
        planetSlug: planets.slug,
        planetNameVi: planets.nameVi,
        planetNameEn: planets.nameEn,
        colorHex: planets.colorHex,
      })
      .from(userInteractions)
      .innerJoin(storyClusters, eq(userInteractions.clusterId, storyClusters.id))
      .innerJoin(planets, eq(storyClusters.planetId, planets.id))
      .where(eq(userInteractions.userId, userId)),
    db
      .select({
        createdAt: bookmarks.createdAt,
        planetSlug: planets.slug,
        planetNameVi: planets.nameVi,
        planetNameEn: planets.nameEn,
        colorHex: planets.colorHex,
      })
      .from(bookmarks)
      .innerJoin(storyClusters, eq(bookmarks.clusterId, storyClusters.id))
      .innerJoin(planets, eq(storyClusters.planetId, planets.id))
      .where(eq(bookmarks.userId, userId)),
    db
      .select({
        createdAt: storyChatMessages.createdAt,
      })
      .from(storyChatMessages)
      .where(and(eq(storyChatMessages.userId, userId), eq(storyChatMessages.role, "user"))),
    db
      .select({
        slug: planets.slug,
        nameVi: planets.nameVi,
        nameEn: planets.nameEn,
        colorHex: planets.colorHex,
        weight: userPlanets.weight,
      })
      .from(userPlanets)
      .innerJoin(planets, eq(userPlanets.planetId, planets.id))
      .where(eq(userPlanets.userId, userId)),
  ]);

  const weeklyMap = new Map<string, UserWeeklyActivityPoint>(
    emptyWeekly.map((item) => [item.date, item])
  );

  const hourCounts = new Array<number>(24).fill(0);
  const slotCounts = { morning: 0, midday: 0, evening: 0, night: 0 };
  const recordTimestamp = (rawDate: Date | string) => {
    const d = new Date(rawDate);
    const vnHour = new Date(d.getTime() + VN_OFFSET_MS).getUTCHours();
    hourCounts[vnHour] += 1;
    if (vnHour >= 5 && vnHour <= 10) slotCounts.morning += 1;
    else if (vnHour >= 11 && vnHour <= 16) slotCounts.midday += 1;
    else if (vnHour >= 17 && vnHour <= 21) slotCounts.evening += 1;
    else slotCounts.night += 1;
  };

  const topicMap = new Map<
    string,
    {
      slug: string;
      nameVi: string;
      nameEn: string;
      colorHex: string;
      readCount: number;
      bookmarkCount: number;
      weight: number;
    }
  >();

  for (const fp of followedPlanets) {
    topicMap.set(fp.slug, {
      slug: fp.slug,
      nameVi: fp.nameVi,
      nameEn: fp.nameEn,
      colorHex: fp.colorHex,
      readCount: 0,
      bookmarkCount: 0,
      weight: Number(fp.weight),
    });
  }

  let totalReads = 0;
  let reads7d = 0;
  let totalShares = 0;

  for (const row of interactionRows) {
    const createdAt = new Date(row.createdAt);
    recordTimestamp(createdAt);

    if (row.action === "VIEW") {
      totalReads += 1;
      if (createdAt >= startOf7dUtc) reads7d += 1;
    } else if (row.action === "SHARE") {
      totalShares += 1;
    }

    const bucket = weeklyMap.get(getVnDateKey(createdAt));
    if (bucket) {
      if (row.action === "VIEW") bucket.reads += 1;
      else if (row.action === "SHARE") bucket.shares += 1;
      bucket.totalSignals += 1;
      bucket.active = true;
    }

    if (row.action === "VIEW" || row.action === "SHARE" || row.action === "LIKE") {
      const existing = topicMap.get(row.planetSlug) ?? {
        slug: row.planetSlug,
        nameVi: row.planetNameVi,
        nameEn: row.planetNameEn,
        colorHex: row.colorHex,
        readCount: 0,
        bookmarkCount: 0,
        weight: 1.0,
      };
      existing.readCount += 1;
      topicMap.set(row.planetSlug, existing);
    }
  }

  for (const row of bookmarkRows) {
    const createdAt = new Date(row.createdAt);
    recordTimestamp(createdAt);

    const bucket = weeklyMap.get(getVnDateKey(createdAt));
    if (bucket) {
      bucket.bookmarks += 1;
      bucket.totalSignals += 1;
      bucket.active = true;
    }

    const existing = topicMap.get(row.planetSlug) ?? {
      slug: row.planetSlug,
      nameVi: row.planetNameVi,
      nameEn: row.planetNameEn,
      colorHex: row.colorHex,
      readCount: 0,
      bookmarkCount: 0,
      weight: 1.0,
    };
    existing.bookmarkCount += 1;
    topicMap.set(row.planetSlug, existing);
  }

  for (const row of chatRows) {
    const createdAt = new Date(row.createdAt);
    recordTimestamp(createdAt);

    const bucket = weeklyMap.get(getVnDateKey(createdAt));
    if (bucket) {
      bucket.aiChats += 1;
      bucket.totalSignals += 1;
      bucket.active = true;
    }
  }

  const totalTimestamps =
    slotCounts.morning + slotCounts.midday + slotCounts.evening + slotCounts.night;
  let peakHourVn: number | null = null;
  let peakHourSlot: PeakHourSlot = "NEW";

  if (totalTimestamps > 0) {
    let bestHour = 0;
    for (let h = 1; h < 24; h += 1) {
      if (hourCounts[h] > hourCounts[bestHour]) {
        bestHour = h;
      }
    }
    peakHourVn = bestHour;

    const slotPairs: Array<[PeakHourSlot, number]> = [
      ["MORNING", slotCounts.morning],
      ["MIDDAY", slotCounts.midday],
      ["EVENING", slotCounts.evening],
      ["NIGHT", slotCounts.night],
    ];
    slotPairs.sort((a, b) => b[1] - a[1]);
    peakHourSlot = slotPairs[0][0];
  }

  const scoredTopics = Array.from(topicMap.values())
    .map((t) => ({
      ...t,
      _score: t.readCount * 2 + t.bookmarkCount * 3 + t.weight,
    }))
    .sort((a, b) => b._score - a._score)
    .slice(0, 4);

  const maxTopicScore = Math.max(1, ...scoredTopics.map((t) => t._score));
  const topTopics: UserTopicAffinityItem[] = scoredTopics.map(({ _score, ...rest }) => ({
    ...rest,
    affinityPct: Math.max(12, Math.min(100, Math.round((_score / maxTopicScore) * 100))),
  }));

  const weeklyActivity = window7d.map((b) => weeklyMap.get(b.dateKey)!);
  const activeDays7d = weeklyActivity.filter((d) => d.active).length;

  return {
    generatedAt: now.toISOString(),
    streakCount: streak.streakCount,
    readToday: streak.readToday,
    activeDays7d,
    totalReads,
    reads7d,
    totalBookmarks: bookmarkRows.length,
    totalShares,
    totalAiChats: chatRows.length,
    preferredTone: userRow?.preferredTone ?? "TLDR",
    memberSince: userRow?.createdAt ? new Date(userRow.createdAt).toISOString() : null,
    peakHourSlot,
    peakHourVn,
    slotCounts,
    weeklyActivity,
    topTopics,
  };
}
