import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { passwordHistory, userSessions, users } from "@/be/db/schema";
import { getCurrentAuth, pushSecurityNotification } from "@/be/services/auth";
import { revokeOtherActiveSessions } from "@/be/services/redis";

const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự").max(100),
  logoutOthers: z.boolean().optional(),
});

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
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Mật khẩu không hợp lệ" },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword, logoutOthers } = parsed.data;
    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, auth.user.id))
      .limit(1);

    if (!userRow) {
      return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
    }

    if (userRow.passwordHash) {
      if (!currentPassword || !bcrypt.compareSync(currentPassword, userRow.passwordHash)) {
        return NextResponse.json(
          { success: false, error: "Mật khẩu hiện tại không chính xác." },
          { status: 400 }
        );
      }
    }

    const recentHashes = await db
      .select({ passwordHash: passwordHistory.passwordHash })
      .from(passwordHistory)
      .where(eq(passwordHistory.userId, auth.user.id))
      .orderBy(desc(passwordHistory.createdAt))
      .limit(3);

    for (const h of recentHashes) {
      if (bcrypt.compareSync(newPassword, h.passwordHash)) {
        return NextResponse.json(
          {
            success: false,
            error: "Không được dùng lại 3 mật khẩu gần nhất (Chính sách bảo mật 90 ngày).",
          },
          { status: 400 }
        );
      }
    }

    const nextHash = bcrypt.hashSync(newPassword, 10);
    await db
      .update(users)
      .set({
        passwordHash: nextHash,
        passwordChangedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, auth.user.id));

    await db.insert(passwordHistory).values({
      userId: auth.user.id,
      passwordHash: nextHash,
    });

    await pushSecurityNotification({
      userId: auth.user.id,
      title: "Mật khẩu đã được cập nhật",
      body: "Mật khẩu tài khoản của bạn vừa được thay đổi thành công.",
      actionUrl: "/settings?tab=security",
    });

    if (logoutOthers) {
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
    }

    return NextResponse.json({
      success: true,
      data: { passwordAgeDays: 0, passwordExpired90d: false },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Đổi mật khẩu thất bại" },
      { status: 500 }
    );
  }
}
