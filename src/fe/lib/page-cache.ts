"use client";

/**
 * In-memory browser page cache.
 *
 * - Survives Next.js App Router client-side navigation (`<Link>`, `router.push`,
 *   tab switches, panel toggles) so GET APIs are not called repeatedly.
 * - Lives strictly in JS memory, so a browser Reload (F5 / Ctrl+R) resets it
 *   automatically and fetches fresh API data once.
 * - Deduplicates concurrent identical fetches (`inFlight`).
 */

const cacheStore = new Map<string, unknown>();
const inFlightStore = new Map<string, Promise<unknown>>();

export function getCachedValue<T>(key: string): T | undefined {
  return cacheStore.get(key) as T | undefined;
}

export function setCachedValue<T>(key: string, value: T): void {
  cacheStore.set(key, value);
}

export function invalidateCache(keyOrPrefix: string): void {
  if (cacheStore.has(keyOrPrefix)) {
    cacheStore.delete(keyOrPrefix);
  }
  for (const key of Array.from(cacheStore.keys())) {
    if (key.startsWith(keyOrPrefix)) {
      cacheStore.delete(key);
    }
  }
  for (const key of Array.from(inFlightStore.keys())) {
    if (key === keyOrPrefix || key.startsWith(keyOrPrefix)) {
      inFlightStore.delete(key);
    }
  }
}

export function clearUserScopedCache(userId?: string): void {
  const userPrefixes = [
    "friends:",
    "tags:",
    "chat-quota:",
    "bookmarks:",
    "guest-story:",
    "sessions:",
    "admin-key:",
    "admin-sources:",
    "user-search:",
    "profile-stats:",
  ];

  for (const key of Array.from(cacheStore.keys())) {
    if (userId ? key.includes(`:${userId}`) : userPrefixes.some((p) => key.startsWith(p))) {
      cacheStore.delete(key);
    }
  }
  for (const key of Array.from(inFlightStore.keys())) {
    if (userId ? key.includes(`:${userId}`) : userPrefixes.some((p) => key.startsWith(p))) {
      inFlightStore.delete(key);
    }
  }
}

export function clearAllPageCache(): void {
  cacheStore.clear();
  inFlightStore.clear();
}

export async function fetchWithPageCache<T>(
  key: string,
  fetcher: () => Promise<T | undefined>,
  options?: { force?: boolean }
): Promise<T | undefined> {
  const force = options?.force ?? false;

  if (!force && cacheStore.has(key)) {
    return cacheStore.get(key) as T;
  }

  if (!force && inFlightStore.has(key)) {
    return inFlightStore.get(key) as Promise<T | undefined>;
  }

  const promise = (async () => {
    try {
      const value = await fetcher();
      if (value !== undefined) {
        cacheStore.set(key, value);
      }
      return value;
    } finally {
      inFlightStore.delete(key);
    }
  })();

  inFlightStore.set(key, promise);
  return promise;
}
