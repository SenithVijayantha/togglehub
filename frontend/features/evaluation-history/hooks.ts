"use client";
import { useCallback, useEffect, useState } from "react";
import { anchorFor } from "./model";

/**
 * Keeps relative date windows current. The anchor advances once a minute while the tab is visible, and
 * `refresh` re-anchors immediately. Minute rounding keeps query keys stable between refreshes.
 */
export function useWindowAnchor() {
  const [anchor, setAnchor] = useState(() => anchorFor(Date.now()));

  useEffect(() => {
    function tick() {
      if (document.visibilityState !== "visible") return;
      const next = anchorFor(Date.now());
      setAnchor((current) => (current === next ? current : next));
    }
    const timer = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const refresh = useCallback(() => setAnchor(anchorFor(Date.now())), []);
  return { anchor, refresh };
}
