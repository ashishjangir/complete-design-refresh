import { useEffect, useState } from "react";
import { Download, Share, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePwaInstall } from "@/hooks/use-pwa-install";

const DISMISS_KEY = "siptrack:pwa-install-dismissed-at";
const DISMISS_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function wasRecentlyDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

function markDismissed() {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

export function PwaInstallPrompt() {
  const { canInstall, isIos, isStandalone, install } = usePwaInstall();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isStandalone) {
      setVisible(false);
      return;
    }
    if (wasRecentlyDismissed()) {
      setVisible(false);
      return;
    }
    if (canInstall || isIos) {
      const t = window.setTimeout(() => setVisible(true), 1500);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [canInstall, isIos, isStandalone]);

  if (!visible || isStandalone) return null;

  const handleClose = () => {
    markDismissed();
    setVisible(false);
  };

  const handleInstall = async () => {
    const outcome = await install();
    if (outcome !== "unavailable") {
      setVisible(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Install SipTrack"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-xl border border-border bg-background p-4 shadow-lg sm:left-auto sm:right-4"
    >
      <button
        type="button"
        onClick={handleClose}
        aria-label="Dismiss"
        className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex items-start gap-3 pr-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Download className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Install SipTrack</p>
          {isIos && !canInstall ? (
            <div className="mt-1 text-xs text-muted-foreground">
              <p>Install this app on your iPhone for a faster, full-screen experience.</p>
              <p className="mt-2 flex flex-wrap items-center gap-1">
                <span>Tap</span>
                <Share className="inline h-3.5 w-3.5" />
                <span>Share, then</span>
                <Plus className="inline h-3.5 w-3.5" />
                <span>"Add to Home Screen".</span>
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Add SipTrack to your home screen for one-tap access and a full-screen experience.
            </p>
          )}

          {!isIos && canInstall && (
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={handleInstall}>
                Install app
              </Button>
              <Button size="sm" variant="ghost" onClick={handleClose}>
                Not now
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
