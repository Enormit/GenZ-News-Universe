import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/be/db";
import { user2fa } from "@/be/db/schema";
import { getCurrentAuth, pushSecurityNotification } from "@/be/services/auth";

export async function POST() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ success: false, error: "Database unavailable" }, { status: 503 });
  }

  await db
    .update(user2fa)
    .set({ isEnabled: false })
    .where(eq(user2fa.userId, auth.user.id));

  await pushSecurityNotification({
    userId: auth.user.id,
    title: "Đã tắt xác thực 2 lớp (2FA)",
    body: "Xác thực 2 lớp (2FA) vừa được tắt trên tài khoản của bạn.",
    actionUrl: "/settings?tab=security",
  });

  return NextResponse.json({ success: true, data: { enabled: false } });
}
