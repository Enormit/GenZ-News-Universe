import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/be/db";
import { notifications, planets, user2fa, userPlanets, userSessions, users } from "@/be/db/schema";
import { addActiveSession, isSessionActive } from "./redis";
import { syncUserReadingStreak } from "./analytics";

export const SESSION_COOKIE_NAME = "gnu_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 days

function getJwtSecret(): Uint8Array {
  const raw = process.env.JWT_SECRET?.trim() || "dev-fallback-secret-change-in-env-local";
  return new TextEncoder().encode(raw);
}

export function generatePublicId(): string {
  const num = crypto.randomInt(100000, 999999);
  return `ZP-${num}`;
}

export function parseDeviceInfo(req: NextRequest): {
  browser: string;
  os: string;
  deviceName: string;
  ipAddress: string;
} {
  const ua = req.headers.get("user-agent") || "";
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";

  let os = "Unknown OS";
  if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/iPhone|iPad/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return {
    browser,
    os,
    deviceName: `${browser} on ${os}`,
    ipAddress: ip,
  };
}

export async function signSessionJwt(payload: {
  userId: string;
  sessionId: string;
  role: "USER" | "ADMIN";
}): Promise<string> {
  return new SignJWT({
    sub: payload.userId,
    sid: payload.sessionId,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SEC}s`)
    .sign(getJwtSecret());
}

export async function verifySessionJwt(token: string): Promise<{
  userId: string;
  sessionId: string;
  role: "USER" | "ADMIN";
} | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.sid !== "string") return null;
    const role = payload.role === "ADMIN" ? "ADMIN" : "USER";
    return {
      userId: payload.sub,
      sessionId: payload.sid,
      role,
    };
  } catch {
    return null;
  }
}

export async function createTemp2faToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId, purpose: "2fa" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(getJwtSecret());
}

export async function verifyTemp2faToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.purpose !== "2fa" || !payload.sub) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export async function createOAuthStateToken(): Promise<string> {
  return new SignJWT({
    purpose: "oauth_state",
    nonce: crypto.randomBytes(12).toString("hex"),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getJwtSecret());
}

export async function verifyOAuthStateToken(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload.purpose === "oauth_state";
  } catch {
    return false;
  }
}

function isSecureCookie(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_APP_URL?.trim().startsWith("https://"));
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function pushSecurityNotification(input: {
  userId: string;
  title: string;
  body: string;
  actionUrl?: string;
}): Promise<void> {
  const db = getDb();
  if (!db) return;

  try {
    await db.insert(notifications).values({
      userId: input.userId,
      type: "SECURITY_ALERT",
      title: input.title,
      body: input.body,
      actionUrl: input.actionUrl ?? "/settings?tab=security",
    });
  } catch {
    // Non-blocking notification
  }
}

export async function createUserSession(
  userId: string,
  role: "USER" | "ADMIN",
  req: NextRequest
): Promise<{ sessionId: string; token: string }> {
  const db = getDb();
  if (!db) {
    throw new Error("Database is not configured");
  }

  const device = parseDeviceInfo(req);
  const priorSessions = await db
    .select({ deviceName: userSessions.deviceName })
    .from(userSessions)
    .where(eq(userSessions.userId, userId))
    .limit(20);

  const rawRefresh = crypto.randomBytes(32).toString("hex");
  const refreshHash = crypto.createHash("sha256").update(rawRefresh).digest("hex");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000);

  const [session] = await db
    .insert(userSessions)
    .values({
      userId,
      refreshTokenHash: refreshHash,
      deviceName: device.deviceName,
      browser: device.browser,
      os: device.os,
      ipAddress: device.ipAddress,
      location: "Vietnam",
      expiresAt,
    })
    .returning({ id: userSessions.id });

  if (
    priorSessions.length > 0 &&
    !priorSessions.some((s) => s.deviceName === device.deviceName)
  ) {
    await pushSecurityNotification({
      userId,
      title: "Đăng nhập từ thiết bị mới",
      body: `Phát hiện đăng nhập mới trên ${device.deviceName} (IP ${device.ipAddress}).`,
      actionUrl: "/settings?tab=devices",
    });
  }

  await addActiveSession(userId, session.id);
  const token = await signSessionJwt({
    userId,
    sessionId: session.id,
    role,
  });

  return { sessionId: session.id, token };
}

export interface AuthUserDTO {
  id: string;
  publicId: string;
  username: string;
  email: string;
  role: "USER" | "ADMIN";
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  preferredLocale: "VI" | "EN";
  onboardingCompleted: boolean;
  preferredTone: "TLDR" | "ELI5" | "DEEP";
  streakCount: number;
  readToday: boolean;
  emailReengageDays: number;
  hasPassword: boolean;
}

export interface AuthContext {
  sessionId: string;
  user: AuthUserDTO;
  twoFaEnabled: boolean;
  passwordAgeDays: number | null;
  passwordExpired90d: boolean;
  planetSlugs: string[];
  planetWeights: Record<string, number>;
}

export async function getCurrentAuth(): Promise<AuthContext | null> {
  const db = getDb();
  if (!db) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const claims = await verifySessionJwt(token);
  if (!claims) return null;

  const redisOk = await isSessionActive(claims.userId, claims.sessionId);
  if (!redisOk) return null;

  const [session] = await db
    .select()
    .from(userSessions)
    .where(
      and(
        eq(userSessions.id, claims.sessionId),
        eq(userSessions.userId, claims.userId),
        isNull(userSessions.revokedAt),
        gt(userSessions.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!session) return null;

  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, claims.userId))
    .limit(1);

  if (!userRow || userRow.isBanned) return null;

  const [[twoFaRow], userPlanetRows, liveStreak] = await Promise.all([
    db
      .select({ isEnabled: user2fa.isEnabled })
      .from(user2fa)
      .where(eq(user2fa.userId, userRow.id))
      .limit(1),
    db
      .select({ slug: planets.slug, weight: userPlanets.weight })
      .from(userPlanets)
      .innerJoin(planets, eq(userPlanets.planetId, planets.id))
      .where(eq(userPlanets.userId, userRow.id)),
    syncUserReadingStreak(userRow.id, new Date(), {
      touchLastActive: false,
      currentDbStreak: userRow.streakCount,
    }),
  ]);

  userPlanetRows.sort((a, b) => Number(b.weight) - Number(a.weight));
  const planetWeights: Record<string, number> = {};
  for (const row of userPlanetRows) {
    planetWeights[row.slug] = Number(row.weight);
  }

  let passwordAgeDays: number | null = null;
  let passwordExpired90d = false;
  if (userRow.passwordHash && userRow.passwordChangedAt) {
    passwordAgeDays = Math.max(
      0,
      Math.floor((Date.now() - new Date(userRow.passwordChangedAt).getTime()) / 86400000)
    );
    passwordExpired90d = passwordAgeDays >= 90;
  }

  return {
    sessionId: session.id,
    user: {
      id: userRow.id,
      publicId: userRow.publicId,
      username: userRow.username,
      email: userRow.email,
      role: userRow.role,
      displayName: userRow.displayName,
      avatarUrl: userRow.avatarUrl,
      bio: userRow.bio,
      preferredLocale: userRow.preferredLocale,
      onboardingCompleted: userRow.onboardingCompleted,
      preferredTone: userRow.preferredTone,
      streakCount: liveStreak.streakCount,
      readToday: liveStreak.readToday,
      emailReengageDays: userRow.emailReengageDays,
      hasPassword: Boolean(userRow.passwordHash),
    },
    twoFaEnabled: Boolean(twoFaRow?.isEnabled),
    passwordAgeDays,
    passwordExpired90d,
    planetSlugs: userPlanetRows.map((p) => p.slug),
    planetWeights,
  };
}
