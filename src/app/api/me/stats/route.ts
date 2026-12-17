import { NextResponse } from "next/server";
import { fetchUserReadingHabits } from "@/be/services/analytics";
import { getCurrentAuth } from "@/be/services/auth";

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await fetchUserReadingHabits(auth.user.id);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Failed to load reading habits",
      },
      { status: 500 }
    );
  }
}
