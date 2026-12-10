import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";

export async function GET() {
  const dbUrl = process.env.DATABASE_URL?.trim();
  let postgresStatus: "connected" | "error" | "not_configured" = "not_configured";
  let postgresLatencyMs: number | null = null;
  let postgresError: string | null = null;

  if (dbUrl) {
    const start = Date.now();
    try {
      const sql = neon(dbUrl);
      await sql`SELECT 1`;
      postgresStatus = "connected";
      postgresLatencyMs = Date.now() - start;
    } catch (err) {
      postgresStatus = "error";
      postgresLatencyMs = Date.now() - start;
      postgresError = err instanceof Error ? err.message : "Database connection error";
    }
  }

  return NextResponse.json({
    success: postgresStatus !== "error",
    data: {
      service: "GenZ News Universe API",
      status: postgresStatus === "error" ? "degraded" : "operational",
      timestamp: new Date().toISOString(),
      storage: {
        postgres: {
          configured: Boolean(dbUrl),
          status: postgresStatus,
          latencyMs: postgresLatencyMs,
          error: postgresError,
        },
        redis: Boolean(process.env.UPSTASH_REDIS_REST_URL),
        r2: Boolean(process.env.R2_BUCKET_NAME),
        gemini: Boolean(process.env.GEMINI_API_KEY),
      },
    },
  });
}
