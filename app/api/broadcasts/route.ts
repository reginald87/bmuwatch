import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const now = new Date();
    const broadcasts = await prisma.broadcast.findMany({
      where: {
        isActive: true,
        publishedAt: { lte: now },
        audience: { in: ["EVERYONE", "REPORTERS"] },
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
    console.error("GET /api/broadcasts error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
