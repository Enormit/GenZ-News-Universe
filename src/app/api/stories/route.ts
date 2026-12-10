import { NextRequest, NextResponse } from "next/server";
import { getCurrentAuth } from "@/be/services/auth";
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
    const others = filtered.filter((s) => !preferredSet.has(s.planetSlug));
    filtered = [...preferred, ...others];
  }

  return NextResponse.json({
    success: true,
    data: filtered,
    meta: {
      total: filtered.length,
      preferredPlanets: auth?.planetSlugs || [],
      telexNormalized: rawUnaccent && telexNormalized !== rawUnaccent ? telexNormalized : null,
    },
  });
}
