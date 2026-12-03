"use client";

import { useEffect } from "react";

// Registers the service worker for the PWA (offline support + installability).
// When a new worker takes control we reload once so the freshly cached app
// shell and chunks are used instead of stale ones from the previous version.
export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let reloading = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const onLoad = () => {
      navigator.serviceWorker
        .register("/sw.js?v=3")
        .then((registration) => registration.update().catch(() => {}))
        .catch(() => {
          // Registration failure should not break the app.
        });
    };

    if (document.readyState === "complete") {
      onLoad();
    } else {
      window.addEventListener("load", onLoad);
    }

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      window.removeEventListener("load", onLoad);
    };
  }, []);
  return null;
}
