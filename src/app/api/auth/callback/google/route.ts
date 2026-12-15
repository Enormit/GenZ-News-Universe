import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/be/db";
import { oauthAccounts, users } from "@/be/db/schema";
import {
  attachSessionCookie,
  createUserSession,
  generatePublicId,
  verifyOAuthStateToken,
} from "@/be/services/auth";
import { removeVietnameseAccents } from "@/shared/search-normalizer";

interface GoogleUserInfo {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(req: NextRequest) {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || req.nextUrl.origin).replace(
    /\/$/,
    ""
  );
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const savedState = req.cookies.get("gnu_oauth_state")?.value;

  const stateValid = Boolean(
    state && (savedState === state || (await verifyOAuthStateToken(state)))
  );
  if (!code || !stateValid) {
    return NextResponse.redirect(`${baseUrl}/login?error=oauth_state_invalid`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const db = getDb();
  if (!clientId || !clientSecret || !db) {
    return NextResponse.redirect(`${baseUrl}/login?error=oauth_server_unavailable`);
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/callback/google`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => "");
      console.error("[Google OAuth] token exchange failed:", tokenRes.status, errBody);
      return NextResponse.redirect(`${baseUrl}/login?error=oauth_token_failed`);
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(`${baseUrl}/login?error=oauth_missing_token`);
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
      return NextResponse.redirect(`${baseUrl}/login?error=oauth_profile_failed`);
    }

    const profile = (await userRes.json()) as GoogleUserInfo;
    const email = profile.email?.trim().toLowerCase();
    if (!profile.sub || !email) {
      return NextResponse.redirect(`${baseUrl}/login?error=oauth_no_email`);
    }

    let userId: string | null = null;
    let role: "USER" | "ADMIN" = "USER";
    let isNewAccount = false;

    const [linked] = await db
      .select()
      .from(oauthAccounts)
      .where(
        and(
          eq(oauthAccounts.provider, "google"),
          eq(oauthAccounts.providerAccountId, profile.sub)
        )
      )
      .limit(1);

    if (linked) {
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, linked.userId))
        .limit(1);
      if (existingUser) {
        if (existingUser.isBanned) {
          return NextResponse.redirect(`${baseUrl}/login?error=account_banned`);
        }
        userId = existingUser.id;
        role = existingUser.role;
        isNewAccount = false;
        await db
          .update(users)
          .set({
            lastActiveAt: new Date(),
            onboardingCompleted: true,
            updatedAt: new Date(),
            avatarUrl: existingUser.avatarUrl || profile.picture || null,
          })
          .where(eq(users.id, existingUser.id));
      }
    }

    if (!userId) {
      const [byEmail] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (byEmail) {
        if (byEmail.isBanned) {
          return NextResponse.redirect(`${baseUrl}/login?error=account_banned`);
        }
        userId = byEmail.id;
        role = byEmail.role;
        isNewAccount = false;
        if (!byEmail.onboardingCompleted) {
          await db
            .update(users)
            .set({
              onboardingCompleted: true,
              lastActiveAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(users.id, byEmail.id));
        }
        await db
          .insert(oauthAccounts)
          .values({
            userId: byEmail.id,
            provider: "google",
            providerAccountId: profile.sub,
          })
          .onConflictDoNothing();
      } else {
        const baseHandle = removeVietnameseAccents(email.split("@")[0] || "user")
          .replace(/[^a-z0-9_]/g, "")
          .slice(0, 18);
        const suffix = crypto.randomInt(1000, 9999);
        const username = `${baseHandle || "user"}_${suffix}`;

        const [created] = await db
          .insert(users)
          .values({
            publicId: generatePublicId(),
            username,
            email,
            role: "USER",
            displayName: (profile.name || username).slice(0, 80),
            avatarUrl: profile.picture || null,
            onboardingCompleted: false,
          })
          .returning();

        await db
          .insert(oauthAccounts)
          .values({
            userId: created.id,
            provider: "google",
            providerAccountId: profile.sub,
          })
          .onConflictDoNothing();

        userId = created.id;
        role = created.role;
        isNewAccount = true;
      }
    }

    const { token } = await createUserSession(userId, role, req);
    const dest =
      role === "ADMIN"
        ? `${baseUrl}/admin`
        : isNewAccount
        ? `${baseUrl}/onboarding`
        : `${baseUrl}/`;
    const res = NextResponse.redirect(dest);
    res.cookies.set("gnu_oauth_state", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: baseUrl.startsWith("https://"),
      path: "/",
      maxAge: 0,
    });
    attachSessionCookie(res, token);
    return res;
  } catch {
    return NextResponse.redirect(`${baseUrl}/login?error=oauth_exception`);
  }
}
