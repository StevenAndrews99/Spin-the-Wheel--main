import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoxLogo, HeaderArt } from "../../art/Art";
import { cn } from "../../lib/cn";
import { WinScreen } from "../../lib/WinScreen";
import { SpotlightAdmin } from "./SpotlightAdmin";
import { STAGE_W, crimHeight, discRadius, imgToStage, pickPrize, sceneRect, spotK, SPOT_LIFE, totalStock } from "./logic";
import { catchSound, flashSound, tickSound, timeUpSound, wakeAudio } from "./sound";
import { addScore, fetchSharedShooter, loadBoard, loadShooter, qualifies, saveBoard, saveShooter, withStock } from "./store";
import type { BoardEntry, ShooterConfig, ShooterPrize } from "./types";

type Phase = "ready" | "playing" | "over" | "won" | "board";
interface Crim { id: number; x: number; y: number; st: "up" | "out" | "caught"; born: number }
interface Entry { score: number; prize: string; name: string; saved: boolean; ts: number }

const title = "font-display uppercase text-white [text-shadow:0_6px_0_rgba(0,0,0,.35)]";
const FADE = "linear-gradient(to bottom, transparent, #000 9%, #000 91%, transparent)";
const redBtn = "rounded-full border-8 border-[#00726D] bg-gradient-to-b from-[#EF4438] to-[#A01815] px-24 py-6 font-display leading-none tracking-[6px] text-white shadow-[0_10px_30px_rgba(0,0,0,.4)] transition-transform active:scale-90";

