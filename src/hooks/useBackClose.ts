import { useEffect, useRef } from "react";

/**
 * On mobile, intercepts the browser/hardware back button to close a modal
 * instead of navigating away.
 *
 * When `open` becomes true a synthetic history entry is pushed.
 * - Back button pressed  → calls `onClose()` and consumes the entry.
 * - Modal closed normally → calls history.go(-1) to consume the entry.
 */
export function useBackClose(open: boolean, onClose: () => void) {
  const pushed = useRef(false);
  const closedByBack = useRef(false);

  useEffect(() => {
    if (open) {
      window.history.pushState({ _backClose: true }, "");
      pushed.current = true;
      closedByBack.current = false;
    } else if (pushed.current && !closedByBack.current) {
      pushed.current = false;
      window.history.go(-1);
    } else {
      closedByBack.current = false;
    }
  }, [open]);

  useEffect(() => {
    function handler() {
      if (pushed.current) {
        pushed.current = false;
        closedByBack.current = true;
        onClose();
      }
    }
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, [onClose]);
}
