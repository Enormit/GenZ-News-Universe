import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { getDb } from "@/be/db";
import { userSessions } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";
import { revokeActiveSession, revokeOtherActiveSessions } from "@/be/services/redis";

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 });
  }

  const rows = await db
    .select({
      id: userSessions.id,
      deviceName: userSessions.deviceName,
      browser: userSessions.browser,
      os: userSessions.os,
      ipAddress: userSessions.ipAddress,
      location: userSessions.location,
      lastUsedAt: userSessions.lastUsedAt,
      createdAt: userSessions.createdAt,
    })
    .from(userSessions)
    .where(and(eq(userSessions.userId, auth.user.id), isNull(userSessions.revokedAt)))
    .orderBy(desc(userSessions.lastUsedAt));

  return NextResponse.json({
    success: true,
    data: rows.map((r) => ({
      ...r,
      isCurrent: r.id === auth.sessionId,
    })),
  });
}

export async function DELETE(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 });
  }

  const { searchParams } = new URL(req.url);
  const others = searchParams.get("others") === "true";
  const targetId = searchParams.get("id");

  if (others) {
    const otherRows = await db
      .select({ id: userSessions.id })
      .from(userSessions)
      .where(
        and(
          eq(userSessions.userId, auth.user.id),
          ne(userSessions.id, auth.sessionId),
          isNull(userSessions.revokedAt)
        )
      );

    await db
      .update(userSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(userSessions.userId, auth.user.id),
          ne(userSessions.id, auth.sessionId),
          isNull(userSessions.revokedAt)
        )
      );

    await revokeOtherActiveSessions(
      auth.user.id,
      auth.sessionId,
      otherRows.map((r) => r.id)
    );
    return NextResponse.json({ success: true });
  }

  if (!targetId || targetId === auth.sessionId) {
    return NextResponse.json(
      { success: false, error: "Không thể thu hồi phiên hiện tại qua endpoint này." },
      { status: 400 }
    );
  }

  await db
    .update(userSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(userSessions.id, targetId), eq(userSessions.userId, auth.user.id)));

  await revokeActiveSession(auth.user.id, targetId);
  return NextResponse.json({ success: true });
}
