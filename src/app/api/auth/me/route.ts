import { NextResponse } from "next/server";
import { getCurrentAuth } from "@/be/services/auth";

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({
      success: true,
      data: {
        user: null,
        twoFaEnabled: false,
        passwordAgeDays: null,
        passwordExpired90d: false,
        planetSlugs: [],
        planetWeights: {},
      },
    });
  }

  return NextResponse.json({
    success: true,
    data: {
      user: auth.user,
      twoFaEnabled: auth.twoFaEnabled,
      passwordAgeDays: auth.passwordAgeDays,
      passwordExpired90d: auth.passwordExpired90d,
      planetSlugs: auth.planetSlugs,
      planetWeights: auth.planetWeights,
    },
  });
}
