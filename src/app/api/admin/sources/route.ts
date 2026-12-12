import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAuth } from "@/be/services/auth";
import { createSource, deleteSource, fetchSources, toggleSourceActive } from "@/be/services/data-service";

const addSourceSchema = z.object({
  name: z.string().min(2).max(80),
  url: z.string().url(),
  planetSlug: z.string().default("ai-tech"),
});

export async function GET() {
  const data = await fetchSources();
  return NextResponse.json({ success: true, data });
}

export async function POST(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth || auth.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden: Admin only" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = addSourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid source" },
        { status: 400 }
      );
    }
    const created = await createSource(parsed.data);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to create source" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth || auth.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden: Admin only" }, { status: 403 });
  }

  const body = await req.json();
  const id = String(body?.id || "");
  const explicitActive = typeof body?.active === "boolean" ? body.active : undefined;
  const updated = await toggleSourceActive(id, explicitActive);
  return NextResponse.json({ success: true, data: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await getCurrentAuth();
  if (!auth || auth.user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Forbidden: Admin only" }, { status: 403 });
  }

  try {
    const paramId = new URL(req.url).searchParams.get("id");
    let rawId = paramId;
    if (!rawId) {
      try {
        const body = (await req.json()) as { id?: string };
        rawId = body?.id ?? null;
      } catch {
        rawId = null;
      }
    }

    const id = String(rawId || "").trim();
    if (!id) {
      return NextResponse.json({ success: false, error: "Thiếu id nguồn cần xóa." }, { status: 400 });
    }

    const updated = await deleteSource(id);
    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Failed to delete source" },
      { status: 500 }
    );
  }
}
