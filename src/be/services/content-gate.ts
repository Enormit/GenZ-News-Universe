import crypto from "crypto";
import type { NextRequest, NextResponse } from "next/server";
import { upstashRedis } from "@/be/services/redis";
import type { StoryPreview } from "@/shared/mock-data";

export const GUEST_DAILY_STORY_LIMIT = 3;
export const GUEST_COOKIE_NAME = "zpulse_guest_id";

const memoryGuestQuota = new Map<string, { ids: Set<string>; expiresAt: number }>();

export interface GuestQuotaStatus {
  usedToday: number;
  dailyLimit: number;
  remainingToday: number;
  exhausted: boolean;
}

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getNextUtcMidnightMs(): number {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0);
}

export function resolveGuestIdentity(req: NextRequest): {
  guestKey: string;
  cookieIdToSet: string | null;
} {
  const existingCookie = req.cookies.get(GUEST_COOKIE_NAME)?.value?.trim();
  const validCookie =
    existingCookie && /^[a-zA-Z0-9_-]{12,64}$/.test(existingCookie) ? existingCookie : null;
  const cookieIdToSet = validCookie ? null : crypto.randomUUID();

  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const rawIp = forwarded || realIp || "127.0.0.1";
  const ipHash = crypto.createHash("sha256").update(rawIp).digest("hex").slice(0, 16);

  return {
    guestKey: ipHash,
    cookieIdToSet,
  };
}

export function attachGuestCookie(res: NextResponse, cookieIdToSet: string | null): void {
  if (!cookieIdToSet) return;
  res.cookies.set(GUEST_COOKIE_NAME, cookieIdToSet, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function truncateStoryForGuestList(story: StoryPreview): StoryPreview {
  return {
    ...story,
    tldrVi: story.tldrVi.slice(0, 1),
    tldrEn: story.tldrEn.slice(0, 1),
    eli5Vi: "",
    eli5En: "",
    whyItMattersVi: undefined,
    whyItMattersEn: undefined,
    deepDiveVi: undefined,
    deepDiveEn: undefined,
    isTruncatedGuest: true,
    deepGated: true,
  };
}

export function sanitizeUnlockedStoryForGuest(story: StoryPreview): StoryPreview {
  return {
    ...story,
    deepDiveVi: undefined,
    deepDiveEn: undefined,
    isTruncatedGuest: false,
    deepGated: true,
  };
}

export async function peekGuestStoryQuota(guestKey: string): Promise<GuestQuotaStatus> {
  const utcDate = getUtcDateKey();
  const redisKey = `guest:quota:${utcDate}:${guestKey}`;

  if (upstashRedis) {
    try {
      const members = await upstashRedis.smembers(redisKey);
      const usedToday = Array.isArray(members) ? members.length : 0;
      const remainingToday = Math.max(0, GUEST_DAILY_STORY_LIMIT - usedToday);
      return {
        usedToday,
        dailyLimit: GUEST_DAILY_STORY_LIMIT,
        remainingToday,
        exhausted: remainingToday === 0,
      };
    } catch {
      // Fallback to memory below
    }
  }

  const now = Date.now();
  const entry = memoryGuestQuota.get(redisKey);
  if (!entry || entry.expiresAt <= now) {
    return {
      usedToday: 0,
      dailyLimit: GUEST_DAILY_STORY_LIMIT,
      remainingToday: GUEST_DAILY_STORY_LIMIT,
      exhausted: false,
    };
  }

  const usedToday = entry.ids.size;
  const remainingToday = Math.max(0, GUEST_DAILY_STORY_LIMIT - usedToday);
  return {
    usedToday,
    dailyLimit: GUEST_DAILY_STORY_LIMIT,
    remainingToday,
    exhausted: remainingToday === 0,
  };
}

export async function consumeGuestStoryQuota(
  guestKey: string,
  storyId: string
): Promise<{ allowed: boolean; quota: GuestQuotaStatus }> {
  const utcDate = getUtcDateKey();
  const redisKey = `guest:quota:${utcDate}:${guestKey}`;

  if (upstashRedis) {
    try {
      const existing = await upstashRedis.smembers(redisKey);
      const existingSet = new Set(Array.isArray(existing) ? existing.map(String) : []);

      if (existingSet.has(storyId)) {
        const usedToday = existingSet.size;
        const remainingToday = Math.max(0, GUEST_DAILY_STORY_LIMIT - usedToday);
        return {
          allowed: true,
          quota: {
            usedToday,
            dailyLimit: GUEST_DAILY_STORY_LIMIT,
            remainingToday,
            exhausted: remainingToday === 0,
          },
        };
      }

      if (existingSet.size < GUEST_DAILY_STORY_LIMIT) {
        await upstashRedis.sadd(redisKey, storyId);
        await upstashRedis.expire(redisKey, 86400);
        const usedToday = existingSet.size + 1;
        const remainingToday = Math.max(0, GUEST_DAILY_STORY_LIMIT - usedToday);
        return {
          allowed: true,
          quota: {
            usedToday,
            dailyLimit: GUEST_DAILY_STORY_LIMIT,
            remainingToday,
            exhausted: remainingToday === 0,
          },
        };
      }

      return {
        allowed: false,
        quota: {
          usedToday: existingSet.size,
          dailyLimit: GUEST_DAILY_STORY_LIMIT,
          remainingToday: 0,
          exhausted: true,
        },
      };
    } catch {
      // Fallback to memory below
    }
  }

  const now = Date.now();
  let entry = memoryGuestQuota.get(redisKey);
  if (!entry || entry.expiresAt <= now) {
    entry = { ids: new Set<string>(), expiresAt: getNextUtcMidnightMs() };
    memoryGuestQuota.set(redisKey, entry);
  }

  if (entry.ids.has(storyId)) {
    const usedToday = entry.ids.size;
    const remainingToday = Math.max(0, GUEST_DAILY_STORY_LIMIT - usedToday);
    return {
      allowed: true,
      quota: {
        usedToday,
        dailyLimit: GUEST_DAILY_STORY_LIMIT,
        remainingToday,
        exhausted: remainingToday === 0,
      },
    };
  }

  if (entry.ids.size < GUEST_DAILY_STORY_LIMIT) {
    entry.ids.add(storyId);
    const usedToday = entry.ids.size;
    const remainingToday = Math.max(0, GUEST_DAILY_STORY_LIMIT - usedToday);
    return {
      allowed: true,
      quota: {
        usedToday,
        dailyLimit: GUEST_DAILY_STORY_LIMIT,
        remainingToday,
        exhausted: remainingToday === 0,
      },
    };
  }

  return {
    allowed: false,
    quota: {
      usedToday: entry.ids.size,
      dailyLimit: GUEST_DAILY_STORY_LIMIT,
      remainingToday: 0,
      exhausted: true,
    },
  };
}
