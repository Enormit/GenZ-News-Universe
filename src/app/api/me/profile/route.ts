import { NextRequest, NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { users } from "@/be/db/schema";
import { getCurrentAuth } from "@/be/services/auth";

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, "Username không hợp lệ")
    .optional(),
  bio: z.string().trim().max(240).optional(),
  preferredLocale: z.enum(["VI", "EN"]).optional(),
  emailReengageDays: z.number().int().min(1).max(30).optional(),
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
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid data" },
        { status: 400 }
      );
    }

    const { username } = parsed.data;
    if (username) {
      const taken = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.username, username), ne(users.id, auth.user.id)))
        .limit(1);
      if (taken[0]) {
        return NextResponse.json(
          { success: false, error: "Username này đã có người sử dụng." },
          { status: 409 }
        );
      }
    }

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (parsed.data.displayName !== undefined) updates.displayName = parsed.data.displayName;
    if (parsed.data.username !== undefined) updates.username = parsed.data.username;
    if (parsed.data.bio !== undefined) updates.bio = parsed.data.bio;
    if (parsed.data.preferredLocale !== undefined) {
      updates.preferredLocale = parsed.data.preferredLocale;
    }
    if (parsed.data.emailReengageDays !== undefined) {
      updates.emailReengageDays = parsed.data.emailReengageDays;
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, auth.user.id))
      .returning();

    return NextResponse.json({
      success: true,
      data: {
        displayName: updated.displayName,
        username: updated.username,
        bio: updated.bio,
        preferredLocale: updated.preferredLocale,
        emailReengageDays: updated.emailReengageDays,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Update profile failed" },
      { status: 500 }
    );
  }
}
