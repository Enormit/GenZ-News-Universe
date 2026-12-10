import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/be/db";
import { user2fa } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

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

  return NextResponse.json({ success: true, data: { enabled: false } });
}
