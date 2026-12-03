import * as webpush from "web-push";
import { prisma } from "./db";
import type { BroadcastAudience, BroadcastPriority } from "./types";

interface StoredSubscription {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let vapidReady = false;
let vapidConfigured = false;

function ensureVapid(): boolean {
  if (vapidReady) return vapidConfigured;
  vapidReady = true;

  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;

  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:security@bmu.edu.ng",
      publicKey,
      privateKey
    );
    vapidConfigured = true;
  } catch (err) {
    console.error("Web Push VAPID configuration error:", err);
    vapidConfigured = false;
  }
  return vapidConfigured;
}

async function subscriptionsForAdmin(): Promise<StoredSubscription[]> {
  return prisma.pushSubscription.findMany({
    where: { adminId: { not: null } },
    select: { id: true, endpoint: true, p256dh: true, auth: true }
  });
}

async function subscriptionsForInstallation(installationId: string): Promise<StoredSubscription[]> {
  return prisma.pushSubscription.findMany({
    where: { installationId },
    select: { id: true, endpoint: true, p256dh: true, auth: true }
  });
}

async function subscriptionsForBroadcast(audience: BroadcastAudience): Promise<StoredSubscription[]> {
  const where =
    audience === "REPORTERS"
      ? { installationId: { not: null } }
      : audience === "ADMINS"
        ? { adminId: { not: null } }
        : {};

  return prisma.pushSubscription.findMany({
    where,
    select: { id: true, endpoint: true, p256dh: true, auth: true }
  });
}

async function deliver(subscriptions: StoredSubscription[], payload: PushPayload) {
  if (subscriptions.length === 0 || !ensureVapid()) return;

  const body = JSON.stringify(payload);
  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth }
          },
          body
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription
            .delete({ where: { id: subscription.id } })
            .catch(() => undefined);
          return;
        }
        console.error("Web Push send failed:", statusCode ?? "", (err as Error).message);
      }
    })
  );
}

export async function notifyAdminsNewReport(report: {
  id: string;
  serverReference: string;
  urgency: string;
  category?: { name: string } | null;
}): Promise<void> {
  try {
    const subscriptions = await subscriptionsForAdmin();
    await deliver(subscriptions, {
      title: `New ${report.urgency.toLowerCase()} security report`,
      body: `${report.serverReference}${report.category ? ` · ${report.category.name}` : ""}`,
      url: `/admin/inbox/${report.id}`,
      tag: `report-${report.id}`
    });
  } catch (err) {
    console.error("notifyAdminsNewReport error:", err);
  }
}

export async function notifyAdminsNewReply(report: {
  id: string;
  serverReference: string;
}): Promise<void> {
  try {
    const subscriptions = await subscriptionsForAdmin();
    await deliver(subscriptions, {
      title: "New reporter reply",
      body: `A reporter replied on ${report.serverReference}.`,
      url: `/admin/inbox/${report.id}`,
      tag: `reply-${report.id}`
    });
  } catch (err) {
    console.error("notifyAdminsNewReply error:", err);
  }
}

export async function notifyReporterNewResponse(report: {
  clientSubmissionId: string;
  serverReference: string;
  installationId: string | null;
}): Promise<void> {
  try {
    if (!report.installationId) return;
    const subscriptions = await subscriptionsForInstallation(report.installationId);
    await deliver(subscriptions, {
      title: "New response from security",
      body: `You have a new reply on ${report.serverReference}.`,
      url: `/reports?ref=${encodeURIComponent(report.clientSubmissionId)}`,
      tag: `response-${report.clientSubmissionId}`
    });
  } catch (err) {
    console.error("notifyReporterNewResponse error:", err);
  }
}

export async function notifyBroadcast(broadcast: {
  id: string;
  title: string;
  body: string;
  priority: BroadcastPriority;
  audience: BroadcastAudience;
}): Promise<void> {
  try {
    const subscriptions = await subscriptionsForBroadcast(broadcast.audience);
    const preview =
      broadcast.body.length > 180 ? `${broadcast.body.slice(0, 177)}...` : broadcast.body;
    await deliver(subscriptions, {
      title: broadcast.priority === "EMERGENCY" ? `EMERGENCY: ${broadcast.title}` : broadcast.title,
      body: preview,
      url: "/alerts",
      tag: `broadcast-${broadcast.id}`
    });
  } catch (err) {
    console.error("notifyBroadcast error:", err);
  }
}
