import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ApiError } from "@/lib/validation";

interface SubscriptionInput {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const subscription = (body?.subscription ?? {}) as SubscriptionInput;
    const audience = body?.audience;

    const endpoint = typeof subscription.endpoint === "string" ? subscription.endpoint : "";
    const p256dh = typeof subscription.keys?.p256dh === "string" ? subscription.keys.p256dh : "";
    const auth = typeof subscription.keys?.auth === "string" ? subscription.keys.auth : "";

    if (!endpoint.startsWith("https://") || endpoint.length > 512) {
      throw new ApiError(400, "A valid push subscription endpoint is required.");
    }
    if (!p256dh || p256dh.length > 255 || !auth || auth.length > 255) {
      throw new ApiError(400, "A valid push subscription key set is required.");
    }
    if (audience !== "admin" && audience !== "reporter") {
      throw new ApiError(400, "Invalid notification audience.");
    }

    let adminId: string | null = null;
    let installationId: string | null = null;

    if (audience === "admin") {
      const session = await getSession();
      if (!session) throw new ApiError(401, "Authentication required.");
      adminId = session.id;
    } else {
      const value = typeof body?.installationId === "string" ? body.installationId : "";
      if (!value || value.length > 64) {
        throw new ApiError(400, "An installation ID is required.");
      }
      installationId = value;
    }

    const subscriptionRecord = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, p256dh, auth, adminId, installationId },
      update: { p256dh, auth, adminId, installationId }
    });

    return NextResponse.json({ ok: true, id: subscriptionRecord.id }, { status: 201 });
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("POST /api/push/subscribe error:", e);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500 });
  }
}
