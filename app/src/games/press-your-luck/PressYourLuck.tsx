import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoxLogo, HeaderArt, ShadeBottom, ShadeTop } from "../../art/Art";
import { cn } from "../../lib/cn";
import { WinScreen } from "../../lib/WinScreen";
import { PylAdmin } from "./PylAdmin";
import { SpinButtonDom } from "./SpinButtonDom";
import { PERIM, SQUARES } from "./defaults";
import { decelPlan, pickTarget, resolveBoard, type Tile } from "./logic";
import { tick, wakeAudio, whammySound } from "./sound";
import { fetchSharedPyl, loadPyl, savePyl, withStock } from "./store";
import type { PylConfig, PylPrize } from "./types";

type Phase = "idle" | "spinning" | "decel" | "landed" | "result";

const WHAMMY_SECONDS = 2.6;
// Header art + logo take the top ~640px (as on the wheel); the ring of cards fills the rest.
const BOARD = { x: 40, y: 680, w: 1000, h: 1200 };

export function PressYourLuck() {
  const initial = useMemo(loadPyl, []);
  const [config, setConfig] = useState<PylConfig>(initial.config);
  const [saveFailed, setSaveFailed] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [phase, setPhaseState] = useState<Phase>("idle");
  const [lit, setLit] = useState(-1);
  const [landed, setLanded] = useState(-1);
  const [won, setWon] = useState<PylPrize | null>(null);
  const [tint, setTint] = useState<string>();
  const [whammy, setWhammy] = useState(false);
  const [shaking, setShaking] = useState(false);

  const cfgRef = useRef(config);
  cfgRef.current = config;
  const phaseRef = useRef<Phase>("idle");
  const litRef = useRef(-1);
  const timers = useRef<number[]>([]);
  const spinTimer = useRef<number>(0);
  const chaChing = useMemo(() => new Audio("sounds/cha-ching.mp3"), []);
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); clearInterval(spinTimer.current); }, []);

  // Shared setup file (first visit only).
  useEffect(() => {
    if (initial.hadSaved) return;
    let live = true;
    void fetchSharedPyl().then((shared) => { if (live && shared) setConfig(withStock(shared)); });
    return () => { live = false; };
  }, [initial.hadSaved]);

  const commit = useCallback((next: PylConfig) => {
    setConfig(next);
    setSaveFailed(!savePyl(next));
  }, []);

  const board: Tile[] = useMemo(() => resolveBoard(config), [config.prizes, config.layout]); // eslint-disable-line react-hooks/exhaustive-deps

  const moveTo = (i: number) => { litRef.current = i; setLit(i); };

  const start = () => {
    if (phaseRef.current !== "idle") return;
    wakeAudio();
    setPhase("spinning");
    setLanded(-1);
    let step = 0;
    spinTimer.current = window.setInterval(() => { moveTo(((litRef.current < 0 ? -1 : litRef.current) + 1) % SQUARES); tick(step++ % 12); }, 80);
  };

  const stop = () => {
    if (phaseRef.current !== "spinning") return;
    clearInterval(spinTimer.current);
    setPhase("decel");
    const c = cfgRef.current;
    const target = pickTarget(resolveBoard(c), c.whammyProb);
    const delays = decelPlan(litRef.current, target);
    let k = 0;
    const next = () => {
      moveTo((litRef.current + 1) % SQUARES);
      tick(24 - Math.min(24, Math.round((k / delays.length) * 24)));
      k++;
      if (k >= delays.length) return land(target);
      later(next, delays[k]);
    };
    next();
  };

  const land = (target: number) => {
    setLanded(target);
    setPhase("landed");
    // hold on the square so the player sees where it stopped, then show the result
    later(() => outcome(resolveBoard(cfgRef.current)[target]), 1000);
  };

  const outcome = (tile: Tile) => {
    setPhase("result");
    if (tile.type === "prize") {
      const prize = tile.prize;
      void chaChing.play().catch(() => {});
      const c = cfgRef.current;
      const next = { ...c, prizes: c.prizes.map((p) => (p.id === prize.id ? { ...p, count: Math.max(0, p.count - 1) } : p)) };
      cfgRef.current = next;
      setConfig(next);
      setSaveFailed(!savePyl(next));
      later(() => { setTint(prize.color); setWon(prize); }, 250);
    } else {
      whammySound();
      setShaking(true);
      later(() => setShaking(false), 600);
      setWhammy(true);
    }
  };

  const reset = useCallback(() => {
    setWon(null);
    setWhammy(false);
    setLanded(-1);
    setLit(-1);
    litRef.current = -1;
    setPhase("idle");
  }, []);
  useEffect(() => {
    if (!won) return;
    const t = setTimeout(reset, config.autoDismissSeconds * 1000);
    return () => clearTimeout(t);
  }, [won, config.autoDismissSeconds, reset]);
  useEffect(() => {
    if (!whammy) return;
    const t = setTimeout(reset, WHAMMY_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [whammy, reset]);

  useEffect(() => { for (const p of config.prizes) { if (p.img) new Image().src = p.img; } }, [config.prizes]);

  const showing = !!won;
  const bg = config.bgImage
    ? { backgroundImage: `url("${config.bgImage}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : config.bgColor
      ? { backgroundColor: config.bgColor }
      : { backgroundImage: "url(img/bg-pixel.png)", backgroundSize: "1080px 1920px" };

  return (
    <div className="relative h-[1920px] w-[1080px] select-none overflow-hidden">
      <WinScreen prize={won} tint={tint} confetti={config.confetti} onDismiss={reset} />

      <div className={cn("absolute inset-0 overflow-hidden bg-[#101318] transition-opacity duration-500 ease-in-bounce", showing ? "pointer-events-none opacity-0" : "opacity-100", shaking && "animate-shake")}>
        <div className="absolute inset-0" style={bg} />
        <div className={cn("absolute inset-x-0 flex flex-col items-center transition-all duration-500 ease-in-bounce", showing ? "-top-[1100px]" : "top-0")}>
          <HeaderArt className="mt-[75px] h-[395px]" />
          <BoxLogo className="mt-[30px]" onClick={() => setAdminOpen(true)} />
        </div>

        <div className="absolute grid" style={{ left: BOARD.x, top: BOARD.y, width: BOARD.w, height: BOARD.h, gap: 14, gridTemplateColumns: "repeat(4, 1fr)", gridTemplateRows: "repeat(7, 1fr)" }}>
          {board.map((t, i) => (
            <Card key={i} tile={t} config={config} lit={lit === i} landed={landed === i} row={PERIM[i][0]} col={PERIM[i][1]} />
          ))}

          <div className="flex flex-col items-center justify-center text-center" style={{ gridColumn: "2 / 4", gridRow: "2 / 7" }}>
            <div className="flex h-[340px] w-full items-center justify-center">
              {phase === "idle" ? <SpinButtonDom label="SPIN" image={config.spinImg} size={330} onPressed={start} />
                : phase === "spinning" ? <SpinButtonDom label="STOP" size={330} onPressed={stop} /> : null}
            </div>
            <div className="mt-6 h-[96px] font-display text-[96px] uppercase leading-none tracking-[6px] text-white">
              {phase === "spinning" ? "Spinning…" : phase === "decel" ? "…" : ""}
            </div>
            <div className="mt-4 px-8 font-sans text-[40px] font-semibold tracking-[3px] text-white">
              {phase === "spinning" ? "Hit STOP to lock it in!" : phase === "idle" ? config.tagline : ""}
            </div>
          </div>
        </div>

        <div className={cn("absolute inset-0 z-20 overflow-hidden transition-transform duration-500 ease-out", whammy ? "translate-y-0" : "pointer-events-none translate-y-full")}
          style={{ backgroundColor: config.whammyColor }} onClick={reset}>
          <ShadeTop className="absolute left-0 top-0" />
          <ShadeBottom className="absolute left-0 top-[300px]" />
          <div className="absolute left-[60px] top-[260px] origin-top-left -rotate-[8deg] font-display text-[260px] uppercase leading-none tracking-[8px] text-white drop-shadow-[0_6px_12px_rgba(0,0,0,.3)]">WHAMMY!</div>
          <div className="absolute inset-x-0 bottom-[100px] top-[620px] flex flex-col items-center justify-center gap-10 px-12">
            {config.whammyChar && <img src={config.whammyChar} alt="" className="min-h-0 w-[80%] grow object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,.4)]" draggable={false} />}
            <div className="text-center font-sans text-[48px] font-semibold tracking-[7.2px] text-white">NO PRIZE THIS TIME — SPIN AGAIN!</div>
          </div>
        </div>
      </div>

      <PylAdmin open={adminOpen} config={config} saveFailed={saveFailed} onSave={commit} onClose={() => setAdminOpen(false)} />
    </div>
  );
}

/** One square of the ring: a flat card in the wheel's palette with the prize icon and name. */
function Card({ tile, config, lit, landed, row, col }: { tile: Tile; config: PylConfig; lit: boolean; landed: boolean; row: number; col: number }) {
  const whammy = tile.type === "whammy";
  const color = whammy ? config.whammyColor : tile.prize.color;
  const icon = whammy ? config.whammyIcon : tile.prize.icon;
  const label = whammy ? "WHAMMY" : tile.prize.label;
  const out = tile.type === "soldout";
  return (
    <div className={cn("relative flex flex-col items-center justify-center gap-1 overflow-hidden rounded-[22px] border-2 border-white/20 px-2", out && "grayscale")}
      style={{
        gridRow: row, gridColumn: col, backgroundColor: color,
        backgroundImage: "linear-gradient(160deg, rgba(255,255,255,.18), rgba(255,255,255,0) 55%)",
        boxShadow: "0 8px 20px rgba(0,0,0,.35)", transition: "transform .08s ease, filter .08s ease",
        ...(landed ? { animation: "tile-win .5s ease infinite alternate", zIndex: 5 }
          : lit ? { transform: "scale(1.07)", boxShadow: "0 0 0 5px #fff, 0 0 40px 14px rgba(255,255,255,.55)", zIndex: 5, filter: "brightness(1.22)" } : {}),
      }}>
      {icon && <img src={icon} alt="" draggable={false} className="min-h-0 w-full grow object-contain pt-3" />}
      <span className="w-full pb-2 text-center font-display text-[40px] uppercase leading-none tracking-[2px] text-white">{label}</span>
      {out && <span className="absolute inset-0 grid place-items-center bg-black/55 font-display text-[52px] tracking-[5px] text-white">SOLD OUT</span>}
    </div>
  );
}
