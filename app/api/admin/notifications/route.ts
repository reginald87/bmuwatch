import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { ApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();

    const sinceParam = req.nextUrl.searchParams.get("since");
    const now = new Date();

    if (!sinceParam) {
      return NextResponse.json({ reports: [], now: now.toISOString() });
    }

    const since = new Date(sinceParam);
    if (Number.isNaN(since.getTime())) {
      return NextResponse.json({ reports: [], now: now.toISOString() });
    }

    const reports = await prisma.securityReport.findMany({
      where: { createdAt: { gt: since } },
      orderBy: { createdAt: "asc" },
      take: 10,
      select: {
        id: true,
        serverReference: true,
        urgency: true,
        createdAt: true,
        category: { select: { name: true } }
      }
    });

    return NextResponse.json({
      reports: reports.map((report) => ({
        id: report.id,
        serverReference: report.serverReference,
        urgency: report.urgency,
        category: report.category?.name ?? "Security report",
        createdAt: report.createdAt
      })),
      now: now.toISOString()
    });
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("GET /api/admin/notifications error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
