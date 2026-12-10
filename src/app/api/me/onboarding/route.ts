import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { planets, userPlanets, users } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

const onboardingSchema = z.object({
  planetSlugs: z.array(z.string()).min(1, "Vui lòng chọn ít nhất 1 chủ đề"),
  preferredTone: z.enum(["TLDR", "ELI5", "DEEP"]).default("TLDR"),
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

    const planetRows = await db
      .select({ id: planets.id, slug: planets.slug })
      .from(planets)
      .where(inArray(planets.slug, parsed.data.planetSlugs));

    await db.delete(userPlanets).where(eq(userPlanets.userId, auth.user.id));

    if (planetRows.length > 0) {
      await db.insert(userPlanets).values(
        planetRows.map((p) => ({
          userId: auth.user.id,
          planetId: p.id,
          weight: 1.0,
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

    return NextResponse.json({
      success: true,
      data: {
        planetSlugs: planetRows.map((p) => p.slug),
        preferredTone: parsed.data.preferredTone,
        onboardingCompleted: true,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to save onboarding" },
      { status: 500 }
    );
  }
}
