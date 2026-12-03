"use client";

import { useCallback, useEffect, useState } from "react";
import { getInstallationId } from "@/lib/client/utils";
import {
  disablePush,
  enablePush,
  getPushState,
  type PushAudience,
  type PushState
} from "@/lib/client/push";

function BellIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

interface NotificationToggleProps {
  audience: PushAudience;
  compact?: boolean;
  className?: string;
}

export default function NotificationToggle({
  audience,
  compact = false,
  className = ""
}: NotificationToggleProps) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setState(await getPushState());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      if (state?.subscribed) {
        await disablePush();
      } else {
        await enablePush(
          audience,
          audience === "reporter" ? await getInstallationId() : undefined
        );
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update notifications.");
    } finally {
      setBusy(false);
    }
  };

  const enabled = Boolean(state?.subscribed && state.permission === "granted");
  const label = busy
    ? "Updating…"
    : enabled
      ? "Alerts on"
      : state?.permission === "denied"
        ? "Alerts blocked"
        : "Enable alerts";

  const disabled =
    busy ||
    !state ||
    !state.supported ||
    !state.configured ||
    state.permission === "denied";

  if (compact) {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={toggle}
          disabled={disabled}
          className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            enabled
              ? "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
              : "border-gray-200 text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          }`}
          title={error ?? undefined}
        >
          <BellIcon />
          {label}
        </button>
        {error && <p className="mt-1 text-xs text-danger-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className={`card p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <BellIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
            {audience === "reporter" ? "Response alerts" : "New report alerts"}
          </h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {!state
              ? "Checking notification support…"
              : !state.supported
                ? "This browser does not support push notifications. On iPhone, add BMU WATCH to your Home Screen first."
                : !state.configured
                  ? "Push notifications are not configured on this server yet."
                  : state.permission === "denied"
                    ? "Notifications are blocked in your browser settings."
                    : audience === "reporter"
                      ? "Get notified when security replies to one of your reports."
                      : "Get notified when a new report arrives."}
          </p>
          <button
            type="button"
            onClick={toggle}
            disabled={disabled}
            className={`mt-3 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold ${
              enabled ? "btn-secondary" : "btn-primary"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <BellIcon />
            {label}
          </button>
          {error && <p className="mt-2 text-xs text-danger-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}
