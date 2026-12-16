import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { bookmarks, storyClusters } from "@/be/db/schema";
import { boostUserPlanetWeight, syncUserReadingStreak } from "@/be/services/analytics";
import { getCurrentAuth } from "@/be/services/auth";

const DEFAULT_COLLECTION = "Mặc định";

function normalizeCollectionName(raw?: string | null): string {
  const cleaned = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.toLowerCase() === "default") {
    return DEFAULT_COLLECTION;
  }
  return cleaned.slice(0, 40);
}

const createBookmarkSchema = z.object({
  storyId: z.string().uuid("Bài viết mẫu chưa lưu trên DB."),
  collectionName: z.string().trim().min(1).max(40).optional(),
});

const updateCollectionSchema = z.object({
  storyId: z.string().uuid("storyId không hợp lệ."),
  collectionName: z.string().trim().min(1, "Tên bộ sưu tập không được trống.").max(40),
});

const uuidSchema = z.string().uuid("storyId không hợp lệ.");

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json(
      { success: false, error: "Vui lòng đăng nhập để lưu bài viết." },
      { status: 401 }
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { success: false, error: "Database unavailable" },
      { status: 503 }
    );
  }

  const rows = await db
    .select({
      id: bookmarks.id,
      storyId: bookmarks.clusterId,
      collectionName: bookmarks.collectionName,
      createdAt: bookmarks.createdAt,
    })
    .from(bookmarks)
    .innerJoin(storyClusters, eq(bookmarks.clusterId, storyClusters.id))
    .where(eq(bookmarks.userId, auth.user.id))
    .orderBy(desc(bookmarks.createdAt));

  const items = rows.map((r) => ({
    id: r.id,
    storyId: r.storyId,
    collectionName: normalizeCollectionName(r.collectionName),
    createdAt: new Date(r.createdAt).toISOString(),
  }));

  const collectionSet = new Set<string>([DEFAULT_COLLECTION]);
  for (const item of items) {
    collectionSet.add(item.collectionName);
  }

  return NextResponse.json({
    success: true,
    data: {
      items,
      collections: Array.from(collectionSet),
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json(
      { success: false, error: "Vui lòng đăng nhập để lưu bài viết." },
      { status: 401 }
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { success: false, error: "Database unavailable" },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createBookmarkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const collectionName = normalizeCollectionName(parsed.data.collectionName);
    const [story] = await db
      .select({ id: storyClusters.id, planetId: storyClusters.planetId })
      .from(storyClusters)
      .where(eq(storyClusters.id, parsed.data.storyId))
      .limit(1);

    if (!story) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy bài viết trên hệ thống." },
        { status: 404 }
      );
    }

    const [saved] = await db
      .insert(bookmarks)
      .values({
        userId: auth.user.id,
        clusterId: parsed.data.storyId,
        collectionName,
      })
      .onConflictDoUpdate({
        target: [bookmarks.userId, bookmarks.clusterId],
        set: { collectionName },
      })
      .returning();

    const [updatedPlanet, streak] = await Promise.all([
      boostUserPlanetWeight(auth.user.id, story.planetId, 0.15),
      syncUserReadingStreak(auth.user.id, new Date(), { touchLastActive: true }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        id: saved.id,
        storyId: saved.clusterId,
        collectionName: normalizeCollectionName(saved.collectionName),
        createdAt: new Date(saved.createdAt).toISOString(),
        streakCount: streak.streakCount,
        readToday: streak.readToday,
        updatedPlanet,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Không thể lưu bài viết." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json(
      { success: false, error: "Vui lòng đăng nhập để lưu bài viết." },
      { status: 401 }
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { success: false, error: "Database unavailable" },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = updateCollectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const collectionName = normalizeCollectionName(parsed.data.collectionName);
    const [updated] = await db
      .update(bookmarks)
      .set({ collectionName })
      .where(
        and(eq(bookmarks.userId, auth.user.id), eq(bookmarks.clusterId, parsed.data.storyId))
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Bài viết chưa được lưu." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        storyId: updated.clusterId,
        collectionName: normalizeCollectionName(updated.collectionName),
        createdAt: new Date(updated.createdAt).toISOString(),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Không thể cập nhật bộ sưu tập." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json(
      { success: false, error: "Vui lòng đăng nhập để lưu bài viết." },
      { status: 401 }
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { success: false, error: "Database unavailable" },
      { status: 503 }
    );
  }

  const storyId = new URL(req.url).searchParams.get("storyId") || "";
  const parsed = uuidSchema.safeParse(storyId);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message || "storyId không hợp lệ." },
      { status: 400 }
    );
  }

  await db
    .delete(bookmarks)
    .where(and(eq(bookmarks.userId, auth.user.id), eq(bookmarks.clusterId, parsed.data)));

  return NextResponse.json({
    success: true,
    data: { storyId: parsed.data },
  });
}
