import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/be/db";
import { planets, sourceArticles, storyClusters } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";
import {
  classifyStoriesBatchWithGemini,
  isPromotionalOrDealArticle,
} from "@/be/services/gemini";

export async function POST() {
  try {
    const auth = await getCurrentAuth();
    if (!auth || auth.user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Admin only" },
        { status: 403 }
      );
    }

    const db = getDb();
    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }
    const allPlanets = await db.select().from(planets);
    const planetIdBySlug = new Map(allPlanets.map((p) => [p.slug, p.id]));
    const planetSlugById = new Map(allPlanets.map((p) => [p.id, p.slug]));

    const stories = await db
      .select({
        id: storyClusters.id,
        title: storyClusters.title,
        eli5Summary: storyClusters.eli5Summary,
        tldrBullets: storyClusters.tldrBullets,
        planetId: storyClusters.planetId,
      })
      .from(storyClusters)
      .where(eq(storyClusters.status, "PUBLISHED"))
      .orderBy(desc(storyClusters.publishedAt))
      .limit(120);

    if (stories.length === 0) {
      return NextResponse.json({
        success: true,
        data: { totalChecked: 0, updatedCount: 0, hiddenAdsCount: 0, changes: [] },
      });
    }

    const articleUrls = await db
      .select({
        clusterId: sourceArticles.clusterId,
        originalUrl: sourceArticles.originalUrl,
      })
      .from(sourceArticles)
      .where(
        inArray(
          sourceArticles.clusterId,
          stories.map((s) => s.id)
        )
      );
    const urlByCluster = new Map<string, string>();
    for (const a of articleUrls) {
      if (!urlByCluster.has(a.clusterId)) urlByCluster.set(a.clusterId, a.originalUrl);
    }

    let hiddenAdsCount = 0;
    const editorialStories: typeof stories = [];
    for (const row of stories) {
      if (
        isPromotionalOrDealArticle({
          title: row.title,
          snippet: row.eli5Summary,
          url: urlByCluster.get(row.id),
        })
      ) {
        await db
          .update(storyClusters)
          .set({ status: "HIDDEN", updatedAt: new Date() })
          .where(eq(storyClusters.id, row.id));
        hiddenAdsCount += 1;
      } else {
        editorialStories.push(row);
      }
    }

    const classifications = await classifyStoriesBatchWithGemini(
      editorialStories.map((s) => ({
        id: s.id,
        title: s.title,
        summary: s.eli5Summary,
        bullets: s.tldrBullets,
      }))
    );

    const changes: Array<{
      id: string;
      title: string;
      fromSlug: string;
      toSlug: string;
    }> = [];

    for (const row of editorialStories) {
      const targetSlug = classifications[row.id];
      if (!targetSlug) continue;
      const targetPlanetId = planetIdBySlug.get(targetSlug);
      if (!targetPlanetId || targetPlanetId === row.planetId) continue;

      await db
        .update(storyClusters)
        .set({
          planetId: targetPlanetId,
          updatedAt: new Date(),
        })
        .where(eq(storyClusters.id, row.id));

      changes.push({
        id: row.id,
        title: row.title,
        fromSlug: planetSlugById.get(row.planetId) ?? "unknown",
        toSlug: targetSlug,
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        totalChecked: stories.length,
        updatedCount: changes.length,
        hiddenAdsCount,
        changes,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Failed to reclassify stories",
      },
      { status: 500 }
    );
  }
}
