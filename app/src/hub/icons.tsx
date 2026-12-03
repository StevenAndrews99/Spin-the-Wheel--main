import type { GameDef } from "./registry";

/** Thin single-weight line icons (brand: single colour, thin line) used when a game has no card image. */
export function GameIcon({ kind, className, style }: { kind: GameDef["icon"]; className?: string; style?: React.CSSProperties }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden>
      {kind === "wheel" && (<><circle cx="60" cy="60" r="44" {...p} /><circle cx="60" cy="60" r="8" {...p} />{[0, 60, 120, 180, 240, 300].map((a) => <line key={a} x1="60" y1="60" x2={60 + 44 * Math.cos((a * Math.PI) / 180)} y2={60 + 44 * Math.sin((a * Math.PI) / 180)} {...p} />)}</>)}
      {kind === "plinko" && (<>{[[40, 36], [80, 36], [60, 56], [28, 56], [92, 56], [40, 76], [80, 76]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" {...p} />)}<path d="M20 96h80M40 96v10M60 96v10M80 96v10" {...p} /></>)}
      {kind === "board" && (<><rect x="16" y="24" width="88" height="72" rx="8" {...p} /><path d="M16 52h88M16 74h88M45 24v72M75 24v72" {...p} /></>)}
      {kind === "magnifier" && (<><circle cx="52" cy="52" r="28" {...p} /><path d="M73 73l28 28" {...p} /></>)}
      {kind === "cards" && (<><rect x="20" y="28" width="46" height="64" rx="6" transform="rotate(-10 43 60)" {...p} /><rect x="54" y="28" width="46" height="64" rx="6" transform="rotate(10 77 60)" {...p} /></>)}
      {kind === "jump" && (<><path d="M60 22v52M40 42l20-20 20 20" {...p} /><path d="M24 96h28M68 84h28" {...p} /></>)}
      {kind === "spotlight" && (<><path d="M52 34l-16 52h48L68 34z" {...p} /><path d="M36 86l-10 16M84 86l10 16M60 86v18" {...p} /></>)}
    </svg>
  );
}
