import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/be/db";
import { storyChatMessages, storyClusters } from "@/be/db/schema";
import { boostUserPlanetWeight, syncUserReadingStreak } from "@/be/services/analytics";
import { getCurrentAuth } from "@/be/services/auth";
import {
  acquireInFlightLock,
  buildChatCacheKey,
  CHAT_ADMIN_BURST_PER_MIN,
  CHAT_ADMIN_DAILY_LIMIT,
  CHAT_COOLDOWN_SEC,
  CHAT_GLOBAL_DAILY_LIMIT,
  CHAT_MAX_CHARS,
  CHAT_MIN_CHARS,
  CHAT_USER_BURST_PER_MIN,
  CHAT_USER_DAILY_LIMIT,
  checkAndSetCooldown,
  detectChatAbuse,
  getCachedChatAnswer,
  releaseInFlightLock,
  sanitizeChatQuestion,
  setCachedChatAnswer,
} from "@/be/services/chat-guard";
import {
  fetchGlobalChatCallsToday,
  fetchStories,
  fetchUserChatCallsToday,
} from "@/be/services/data-service";
import { chatAboutStoryWithGemini } from "@/be/services/gemini";
import { checkRateLimit } from "@/be/services/redis";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const chatSchema = z.object({
  storyId: z.string().min(1),
  question: z
    .string()
    .min(CHAT_MIN_CHARS, `Câu hỏi phải có ít nhất ${CHAT_MIN_CHARS} ký tự.`)
    .max(CHAT_MAX_CHARS, `Câu hỏi tối đa ${CHAT_MAX_CHARS} ký tự.`),
  locale: z.enum(["VI", "EN"]).default("VI"),
});

