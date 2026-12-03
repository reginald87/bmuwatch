import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { ApiError } from "@/lib/validation";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("CSO");
    const { id } = await params;
    const body = await req.json();

    if (typeof body.isActive !== "boolean") {
      throw new ApiError(400, "isActive must be true or false.");
    }

    const broadcast = await prisma.broadcast.update({
      where: { id },
      data: { isActive: body.isActive },
      include: { publisher: { select: { name: true } } }
    });

    return NextResponse.json({
      broadcast: {
        id: broadcast.id,
        title: broadcast.title,
        body: broadcast.body,
        priority: broadcast.priority,
        audience: broadcast.audience,
        publishedAt: broadcast.publishedAt,
        expiresAt: broadcast.expiresAt,
        isActive: broadcast.isActive,
        publisherName: broadcast.publisher?.name ?? null
      }
    });
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("PATCH /api/admin/broadcasts/[id] error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireRole("CSO");
    const { id } = await params;
    const existing = await prisma.broadcast.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Broadcast not found.");

    await prisma.broadcast.delete({ where: { id } });
    await writeAudit({
      adminId: session.id,
      action: "BROADCAST_DELETED",
      detail: `Broadcast deleted: ${existing.title}`.slice(0, 190)
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("DELETE /api/admin/broadcasts/[id] error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
