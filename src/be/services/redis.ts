import { Redis } from "@upstash/redis";

const hasUpstash = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
);

export const upstashRedis = hasUpstash
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

// In-memory fallback for local development when Upstash env is not set
const memoryCounters = new Map<string, { count: number; expiresAt: number }>();
const memorySeenUrls = new Set<string>();
const memoryRevokedSessions = new Set<string>();

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSec: number
): Promise<{ allowed: boolean; remaining: number }> {
  if (upstashRedis) {
    const count = await upstashRedis.incr(key);
    if (count === 1) {
      await upstashRedis.expire(key, windowSec);
    }
    return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
  }

  const now = Date.now();
  const entry = memoryCounters.get(key);
  if (!entry || entry.expiresAt < now) {
    memoryCounters.set(key, { count: 1, expiresAt: now + windowSec * 1000 });
    return { allowed: true, remaining: Math.max(0, limit - 1) };
  }
  entry.count += 1;
  return { allowed: entry.count <= limit, remaining: Math.max(0, limit - entry.count) };
}

export async function isUrlSeen(urlHash: string): Promise<boolean> {
  if (upstashRedis) {
    const res = await upstashRedis.sismember("url:seen", urlHash);
    return res === 1;
  }
  return memorySeenUrls.has(urlHash);
}

export async function markUrlSeen(urlHash: string): Promise<void> {
  if (upstashRedis) {
    await upstashRedis.sadd("url:seen", urlHash);
    return;
  }
  memorySeenUrls.add(urlHash);
}

// ─── Active Session Allowlist (Instant Remote Logout) ─────────────────────────
export async function addActiveSession(userId: string, sessionId: string): Promise<void> {
  if (upstashRedis) {
    await upstashRedis.sadd(`session:active:${userId}`, sessionId);
    await upstashRedis.expire(`session:active:${userId}`, 60 * 60 * 24 * 7);
    return;
  }
  memoryRevokedSessions.delete(sessionId);
}

export async function isSessionActive(userId: string, sessionId: string): Promise<boolean> {
  if (upstashRedis) {
    const res = await upstashRedis.sismember(`session:active:${userId}`, sessionId);
    return res === 1;
  }
  return !memoryRevokedSessions.has(sessionId);
}

export async function revokeActiveSession(userId: string, sessionId: string): Promise<void> {
  if (upstashRedis) {
    await upstashRedis.srem(`session:active:${userId}`, sessionId);
    return;
  }
  memoryRevokedSessions.add(sessionId);
}

export async function revokeOtherActiveSessions(
  userId: string,
  keepSessionId: string,
  otherSessionIds: string[] = []
): Promise<void> {
  if (upstashRedis) {
    const key = `session:active:${userId}`;
    await upstashRedis.del(key);
    await upstashRedis.sadd(key, keepSessionId);
    await upstashRedis.expire(key, 60 * 60 * 24 * 7);
    return;
  }
  for (const id of otherSessionIds) {
    if (id !== keepSessionId) memoryRevokedSessions.add(id);
  }
}
