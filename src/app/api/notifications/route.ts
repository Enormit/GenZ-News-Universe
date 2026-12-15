import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { notifications } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

export interface NotificationDTO {
  id: string;
  type:
    | "FRIEND_REQUEST"
    | "FRIEND_ACCEPT"
    | "STORY_TAG"
    | "SECURITY_ALERT"
    | "PASSWORD_90D"
    | "SUPERNOVA";
  title: string;
  body: string;
  actionUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

const patchSchema = z.union([
  z.object({ markAll: z.literal(true) }),
  z.object({ id: z.string().uuid() }),
]);

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({
      success: true,
      data: { items: [], unreadCount: 0 },
    });
  }

  try {
    const [rows, [unreadRow]] = await Promise.all([
      db
        .select({
          id: notifications.id,
          type: notifications.type,
          title: notifications.title,
          body: notifications.body,
          actionUrl: notifications.actionUrl,
          isRead: notifications.isRead,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(eq(notifications.userId, auth.user.id))
        .orderBy(desc(notifications.createdAt))
        .limit(40),
      db
        .select({ value: count() })
        .from(notifications)
        .where(and(eq(notifications.userId, auth.user.id), eq(notifications.isRead, false))),
    ]);

    const items: NotificationDTO[] = rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      body: r.body,
      actionUrl: r.actionUrl,
      isRead: r.isRead,
      createdAt: r.createdAt.toISOString(),
    }));

    return NextResponse.json({
      success: true,
      data: {
        items,
        unreadCount: Number(unreadRow?.value ?? 0),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to load notifications" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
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
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    if ("markAll" in parsed.data) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.userId, auth.user.id), eq(notifications.isRead, false)));
    } else {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, parsed.data.id), eq(notifications.userId, auth.user.id)));
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to update notifications" },
      { status: 500 }
    );
  }
}
