export type PushAudience = "admin" | "reporter";

export interface PushState {
  supported: boolean;
  configured: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function getPublicKey(): Promise<string | null> {
  const res = await fetch("/api/push/public-key", { cache: "no-store" });
  if (!res.ok) return null;
  const data = (await res.json()) as { publicKey?: string | null; configured?: boolean };
  return data.configured && data.publicKey ? data.publicKey : null;
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) {
    return { supported: false, configured: false, permission: "unsupported", subscribed: false };
  }

  let configured = false;
  try {
    configured = Boolean(await getPublicKey());
  } catch {
    configured = false;
  }

  let subscribed = false;
  try {
    const registration = await navigator.serviceWorker.ready;
    subscribed = Boolean(await registration.pushManager.getSubscription());
  } catch {
    subscribed = false;
  }

  return {
    supported: true,
    configured,
    permission: Notification.permission,
    subscribed
  };
}

export async function enablePush(
  audience: PushAudience,
  installationId?: string
): Promise<void> {
  if (!isPushSupported()) {
    throw new Error("This browser does not support push notifications.");
  }

  const publicKey = await getPublicKey();
  if (!publicKey) {
    throw new Error("Notifications are not configured on this server yet.");
  }

  if (Notification.permission !== "granted") {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      throw new Error("Notification permission was not granted.");
    }
  }

  const registration = await navigator.serviceWorker.ready;
  const applicationServerKey = urlBase64ToUint8Array(publicKey) as BufferSource;
  let subscription = await registration.pushManager.getSubscription();

  const currentKey = subscription?.options.applicationServerKey;
  if (subscription && currentKey) {
    const current = new Uint8Array(currentKey);
    const next = new Uint8Array(applicationServerKey as ArrayBuffer);
    const sameKey =
      current.length === next.length && current.every((value, index) => value === next[index]);
    if (!sameKey) {
      await subscription.unsubscribe().catch(() => undefined);
      subscription = null;
    }
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey
    });
  }

  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      subscription: subscription.toJSON(),
      audience,
      installationId
    })
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || "Could not save the push subscription.");
  }
}

export async function disablePush(): Promise<void> {
  if (!isPushSupported()) return;

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;

  await fetch("/api/push/unsubscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint })
  }).catch(() => undefined);

  await subscription.unsubscribe().catch(() => undefined);
}
