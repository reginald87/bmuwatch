"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { activeBroadcasts, getCachedBroadcasts, refreshBroadcasts } from "@/lib/client/broadcasts";
import type { BroadcastDto } from "@/lib/types";

const STYLES: Record<string, string> = {
  INFO: "border-brand-200 bg-brand-50/95 text-brand-900 dark:border-brand-500/30 dark:bg-brand-950/70 dark:text-brand-100",
  IMPORTANT: "border-amber-300 bg-amber-50/95 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/70 dark:text-amber-100",
  EMERGENCY: "border-red-300 bg-red-50/95 text-red-900 dark:border-red-500/30 dark:bg-red-950/70 dark:text-red-100"
};

function loadDismissed(storageKey: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

interface BroadcastBannerProps {
  endpoint?: string;
  storageKey?: string;
}

export default function BroadcastBanner({
  endpoint = "/api/broadcasts",
  storageKey = "bmu-dismissed-broadcasts"
}: BroadcastBannerProps) {
  const [items, setItems] = useState<BroadcastDto[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const fetchItems = useCallback(async () => {
    if (endpoint === "/api/broadcasts") {
      return activeBroadcasts(await refreshBroadcasts());
    }
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) return [];
      const data = (await res.json()) as { broadcasts?: BroadcastDto[] };
      return activeBroadcasts(Array.isArray(data.broadcasts) ? data.broadcasts : []);
    } catch {
      return [];
    }
  }, [endpoint]);

  const load = useCallback(async () => {
    if (endpoint === "/api/broadcasts") {
      const cached = await getCachedBroadcasts();
      setItems(activeBroadcasts(cached));
    }
    setItems(await fetchItems());
  }, [endpoint, fetchItems]);

  useEffect(() => {
    setDismissed(loadDismissed(storageKey));
    void load();
    const timer = window.setInterval(() => {
      void fetchItems().then(setItems);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [fetchItems, load, storageKey]);

  const dismiss = (id: string) => {
    const next = new Set(dismissed);
    next.add(id);
    setDismissed(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([...next]));
    } catch {
      // Ignore storage failures.
    }
  };

  const broadcast = items.find((item) => !dismissed.has(item.id));
  if (!broadcast) return null;

  return (
    <div className={`mb-4 rounded-2xl border p-3.5 shadow-sm ${STYLES[broadcast.priority] ?? STYLES.INFO}`}>
      <div className="flex items-start gap-3">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="mt-0.5 shrink-0"
          aria-hidden
        >
          <path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1Z" />
          <path d="M16 8a5 5 0 0 1 0 8" />
        </svg>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide dark:bg-black/20">
              {broadcast.priority}
            </span>
            <span className="text-[11px] opacity-70">
              {new Date(broadcast.publishedAt).toLocaleString()}
            </span>
          </div>
          <Link href="/alerts" className="mt-1 block break-words text-sm font-semibold hover:underline">
            {broadcast.title}
          </Link>
          <p className="mt-0.5 line-clamp-2 break-words text-sm opacity-80">{broadcast.body}</p>
        </div>
        <button
          type="button"
          onClick={() => dismiss(broadcast.id)}
          className="shrink-0 rounded-lg p-1 opacity-60 transition-opacity hover:opacity-100"
          aria-label="Dismiss broadcast"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
