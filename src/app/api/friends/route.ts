import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { friendships, notifications, users } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

const createRequestSchema = z
  .object({
    targetUserId: z.string().uuid().optional(),
    identifier: z.string().trim().min(2).max(64).optional(),
  })
  .refine((d) => Boolean(d.targetUserId || d.identifier), {
    message: "Vui lòng cung cấp targetUserId hoặc @username / UserID.",
  });

const respondRequestSchema = z.object({
  friendshipId: z.string().uuid(),
  action: z.enum(["ACCEPT", "REJECT"]),
});

const deleteSchema = z.object({
  friendshipId: z.string().uuid(),
});

export async function GET() {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json(
        { success: false, error: "Vui lòng đăng nhập để xem danh sách bạn bè." },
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

    const rows = await db
      .select()
      .from(friendships)
      .where(
        and(
          or(
            eq(friendships.requesterId, auth.user.id),
            eq(friendships.addresseeId, auth.user.id)
          ),
          inArray(friendships.status, ["ACCEPTED", "PENDING"])
        )
      )
      .orderBy(desc(friendships.updatedAt));

    if (rows.length === 0) {
      return NextResponse.json({
        success: true,
        data: { friends: [], incomingRequests: [], outgoingRequests: [] },
      });
    }

    const otherIds = Array.from(
      new Set(
        rows.map((r) => (r.requesterId === auth.user.id ? r.addresseeId : r.requesterId))
      )
    );

    const otherUsers = await db
      .select({
        id: users.id,
        displayName: users.displayName,
        username: users.username,
        publicId: users.publicId,
        avatarUrl: users.avatarUrl,
        lastActiveAt: users.lastActiveAt,
      })
      .from(users)
      .where(inArray(users.id, otherIds));

    const userMap = new Map(otherUsers.map((u) => [u.id, u]));
    const nowMs = Date.now();
    const ONLINE_THRESHOLD_MS = 15 * 60 * 1000;

    const friends: Array<{
      friendshipId: string;
      userId: string;
      displayName: string;
      username: string;
      publicId: string;
      avatarUrl: string | null;
      online: boolean;
    }> = [];

    const incomingRequests: Array<{
      friendshipId: string;
      userId: string;
      displayName: string;
      username: string;
      publicId: string;
      avatarUrl: string | null;
      createdAt: string;
    }> = [];

    const outgoingRequests: Array<{
      friendshipId: string;
      userId: string;
      displayName: string;
      username: string;
      publicId: string;
      avatarUrl: string | null;
      createdAt: string;
    }> = [];

    for (const row of rows) {
      const otherId = row.requesterId === auth.user.id ? row.addresseeId : row.requesterId;
      const other = userMap.get(otherId);
      if (!other) continue;

      if (row.status === "ACCEPTED") {
        friends.push({
          friendshipId: row.id,
          userId: other.id,
          displayName: other.displayName,
          username: other.username,
          publicId: other.publicId,
          avatarUrl: other.avatarUrl,
          online: nowMs - new Date(other.lastActiveAt).getTime() < ONLINE_THRESHOLD_MS,
        });
      } else if (row.status === "PENDING") {
        const reqItem = {
          friendshipId: row.id,
          userId: other.id,
          displayName: other.displayName,
          username: other.username,
          publicId: other.publicId,
          avatarUrl: other.avatarUrl,
          createdAt: row.createdAt.toISOString(),
        };
        if (row.addresseeId === auth.user.id) {
          incomingRequests.push(reqItem);
        } else {
          outgoingRequests.push(reqItem);
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: { friends, incomingRequests, outgoingRequests },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to load friends" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json(
        { success: false, error: "Vui lòng đăng nhập để gửi lời mời kết bạn." },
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
    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    let target:
      | {
          id: string;
          displayName: string;
          username: string;
          publicId: string;
          isBanned: boolean;
        }
      | undefined;

    if (parsed.data.targetUserId) {
      const [row] = await db
        .select({
          id: users.id,
          displayName: users.displayName,
          username: users.username,
          publicId: users.publicId,
          isBanned: users.isBanned,
        })
        .from(users)
        .where(eq(users.id, parsed.data.targetUserId))
        .limit(1);
      target = row;
    } else if (parsed.data.identifier) {
      const cleanId = parsed.data.identifier.trim().replace(/^@+/, "");
      const [row] = await db
        .select({
          id: users.id,
          displayName: users.displayName,
          username: users.username,
          publicId: users.publicId,
          isBanned: users.isBanned,
        })
        .from(users)
        .where(or(ilike(users.username, cleanId), ilike(users.publicId, cleanId)))
        .limit(1);
      target = row;
    }

    if (!target || target.isBanned) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy người dùng phù hợp." },
        { status: 404 }
      );
    }

    if (target.id === auth.user.id) {
      return NextResponse.json(
        { success: false, error: "Bạn không thể tự kết bạn với chính mình." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(friendships)
      .where(
        or(
          and(
            eq(friendships.requesterId, auth.user.id),
            eq(friendships.addresseeId, target.id)
          ),
          and(
            eq(friendships.requesterId, target.id),
            eq(friendships.addresseeId, auth.user.id)
          )
        )
      )
      .limit(1);

    if (existing) {
      if (existing.status === "ACCEPTED") {
        return NextResponse.json(
          { success: false, error: "Hai bạn đã là bạn bè." },
          { status: 409 }
        );
      }
      if (existing.status === "BLOCKED") {
        return NextResponse.json(
          { success: false, error: "Không thể gửi lời mời kết bạn tới tài khoản này." },
          { status: 403 }
        );
      }
      if (existing.status === "PENDING") {
        if (existing.requesterId === auth.user.id) {
          return NextResponse.json(
            { success: false, error: "Bạn đã gửi lời mời kết bạn cho người này rồi." },
            { status: 409 }
          );
        }

        // Target already sent a request -> mutual auto-accept
        await db
          .update(friendships)
          .set({ status: "ACCEPTED", updatedAt: new Date() })
          .where(eq(friendships.id, existing.id));

        await db.insert(notifications).values({
          userId: target.id,
          type: "FRIEND_ACCEPT",
          title: "Kết bạn thành công",
          body: `${auth.user.displayName} (@${auth.user.username}) đã chấp nhận lời mời kết bạn.`,
          actionUrl: "/friends",
        });

        return NextResponse.json({
          success: true,
          data: { status: "ACCEPTED", friendshipId: existing.id },
        });
      }

      if (existing.status === "REJECTED") {
        await db.delete(friendships).where(eq(friendships.id, existing.id));
      }
    }

    const [inserted] = await db
      .insert(friendships)
      .values({
        requesterId: auth.user.id,
        addresseeId: target.id,
        status: "PENDING",
      })
      .returning({ id: friendships.id });

    await db.insert(notifications).values({
      userId: target.id,
      type: "FRIEND_REQUEST",
      title: "Lời mời kết bạn mới",
      body: `${auth.user.displayName} (@${auth.user.username}) muốn kết bạn với bạn.`,
      actionUrl: "/friends",
    });

    return NextResponse.json(
      {
        success: true,
        data: { status: "PENDING", friendshipId: inserted.id },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to send friend request" },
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
    const parsed = respondRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Yêu cầu không hợp lệ." },
        { status: 400 }
      );
    }

    const [row] = await db
      .select()
      .from(friendships)
      .where(
        and(
          eq(friendships.id, parsed.data.friendshipId),
          eq(friendships.addresseeId, auth.user.id),
          eq(friendships.status, "PENDING")
        )
      )
      .limit(1);

    if (!row) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy lời mời kết bạn đang chờ." },
        { status: 404 }
      );
    }

    const nextStatus = parsed.data.action === "ACCEPT" ? "ACCEPTED" : "REJECTED";
    await db
      .update(friendships)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(friendships.id, row.id));

    if (nextStatus === "ACCEPTED") {
      await db.insert(notifications).values({
        userId: row.requesterId,
        type: "FRIEND_ACCEPT",
        title: "Kết bạn thành công",
        body: `${auth.user.displayName} (@${auth.user.username}) đã chấp nhận lời mời kết bạn.`,
        actionUrl: "/friends",
      });
    }

    return NextResponse.json({
      success: true,
      data: { friendshipId: row.id, status: nextStatus },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to update request" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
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

    const paramId = new URL(req.url).searchParams.get("friendshipId");
    let rawId = paramId;
    if (!rawId) {
      try {
        const body = (await req.json()) as { friendshipId?: string };
        rawId = body?.friendshipId ?? null;
      } catch {
        rawId = null;
      }
    }

    const parsed = deleteSchema.safeParse({ friendshipId: rawId });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Thiếu friendshipId hợp lệ." },
        { status: 400 }
      );
    }

    const deleted = await db
      .delete(friendships)
      .where(
        and(
          eq(friendships.id, parsed.data.friendshipId),
          or(
            eq(friendships.requesterId, auth.user.id),
            eq(friendships.addresseeId, auth.user.id)
          )
        )
      )
      .returning({ id: friendships.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy kết nối bạn bè." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: { deletedId: deleted[0].id } });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to delete friendship" },
      { status: 500 }
    );
  }
}
