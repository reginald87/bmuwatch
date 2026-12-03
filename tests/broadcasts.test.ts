import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  activeBroadcasts,
  getCachedBroadcasts,
  refreshBroadcasts
} from "../lib/client/broadcasts";
import { db } from "../lib/client/db";
import type { BroadcastDto } from "../lib/types";

beforeEach(async () => {
  await db.broadcasts.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const base = {
  title: "Security notice",
  body: "Use the main gate after 8pm.",
  priority: "INFO" as const,
  expiresAt: null
};

describe("broadcast cache", () => {
  it("sorts newest first and removes expired announcements", () => {
    const older: BroadcastDto = {
      ...base,
      id: "older",
      publishedAt: "2026-12-01T10:00:00.000Z"
    };
    const newer: BroadcastDto = {
      ...base,
      id: "newer",
      publishedAt: "2026-12-03T10:00:00.000Z"
    };
    const expired: BroadcastDto = {
      ...base,
      id: "expired",
      publishedAt: "2026-12-02T10:00:00.000Z",
      expiresAt: "2020-01-01T00:00:00.000Z"
    };

    const result = activeBroadcasts([older, expired, newer]);
    expect(result.map((item) => item.id)).toEqual(["newer", "older"]);
  });

  it("caches broadcasts returned by the public API", async () => {
    const items: BroadcastDto[] = [
      { ...base, id: "one", publishedAt: "2026-12-03T09:00:00.000Z" }
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ broadcasts: items }) }))
    );

    const fresh = await refreshBroadcasts();
    const cached = await getCachedBroadcasts();

    expect(fresh).toHaveLength(1);
    expect(cached).toHaveLength(1);
    expect(cached[0].id).toBe("one");
  });
});
