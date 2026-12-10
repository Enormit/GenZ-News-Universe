import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/be/services/redis";
import { chatAboutStoryWithGemini } from "@/be/services/gemini";
import { fetchStories } from "@/be/services/data-service";

const chatSchema = z.object({
  storyId: z.string().min(1),
  question: z.string().min(2).max(400),
  locale: z.enum(["VI", "EN"]).default("VI"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rate = await checkRateLimit(`ai:chat:${ip}:${new Date().toISOString().slice(0, 10)}`, 15, 86400);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Bạn đã đạt giới hạn 15 câu hỏi AI trong hôm nay." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Câu hỏi không hợp lệ" },
        { status: 400 }
      );
    }

    const allStories = await fetchStories();
    const story = allStories.find((s) => s.id === parsed.data.storyId);
    if (!story) {
      return NextResponse.json({ success: false, error: "Không tìm thấy bài viết" }, { status: 404 });
    }

    const answer = await chatAboutStoryWithGemini({
      question: parsed.data.question,
      locale: parsed.data.locale,
      storyTitle: parsed.data.locale === "VI" ? story.title : story.titleEn,
      storyBullets: parsed.data.locale === "VI" ? story.tldrVi : story.tldrEn,
      storySummary: parsed.data.locale === "VI" ? story.eli5Vi : story.eli5En,
      sources: story.sources,
    });

    return NextResponse.json({
      success: true,
      data: {
        answer,
        remainingToday: rate.remaining,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "AI Chat error" },
      { status: 500 }
    );
  }
}
