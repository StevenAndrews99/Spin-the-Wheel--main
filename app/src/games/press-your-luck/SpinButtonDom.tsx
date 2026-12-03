import { useRef, useState } from "react";
import { SPIN_PATHS } from "../prize-wheel/spinArt";

const R = 152.5;       // outer ring
const R_IN = 137.5;    // inner face
const C = 160;         // centre of the 320 x 320 art box

/**
 * The approved SPIN button (red gradient rings, vector lettering, squash-and-flip press), drawn as SVG so the
 * board can use it. `label="STOP"` uses the same rings with display-font lettering. Fires after the press.
 */
export function SpinButtonDom({ label, image, size, onPressed }: { label: "SPIN" | "STOP"; image?: string; size: number; onPressed: () => void }) {
  const [down, setDown] = useState(false);
  const busy = useRef(false);

  const press = () => {
    if (busy.current) return;
    busy.current = true;
    setDown(true);
    setTimeout(onPressed, 120);
    setTimeout(() => setDown(false), 200);
    setTimeout(() => { busy.current = false; }, 420);
  };

  return (
    <svg viewBox="0 0 320 320" width={size} height={size} role="button" aria-label={label} onPointerDown={press}
      className="touch-manipulation overflow-visible"
      style={{ transform: `scale(${down ? 0.89 : 1})`, transition: "transform .2s ease-in-out", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.45))" }}>
      <defs>
        <linearGradient id="pyl-ring" gradientUnits="userSpaceOnUse" x1="0" y1={C - 100} x2="0" y2={C + 100}>
          <stop offset="0" stopColor="#EF4438" /><stop offset="1" stopColor="#A01815" />
        </linearGradient>
        <linearGradient id="pyl-face" gradientUnits="userSpaceOnUse" x1={C - 165} y1="0" x2={C + 165} y2="0">
          <stop offset="0" stopColor="#A01815" /><stop offset="1" stopColor="#EF4438" />
        </linearGradient>
        <clipPath id="pyl-clip"><circle cx={C} cy={C} r={R_IN} /></clipPath>
      </defs>
      <g style={{ transformOrigin: `${C}px ${C}px`, transform: `rotate(${down ? 180 : 0}deg)`, transition: "transform .2s ease-in-out" }}>
        <circle cx={C} cy={C} r={R} fill="url(#pyl-ring)" />
        <circle cx={C} cy={C} r={R_IN} fill="url(#pyl-face)" />
      </g>
      {image ? (
        <image href={image} x={C - R_IN} y={C - R_IN} width={R_IN * 2} height={R_IN * 2} clipPath="url(#pyl-clip)" preserveAspectRatio="xMidYMid slice" />
      ) : label === "SPIN" ? (
        <g transform={`translate(${C - 95} ${C - 70.5})`}>{SPIN_PATHS.map((d, i) => <path key={i} d={d} fill="white" />)}</g>
      ) : (
        <text x={C} y={C + 44} textAnchor="middle" fill="white" fontSize="150" letterSpacing="4" style={{ fontFamily: "var(--font-display)" }}>STOP</text>
      )}
    </svg>
  );
}
