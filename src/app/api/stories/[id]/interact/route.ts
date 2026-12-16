import { NextRequest, NextResponse } from "next/server";
import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { storyClusters, userInteractions } from "@/be/db/schema";
import {
  boostUserPlanetWeight,
  getStartOfVnDayUtc,
  syncUserReadingStreak,
} from "@/be/services/analytics";
import { getCurrentAuth } from "@/be/services/auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const interactSchema = z.object({
  action: z.enum(["VIEW", "LIKE", "DISLIKE", "SHARE"]),
});

const WEIGHT_DELTA: Record<"VIEW" | "LIKE" | "DISLIKE" | "SHARE", number> = {
  VIEW: 0.04,
  LIKE: 0.12,
  SHARE: 0.12,
  DISLIKE: -0.1,
};

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ success: false, error: "Invalid story id" }, { status: 400 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 });
  }

  try {
    const body = await req.json();
    const parsed = interactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid action" },
        { status: 400 }
      );
    }

    const [story] = await db
      .select({ id: storyClusters.id, planetId: storyClusters.planetId })
      .from(storyClusters)
      .where(eq(storyClusters.id, id))
      .limit(1);

    if (!story) {
      return NextResponse.json({ success: false, error: "Story not found" }, { status: 404 });
    }

    const now = new Date();
    const startOfVnDayUtc = getStartOfVnDayUtc(now);

    const [existingToday] = await db
      .select({ id: userInteractions.id })
      .from(userInteractions)
      .where(
        and(
          eq(userInteractions.userId, auth.user.id),
          eq(userInteractions.clusterId, story.id),
          eq(userInteractions.action, parsed.data.action),
          gte(userInteractions.createdAt, startOfVnDayUtc)
        )
      )
      .limit(1);

    let updatedPlanet: { slug: string; weight: number } | null = null;
    if (!existingToday) {
      await db.insert(userInteractions).values({
        userId: auth.user.id,
        clusterId: story.id,
        action: parsed.data.action,
      });

      updatedPlanet = await boostUserPlanetWeight(
        auth.user.id,
        story.planetId,
        WEIGHT_DELTA[parsed.data.action]
      );
    }

    const streak = await syncUserReadingStreak(auth.user.id, now, {
      touchLastActive: true,
    });

    return NextResponse.json({
      success: true,
      data: {
        recorded: !existingToday,
        streakCount: streak.streakCount,
        readToday: streak.readToday,
        updatedPlanet,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to record interaction" },
      { status: 500 }
    );
  }
}
