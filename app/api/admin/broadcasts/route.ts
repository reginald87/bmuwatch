import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { notifyBroadcast } from "@/lib/push";
import { ApiError, ValidationError, validateStrings } from "@/lib/validation";
import { BROADCAST_AUDIENCES, BROADCAST_PRIORITIES } from "@/lib/types";

export const dynamic = "force-dynamic";

function toDto(broadcast: {
  id: string;
  title: string;
  body: string;
  priority: string;
  audience: string;
  publishedAt: Date;
  expiresAt: Date | null;
  isActive: boolean;
  publisher?: { name: string } | null;
}) {
  return {
    id: broadcast.id,
    title: broadcast.title,
    body: broadcast.body,
    priority: broadcast.priority,
    audience: broadcast.audience,
    publishedAt: broadcast.publishedAt,
    expiresAt: broadcast.expiresAt,
    isActive: broadcast.isActive,
    publisherName: broadcast.publisher?.name ?? null
  };
}

export async function GET() {
  try {
    await requireRole("CSO");
    const broadcasts = await prisma.broadcast.findMany({
      orderBy: { publishedAt: "desc" },
      take: 100,
      include: { publisher: { select: { name: true } } }
    });
    return NextResponse.json({ broadcasts: broadcasts.map(toDto) });
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("GET /api/admin/broadcasts error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireRole("CSO");
    const body = await req.json();

    const title = validateStrings(body.title, "title", { required: true, max: 160 });
    const text = validateStrings(body.body, "body", { required: true, max: 4000 });
    const priority = validateStrings(body.priority, "priority", { required: true, max: 20 });
    const audience = validateStrings(body.audience, "audience", { required: true, max: 20 });

    if (!title) throw new ApiError(400, "A title is required.");
    if (!text) throw new ApiError(400, "A message is required.");
    if (!(BROADCAST_PRIORITIES as readonly string[]).includes(priority)) {
      throw new ApiError(400, "Invalid broadcast priority.");
    }
    if (!(BROADCAST_AUDIENCES as readonly string[]).includes(audience)) {
      throw new ApiError(400, "Invalid broadcast audience.");
    }

    let expiresAt: Date | null = null;
    if (body.expiresAt) {
      const raw = validateStrings(body.expiresAt, "expiresAt", { max: 40 });
      const parsed = new Date(raw);
      if (Number.isNaN(parsed.getTime())) {
        throw new ApiError(400, "Invalid expiry date.");
      }
      if (parsed.getTime() <= Date.now()) {
        throw new ApiError(400, "Expiry must be in the future.");
      }
      expiresAt = parsed;
    }

    const broadcast = await prisma.broadcast.create({
      data: {
        title,
        body: text,
        priority: priority as (typeof BROADCAST_PRIORITIES)[number],
        audience: audience as (typeof BROADCAST_AUDIENCES)[number],
        publisherId: session.id,
        expiresAt
      },
      include: { publisher: { select: { name: true } } }
    });

    await writeAudit({
      adminId: session.id,
      action: "BROADCAST_SENT",
      detail: `Broadcast sent: ${title}`.slice(0, 190)
    });
    await notifyBroadcast(broadcast);

    return NextResponse.json({ broadcast: toDto(broadcast) }, { status: 201 });
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    if (e instanceof ValidationError) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error("POST /api/admin/broadcasts error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
