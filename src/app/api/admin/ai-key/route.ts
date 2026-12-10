import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAuth } from "@/be/services/auth";
import { maskApiKey } from "@/be/services/crypto";
import {
  fetchActiveGeminiKey,
  fetchAiCallsTodayCount,
  fetchStories,
  persistAdminGeminiKey,
  removeAdminGeminiKey,
} from "@/be/services/data-service";
import { getStoreSnapshot } from "@/be/services/store";
import { testGeminiConnection } from "@/be/services/gemini";

const updateKeySchema = z.object({
  apiKey: z.string().min(10, "API Key quá ngắn").max(200),
  testFirst: z.boolean().optional(),
});

export async function GET() {
  const [{ key, source }, aiCallsToday, stories] = await Promise.all([
    fetchActiveGeminiKey(),
    fetchAiCallsTodayCount(),
    fetchStories(),
  ]);
  const snapshot = getStoreSnapshot();

  return NextResponse.json({
    success: true,
    data: {
      configured: Boolean(key),
      source, // "admin_encrypted" | "env" | "none"
      maskedKey: key ? maskApiKey(key) : null,
      aiCallsToday,
      lastSyncedAt: snapshot.lastSyncedAt || null,
      storiesCount: stories.length,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth || auth.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden: Admin only" }, { status: 403 });
  }

  try {
    const body = await req.json();

    if (body?.action === "test") {
      const result = await testGeminiConnection(body?.apiKey);
      return NextResponse.json(
        { success: result.ok, data: result },
        { status: result.ok ? 200 : 400 }
      );
    }

    const parsed = updateKeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid API key" },
        { status: 400 }
      );
    }

    if (parsed.data.testFirst) {
      const testRes = await testGeminiConnection(parsed.data.apiKey);
      if (!testRes.ok) {
        return NextResponse.json(
          { success: false, error: `Key không hợp lệ: ${testRes.message}`, data: testRes },
          { status: 400 }
        );
      }
    }

    await persistAdminGeminiKey(parsed.data.apiKey);
    return NextResponse.json({
      success: true,
      data: {
        configured: true,
        source: "admin_encrypted",
        maskedKey: maskApiKey(parsed.data.apiKey),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to update key" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const auth = await getCurrentAuth();
  if (!auth || auth.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden: Admin only" }, { status: 403 });
  }

  await removeAdminGeminiKey();
  const { key, source } = await fetchActiveGeminiKey();
  return NextResponse.json({
    success: true,
    data: {
      configured: Boolean(key),
      source,
      maskedKey: key ? maskApiKey(key) : null,
    },
  });
}
