"use client";

import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "../AdminAuthProvider";

interface BroadcastItem {
  id: string;
  title: string;
  body: string;
  priority: string;
  audience: string;
  publishedAt: string;
  expiresAt: string | null;
  isActive: boolean;
  publisherName: string | null;
}

const PRIORITIES = [
  { value: "INFO", label: "Information" },
  { value: "IMPORTANT", label: "Important" },
  { value: "EMERGENCY", label: "Emergency" }
];

const AUDIENCES = [
  { value: "EVERYONE", label: "Everyone" },
  { value: "REPORTERS", label: "Students & staff" },
  { value: "ADMINS", label: "Admins only" }
];

const PRIORITY_STYLES: Record<string, string> = {
  INFO: "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300",
  IMPORTANT: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  EMERGENCY: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
};

function audienceLabel(value: string) {
  return AUDIENCES.find((item) => item.value === value)?.label ?? value;
}

export default function AdminBroadcastsPage() {
  const { admin } = useAdmin();
  const allowed = admin?.role === "SUPER_ADMIN" || admin?.role === "CSO";

  const [items, setItems] = useState<BroadcastItem[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState("INFO");
  const [audience, setAudience] = useState("EVERYONE");
  const [expiresAt, setExpiresAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/broadcasts", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load broadcasts.");
      setItems(Array.isArray(data.broadcasts) ? data.broadcasts : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load broadcasts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) void load();
  }, [allowed, load]);

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          priority,
          audience,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send broadcast.");

      setItems((previous) => [data.broadcast, ...previous]);
      setTitle("");
      setBody("");
      setPriority("INFO");
      setAudience("EVERYONE");
      setExpiresAt("");
      setMessage(`Broadcast sent to ${audienceLabel(audience).toLowerCase()}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send broadcast.");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (item: BroadcastItem) => {
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/broadcasts/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update broadcast.");
      setItems((previous) =>
        previous.map((existing) => (existing.id === item.id ? data.broadcast : existing))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update broadcast.");
    }
  };

  const remove = async (item: BroadcastItem) => {
    if (!window.confirm(`Delete broadcast "${item.title}"?`)) return;
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/broadcasts/${item.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not delete broadcast.");
      setItems((previous) => previous.filter((existing) => existing.id !== item.id));
      setMessage("Broadcast deleted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete broadcast.");
    }
  };

  if (!allowed) {
    return (
      <div className="card p-6 text-sm text-gray-600 dark:text-gray-400">
        Only the CSO or Super Admin can send broadcasts.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-950 dark:text-brand-200">Broadcasts</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Send an announcement to the app. It appears as an in-app banner and, where enabled, as a push notification.
        </p>
      </div>

      <form onSubmit={publish} className="card space-y-3 p-4">
        <div>
          <label className="label" htmlFor="broadcast-title">Title</label>
          <input
            id="broadcast-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Security advisory: avoid the rear gate tonight"
            required
            maxLength={160}
          />
        </div>

        <div>
          <label className="label" htmlFor="broadcast-body">Message</label>
          <textarea
            id="broadcast-body"
            className="input min-h-[120px]"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the information you want everyone to see."
            required
            maxLength={4000}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="broadcast-priority">Priority</label>
            <select
              id="broadcast-priority"
              className="input"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {PRIORITIES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="broadcast-audience">Audience</label>
            <select
              id="broadcast-audience"
              className="input"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
            >
              {AUDIENCES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="broadcast-expiry">Expires at (optional)</label>
          <input
            id="broadcast-expiry"
            type="datetime-local"
            className="input"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Sending…" : "Send Broadcast"}
        </button>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-500/30 dark:bg-green-950/40 dark:text-green-300">
          {message}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-gray-400">Sent broadcasts</h2>
        {loading ? (
          <div className="card p-6 text-center text-sm text-gray-400">Loading…</div>
        ) : items.length === 0 ? (
          <div className="card p-6 text-center text-sm text-gray-400">No broadcasts sent yet.</div>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const expired = Boolean(item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now());
              return (
                <li key={item.id} className="card p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLES[item.priority] ?? PRIORITY_STYLES.INFO}`}>
                          {item.priority}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {audienceLabel(item.audience)}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(item.publishedAt).toLocaleString()}
                        </span>
                      </div>
                      <h3 className="mt-1.5 break-words text-sm font-semibold text-gray-800 dark:text-gray-100">
                        {item.title}
                      </h3>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-gray-300">
                        {item.body}
                      </p>
                      <p className="mt-2 text-xs text-gray-400">
                        {item.publisherName ? `Sent by ${item.publisherName}` : "Sent by security"}
                        {item.expiresAt ? ` · Expires ${new Date(item.expiresAt).toLocaleString()}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <span className={`text-xs font-medium ${item.isActive && !expired ? "text-success-600 dark:text-success-400" : "text-gray-400"}`}>
                        {expired ? "Expired" : item.isActive ? "Active" : "Hidden"}
                      </span>
                      <button onClick={() => toggle(item)} className="btn-secondary py-1 text-xs">
                        {item.isActive ? "Hide" : "Show"}
                      </button>
                      <button onClick={() => remove(item)} className="btn-secondary py-1 text-xs text-red-600 dark:text-red-400">
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
