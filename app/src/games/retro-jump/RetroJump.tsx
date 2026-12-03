import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoxLogo, HeaderArt } from "../../art/Art";
import { cn } from "../../lib/cn";
import { WinScreen } from "../../lib/WinScreen";
import { TIER_META } from "./defaults";
import { H, PHYS_STEP, PLAYER_SPRITE, PLAT_H, PS_H, PS_W, W, metres, newWorld, pickPrize, stepWorld, tierForMetres, tierThreshold, totalStock, type World } from "./logic";
import { RetroAdmin } from "./RetroAdmin";
import { attachTilt, needsMotionPermission, tilt } from "./tilt";
import { bounceSound, fallSound, setMusicVolume, tierSound, wakeAudio } from "./sound";
import { addScore, fetchSharedJump, loadBoard, loadJump, qualifies, saveBoard, saveJump, withStock } from "./store";
import type { BoardEntry, JumpConfig, JumpPrize } from "./types";

type Phase = "ready" | "playing" | "miss" | "won" | "board";
interface Entry { metres: number; tier: number; name: string; saved: boolean; ts: number }

function shade(hex: string, amt: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16) || 0;
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

const title = "font-display uppercase text-white [text-shadow:0_6px_0_rgba(0,0,0,.35)]";

export function RetroJump() {
  const initial = useMemo(loadJump, []);
  const [config, setConfig] = useState<JumpConfig>(initial.config);
  const [saveFailed, setSaveFailed] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [phase, setPhaseState] = useState<Phase>("ready");
  const [won, setWon] = useState<JumpPrize | null>(null);
  const [hud, setHud] = useState({ m: 0, tier: 0 });
  const [flash, setFlash] = useState<{ tier: number; n: number } | null>(null);
  const [missText, setMissText] = useState("");
  const [board, setBoard] = useState<BoardEntry[]>(loadBoard);
  const [entry, setEntry] = useState<Entry | null>(null);

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cfgRef = useRef(config); cfgRef.current = config;
  const phaseRef = useRef<Phase>("ready");
  const adminRef = useRef(false); adminRef.current = adminOpen;
  const world = useRef<World | null>(null);
  const keys = useRef({ left: false, right: false });
  const held = useRef(0);
  const hudRef = useRef({ m: 0, tier: 0 });
  const pending = useRef({ metres: 0, tier: 0 });
  const scale = useRef(1);
  const imgs = useRef(new Map<string, HTMLImageElement>());
  const sprite = useRef<{ accent: string; c: HTMLCanvasElement } | null>(null);
  const chaChing = useMemo(() => new Audio("sounds/cha-ching.mp3"), []);

  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const getImg = (src: string) => {
    let i = imgs.current.get(src);
    if (!i) { i = new Image(); i.src = src; imgs.current.set(src, i); }
    return i;
  };

  // Shared setup file (first visit only).
  useEffect(() => {
    if (initial.hadSaved) return;
    let live = true;
    void fetchSharedJump().then((s) => { if (live && s) setConfig(withStock(s)); });
    return () => { live = false; };
  }, [initial.hadSaved]);

  useEffect(() => { for (const p of config.prizes) if (p.img) new Image().src = p.img; }, [config.prizes]);
  useEffect(() => { setMusicVolume(config.volume); }, [config.volume]);
  useEffect(() => {
    tilt.enabled = config.tilt;
    if (config.tilt && !needsMotionPermission()) attachTilt();
  }, [config.tilt]);
  // A backdrop world for the start screen; rebuilt when the difficulty changes while idle.
  useEffect(() => { if (phaseRef.current !== "playing") world.current = newWorld(config.difficulty); }, [config.difficulty]);

  const commit = useCallback((next: JumpConfig) => {
    setConfig(next);
    setSaveFailed(!saveJump(next));
  }, []);

  /* ---------- run lifecycle ---------- */
  const startGame = () => {
    const c = cfgRef.current;
    if (totalStock(c.prizes) <= 0) return false;
    wakeAudio();
    world.current = newWorld(c.difficulty);
    hudRef.current = { m: 0, tier: 0 };
    setHud({ m: 0, tier: 0 });
    setEntry(null);
    setPhase("playing");
    return true;
  };

  const showBoard = () => {
    const p = pending.current;
    setEntry(qualifies(board, p.metres) ? { metres: p.metres, tier: p.tier, name: "", saved: false, ts: 0 } : null);
    setPhase("board");
  };

  const award = (prize: JumpPrize) => {
    void chaChing.play().catch(() => {});
    const c = cfgRef.current;
    const next = { ...c, prizes: c.prizes.map((p) => (p.id === prize.id ? { ...p, count: Math.max(0, p.count - 1) } : p)) };
    cfgRef.current = next;
    setConfig(next);
    setSaveFailed(!saveJump(next));
    setWon(prize);
    setPhase("won");
  };

  const endRun = () => {
    fallSound();
    held.current = 0;
    const w = world.current!;
    const c = cfgRef.current;
    const m = metres(w);
    const reached = tierForMetres(m, c.tiers);
    pending.current = { metres: m, tier: reached };
    if (reached === 0) {
      setMissText(`You reached ${m} m — climb to ${c.tiers.t1} m to unlock Tier 1 and win a prize.`);
      setPhase("miss");
      return;
    }
    const pick = pickPrize(c.prizes, reached);
    if (!pick) {
      setMissText(`You reached Tier ${reached} (${m} m), but those prizes are all claimed. Restock in settings.`);
      setPhase("miss");
      return;
    }
    award(pick.prize);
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
    const next = addScore(board, { name, metres: entry.metres, tier: entry.tier, ts });
    setBoard(next);
    saveBoard(next);
    setEntry({ ...entry, name, saved: true, ts });
  };

  /* ---------- input ---------- */
  const sideOf = (x: number) => {
    const r = root.current!.getBoundingClientRect();
    return x < r.left + r.width / 2 ? -1 : 1;
  };
  const onDown = (x: number) => {
    if (adminRef.current) return;
    wakeAudio();
    const p = phaseRef.current;
    if (p === "ready") { if (startGame()) held.current = sideOf(x); }
    else if (p === "miss") showBoard();
    else if (p === "playing") held.current = sideOf(x);
  };
  const onMove = (x: number) => { if (phaseRef.current === "playing" && held.current !== 0) held.current = sideOf(x); };
  const onUp = () => { held.current = 0; };

  const latest = useRef({ startGame, showBoard, endRun });
  latest.current = { startGame, showBoard, endRun };

  useEffect(() => {
    const k = keys.current;
    const down = (e: KeyboardEvent) => {
      if (adminRef.current || (e.target as HTMLElement)?.tagName === "INPUT") return;
      const L = e.key === "ArrowLeft" || e.key === "a" || e.key === "A";
      const R = e.key === "ArrowRight" || e.key === "d" || e.key === "D";
      if (L) k.left = true; if (R) k.right = true;
      if ((L || R) && phaseRef.current === "ready") latest.current.startGame();
      else if (e.key === " " || e.key === "Enter") {
        if (phaseRef.current === "ready") latest.current.startGame();
        else if (phaseRef.current === "miss") latest.current.showBoard();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") k.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") k.right = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("pointerup", onUp);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("pointerup", onUp); };
  }, []);

  /* ---------- canvas size (sharp at the stage's on-screen size, up to 2x) ---------- */
  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const R = Math.min(2, Math.max(0.4, (r.width * (window.devicePixelRatio || 1)) / W));
      scale.current = R;
      c.width = Math.round(W * R);
      c.height = Math.round(H * R);
    };
    const later = () => setTimeout(fit, 120); // after the stage has re-scaled
    fit();
    window.addEventListener("resize", later);
    window.addEventListener("orientationchange", later);
    return () => { window.removeEventListener("resize", later); window.removeEventListener("orientationchange", later); };
  }, []);

  /* ---------- draw ---------- */
  const draw = () => {
    const c = canvas.current;
    const w = world.current;
    if (!c || !w) return;
    const ctx = c.getContext("2d")!;
    const cfg = cfgRef.current;
    const R = scale.current;
    ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,255,255,.28)";
    const off = (((-w.cameraY * 0.4) % 64) + 64) % 64;
    for (let y = -64; y < H + 64; y += 64) for (let x = 0; x < W; x += 64) ctx.fillRect((x + (((y / 64) | 0) % 2) * 32) % W, y + off, 3, 3);

    const platImg = cfg.platImg ? getImg(cfg.platImg) : null;
    const col = cfg.platColor || "#995CD7";
    for (const p of w.platforms) {
      const sy = p.y - w.cameraY;
      if (sy < -PLAT_H || sy > H + PLAT_H) continue;
      if (platImg && platImg.complete && platImg.naturalWidth) {
        ctx.imageSmoothingEnabled = false;
        const ar = platImg.naturalWidth / platImg.naturalHeight;
        ctx.drawImage(platImg, p.x, sy, p.w, Math.max(PLAT_H, p.w / ar > PLAT_H * 2.4 ? PLAT_H * 2.4 : p.w / ar));
        ctx.imageSmoothingEnabled = true;
        continue;
      }
      ctx.fillStyle = shade(col, -0.35); ctx.fillRect(p.x, sy, p.w, PLAT_H);
      ctx.fillStyle = col; ctx.fillRect(p.x, sy, p.w, PLAT_H * 0.62);
      ctx.fillStyle = shade(col, 0.35); ctx.fillRect(p.x, sy, p.w, 3);
      ctx.fillStyle = shade(col, -0.55);
      for (let i = 4; i < p.w - 4; i += 10) ctx.fillRect(p.x + i, sy + PLAT_H - 3, 4, 3);
    }

    const accent = cfg.accent || "#00A19A";
    if (!sprite.current || sprite.current.accent !== accent) {
      const sc = document.createElement("canvas");
      sc.width = PS_W; sc.height = PS_H;
      const sx = sc.getContext("2d")!;
      const dark = shade(accent, -0.45);
      PLAYER_SPRITE.forEach((row, r) => [...row].forEach((ch, i) => {
        if (ch === ".") return;
        sx.fillStyle = ch === "B" ? accent : ch === "D" ? dark : ch === "W" ? "#ffffff" : "#0b1020";
        sx.fillRect(i, r, 1, 1);
      }));
      sprite.current = { accent, c: sc };
    }
    const ph = w.player;
    const px = ph.x, py = ph.y - w.cameraY;
    const pImg = cfg.playerImg ? getImg(cfg.playerImg) : null;
    const src: CanvasImageSource = pImg && pImg.complete && pImg.naturalWidth ? pImg : sprite.current.c;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (ph.face < 0) { ctx.translate(px, 0); ctx.scale(-1, 1); ctx.translate(-px, 0); }
    ctx.drawImage(src, px - ph.w / 2, py - ph.h / 2, ph.w, ph.h);
    ctx.restore();
  };

  /* ---------- fixed-timestep loop ---------- */
  useEffect(() => {
    let raf = 0, last = 0, acc = 0;
    const frame = (ts: number) => {
      if (!last) last = ts;
      acc = Math.min(acc + ts - last, 250);
      last = ts;
      let steps = 0;
      while (acc >= PHYS_STEP && steps < 8) {
        acc -= PHYS_STEP; steps++;
        if (phaseRef.current !== "playing" || !world.current) continue;
        const k = keys.current;
        const dir = k.right ? 1 : k.left ? -1 : held.current || tilt.dir;
        const c = cfgRef.current;
        const r = stepWorld(world.current, dir, c.difficulty, c.tiers);
        if (r.bounced) bounceSound();
        if (r.tierUp) { tierSound(); setFlash((f) => ({ tier: r.tierUp, n: (f?.n ?? 0) + 1 })); }
        if (r.dead) { latest.current.endRun(); break; }
      }
      const w = world.current;
      if (w && phaseRef.current === "playing") {
        const m = metres(w), t = tierForMetres(m, cfgRef.current.tiers);
        if (m !== hudRef.current.m || t !== hudRef.current.tier) { hudRef.current = { m, tier: t }; setHud({ m, tier: t }); }
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const showing = phase === "won";
  const soldOut = totalStock(config.prizes) <= 0;
  const bg = config.bgImage
    ? { backgroundImage: `url("${config.bgImage}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : config.bgColor
      ? { backgroundColor: config.bgColor }
      : { backgroundImage: "url(img/bg-pixel.png)", backgroundSize: "1080px 1920px" };
  const t = hud.tier;
  const nextLine = t === 0 ? `TIER 1 AT ${config.tiers.t1} M` : t < 3 ? `TIER ${t + 1} AT ${tierThreshold(t + 1, config.tiers)} M` : "MAX TIER!";
  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div ref={root} className="relative h-[1920px] w-[1080px] touch-none select-none overflow-hidden"
      onPointerDown={(e) => onDown(e.clientX)} onPointerMove={(e) => onMove(e.clientX)} onPointerCancel={onUp}>
      <WinScreen prize={won} tint={won?.color} confetti={config.confetti} onDismiss={dismissWin} />

      <div className={cn("absolute inset-0 overflow-hidden bg-[#101318] transition-opacity duration-500 ease-in-bounce", showing ? "pointer-events-none opacity-0" : "opacity-100")}>
        <div className="absolute inset-0" style={bg} />
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />

        {phase === "playing" && (
          <div className="pointer-events-none absolute inset-x-0 top-[40px] text-center">
            <div className={cn(title, "text-[200px] leading-none")}>{hud.m}<span className="ml-3 text-[80px] text-white/70">M</span></div>
            <div className="mt-2 font-display text-[64px] uppercase leading-none tracking-[3px] [text-shadow:0_4px_0_rgba(0,0,0,.4)]"
              style={{ color: t ? TIER_META[t].color : "#ffffff" }}>{t ? TIER_META[t].name : "GROUND"}</div>
            <div className="mt-2 font-sans text-[34px] font-semibold tracking-[3px] text-white/80 [text-shadow:0_3px_0_rgba(0,0,0,.4)]">{nextLine}</div>
          </div>
        )}

        {flash && (
          <div key={flash.n} className={cn(title, "pointer-events-none absolute left-1/2 top-[640px] z-10 text-[230px] leading-none opacity-0 [animation:tier-pop_1.1s_cubic-bezier(.18,.9,.32,1.4)_forwards]")}
            style={{ color: TIER_META[flash.tier].color }}>{TIER_META[flash.tier].name}!</div>
        )}

        {phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center bg-[#101318]/55">
            <HeaderArt className="mt-[75px] h-[395px]" />
            <div onPointerDown={stop} className="mt-[30px]"><BoxLogo onClick={() => setAdminOpen(true)} /></div>
            <h1 className={cn(title, "mt-[50px] px-12 text-center text-[170px] leading-[0.95] tracking-[6px]")}>{config.title}</h1>
            <p className="mt-[40px] px-20 text-center font-sans text-[40px] font-semibold tracking-[3px] text-white">{config.hint}</p>
            <p className="mt-[24px] px-24 text-center font-sans text-[30px] font-semibold tracking-[2px] text-white/70">
              Hold the left or right side of the screen to steer{config.tilt ? ", or tilt the device" : ""}.
            </p>
            <div className="mt-auto mb-[170px] text-center">
              {soldOut ? (
                <>
                  <div className="font-display text-[130px] leading-none tracking-[6px] text-white">ALL PRIZES CLAIMED</div>
                  <div className="mt-3 font-sans text-[34px] text-white/70">Restock in settings</div>
                </>
              ) : (
                <div className="font-display text-[120px] leading-none tracking-[8px] text-white [animation:blink-steps_1s_steps(2,start)_infinite]">TAP TO START</div>
              )}
            </div>
          </div>
        )}

        {phase === "miss" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#101318]/80 px-16 text-center">
            <div className={cn(title, "text-[260px] leading-[0.9] tracking-[6px]")}>GAME OVER</div>
            <p className="mt-10 font-sans text-[42px] font-semibold tracking-[2px] text-white/90">{missText}</p>
            <div className="mt-24 font-display text-[110px] leading-none tracking-[8px] text-white [animation:blink-steps_1s_steps(2,start)_infinite]">TAP TO CONTINUE</div>
          </div>
        )}

        {phase === "board" && (
          <div className="absolute inset-0 flex flex-col items-center bg-[#101318]/88">
            <div onPointerDown={stop} className="mt-[75px]"><BoxLogo onClick={() => setAdminOpen(true)} /></div>
            <div className={cn(title, "mt-[40px] text-[190px] leading-none tracking-[6px]")}>TOP CLIMBERS</div>

            {entry && !entry.saved && (
              <div onPointerDown={stop} className="mt-[30px] flex w-[860px] flex-col items-center">
                <div className="font-display text-[84px] leading-none tracking-[4px] text-[#00A19A]">NEW HIGH SCORE — {entry.metres} M!</div>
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
              {(() => {
                const rows = [...board.map((b) => ({ ...b, you: !!entry?.saved && b.ts === entry.ts, pending: false }))];
                if (entry && !entry.saved) rows.push({ name: entry.name, metres: entry.metres, tier: entry.tier, ts: 0, you: true, pending: true });
                return rows.sort((a, b) => b.metres - a.metres).slice(0, 5).map((e, i) => (
                  <li key={`${e.ts}-${i}`} className={cn("flex items-center gap-6 rounded-2xl border-2 px-8 py-4 font-display text-[68px] leading-none tracking-[2px] text-white",
                    e.you ? "border-[#00A19A] bg-[#00A19A]/25" : "border-white/10 bg-white/10")}>
                    <span className="w-[70px] text-center text-white/60">{i + 1}</span>
                    <span className="min-w-0 grow truncate">{e.name || (e.pending ? "— YOUR NAME —" : "PLAYER")}</span>
                    <span className="whitespace-nowrap">{e.metres} M</span>
                    <span className="w-[130px] text-right text-[48px]" style={{ color: e.tier ? TIER_META[e.tier].color : "transparent" }}>{e.tier ? `T${e.tier}` : "-"}</span>
                  </li>
                ));
              })()}
            </ol>

            <p className="mt-6 font-sans text-[34px] font-semibold tracking-[2px] text-white/80">
              {entry?.saved ? "Score saved!" : !entry && pending.current.metres > 0
                ? `You reached ${pending.current.metres} m.${board.length >= 5 ? ` Top climbers need ${board[4].metres + 1} m.` : ""}` : ""}
            </p>

            {(!entry || entry.saved) && (
              <button onPointerDown={stop} onClick={() => { if (!startGame()) setPhase("ready"); }}
                className="mt-auto mb-[150px] rounded-full border-8 border-[#00726D] bg-gradient-to-b from-[#EF4438] to-[#A01815] px-24 py-6 font-display text-[130px] leading-none tracking-[6px] text-white shadow-[0_10px_30px_rgba(0,0,0,.4)] transition-transform active:scale-90">
                PLAY AGAIN
              </button>
            )}
          </div>
        )}
      </div>

      <RetroAdmin open={adminOpen} config={config} saveFailed={saveFailed} onSave={commit} onClose={() => setAdminOpen(false)}
        onResetBoard={() => { setBoard([]); saveBoard([]); }} />
    </div>
  );
}
