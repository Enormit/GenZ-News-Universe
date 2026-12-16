import crypto from "crypto";
import { authenticator } from "otplib";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { user2fa, users } from "@/be/db/schema";
import {
  attachSessionCookie,
  createUserSession,
  getCurrentAuth,
  pushSecurityNotification,
  verifyTemp2faToken,
} from "@/be/services/auth";
import { decryptSecret } from "@/be/services/crypto";

const verifySchema = z.object({
  code: z.string().trim().min(6).max(16),
  tempToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 });
  }

  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Mã OTP không hợp lệ." },
        { status: 400 }
      );
    }

    const { code, tempToken } = parsed.data;
    const isLoginFlow = Boolean(tempToken);

    let targetUserId: string | null = null;
    if (tempToken) {
      targetUserId = await verifyTemp2faToken(tempToken);
      if (!targetUserId) {
        return NextResponse.json(
          { success: false, error: "Phiên xác thực 2FA đã hết hạn, vui lòng đăng nhập lại." },
          { status: 401 }
        );
      }
    } else {
      const auth = await getCurrentAuth();
      if (!auth) {
        return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
      }
      targetUserId = auth.user.id;
    }

    const [twoFaRow] = await db
      .select()
      .from(user2fa)
      .where(eq(user2fa.userId, targetUserId))
      .limit(1);

    if (!twoFaRow) {
      return NextResponse.json(
        { success: false, error: "Chưa thiết lập 2FA cho tài khoản này." },
        { status: 400 }
      );
    }

    const secret = decryptSecret(twoFaRow.secretEncrypted);
    const cleanCode = code.replace(/\s+/g, "");
    let valid = authenticator.check(cleanCode, secret);
    let updatedBackupHashes = twoFaRow.backupCodesHash;

    if (!valid && cleanCode.length === 8) {
      const codeHash = crypto.createHash("sha256").update(cleanCode.toUpperCase()).digest("hex");
      if (twoFaRow.backupCodesHash.includes(codeHash)) {
        valid = true;
        updatedBackupHashes = twoFaRow.backupCodesHash.filter((h) => h !== codeHash);
      }
    }

    if (!valid) {
      return NextResponse.json(
        { success: false, error: "Mã 2FA hoặc mã dự phòng không đúng." },
        { status: 400 }
      );
    }

    if (!isLoginFlow) {
      await db
        .update(user2fa)
        .set({
          isEnabled: true,
          enabledAt: new Date(),
          backupCodesHash: updatedBackupHashes,
        })
        .where(eq(user2fa.userId, targetUserId));

      await pushSecurityNotification({
        userId: targetUserId,
        title: "Đã bật xác thực 2 lớp (2FA)",
        body: "Tài khoản của bạn hiện được bảo vệ bằng mã TOTP 2 lớp.",
        actionUrl: "/settings?tab=security",
      });

      return NextResponse.json({ success: true, data: { enabled: true } });
    }

    if (updatedBackupHashes !== twoFaRow.backupCodesHash) {
      await db
        .update(user2fa)
        .set({ backupCodesHash: updatedBackupHashes })
        .where(eq(user2fa.userId, targetUserId));
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!userRow || userRow.isBanned) {
      return NextResponse.json({ success: false, error: "Tài khoản không khả dụng" }, { status: 403 });
    }

    await db
      .update(users)
      .set({ lastActiveAt: new Date(), onboardingCompleted: true, updatedAt: new Date() })
      .where(eq(users.id, userRow.id));

    const { token } = await createUserSession(userRow.id, userRow.role, req);
    const res = NextResponse.json({
      success: true,
      data: {
        user: {
          id: userRow.id,
          publicId: userRow.publicId,
          username: userRow.username,
          email: userRow.email,
          role: userRow.role,
          displayName: userRow.displayName,
          onboardingCompleted: true,
        },
      },
    });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "2FA verification failed" },
      { status: 500 }
    );
  }
}
