import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { planets, storyClusters, userInteractions, userPlanets, users } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

const swipeItemSchema = z.object({
  storyId: z.string().uuid(),
  planetSlug: z.string(),
  action: z.enum(["SWIPE_RIGHT", "SWIPE_LEFT"]),
});

const onboardingSchema = z.object({
  planetSlugs: z.array(z.string()).min(1, "Vui lòng chọn ít nhất 1 chủ đề"),
  preferredTone: z.enum(["TLDR", "ELI5", "DEEP"]).default("TLDR"),
  swipes: z.array(swipeItemSchema).max(10).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 });
  }

  try {
    const body = await req.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const existingWeights = new Map<string, number>();
    const existingRows = await db
      .select({ slug: planets.slug, weight: userPlanets.weight })
      .from(userPlanets)
      .innerJoin(planets, eq(userPlanets.planetId, planets.id))
      .where(eq(userPlanets.userId, auth.user.id));

    for (const row of existingRows) {
      existingWeights.set(row.slug, Number(row.weight));
    }

    const planetRows = await db
      .select({ id: planets.id, slug: planets.slug })
      .from(planets)
      .where(inArray(planets.slug, parsed.data.planetSlugs));

    const computedWeights = new Map<string, number>();
    for (const p of planetRows) {
      computedWeights.set(
        p.slug,
        parsed.data.swipes?.length ? 1.0 : existingWeights.get(p.slug) ?? 1.0
      );
    }

    let interactionsRecorded = 0;
    if (parsed.data.swipes && parsed.data.swipes.length > 0) {
      for (const s of parsed.data.swipes) {
        if (!computedWeights.has(s.planetSlug)) continue;
        const current = computedWeights.get(s.planetSlug) ?? 1.0;
        const delta = s.action === "SWIPE_RIGHT" ? 0.35 : -0.15;
        const clamped = Math.round(Math.min(2.5, Math.max(0.4, current + delta)) * 100) / 100;
        computedWeights.set(s.planetSlug, clamped);
      }

      const uniqueStoryIds = Array.from(new Set(parsed.data.swipes.map((s) => s.storyId)));
      const validStories = await db
        .select({ id: storyClusters.id })
        .from(storyClusters)
        .where(inArray(storyClusters.id, uniqueStoryIds));
      const validSet = new Set(validStories.map((s) => s.id));

      const rowsToInsert = parsed.data.swipes
        .filter((s) => validSet.has(s.storyId))
        .map((s) => ({
          userId: auth.user.id,
          clusterId: s.storyId,
          action: s.action,
        }));

      if (rowsToInsert.length > 0) {
        await db.insert(userInteractions).values(rowsToInsert);
        interactionsRecorded = rowsToInsert.length;
      }
    }

    await db.delete(userPlanets).where(eq(userPlanets.userId, auth.user.id));

    if (planetRows.length > 0) {
      await db.insert(userPlanets).values(
        planetRows.map((p) => ({
          userId: auth.user.id,
          planetId: p.id,
          weight: computedWeights.get(p.slug) ?? 1.0,
        }))
      );
    }

    await db
      .update(users)
      .set({
        preferredTone: parsed.data.preferredTone,
        onboardingCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, auth.user.id));

    const planetWeights: Record<string, number> = {};
    for (const p of planetRows) {
      planetWeights[p.slug] = computedWeights.get(p.slug) ?? 1.0;
    }

    return NextResponse.json({
      success: true,
      data: {
        planetSlugs: planetRows.map((p) => p.slug),
        planetWeights,
        preferredTone: parsed.data.preferredTone,
        onboardingCompleted: true,
        interactionsRecorded,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to save onboarding" },
      { status: 500 }
    );
  }
}
