import { useEffect, useState, type ReactNode } from "react";

export const STAGE_W = 1080;
export const STAGE_H = 1920;

/**
 * The approved layout is a fixed 1080 x 1920 portrait canvas. This scales that canvas
 * to whatever the browser window is, keeping the aspect ratio and centring it, so the
 * same build runs on a phone, a laptop or the 55" kiosk panel.
 */
export function FitStage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(() => fit());
  useEffect(() => {
    const on = () => setScale(fit());
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return (
    <div className="fixed inset-0 overflow-hidden bg-black">
      <div
        style={{
          width: STAGE_W, height: STAGE_H,
          position: "absolute", left: "50%", top: "50%",
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: "center center",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function fit() {
  const w = window.innerWidth || STAGE_W;
  const h = window.innerHeight || STAGE_H;
  return Math.min(w / STAGE_W, h / STAGE_H);
}
