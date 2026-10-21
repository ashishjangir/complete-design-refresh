import { useEffect, useRef } from "react";
import { toast } from "sonner";

const VERSION_URL = "/version.json";
const POLL_INTERVAL_MS = 5 * 60 * 1000;
const TOAST_ID = "siptrack-update-available";

async function fetchRemoteBuildId(): Promise<string | null> {
  try {
    const res = await fetch(VERSION_URL, {
      cache: "no-store",
      credentials: "omit",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { buildId?: unknown };
    return typeof data.buildId === "string" ? data.buildId : null;
  } catch {
    return null;
  }
}

function showUpdateToast() {
  toast.info("A new version of SipTrack is available.", {
    id: TOAST_ID,
    duration: Infinity,
    action: {
      label: "Reload",
      onClick: () => {
        window.location.reload();
      },
    },
  });
}

/**
 * Polls /version.json and prompts the user to reload when the deployed
 * build id no longer matches the one this app booted with. Compiled-in
 * build id is injected by the `siptrack-build-version` Vite plugin.
 *
 * No-op in development (where __BUILD_ID__ is not defined).
 */
export function useUpdateAvailable() {
  const notifiedRef = useRef(false);

  useEffect(() => {
    const localBuildId =
      typeof __BUILD_ID__ === "string" ? __BUILD_ID__ : null;
    if (!localBuildId) return;

    let cancelled = false;

    const check = async () => {
      if (cancelled || notifiedRef.current) return;
      const remote = await fetchRemoteBuildId();
      if (cancelled || notifiedRef.current) return;
      if (remote && remote !== localBuildId) {
        notifiedRef.current = true;
        showUpdateToast();
      }
    };

    // Initial check shortly after load (give the page a moment to settle).
    const initial = window.setTimeout(check, 8_000);
    const interval = window.setInterval(check, POLL_INTERVAL_MS);

    // Re-check whenever the user returns to the tab — that's the most
    // common moment a long-idle PWA is on a stale build.
    const onVisibility = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}
