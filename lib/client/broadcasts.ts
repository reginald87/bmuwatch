import { db } from "./db";
import type { BroadcastDto } from "../types";

function sortBroadcasts(items: BroadcastDto[]): BroadcastDto[] {
  return [...items].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export async function getCachedBroadcasts(): Promise<BroadcastDto[]> {
  return sortBroadcasts(await db.broadcasts.toArray());
}

export async function refreshBroadcasts(): Promise<BroadcastDto[]> {
  try {
    const res = await fetch("/api/broadcasts", { cache: "no-store" });
    if (!res.ok) return getCachedBroadcasts();

    const data = (await res.json()) as { broadcasts?: BroadcastDto[] };
    const broadcasts = Array.isArray(data.broadcasts) ? data.broadcasts : [];

    await db.transaction("rw", db.broadcasts, async () => {
      await db.broadcasts.clear();
      if (broadcasts.length > 0) await db.broadcasts.bulkPut(broadcasts);
    });

    return sortBroadcasts(broadcasts);
  } catch {
    return getCachedBroadcasts();
  }
}

export function activeBroadcasts(items: BroadcastDto[]): BroadcastDto[] {
  const now = Date.now();
  return sortBroadcasts(items).filter(
    (broadcast) => !broadcast.expiresAt || new Date(broadcast.expiresAt).getTime() > now
  );
}
