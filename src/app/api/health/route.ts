import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      service: "GenZ News Universe API",
      status: "operational",
      timestamp: new Date().toISOString(),
      storage: {
        postgres: Boolean(process.env.DATABASE_URL),
        redis: Boolean(process.env.UPSTASH_REDIS_REST_URL),
        r2: Boolean(process.env.R2_BUCKET_NAME),
        gemini: Boolean(process.env.GEMINI_API_KEY),
      },
    },
  });
}
