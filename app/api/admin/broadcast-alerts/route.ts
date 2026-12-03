import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/validation";
import type { BroadcastAudience } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAuth();
    const now = new Date();
    const audiences: BroadcastAudience[] =
      session.role === "SECURITY_OFFICER" ? ["EVERYONE"] : ["EVERYONE", "ADMINS"];

    const broadcasts = await prisma.broadcast.findMany({
      where: {
        isActive: true,
        publishedAt: { lte: now },
        audience: { in: audiences },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
      },
      orderBy: { publishedAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        body: true,
        priority: true,
        publishedAt: true,
        expiresAt: true
      }
    });

    return NextResponse.json(
      { broadcasts },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("GET /api/admin/broadcast-alerts error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