export async function GET() {
  try {
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json({
        success: true,
        data: {
          authenticated: false,
          dailyLimit: CHAT_USER_DAILY_LIMIT,
          maxChars: CHAT_MAX_CHARS,
          cooldownSec: CHAT_COOLDOWN_SEC,
        },
      });
    }

    const dailyLimit =
      auth.user.role === "ADMIN" ? CHAT_ADMIN_DAILY_LIMIT : CHAT_USER_DAILY_LIMIT;
    const [usedToday, globalUsedToday] = await Promise.all([
      fetchUserChatCallsToday(auth.user.id),
      fetchGlobalChatCallsToday(),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        authenticated: true,
        usedToday,
        dailyLimit,
        remainingToday: Math.max(0, dailyLimit - usedToday),
        maxChars: CHAT_MAX_CHARS,
        cooldownSec: CHAT_COOLDOWN_SEC,
        globalRemaining: Math.max(0, CHAT_GLOBAL_DAILY_LIMIT - globalUsedToday),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to fetch chat quota" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    // Layer 1: Require authenticated session (no anonymous AI burn)
    const auth = await getCurrentAuth();
    if (!auth) {
      return NextResponse.json(
        { success: false, error: "Vui lòng đăng nhập để sử dụng Hỏi đáp AI." },
        { status: 401 }
      );
    }

    // Layer 2: Sanitize & strict length bounds
    let rawBody: Record<string, unknown>;
    try {
      rawBody = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, error: "Dữ liệu gửi lên không hợp lệ." },
        { status: 400 }
      );
    }

    const sanitizedQuestion =
      typeof rawBody?.question === "string" ? sanitizeChatQuestion(rawBody.question) : "";
    const parsed = chatSchema.safeParse({
      ...rawBody,
      question: sanitizedQuestion,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Câu hỏi không hợp lệ." },
        { status: 400 }
      );
    }

    const { storyId, question, locale } = parsed.data;

    // Layer 3: Prompt-injection, off-topic & spam block (0 tokens spent)
    const abuse = detectChatAbuse(question);
    if (abuse.blocked) {
      return NextResponse.json(
        {
          success: false,
          error:
            locale === "EN"
              ? "Question is outside the scope of this article or contains an invalid request."
              : "Câu hỏi nằm ngoài phạm vi bài viết hoặc chứa yêu cầu không hợp lệ.",
        },
        { status: 400 }
      );
    }

    // Layer 4: In-flight concurrency lock + per-user cooldown + burst rate-limit
    if (!acquireInFlightLock(auth.user.id)) {
      return NextResponse.json(
        {
          success: false,
          error:
            locale === "EN"
              ? "Your previous question is still processing, please wait a few seconds."
              : "Câu hỏi trước của bạn đang được xử lý, vui lòng chờ vài giây.",
        },
        { status: 429 }
      );
    }

    try {
      const cooldown = await checkAndSetCooldown(auth.user.id);
      if (!cooldown.allowed) {
        return NextResponse.json(
          {
            success: false,
            error:
              locale === "EN"
                ? `Please wait ${cooldown.retryAfterSec}s before sending your next question.`
                : `Vui lòng chờ ${cooldown.retryAfterSec} giây trước khi gửi câu hỏi tiếp theo.`,
            data: { retryAfterSec: cooldown.retryAfterSec },
          },
          {
            status: 429,
            headers: { "Retry-After": String(cooldown.retryAfterSec) },
          }
        );
      }

      const burstLimit =
        auth.user.role === "ADMIN" ? CHAT_ADMIN_BURST_PER_MIN : CHAT_USER_BURST_PER_MIN;
      const minuteBucket = Math.floor(Date.now() / 60000);
      const burst = await checkRateLimit(
        `ai:chat:burst:${auth.user.id}:${minuteBucket}`,
        burstLimit,
        60
      );
      if (!burst.allowed) {
        return NextResponse.json(
          {
            success: false,
            error:
              locale === "EN"
                ? "Too many questions in 1 minute. Please slow down."
                : "Bạn gửi quá nhiều câu hỏi trong 1 phút. Vui lòng chậm lại nhé.",
            data: { retryAfterSec: 60 },
          },
          {
            status: 429,
            headers: { "Retry-After": "60" },
          }
        );
      }

      const allStories = await fetchStories();
      const story = allStories.find((s) => s.id === storyId);
      if (!story) {
        return NextResponse.json(
          { success: false, error: "Không tìm thấy bài viết." },
          { status: 404 }
        );
      }

      const dailyLimit =
        auth.user.role === "ADMIN" ? CHAT_ADMIN_DAILY_LIMIT : CHAT_USER_DAILY_LIMIT;

      // Layer 5: Semantic/normalized cache hit (0 Gemini call, 0 quota spent)
      const cacheKey = buildChatCacheKey(story.id, locale, question);
      const cached = await getCachedChatAnswer(cacheKey);
      if (cached) {
        const usedToday = await fetchUserChatCallsToday(auth.user.id);
        return NextResponse.json({
          success: true,
          data: {
            answer: cached,
            cached: true,
            usedToday,
            dailyLimit,
            remainingToday: Math.max(0, dailyLimit - usedToday),
            cooldownSec: CHAT_COOLDOWN_SEC,
          },
        });
      }

      // Layer 6: DB-backed Global & Per-User Daily Quotas
      const [usedToday, globalUsedToday] = await Promise.all([
        fetchUserChatCallsToday(auth.user.id),
        fetchGlobalChatCallsToday(),
      ]);

      if (globalUsedToday >= CHAT_GLOBAL_DAILY_LIMIT) {
        return NextResponse.json(
          {
            success: false,
            error:
              locale === "EN"
                ? "AI system reached today's safety quota. Please try again tomorrow."
                : "Hệ thống AI đã đạt hạn mức an toàn hôm nay. Vui lòng thử lại vào ngày mai.",
          },
          { status: 429 }
        );
      }

      if (usedToday >= dailyLimit) {
        return NextResponse.json(
          {
            success: false,
            error:
              locale === "EN"
                ? `You have used all ${dailyLimit}/${dailyLimit} AI questions today. Come back tomorrow!`
                : `Bạn đã dùng hết ${dailyLimit}/${dailyLimit} lượt hỏi AI hôm nay. Quay lại vào ngày mai nhé!`,
            data: {
              usedToday,
              dailyLimit,
              remainingToday: 0,
            },
          },
          { status: 429 }
        );
      }

      // Layer 7: Hardened Gemini call with systemInstruction & maxOutputTokens cap
      const answer = await chatAboutStoryWithGemini({
        question,
        locale,
        storyTitle: locale === "VI" ? story.title : story.titleEn,
        storyBullets: locale === "VI" ? story.tldrVi : story.tldrEn,
        storySummary: locale === "VI" ? story.eli5Vi : story.eli5En,
        sources: story.sources,
        userId: auth.user.id,
      });

      await setCachedChatAnswer(cacheKey, answer);

      let updatedPlanet: { slug: string; weight: number } | null = null;
      let streakCount: number | undefined;
      let readToday: boolean | undefined;
      const db = getDb();
      if (db && UUID_RE.test(story.id)) {
        try {
          const [clusterRow] = await db
            .select({ id: storyClusters.id, planetId: storyClusters.planetId })
            .from(storyClusters)
            .where(eq(storyClusters.id, story.id))
            .limit(1);
          if (clusterRow) {
            await db.insert(storyChatMessages).values([
              {
                userId: auth.user.id,
                clusterId: clusterRow.id,
                role: "user",
                content: question,
              },
              {
                userId: auth.user.id,
                clusterId: clusterRow.id,
                role: "assistant",
                content: answer,
              },
            ]);
            const [boosted, streak] = await Promise.all([
              boostUserPlanetWeight(auth.user.id, clusterRow.planetId, 0.1),
              syncUserReadingStreak(auth.user.id, new Date(), { touchLastActive: true }),
            ]);
            updatedPlanet = boosted;
            streakCount = streak.streakCount;
            readToday = streak.readToday;
          }
        } catch {
          // Non-blocking chat telemetry
        }
      }

      const nextUsed = usedToday + 1;
      return NextResponse.json({
        success: true,
        data: {
          answer,
          cached: false,
          usedToday: nextUsed,
          dailyLimit,
          remainingToday: Math.max(0, dailyLimit - nextUsed),
          cooldownSec: CHAT_COOLDOWN_SEC,
          streakCount,
          readToday,
          updatedPlanet,
        },
      });
    } finally {
      releaseInFlightLock(auth.user.id);
    }
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "AI Chat error" },
      { status: 500 }
    );
  }
}
