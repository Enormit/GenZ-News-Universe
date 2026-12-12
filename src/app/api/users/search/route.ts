import { NextRequest, NextResponse } from "next/server";
import { and, eq, ilike, inArray, ne, or } from "drizzle-orm";
import { getDb } from "@/be/db";
import { friendships, users } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

export async function GET(req: NextRequest) {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json(
        { success: false, error: "Vui lòng đăng nhập để tìm kiếm bạn bè." },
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

    const rawQ = new URL(req.url).searchParams.get("q") || "";
    const normalizedQ = rawQ.trim().replace(/^@+/, "");
    if (normalizedQ.length < 2) {
      return NextResponse.json({ success: true, data: [] });
    }

    const pattern = `%${normalizedQ}%`;
    const matchedUsers = await db
      .select({
        id: users.id,
        publicId: users.publicId,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(
        and(
          ne(users.id, auth.user.id),
          eq(users.isBanned, false),
          or(
            ilike(users.username, pattern),
            ilike(users.publicId, pattern),
            ilike(users.displayName, pattern)
          )
        )
      )
      .limit(10);

    if (matchedUsers.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    const targetIds = matchedUsers.map((u) => u.id);
    const relations = await db
      .select()
      .from(friendships)
      .where(
        or(
          and(
            eq(friendships.requesterId, auth.user.id),
            inArray(friendships.addresseeId, targetIds)
          ),
          and(
            eq(friendships.addresseeId, auth.user.id),
            inArray(friendships.requesterId, targetIds)
          )
        )
      );

    const relationByUserId = new Map<
      string,
      {
        relation: "NONE" | "FRIEND" | "PENDING_SENT" | "PENDING_RECEIVED";
        friendshipId: string | null;
      }
    >();

    for (const rel of relations) {
      const otherId = rel.requesterId === auth.user.id ? rel.addresseeId : rel.requesterId;
      if (rel.status === "ACCEPTED") {
        relationByUserId.set(otherId, { relation: "FRIEND", friendshipId: rel.id });
      } else if (rel.status === "PENDING") {
        relationByUserId.set(otherId, {
          relation: rel.requesterId === auth.user.id ? "PENDING_SENT" : "PENDING_RECEIVED",
          friendshipId: rel.id,
        });
      }
    }

    const data = matchedUsers.map((u) => {
      const rel = relationByUserId.get(u.id);
      return {
        ...u,
        relation: rel?.relation ?? "NONE",
        friendshipId: rel?.friendshipId ?? null,
      };
    });

    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to search users" },
      { status: 500 }
    );
  }
}
