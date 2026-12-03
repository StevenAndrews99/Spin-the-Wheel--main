import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoxLogo, HeaderArt } from "../../art/Art";
import { cn } from "../../lib/cn";
import { WinScreen } from "../../lib/WinScreen";
import { hexToRgba } from "../prize-wheel/logic";
import { MatchAdmin } from "./MatchAdmin";
import { dealDeck, layoutGrid, planBoard } from "./logic";
import { flipSound, matchSound, missSound, wakeAudio } from "./sound";
import { fetchSharedMatch, loadMatch, saveMatch, withStock } from "./store";
import type { MatchConfig, MatchPrize } from "./types";

const BOARD_X = 40, BOARD_TOP = 740, BOARD_W = 1000, BOARD_H = 1140;

export function MatchWin() {
  const initial = useMemo(loadMatch, []);
  const [config, setConfig] = useState<MatchConfig>(initial.config);
  const [saveFailed, setSaveFailed] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [won, setWon] = useState<MatchPrize | null>(null);
  const [tint, setTint] = useState<string>();
  const [deck, setDeck] = useState<string[]>([]);
  const [up, setUp] = useState<number[]>([]);        // face-up, not yet matched
  const [matched, setMatched] = useState<number[]>([]);
  const [missed, setMissed] = useState<number[]>([]);

  const upRef = useRef<number[]>([]);
  const matchedRef = useRef<number[]>([]);
  const deckRef = useRef<string[]>([]);
  deckRef.current = deck;
  const cfgRef = useRef(config);
  cfgRef.current = config;
  const phase = useRef<"idle" | "busy" | "won">("idle");
  const timers = useRef<number[]>([]);
  const chaChing = useMemo(() => new Audio("sounds/cha-ching.mp3"), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const deal = useCallback(() => {
    setDeck(dealDeck(planBoard(cfgRef.current.prizes).slots));
    upRef.current = []; matchedRef.current = [];
    setUp([]); setMatched([]); setMissed([]);
  }, []);

  // Shared setup file (first visit only).
  useEffect(() => {
    if (initial.hadSaved) return;
    let live = true;
    void fetchSharedMatch().then((shared) => { if (live && shared) setConfig(withStock(shared)); });
    return () => { live = false; };
  }, [initial.hadSaved]);

  // Stock or prize changes reshuffle the board while nobody is mid-round.
  useEffect(() => { if (phase.current === "idle") deal(); }, [config.prizes, deal]);

  const commit = useCallback((next: MatchConfig) => {
    setConfig(next);
    setSaveFailed(!saveMatch(next));
  }, []);

  const byId = useMemo(() => new Map(config.prizes.map((p) => [p.id, p])), [config.prizes]);

  const win = (prize: MatchPrize) => {
    phase.current = "won";
    void chaChing.play().catch(() => {});
    const c = cfgRef.current;
    const next = { ...c, prizes: c.prizes.map((p) => (p.id === prize.id ? { ...p, count: Math.max(0, p.count - 1) } : p)) };
    cfgRef.current = next;
    setConfig(next);
    setSaveFailed(!saveMatch(next));
    later(() => { setTint(prize.color); setWon(prize); }, 350);
  };

  // Driven by refs so two fingers landing in the same instant can't read stale state.
  const flip = (i: number) => {
    const upNow = upRef.current;
    if (phase.current !== "idle" || matchedRef.current.includes(i) || upNow.includes(i) || upNow.length >= 2) return;
    wakeAudio();
    flipSound();
    const nextUp = [...upNow, i];
    upRef.current = nextUp;
    setUp(nextUp);
    if (nextUp.length < 2) return;
    phase.current = "busy";
    const [a, b] = nextUp;
    const d = deckRef.current;
    if (d[a] === d[b]) {
      matchSound();
      matchedRef.current = [a, b];
      upRef.current = [];
      setMatched([a, b]);
      setUp([]);
      later(() => { const p = cfgRef.current.prizes.find((x) => x.id === d[a]); if (p) win(p); else { phase.current = "idle"; deal(); } }, 550);
    } else {
      missSound();
      setMissed([a, b]);
      later(() => { upRef.current = []; setUp([]); setMissed([]); phase.current = "idle"; }, 850);
    }
  };

  const dismiss = useCallback(() => {
    setWon(null);
    phase.current = "idle";
    deal();
  }, [deal]);
  useEffect(() => {
    if (!won) return;
    const t = setTimeout(dismiss, config.autoDismissSeconds * 1000);
    return () => clearTimeout(t);
  }, [won, config.autoDismissSeconds, dismiss]);

  useEffect(() => { for (const p of config.prizes) { if (p.img) new Image().src = p.img; } }, [config.prizes]);

  const grid = useMemo(() => layoutGrid(Math.max(deck.length, 2), BOARD_W, BOARD_H), [deck.length]);
  const showing = !!won;
  const empty = deck.length === 0;
  const bg = config.bgImage
    ? { backgroundImage: `url("${config.bgImage}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : config.bgColor
      ? { backgroundColor: config.bgColor }
      : { backgroundImage: "url(img/bg-pixel.png)", backgroundSize: "1080px 1920px" };

  return (
    <div className="relative h-[1920px] w-[1080px] select-none overflow-hidden">
      <WinScreen prize={won} tint={tint} confetti={config.confetti} onDismiss={dismiss} />

      <div className={cn("absolute inset-0 overflow-hidden bg-[#101318] transition-opacity duration-500 ease-in-bounce", showing ? "pointer-events-none opacity-0" : "opacity-100")}>
        <div className="absolute inset-0" style={bg} />
        <div className={cn("absolute inset-x-0 flex flex-col items-center transition-all duration-500 ease-in-bounce", showing ? "-top-[1100px]" : "top-0")}>
          <HeaderArt className="mt-[75px] h-[395px]" />
          <BoxLogo className="mt-[30px]" onClick={() => setAdminOpen(true)} />
          {config.subhead && <p className="mt-[28px] px-16 text-center font-sans text-[40px] font-semibold tracking-[3px] text-white">{config.subhead}</p>}
        </div>

        <div className="absolute flex items-center justify-center" style={{ left: BOARD_X, top: BOARD_TOP, width: BOARD_W, height: BOARD_H }}>
          {empty ? (
            <div className="text-center">
              <div className="font-display text-[110px] leading-none tracking-[6px] text-white">ALL PRIZES CLAIMED</div>
              <div className="mt-4 font-sans text-[34px] text-white/70">Restock in settings</div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center" style={{
              gap: grid.gap, width: grid.cols * grid.cardW + (grid.cols - 1) * grid.gap,
            }}>
              {deck.map((id, i) => {
                const prize = byId.get(id);
                const face = up.includes(i) || matched.includes(i);
                return (
                  <div key={i} className="touch-manipulation" style={{ perspective: 1200, width: grid.cardW, height: grid.cardH, animation: matched.includes(i) ? "card-pop .45s ease" : undefined }}
                    onPointerDown={() => flip(i)}>
                    <div className="relative h-full w-full"
                      style={{
                        transformStyle: "preserve-3d", transition: "transform .45s cubic-bezier(.4,0,.2,1)",
                        transform: face ? "rotateY(180deg)" : "none",
                        animation: missed.includes(i) ? "card-miss .4s ease" : undefined,
                      }}>
                      <Back config={config} w={grid.cardW} />
                      <Front prize={prize} w={grid.cardW} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <MatchAdmin open={adminOpen} config={config} saveFailed={saveFailed} onSave={commit} onClose={() => setAdminOpen(false)} />
    </div>
  );
}

const faceBase = "absolute inset-0 flex items-center justify-center overflow-hidden rounded-[18px] [backface-visibility:hidden] shadow-[0_10px_26px_rgba(0,0,0,.4)]";

function Back({ config, w }: { config: MatchConfig; w: number }) {
  const img = !!config.cardBack;
  return (
    <div className={cn(faceBase, "border-2 border-white/20")}
      style={img
        ? { backgroundImage: `url("${config.cardBack}")`, backgroundSize: "cover", backgroundPosition: "center" }
        : { backgroundColor: config.backColor, backgroundImage: "radial-gradient(120% 120% at 30% 20%, rgba(255,255,255,.22), transparent 55%)" }}>
      {!img && <span className="font-display leading-none text-white/85" style={{ fontSize: w * 0.55 }}>?</span>}
    </div>
  );
}

function Front({ prize, w }: { prize?: MatchPrize; w: number }) {
  return (
    <div className={cn(faceBase, "flex-col gap-1 border-2 border-white/30 p-2 text-center")}
      style={{ transform: "rotateY(180deg)", backgroundColor: hexToRgba(prize?.color || "#ffffff", 0.92) }}>
      {prize?.icon && <img src={prize.icon} alt="" className="min-h-0 w-full grow object-contain" draggable={false} />}
      <span className="w-full font-display uppercase leading-[1.05] tracking-[1px]"
        style={{ fontSize: Math.max(20, w * 0.17), color: prize?.textColor || "#ffffff", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
        {prize?.label}
      </span>
    </div>
  );
}
