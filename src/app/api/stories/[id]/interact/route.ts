import { NextRequest, NextResponse } from "next/server";
import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { storyClusters, userInteractions, userPlanets, users } from "@/be/db/schema";
import { computeNextStreak, getStartOfVnDayUtc } from "@/be/services/analytics";
import { getCurrentAuth } from "@/be/services/auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const interactSchema = z.object({
  action: z.enum(["VIEW", "LIKE", "DISLIKE", "SHARE"]),
});

const WEIGHT_DELTA: Record<"VIEW" | "LIKE" | "DISLIKE" | "SHARE", number> = {
  VIEW: 0.03,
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

    if (!existingToday) {
      await db.insert(userInteractions).values({
        userId: auth.user.id,
        clusterId: story.id,
        action: parsed.data.action,
      });

      const [userPlanetRow] = await db
        .select({ weight: userPlanets.weight })
        .from(userPlanets)
        .where(
          and(
            eq(userPlanets.userId, auth.user.id),
            eq(userPlanets.planetId, story.planetId)
          )
        )
        .limit(1);

      if (userPlanetRow) {
        const delta = WEIGHT_DELTA[parsed.data.action];
        const nextWeight =
          Math.round(Math.min(2.5, Math.max(0.4, Number(userPlanetRow.weight) + delta)) * 100) /
          100;
        await db
          .update(userPlanets)
          .set({ weight: nextWeight })
          .where(
            and(
              eq(userPlanets.userId, auth.user.id),
              eq(userPlanets.planetId, story.planetId)
            )
          );
      }
    }

    const [userRow] = await db
      .select({ lastActiveAt: users.lastActiveAt, streakCount: users.streakCount })
      .from(users)
      .where(eq(users.id, auth.user.id))
      .limit(1);

    const nextStreak = computeNextStreak(
      userRow?.lastActiveAt ? new Date(userRow.lastActiveAt) : null,
      userRow?.streakCount ?? 0,
      now
    );

    await db
      .update(users)
      .set({
        lastActiveAt: now,
        streakCount: nextStreak,
        updatedAt: now,
      })
      .where(eq(users.id, auth.user.id));

    return NextResponse.json({
      success: true,
      data: {
        recorded: !existingToday,
        streakCount: nextStreak,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to record interaction" },
      { status: 500 }
    );
  }
}