const hexA = (hex: string, a: number) => {
  const h = (hex || "#00A19A").replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export function SpotlightShooter() {
  const initial = useMemo(loadShooter, []);
  const [config, setConfig] = useState<ShooterConfig>(initial.config);
  const [saveFailed, setSaveFailed] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [phase, setPhaseState] = useState<Phase>("ready");
  const [won, setWon] = useState<ShooterPrize | null>(null);
  const [score, setScore] = useState(0);
  const [secs, setSecs] = useState(config.timeLimit);
  const [crims, setCrims] = useState<Crim[]>([]);
  const [nat, setNat] = useState({ w: 1400, h: 763 });
  const [aspect, setAspect] = useState(0.68);
  const [board, setBoard] = useState<BoardEntry[]>(loadBoard);
  const [entry, setEntry] = useState<Entry | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const dark = useRef<HTMLCanvasElement>(null);
  const cfgRef = useRef(config); cfgRef.current = config;
  const phaseRef = useRef<Phase>("ready");
  const adminRef = useRef(false); adminRef.current = adminOpen;
  const crimsRef = useRef<Crim[]>([]);
  const beams = useRef<{ x: number; y: number; born: number }[]>([]);
  const scoreRef = useRef(0);
  const timeLeft = useRef(0);
  const lastSecs = useRef(0);
  const spawnAcc = useRef(0);
  const nextId = useRef(1);
  const wonRef = useRef<ShooterPrize | null>(null);
  const pending = useRef({ score: 0, prize: "" });
  const scale = useRef(1);
  const timers = useRef<number[]>([]);
  const chaChing = useMemo(() => new Audio("sounds/cha-ching.mp3"), []);

  const rect = useMemo(() => sceneRect(nat.w, nat.h), [nat]);
  const rectRef = useRef(rect); rectRef.current = rect;
  const aspectRef = useRef(aspect); aspectRef.current = aspect;
  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (initial.hadSaved) return;
    let live = true;
    void fetchSharedShooter().then((s) => { if (live && s) setConfig(withStock(s)); });
    return () => { live = false; };
  }, [initial.hadSaved]);

  useEffect(() => {
    if (!config.rangeImage) { setNat({ w: 1400, h: 763 }); return; }
    const im = new Image();
    im.onload = () => im.naturalWidth && setNat({ w: im.naturalWidth, h: im.naturalHeight });
    im.src = config.rangeImage;
  }, [config.rangeImage]);
  useEffect(() => {
    if (!config.criminalImage) return;
    const im = new Image();
    im.onload = () => im.naturalHeight && setAspect(im.naturalWidth / im.naturalHeight);
    im.src = config.criminalImage;
  }, [config.criminalImage]);
  useEffect(() => { for (const p of config.prizes) if (p.img) new Image().src = p.img; }, [config.prizes]);
  useEffect(() => { if (phaseRef.current !== "playing") setSecs(config.timeLimit); }, [config.timeLimit]);

  const syncCrims = () => setCrims(crimsRef.current.slice());
  const dropCrim = (id: number, ms: number) => later(() => { crimsRef.current = crimsRef.current.filter((c) => c.id !== id); syncCrims(); }, ms);

  const spawn = () => {
    const c = cfgRef.current;
    const spots = c.spots;
    if (!spots.length) return;
    const r = rectRef.current;
    const pts = spots.map((s) => imgToStage(r, s.x, s.y));
    const free = pts.filter((p) => !crimsRef.current.some((k) => k.st === "up" && Math.abs(k.x - p.x) < 1 && Math.abs(k.y - p.y) < 1));
    const pool = free.length ? free : pts;
    const p = pool[Math.floor(Math.random() * pool.length)];
    crimsRef.current = [...crimsRef.current, { id: nextId.current++, x: p.x, y: p.y, st: "up", born: performance.now() }];
    syncCrims();
  };

  const startGame = () => {
    const c = cfgRef.current;
    if (totalStock(c.prizes) <= 0) return;
    wakeAudio();
    scoreRef.current = 0; setScore(0);
    timeLeft.current = c.timeLimit; lastSecs.current = c.timeLimit; setSecs(c.timeLimit);
    spawnAcc.current = 0; crimsRef.current = []; beams.current = []; syncCrims();
    wonRef.current = null; setEntry(null); setWon(null);
    setPhase("playing");
  };

  const endGame = () => {
    timeUpSound();
    crimsRef.current = []; syncCrims(); beams.current = [];
    const prize = pickPrize(cfgRef.current.prizes, scoreRef.current);
    wonRef.current = prize;
    pending.current = { score: scoreRef.current, prize: prize?.label ?? "" };
    setPhase("over");
  };

  const showBoard = () => {
    const p = pending.current;
    setEntry(qualifies(board, p.score) ? { score: p.score, prize: p.prize, name: "", saved: false, ts: 0 } : null);
    setPhase("board");
  };

  const reveal = () => {
    const prize = wonRef.current;
    if (!prize) { showBoard(); return; }
    void chaChing.play().catch(() => {});
    const c = cfgRef.current;
    const next = { ...c, prizes: c.prizes.map((p) => (p.id === prize.id ? { ...p, count: Math.max(0, p.count - 1) } : p)) };
    cfgRef.current = next;
    setConfig(next);
    setSaveFailed(!saveShooter(next));
    setWon(prize);
    setPhase("won");
  };
  const dismissWin = useCallback(() => { setWon(null); showBoard(); }, [board]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!won) return;
    const t = setTimeout(dismissWin, config.autoDismissSeconds * 1000);
    return () => clearTimeout(t);
  }, [won, config.autoDismissSeconds, dismissWin]);

  const saveScore = () => {
    if (!entry || entry.saved) return;
    const ts = Date.now();
    const name = entry.name.trim().slice(0, 14) || "Player";
    const next = addScore(board, { name, score: entry.score, prize: entry.prize, ts });
    setBoard(next); saveBoard(next);
    setEntry({ ...entry, name, saved: true, ts });
  };

  const commit = useCallback((next: ShooterConfig) => { setConfig(next); setSaveFailed(!saveShooter(next)); }, []);

  /* ---------- tap: flash the searchlight and try to catch ---------- */
  const onTap = (cx: number, cy: number) => {
    if (adminRef.current || phaseRef.current !== "playing") return;
    const r = root.current!.getBoundingClientRect();
    const k = STAGE_W / r.width;
    const x = (cx - r.left) * k, y = (cy - r.top) * k;
    beams.current.push({ x, y, born: performance.now() });
    flashSound();
    const h = crimHeight(rectRef.current), w = h * aspectRef.current, pad = w * 0.1;
    for (let i = crimsRef.current.length - 1; i >= 0; i--) {
      const c = crimsRef.current[i];
      if (c.st !== "up") continue;
      if (x >= c.x - w / 2 - pad && x <= c.x + w / 2 + pad && y >= c.y - h - pad && y <= c.y + pad) {
        c.st = "caught"; scoreRef.current++; setScore(scoreRef.current); catchSound();
        syncCrims(); dropCrim(c.id, 340);
        break;
      }
    }
  };

  /* ---------- darkness + searchlight canvas ---------- */
  useEffect(() => {
    const c = dark.current!;
    const fit = () => {
      const b = c.getBoundingClientRect();
      const R = Math.min(2, Math.max(0.4, (b.width * (window.devicePixelRatio || 1)) / STAGE_W));
      scale.current = R;
      c.width = Math.round(STAGE_W * R);
      c.height = Math.round(rectRef.current.h * R);
    };
    const later2 = () => setTimeout(fit, 120);
    fit();
    window.addEventListener("resize", later2);
    window.addEventListener("orientationchange", later2);
    const t = setTimeout(fit, 50);
    return () => { clearTimeout(t); window.removeEventListener("resize", later2); window.removeEventListener("orientationchange", later2); };
  }, [rect.h]);

  const drawDark = (now: number) => {
    const c = dark.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const R = scale.current, cfg = cfgRef.current, r = rectRef.current;
    const W = STAGE_W, H = r.h;
    ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (phaseRef.current !== "playing") return;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = `rgba(6,11,30,${cfg.night})`;
    ctx.fillRect(0, 0, W, H);
    const rad = discRadius(r, cfg.spotlight);
    const lamp = imgToStage(r, cfg.origin.x, cfg.origin.y);
    const u = { x: lamp.x, y: lamp.y - r.top };
    const bs = beams.current.map((s) => ({ x: s.x, y: s.y - r.top, k: spotK(now - s.born) })).filter((b) => b.k > 0);
    ctx.globalCompositeOperation = "destination-out";
    for (const b of bs) {
      const dx = b.x - u.x, dy = b.y - u.y, len = Math.hypot(dx, dy) || 1, nx = dx / len, ny = dy / len, px = -ny, py = nx;
      const near = rad * 0.1, far = rad * 0.95;
      const lg = ctx.createLinearGradient(u.x, u.y, b.x, b.y);
      lg.addColorStop(0, `rgba(0,0,0,${0.55 * b.k})`); lg.addColorStop(1, `rgba(0,0,0,${0.85 * b.k})`);
      ctx.fillStyle = lg; ctx.beginPath();
      ctx.moveTo(u.x + px * near, u.y + py * near); ctx.lineTo(b.x + px * far, b.y + py * far);
      ctx.lineTo(b.x - px * far, b.y - py * far); ctx.lineTo(u.x - px * near, u.y - py * near); ctx.closePath(); ctx.fill();
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, rad);
      g.addColorStop(0, `rgba(0,0,0,${0.99 * b.k})`); g.addColorStop(0.72, `rgba(0,0,0,${0.88 * b.k})`); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    for (const b of bs) { ctx.beginPath(); ctx.arc(b.x, b.y, rad, 0, Math.PI * 2); ctx.strokeStyle = hexA(cfg.accent, 0.5 * b.k); ctx.lineWidth = 3; ctx.stroke(); }
    // The lamp in the picture stays lit and pulses, so the beam reads as coming from it.
    const pulse = 0.72 + 0.28 * Math.sin(now / 240), gr = rad * 0.4;
    ctx.globalCompositeOperation = "destination-out";
    const g2 = ctx.createRadialGradient(u.x, u.y, 0, u.x, u.y, gr);
    g2.addColorStop(0, "rgba(0,0,0,0.96)"); g2.addColorStop(0.65, "rgba(0,0,0,0.55)"); g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(u.x, u.y, gr, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "lighter";
    const cr = ctx.createRadialGradient(u.x, u.y, 0, u.x, u.y, gr * 0.85);
    cr.addColorStop(0, hexA(cfg.accent, 0.6 * pulse)); cr.addColorStop(0.5, hexA(cfg.accent, 0.2 * pulse)); cr.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cr; ctx.beginPath(); ctx.arc(u.x, u.y, gr * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    beams.current = beams.current.filter((s) => now - s.born < SPOT_LIFE);
  };

  /* ---------- fixed-timestep loop ---------- */
  const latest = useRef({ endGame, spawn });
  latest.current = { endGame, spawn };
  useEffect(() => {
    const FIXED = 1000 / 60;
    let raf = 0, last = 0, acc = 0;
    const frame = (ts: number) => {
      if (!last) last = ts;
      acc = Math.min(acc + ts - last, 250);
      last = ts;
      if (phaseRef.current === "playing") {
        while (acc >= FIXED) {
          acc -= FIXED;
          timeLeft.current -= FIXED / 1000;
          if (timeLeft.current <= 0) { timeLeft.current = 0; latest.current.endGame(); break; }
          const s = Math.ceil(timeLeft.current);
          if (s !== lastSecs.current) { lastSecs.current = s; setSecs(s); if (s <= 5) tickSound(); }
          const cfg = cfgRef.current;
          spawnAcc.current += FIXED;
          if (spawnAcc.current >= cfg.spawnInterval) { spawnAcc.current = 0; latest.current.spawn(); }
          const now = performance.now();
          for (const c of crimsRef.current) {
            if (c.st === "up" && now - c.born >= cfg.visibleDuration) { c.st = "out"; syncCrims(); dropCrim(c.id, 220); }
          }
        }
      } else acc = 0;
      drawDark(performance.now());
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showing = phase === "won";
  const soldOut = totalStock(config.prizes) <= 0;
  const tiers = useMemo(() => config.prizes.slice().sort((a, b) => a.minScore - b.minScore), [config.prizes]);
  const bg = config.bgImage
    ? { backgroundImage: `url("${config.bgImage}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : config.bgColor
      ? { backgroundColor: config.bgColor }
      : { backgroundImage: "url(img/bg-pixel.png)", backgroundSize: "1080px 1920px" };
  const critH = crimHeight(rect);
  const stop = (e: React.PointerEvent) => e.stopPropagation();
  const rowsFor = () => {
    const rows = board.map((b) => ({ ...b, you: !!entry?.saved && b.ts === entry.ts, pending: false }));
    if (entry && !entry.saved) rows.push({ name: entry.name, score: entry.score, prize: entry.prize, ts: 0, you: true, pending: true });
    return rows.sort((a, b) => b.score - a.score).slice(0, 5);
  };

  return (
    <div ref={root} className="relative h-[1920px] w-[1080px] touch-none select-none overflow-hidden" onPointerDown={(e) => onTap(e.clientX, e.clientY)}>
      <WinScreen prize={won} tint={won?.color} confetti={config.confetti} onDismiss={dismissWin} />

      <div className={cn("absolute inset-0 overflow-hidden bg-[#101318] transition-opacity duration-500 ease-in-bounce", showing ? "pointer-events-none opacity-0" : "opacity-100")}>
        <div className="absolute inset-0" style={bg} />

        {/* the range picture, faded into the background top and bottom */}
        <div className="absolute" style={{ left: rect.left, top: rect.top, width: rect.w, height: rect.h, maskImage: FADE, WebkitMaskImage: FADE,
          backgroundImage: config.rangeImage ? `url("${config.rangeImage}")` : "radial-gradient(120% 90% at 50% 120%, #10192e 0%, #070b16 60%, #04060d 100%)", backgroundSize: "100% 100%" }} />

        {crims.map((c) => (
          <div key={c.id} className="pointer-events-none absolute z-[5]" style={{
            left: c.x, top: c.y, height: critH, transformOrigin: "center bottom", transform: "translate(-50%,-100%)",
            animation: c.st === "caught" ? "crim-caught .34s ease forwards" : c.st === "out" ? "crim-out .2s linear forwards" : "crim-in .16s cubic-bezier(.2,1.3,.5,1)",
            filter: "drop-shadow(0 8px 12px rgba(0,0,0,.7))",
          }}>
            {config.criminalImage
              ? <img src={config.criminalImage} alt="" draggable={false} className="block h-full w-auto" />
              : <div className="text-center leading-[0.9]" style={{ fontSize: critH }}>🦹</div>}
          </div>
        ))}

        <canvas ref={dark} className="pointer-events-none absolute z-[6]" style={{ left: 0, top: rect.top, width: STAGE_W, height: rect.h, maskImage: FADE, WebkitMaskImage: FADE }} />

        {phase === "playing" && (
          <>
            <div className="pointer-events-none absolute inset-x-0 top-[50px] z-10 flex justify-center gap-[120px] text-center">
              <div>
                <div className="font-sans text-[36px] font-semibold tracking-[6px] text-white/80 [text-shadow:0_3px_0_rgba(0,0,0,.4)]">CAUGHT</div>
                <div className={cn(title, "text-[260px] leading-[0.9]")}>{score}</div>
              </div>
              <div>
                <div className="font-sans text-[36px] font-semibold tracking-[6px] text-white/80 [text-shadow:0_3px_0_rgba(0,0,0,.4)]">TIME</div>
                <div className={cn(title, "text-[260px] leading-[0.9]", secs <= 5 && "text-[#EF4438]")}>{secs}</div>
              </div>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-[140px] z-10 text-center font-display text-[90px] leading-none tracking-[6px] text-white/80 [text-shadow:0_4px_0_rgba(0,0,0,.4)]">
              TAP TO FLASH THE SPOTLIGHT
            </div>
          </>
        )}

        {phase === "ready" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center bg-[#101318]/60">
            <HeaderArt className="mt-[75px] h-[395px]" />
            <div onPointerDown={stop} className="mt-[30px]"><BoxLogo onClick={() => setAdminOpen(true)} /></div>
            <h1 className={cn(title, "mt-[40px] px-12 text-center text-[150px] leading-[0.95] tracking-[6px]")}>{config.title}</h1>
            <p className="mt-[28px] px-20 text-center font-sans text-[38px] font-semibold tracking-[3px] text-white">{config.hint}</p>
            <div className="mt-[44px] flex max-w-[1000px] flex-wrap justify-center gap-[22px]">
              {tiers.map((p) => (
                <div key={p.id} className={cn("flex h-[270px] w-[300px] flex-col items-center justify-center gap-1 rounded-[22px] border-2 border-white/25 p-3 text-center", p.count <= 0 && "opacity-45")}
                  style={{ backgroundColor: hexA(p.color, 0.92), backgroundImage: "linear-gradient(180deg, rgba(255,255,255,.18), rgba(0,0,0,.08))" }}>
                  {p.icon ? <img src={p.icon} alt="" className="min-h-0 w-full grow object-contain" draggable={false} /> : <div className="grow" />}
                  <div className="w-full truncate pb-1 font-display text-[48px] uppercase leading-[1.15] tracking-[1px] text-white">{p.label}</div>
                  <div className="font-sans text-[26px] font-bold tracking-[2px] text-white/90">{p.minScore}+ CAUGHT</div>
                  <div className="font-sans text-[22px] font-semibold tracking-[2px] text-white/75">{p.count <= 0 ? "OUT OF STOCK" : `${p.count} LEFT`}</div>
                </div>
              ))}
            </div>
            <div className="mt-auto mb-[130px] text-center">
              {soldOut ? (
                <>
                  <div className="font-display text-[130px] leading-none tracking-[6px] text-white">ALL PRIZES CLAIMED</div>
                  <div className="mt-3 font-sans text-[34px] text-white/70">Restock in settings</div>
                </>
              ) : (
                <button onPointerDown={stop} onClick={startGame} className={cn(redBtn, "text-[140px]")}>START</button>
              )}
            </div>
          </div>
        )}

        {phase === "over" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#101318]/80 px-16 text-center">
            <div className={cn(title, "text-[150px] leading-none tracking-[6px]")}>TIME'S UP — YOU CAUGHT</div>
            <div className={cn(title, "text-[520px] leading-[0.85]")}>{score}</div>
            <div className="font-display text-[100px] leading-none tracking-[6px] text-white/90">{score === 1 ? "CRIMINAL" : "CRIMINALS"}</div>
            <p className="mt-8 font-sans text-[40px] font-semibold tracking-[2px] text-white/80">
              {wonRef.current ? "You've earned a prize!" : "No prize this time — catch more to qualify."}
            </p>
            <button onPointerDown={stop} onClick={reveal} className={cn(redBtn, "mt-[90px] text-[110px]")}>{wonRef.current ? "SEE YOUR PRIZE" : "CONTINUE"}</button>
          </div>
        )}

        {phase === "board" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center bg-[#101318]/88">
            <div onPointerDown={stop} className="mt-[75px]"><BoxLogo onClick={() => setAdminOpen(true)} /></div>
            <div className={cn(title, "mt-[40px] text-[170px] leading-none tracking-[6px]")}>MOST CAUGHT</div>

            {entry && !entry.saved && (
              <div onPointerDown={stop} className="mt-[30px] flex w-[860px] flex-col items-center">
                <div className="font-display text-[84px] leading-none tracking-[4px] text-[#00A19A]">NEW HIGH SCORE — {entry.score}!</div>
                <div className="mt-6 flex w-full gap-4">
                  <input autoFocus maxLength={14} placeholder="Enter your name" value={entry.name}
                    onChange={(e) => setEntry({ ...entry, name: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter") saveScore(); }}
                    className="min-w-0 grow rounded-2xl bg-gray-800 px-8 py-6 text-center font-sans text-[52px] font-semibold text-white focus:outline-none focus:ring-4 focus:ring-[#00a19a]" />
                  <button onClick={saveScore} className="rounded-2xl bg-[#00a19a] px-14 font-display text-[70px] tracking-[3px] text-white active:scale-95">SAVE</button>
                </div>
              </div>
            )}

            <ol onPointerDown={stop} className="mt-[40px] w-[860px] space-y-4">
              {board.length === 0 && !entry && <li className="py-8 text-center font-sans text-[40px] text-white/70">No scores yet — be the first!</li>}
              {rowsFor().map((e, i) => (
                <li key={`${e.ts}-${i}`} className={cn("flex items-center gap-6 rounded-2xl border-2 px-8 py-4 font-display text-[68px] leading-none tracking-[2px] text-white",
                  e.you ? "border-[#00A19A] bg-[#00A19A]/25" : "border-white/10 bg-white/10")}>
                  <span className="w-[70px] text-center text-white/60">{i + 1}</span>
                  <span className="min-w-0 grow truncate">{e.name || (e.pending ? "— YOUR NAME —" : "PLAYER")}</span>
                  <span className="whitespace-nowrap">{e.score}</span>
                </li>
              ))}
            </ol>

            <p className="mt-6 font-sans text-[34px] font-semibold tracking-[2px] text-white/80">
              {entry?.saved ? "Score saved!" : !entry && pending.current.score > 0
                ? `You caught ${pending.current.score}.${board.length >= 5 ? ` The top 5 need ${board[4].score + 1}.` : ""}` : ""}
            </p>

            {(!entry || entry.saved) && (
              <button onPointerDown={stop} onClick={() => { if (soldOut) setPhase("ready"); else startGame(); }} className={cn(redBtn, "mt-auto mb-[150px] text-[130px]")}>PLAY AGAIN</button>
            )}
          </div>
        )}
      </div>

      <SpotlightAdmin open={adminOpen} config={config} saveFailed={saveFailed} onSave={commit} onClose={() => setAdminOpen(false)}
        onResetBoard={() => { setBoard([]); saveBoard([]); }} />
    </div>
  );
}
