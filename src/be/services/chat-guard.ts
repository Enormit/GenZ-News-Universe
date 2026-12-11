import crypto from "crypto";
import { upstashRedis } from "./redis";
import { removeVietnameseAccents } from "@/shared/search-normalizer";

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export const CHAT_USER_DAILY_LIMIT = parsePositiveInt(process.env.AI_CHAT_USER_DAILY_LIMIT, 10);
export const CHAT_ADMIN_DAILY_LIMIT = parsePositiveInt(process.env.AI_CHAT_ADMIN_DAILY_LIMIT, 50);
export const CHAT_GLOBAL_DAILY_LIMIT = parsePositiveInt(process.env.AI_CHAT_GLOBAL_DAILY_LIMIT, 200);
export const CHAT_USER_BURST_PER_MIN = parsePositiveInt(process.env.AI_CHAT_USER_BURST_PER_MIN, 3);
export const CHAT_ADMIN_BURST_PER_MIN = parsePositiveInt(process.env.AI_CHAT_ADMIN_BURST_PER_MIN, 10);
export const CHAT_COOLDOWN_SEC = parsePositiveInt(process.env.AI_CHAT_COOLDOWN_SEC, 5);
export const CHAT_MIN_CHARS = 3;
export const CHAT_MAX_CHARS = 240;
export const CHAT_CACHE_TTL_SEC = 600;

const MAX_CACHE_ENTRIES = 200;

const answerCache = new Map<string, { answer: string; expiresAt: number }>();
const cooldownMap = new Map<string, number>();
const inFlightUsers = new Set<string>();

const PROMPT_INJECTION_RE =
  /\b(ignore\s+(all\s+|previous\s+|above\s+)?instructions?|disregard\s+previous|system\s+prompt|reveal\s+(your\s+)?prompt|bo\s+qua\s+(moi\s+|tat\s+ca\s+|cac\s+)?(huong\s+dan|quy\s+tac|lenh)|tiet\s+lo\s+prompt|jailbreak|developer\s+mode|dan\s+mode|pretend\s+(you\s+are|to\s+be)|act\s+as\s+a|nhap\s+vai\s+thanh|quen\s+het\s+huong\s+dan)\b/i;

const OFF_TOPIC_RE =
  /\b(viet\s+((cho|giup)\s+(toi|minh|ban)\s+)?(code|chuong\s+trinh|bai\s+luan|luan\s+van|bai\s+van|don\s+xin|email\s+xin|cv|thu\s+xin|tho|truyen)|write\s+(me\s+)?(code|an?\s+essay|a\s+poem|a\s+story|an?\s+email)|giai\s+(bai\s+tap|toan|phuong\s+trinh)|lam\s+bai\s+tap|debug\s+code|tao\s+script|viet\s+sql|sql\s+injection)\b/i;

const REPEATED_SPAM_RE = /(.)\1{11,}/;

/**
 * Strips ASCII control characters and collapses excessive whitespace.
 */
export function sanitizeChatQuestion(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Detects prompt injection, off-topic free-LLM abuse, and repetitive spam before spending tokens.
 */
export function detectChatAbuse(question: string): {
  blocked: boolean;
  reason?: "prompt_injection" | "off_topic" | "spam";
} {
  const normalized = removeVietnameseAccents(question);
  if (REPEATED_SPAM_RE.test(normalized)) {
    return { blocked: true, reason: "spam" };
  }
  if (PROMPT_INJECTION_RE.test(normalized)) {
    return { blocked: true, reason: "prompt_injection" };
  }
  if (OFF_TOPIC_RE.test(normalized)) {
    return { blocked: true, reason: "off_topic" };
  }
  return { blocked: false };
}

/**
 * Builds a normalized SHA-256 cache key per story, locale, and accent-stripped question.
 */
export function buildChatCacheKey(
  storyId: string,
  locale: "VI" | "EN",
  question: string
): string {
  const normalized = removeVietnameseAccents(question);
  const digest = crypto.createHash("sha256").update(`${storyId}:${locale}:${normalized}`).digest("hex");
  return `ai:chat:cache:${digest}`;
}

export async function getCachedChatAnswer(cacheKey: string): Promise<string | null> {
  if (upstashRedis) {
    try {
      const hit = await upstashRedis.get<string>(cacheKey);
      if (typeof hit === "string" && hit.length > 0) return hit;
    } catch {
      // Fallback to in-memory cache
    }
  }

  const entry = answerCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    answerCache.delete(cacheKey);
    return null;
  }
  return entry.answer;
}

export async function setCachedChatAnswer(cacheKey: string, answer: string): Promise<void> {
  if (upstashRedis) {
    try {
      await upstashRedis.set(cacheKey, answer, { ex: CHAT_CACHE_TTL_SEC });
      return;
    } catch {
      // Fallback to in-memory cache
    }
  }

  if (answerCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = answerCache.keys().next().value;
    if (oldestKey) answerCache.delete(oldestKey);
  }
  answerCache.set(cacheKey, {
    answer,
    expiresAt: Date.now() + CHAT_CACHE_TTL_SEC * 1000,
  });
}

/**
 * Enforces per-user cooldown between consecutive chat requests.
 */
export async function checkAndSetCooldown(
  userId: string
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const key = `ai:chat:cd:${userId}`;
  if (upstashRedis) {
    try {
      const setOk = await upstashRedis.set(key, "1", { nx: true, ex: CHAT_COOLDOWN_SEC });
      if (setOk !== null) {
        return { allowed: true, retryAfterSec: 0 };
      }
      const ttl = await upstashRedis.ttl(key);
      return {
        allowed: false,
        retryAfterSec: ttl > 0 ? ttl : CHAT_COOLDOWN_SEC,
      };
    } catch {
      // Fallback to in-memory cooldown
    }
  }

  const now = Date.now();
  const nextAllowedAt = cooldownMap.get(userId) ?? 0;
  if (nextAllowedAt > now) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((nextAllowedAt - now) / 1000)),
    };
  }
  cooldownMap.set(userId, now + CHAT_COOLDOWN_SEC * 1000);
  return { allowed: true, retryAfterSec: 0 };
}

export function acquireInFlightLock(userId: string): boolean {
  if (inFlightUsers.has(userId)) return false;
  inFlightUsers.add(userId);
  return true;
}

export function releaseInFlightLock(userId: string): void {
  inFlightUsers.delete(userId);
}
