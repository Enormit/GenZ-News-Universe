import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { passwordHistory, users } from "@/be/db/schema";
import { attachSessionCookie, createUserSession, generatePublicId } from "@/be/services/auth";

const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Tên hiển thị tối thiểu 2 ký tự").max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, "Username gồm 3–24 ký tự chữ thường, số hoặc _"),
  email: z.string().trim().toLowerCase().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(100),
});

export async function POST(req: NextRequest) {
  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Chưa kết nối Database" }, { status: 503 });
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const { displayName, username, email, password } = parsed.data;

    const existing = await db
      .select({ id: users.id, email: users.email, username: users.username })
      .from(users)
      .where(or(eq(users.email, email), eq(users.username, username)))
      .limit(1);

    if (existing[0]) {
      const msg =
        existing[0].email === email
          ? "Email này đã được đăng ký."
          : "Username này đã có người sử dụng.";
      return NextResponse.json({ success: false, error: msg }, { status: 409 });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const [created] = await db
      .insert(users)
      .values({
        publicId: generatePublicId(),
        username,
        email,
        passwordHash,
        passwordChangedAt: new Date(),
        role: "USER",
        displayName,
        onboardingCompleted: false,
      })
      .returning();

    await db.insert(passwordHistory).values({
      userId: created.id,
      passwordHash,
    });

    const { token } = await createUserSession(created.id, created.role, req);
    const res = NextResponse.json(
      {
        success: true,
        data: {
          user: {
            id: created.id,
            publicId: created.publicId,
            username: created.username,
            email: created.email,
            role: created.role,
            displayName: created.displayName,
            onboardingCompleted: created.onboardingCompleted,
          },
        },
      },
      { status: 201 }
    );
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Đăng ký thất bại" },
      { status: 500 }
    );
  }
}
