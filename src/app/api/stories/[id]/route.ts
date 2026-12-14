import { NextRequest, NextResponse } from "next/server";
import { getCurrentAuth } from "@/be/services/auth";
import {
  attachGuestCookie,
  consumeGuestStoryQuota,
  resolveGuestIdentity,
  sanitizeUnlockedStoryForGuest,
  truncateStoryForGuestList,
} from "@/be/services/content-gate";
import { fetchStories } from "@/be/services/data-service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const [auth, stories] = await Promise.all([getCurrentAuth(), fetchStories()]);
  const story = stories.find((s) => s.id === id || s.slug === id);

  if (!story) {
    return NextResponse.json(
      { success: false, error: "Không tìm thấy bài viết." },
      { status: 404 }
    );
  }

  if (auth) {
    return NextResponse.json({
      success: true,
      data: {
        story: {
          ...story,
          isTruncatedGuest: false,
          deepGated: false,
        },
        gated: false,
        quota: null,
      },
    });
  }

  const { guestKey, cookieIdToSet } = resolveGuestIdentity(req);
  const { allowed, quota } = await consumeGuestStoryQuota(guestKey, story.id);

  const res = NextResponse.json({
    success: true,
    data: {
      story: allowed ? sanitizeUnlockedStoryForGuest(story) : truncateStoryForGuestList(story),
      gated: !allowed,
      quota,
    },
  });
  attachGuestCookie(res, cookieIdToSet);
  return res;
}
