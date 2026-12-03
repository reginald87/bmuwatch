"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface AlertReport {
  id: string;
  serverReference: string;
  urgency: string;
  category: string;
  createdAt: string;
}

export default function AdminNewReportAlert() {
  const [reports, setReports] = useState<AlertReport[]>([]);
  const sinceRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      const since = sinceRef.current;
      const url = since
        ? `/api/admin/notifications?since=${encodeURIComponent(since)}`
        : "/api/admin/notifications";

      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { reports?: AlertReport[]; now?: string };
        if (cancelled) return;

        if (typeof data.now === "string") sinceRef.current = data.now;

        if (Array.isArray(data.reports) && data.reports.length > 0) {
          setReports((previous) => {
            const seen = new Set(previous.map((report) => report.id));
            const fresh = data.reports!.filter((report) => !seen.has(report.id));
            return [...fresh, ...previous].slice(0, 3);
          });
        }
      } catch {
        // Polling failures are non-fatal; the next interval will retry.
      }
    };

    void poll();
    const interval = window.setInterval(poll, 30000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (reports.length === 0) return;
    const timeout = window.setTimeout(() => {
      setReports((previous) => previous.slice(0, -1));
    }, 25000);
    return () => window.clearTimeout(timeout);
  }, [reports]);

  if (reports.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2">
      {reports.map((report) => (
        <div
          key={report.id}
          role="status"
          className="rounded-xl border border-brand-200 bg-white p-3 shadow-lg dark:border-brand-700 dark:bg-gray-900"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">
                New report received
              </p>
              <Link
                href={`/admin/inbox/${report.id}`}
                className="mt-0.5 block truncate text-sm font-semibold text-gray-800 hover:text-brand-700 dark:text-gray-100"
              >
                {report.serverReference}
              </Link>
              <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                {report.category} · {report.urgency}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setReports((previous) => previous.filter((item) => item.id !== report.id))
              }
              className="shrink-0 rounded p-1 text-lg leading-none text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
