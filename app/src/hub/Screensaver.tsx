import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Attract screen: after `idleSeconds` with no touch/keys it covers everything with the image;
 * a tap dismisses it. The tap that wakes it is swallowed, so it can't also press a game card underneath.
 * Activity inside a running game's iframe counts as activity too.
 */
export function Screensaver({ image, idleSeconds, watch }: { image: string; idleSeconds: number; watch?: HTMLIFrameElement | null }) {
  const [shown, setShown] = useState(false);
  const shownRef = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  const arm = useCallback(() => {
    if (shownRef.current) return; // while it's up, only the overlay's own tap dismisses it
    window.clearTimeout(timer.current);
    if (!image) return;
    timer.current = window.setTimeout(() => { shownRef.current = true; setShown(true); }, Math.max(10, idleSeconds) * 1000);
  }, [image, idleSeconds]);

  useEffect(() => {
    const events = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel"] as const;
    events.forEach((e) => document.addEventListener(e, arm, { passive: true }));
    let inner: Document | null = null;
    try {
      inner = watch?.contentDocument ?? null;
      ["pointerdown", "keydown", "touchstart"].forEach((e) => inner?.addEventListener(e, arm, { passive: true }));
    } catch { /* cross-origin: ignore */ }
    arm();
    return () => {
      window.clearTimeout(timer.current);
      events.forEach((e) => document.removeEventListener(e, arm));
      ["pointerdown", "keydown", "touchstart"].forEach((e) => inner?.removeEventListener(e, arm));
    };
  }, [arm, watch]);

  if (!shown || !image) return null;
  return (
    <div className="fixed inset-0 z-[90] cursor-pointer bg-black bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url("${image}")` }}
      onClick={(e) => { e.stopPropagation(); shownRef.current = false; setShown(false); arm(); }} />
  );
}
