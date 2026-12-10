import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/be/db";
import { userSessions } from "@/be/db/schema";
import {
  clearSessionCookie,
  SESSION_COOKIE_NAME,
  verifySessionJwt,
} from "@/be/services/auth";
import { revokeActiveSession } from "@/be/services/redis";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const claims = await verifySessionJwt(token);
    if (claims) {
      await revokeActiveSession(claims.userId, claims.sessionId);
      const db = getDb();
      if (db) {
        await db
          .update(userSessions)
          .set({ revokedAt: new Date() })
          .where(eq(userSessions.id, claims.sessionId));
      }
    }
  }

  const res = NextResponse.json({ success: true });
  clearSessionCookie(res);
  return res;
}
