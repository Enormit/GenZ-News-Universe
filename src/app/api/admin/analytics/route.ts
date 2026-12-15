import { NextResponse } from "next/server";
import { getCurrentAuth } from "@/be/services/auth";
import { fetchAdminAnalytics } from "@/be/services/analytics";

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth || auth.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden: Admin only" }, { status: 403 });
  }

  try {
    const data = await fetchAdminAnalytics();
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to load analytics" },
      { status: 500 }
    );
  }
}
