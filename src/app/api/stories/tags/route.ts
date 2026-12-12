import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { friendships, notifications, storyClusters, storyTags, users } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

const uuidSchema = z.string().uuid();

const createTagSchema = z.object({
  storyId: z.string().uuid("Bài viết chưa lưu trên DB nên chưa thể tag bạn bè."),
  friendUserId: z.string().uuid("Người nhận không hợp lệ."),
  note: z.string().trim().max(280, "Ghi chú tối đa 280 ký tự.").optional().default(""),
});

const markReadSchema = z.object({
  tagId: z.string().uuid(),
});

export async function GET(req: NextRequest) {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const storyIdParam = new URL(req.url).searchParams.get("storyId");
    if (storyIdParam && !uuidSchema.safeParse(storyIdParam).success) {
      return NextResponse.json({ success: true, data: [] });
    }

    const rows = await db
      .select({
        id: storyTags.id,
        storyId: storyTags.clusterId,
        taggerId: storyTags.taggerId,
        taggedUserId: storyTags.taggedUserId,
        note: storyTags.note,
        isRead: storyTags.isRead,
        createdAt: storyTags.createdAt,
        storyTitle: storyClusters.title,
        translationsJson: storyClusters.translationsJson,
      })
      .from(storyTags)
      .innerJoin(storyClusters, eq(storyTags.clusterId, storyClusters.id))
      .where(
        storyIdParam
          ? and(
              eq(storyTags.clusterId, storyIdParam),
              or(
                eq(storyTags.taggerId, auth.user.id),
                eq(storyTags.taggedUserId, auth.user.id)
              )
            )
          : eq(storyTags.taggedUserId, auth.user.id)
      )
      .orderBy(desc(storyTags.createdAt))
      .limit(30);

    if (rows.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    const userIds = Array.from(
      new Set(rows.flatMap((r) => [r.taggerId, r.taggedUserId]))
    );
    const userRows = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
      })
      .from(users)
      .where(inArray(users.id, userIds));

    const userMap = new Map(userRows.map((u) => [u.id, u]));

    const data = rows.map((r) => {
      const fromUser = userMap.get(r.taggerId);
      const toUser = userMap.get(r.taggedUserId);
      return {
        id: r.id,
        storyId: r.storyId,
        storyTitle: r.storyTitle,
        storyTitleEn: r.translationsJson?.en?.title || r.storyTitle,
        fromUserId: r.taggerId,
        fromUsername: fromUser?.username || "unknown",
        fromDisplayName: fromUser?.displayName || "User",
        toUserId: r.taggedUserId,
        toUsername: toUser?.username || "unknown",
        toDisplayName: toUser?.displayName || "User",
        note: r.note || "",
        isRead: r.isRead,
        createdAt: r.createdAt.toISOString(),
      };
    });

    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to load tagged stories" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json(
        { success: false, error: "Vui lòng đăng nhập để tag bạn bè." },
        { status: 401 }
      );
    }

    const db = getDb();
    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const parsed = createTagSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const { storyId, friendUserId, note } = parsed.data;
    if (friendUserId === auth.user.id) {
      return NextResponse.json(
        { success: false, error: "Bạn không thể tự tag chính mình." },
        { status: 400 }
      );
    }

    const [friendship] = await db
      .select({ id: friendships.id })
      .from(friendships)
      .where(
        and(
          eq(friendships.status, "ACCEPTED"),
          or(
            and(
              eq(friendships.requesterId, auth.user.id),
              eq(friendships.addresseeId, friendUserId)
            ),
            and(
              eq(friendships.requesterId, friendUserId),
              eq(friendships.addresseeId, auth.user.id)
            )
          )
        )
      )
      .limit(1);

    if (!friendship) {
      return NextResponse.json(
        { success: false, error: "Chỉ có thể tag người đã kết bạn." },
        { status: 403 }
      );
    }

    const [story] = await db
      .select({ id: storyClusters.id, title: storyClusters.title })
      .from(storyClusters)
      .where(eq(storyClusters.id, storyId))
      .limit(1);

    if (!story) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy bài viết." },
        { status: 404 }
      );
    }

    const [inserted] = await db
      .insert(storyTags)
      .values({
        clusterId: story.id,
        taggerId: auth.user.id,
        taggedUserId: friendUserId,
        note: note || null,
      })
      .returning({ id: storyTags.id, createdAt: storyTags.createdAt });

    await db.insert(notifications).values({
      userId: friendUserId,
      type: "STORY_TAG",
      title: `${auth.user.displayName} đã tag bạn vào một tin nóng`,
      body: note ? `${story.title} — "${note}"` : story.title,
      actionUrl: `/?story=${story.id}`,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: inserted.id,
          storyId: story.id,
          createdAt: inserted.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to tag friend" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    if (!db) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const parsed = markReadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: "Invalid tagId" }, { status: 400 });
    }

    await db
      .update(storyTags)
      .set({ isRead: true })
      .where(
        and(
          eq(storyTags.id, parsed.data.tagId),
          eq(storyTags.taggedUserId, auth.user.id)
        )
      );

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to update tag" },
      { status: 500 }
    );
  }
}
