"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { activeBroadcasts, getCachedBroadcasts, refreshBroadcasts } from "@/lib/client/broadcasts";
import type { BroadcastDto } from "@/lib/types";

const STYLES: Record<string, { card: string; badge: string; label: string }> = {
  INFO: {
    card: "border-brand-200/70 dark:border-brand-500/20",
    badge: "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300",
    label: "Information"
  },
  IMPORTANT: {
    card: "border-amber-200/80 dark:border-amber-500/30",
    badge: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    label: "Important"
  },
  EMERGENCY: {
    card: "border-red-200/80 dark:border-red-500/30",
    badge: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
    label: "Emergency"
  }
};

export default function AlertsPage() {
  const [items, setItems] = useState<BroadcastDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const cached = await getCachedBroadcasts();
    setItems(activeBroadcasts(cached));
    setLoading(false);
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const fresh = await refreshBroadcasts();
      setItems(activeBroadcasts(fresh));
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-950 dark:text-brand-200">Alerts</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Official announcements from BMU security.
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="btn-secondary shrink-0 py-1.5 text-xs"
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {loading ? (
        <div className="card p-6 text-center text-sm text-gray-400">Loading…</div>
      ) : items.length === 0 ? (
        <div className="card space-y-2 p-8 text-center">
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="mx-auto text-gray-300 dark:text-gray-600"
            aria-hidden
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">No announcements right now</p>
          <p className="text-xs text-gray-400">New security alerts will appear here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const style = STYLES[item.priority] ?? STYLES.INFO;
            return (
              <li key={item.id} className={`card border ${style.card} p-4`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}>
                    {style.label}
                  </span>
                  <span className="text-xs text-gray-400">
                    {new Date(item.publishedAt).toLocaleString()}
                  </span>
                </div>
                <h2 className="mt-2 break-words text-base font-semibold text-gray-800 dark:text-gray-100">
                  {item.title}
                </h2>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                  {item.body}
                </p>
                {item.expiresAt && (
                  <p className="mt-2 text-xs text-gray-400">
                    Expires {new Date(item.expiresAt).toLocaleString()}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/" className="block text-center text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
        Back to home
      </Link>
    </div>
  );
}
