import { NextRequest, NextResponse } from "next/server";
import { getCurrentAuth } from "@/be/services/auth";
import {
  attachGuestCookie,
  peekGuestStoryQuota,
  resolveGuestIdentity,
  truncateStoryForGuestList,
} from "@/be/services/content-gate";
import { fetchStories } from "@/be/services/data-service";
import { normalizeTelexQuery } from "@/shared/search-normalizer";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const planet = searchParams.get("planet") || "all";
  const q = searchParams.get("q") || "";

  const [auth, allStories] = await Promise.all([getCurrentAuth(), fetchStories()]);
  const preferredSet = new Set(auth?.planetSlugs || []);
  const { rawUnaccent, telexNormalized } = normalizeTelexQuery(q);

  let filtered = allStories.filter((story) => {
    const planetOk =
      planet === "all" || planet === "for-you" || story.planetSlug === planet;
    if (!planetOk) return false;
    if (!rawUnaccent) return true;
    const hay = `${story.titleUnaccent} ${story.titleEn.toLowerCase()} ${story.tldrVi.join(" ").toLowerCase()}`;
    return hay.includes(rawUnaccent) || hay.includes(telexNormalized);
  });

  if (planet === "for-you" && preferredSet.size > 0) {
    const preferred = filtered.filter((s) => preferredSet.has(s.planetSlug));
    if (preferred.length > 0) {
      filtered = preferred;
    }
  }

  if (!auth) {
    const { guestKey, cookieIdToSet } = resolveGuestIdentity(req);
    const guestQuota = await peekGuestStoryQuota(guestKey);
    const res = NextResponse.json({
      success: true,
      data: filtered.map(truncateStoryForGuestList),
      meta: {
        total: filtered.length,
        preferredPlanets: [],
        telexNormalized: rawUnaccent && telexNormalized !== rawUnaccent ? telexNormalized : null,
        guestQuota,
      },
    });
    attachGuestCookie(res, cookieIdToSet);
    return res;
  }

  return NextResponse.json({
    success: true,
    data: filtered.map((s) => ({
      ...s,
      isTruncatedGuest: false,
      deepGated: false,
    })),
    meta: {
      total: filtered.length,
      preferredPlanets: auth.planetSlugs || [],
      telexNormalized: rawUnaccent && telexNormalized !== rawUnaccent ? telexNormalized : null,
      guestQuota: null,
    },
  });
}
