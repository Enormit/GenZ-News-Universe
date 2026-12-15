import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { user2fa, users } from "@/be/db/schema";
import {
  attachSessionCookie,
  createTemp2faToken,
  createUserSession,
} from "@/be/services/auth";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không hợp lệ").optional(),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").optional(),
  demo: z.enum(["user", "admin"]).optional(),
});

export async function POST(req: NextRequest) {
  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Chưa kết nối Database" }, { status: 503 });
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Thông tin đăng nhập không hợp lệ" },
        { status: 400 }
      );
    }

    const { demo, email, password } = parsed.data;
    const isDemo = Boolean(demo);
    const targetEmail =
      demo === "admin"
        ? "admin@genznews.app"
        : demo === "user"
        ? "demo@genznews.app"
        : email;

    if (!targetEmail) {
      return NextResponse.json(
        { success: false, error: "Vui lòng nhập Email" },
        { status: 400 }
      );
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, targetEmail))
      .limit(1);

    if (!userRow) {
      return NextResponse.json(
        { success: false, error: "Email hoặc mật khẩu không chính xác." },
        { status: 401 }
      );
    }

    if (userRow.isBanned) {
      return NextResponse.json(
        { success: false, error: "Tài khoản này đã bị khóa." },
        { status: 403 }
      );
    }

    if (!isDemo) {
      if (!password || !userRow.passwordHash) {
        return NextResponse.json(
          {
            success: false,
            error: "Tài khoản này sử dụng đăng nhập mạng xã hội. Vui lòng chọn Google.",
          },
          { status: 401 }
        );
      }
      const valid = bcrypt.compareSync(password, userRow.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { success: false, error: "Email hoặc mật khẩu không chính xác." },
          { status: 401 }
        );
      }

      const [twoFaRow] = await db
        .select({ isEnabled: user2fa.isEnabled })
        .from(user2fa)
        .where(eq(user2fa.userId, userRow.id))
        .limit(1);

      if (twoFaRow?.isEnabled) {
        const tempToken = await createTemp2faToken(userRow.id);
        return NextResponse.json({
          success: true,
          data: {
            require2FA: true,
            tempToken,
          },
        });
      }
    }

    await db
      .update(users)
      .set({ lastActiveAt: new Date(), onboardingCompleted: true, updatedAt: new Date() })
      .where(eq(users.id, userRow.id));

    const { token } = await createUserSession(userRow.id, userRow.role, req);

    let passwordExpired90d = false;
    if (userRow.passwordHash && userRow.passwordChangedAt) {
      const ageDays = Math.floor(
        (Date.now() - new Date(userRow.passwordChangedAt).getTime()) / 86400000
      );
      passwordExpired90d = ageDays >= 90;
    }

    const res = NextResponse.json({
      success: true,
      data: {
        require2FA: false,
        passwordExpired90d,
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
      { success: false, error: err instanceof Error ? err.message : "Đăng nhập thất bại" },
      { status: 500 }
    );
  }
}
