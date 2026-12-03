import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoxLogo, HeaderArt } from "../../art/Art";
import { cn } from "../../lib/cn";
import { WinScreen } from "../../lib/WinScreen";
import { PlinkoAdmin } from "./PlinkoAdmin";
import { BOARD_H, BOARD_W, PHYS_STEP, TOP_FRAME, buildBoard, launchBall, step, type Ball, type Board } from "./engine";
import { drawBoard } from "./render";
import { plink, wakeAudio } from "./sound";
import { fetchSharedPlinko, loadPlinko, savePlinko, withStock } from "./store";
import type { PlinkoConfig, Slot } from "./types";

const VIEW_W = 1080;                       // board is drawn 1.5x the physics world, edge to edge on the 1080 stage
const VIEW_H = Math.round((BOARD_H * VIEW_W) / BOARD_W);

type Phase = "idle" | "dropping" | "won";

export function Plinko() {
  const initial = useMemo(loadPlinko, []);
  const [config, setConfig] = useState<PlinkoConfig>(initial.config);
  const [saveFailed, setSaveFailed] = useState(false);
  const [won, setWon] = useState<Slot | null>(null);
  const [tint, setTint] = useState<string>();
  const [adminOpen, setAdminOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [hasTrack, setHasTrack] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cfgRef = useRef(config);
  cfgRef.current = config;
  const phase = useRef<Phase>("idle");
  const board = useRef<Board>(buildBoard(1, 15));
  const bins = useRef<Slot[]>([]);        // bins currently on the board
  const dropBins = useRef<Slot[]>([]);    // bins as they were when the ball was released
  const ball = useRef<Ball | null>(null);
  const hover = useRef<number | null>(null);
  const cache = useRef(new Map<string, HTMLImageElement>());
  const chaChing = useMemo(() => new Audio("sounds/cha-ching.mp3"), []);
  const bgm = useMemo(() => new Audio(), []);
  const trackUrl = useRef<string | null>(null);

  const images = useCallback((src: string) => {
    if (!src) return null;
    let img = cache.current.get(src);
    if (!img) { img = new Image(); img.src = src; cache.current.set(src, img); }
    return img;
  }, []);

  const rebuild = useCallback(() => {
    const c = cfgRef.current;
    bins.current = c.slots.filter((s) => s.count > 0);
    board.current = buildBoard(bins.current.length, c.ball.radius);
  }, []);

  // Shared setup file (first visit only), then keep the board in step with the config.
  useEffect(() => {
    if (initial.hadSaved) return;
    let live = true;
    void fetchSharedPlinko().then((shared) => { if (live && shared) setConfig(withStock(shared)); });
    return () => { live = false; };
  }, [initial.hadSaved]);

  useEffect(() => { if (phase.current !== "dropping") rebuild(); }, [config.slots, config.ball.radius, rebuild]);

  const commit = useCallback((next: PlinkoConfig) => {
    setConfig(next);
    setSaveFailed(!savePlinko(next));
  }, []);

  // Canvas resolution follows the on-screen size (the stage is scaled to fit the display).
  useEffect(() => {
    const canvas = canvasRef.current!;
    const fit = () => {
      const shown = canvas.getBoundingClientRect().width || VIEW_W;
      const pr = Math.max(0.75, Math.min(2, (shown / VIEW_W) * (window.devicePixelRatio || 1)));
      canvas.width = Math.round(VIEW_W * pr);
      canvas.height = Math.round(VIEW_H * pr);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, []);

  useEffect(() => { void document.fonts.load("38px 'Pathway Gothic One'"); }, []);

  // Game loop: fixed 60 Hz physics, drawn every frame.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0, last = 0, acc = 0;

    const land = (idx: number) => {
      phase.current = "won";
      const slot = dropBins.current[idx];
      if (!slot) { phase.current = "idle"; return; }
      void chaChing.play().catch(() => {});
      const c = cfgRef.current;
      const next = { ...c, slots: c.slots.map((s) => (s.id === slot.id ? { ...s, count: Math.max(0, s.count - 1) } : s)) };
      cfgRef.current = next;
      setConfig(next);
      setSaveFailed(!savePlinko(next));
      setTimeout(() => { setTint(slot.color); setWon(slot); }, 350);
    };

    const frame = (ts: number) => {
      if (!last) last = ts;
      acc = Math.min(acc + (ts - last), 250);
      last = ts;
      let n = 0;
      while (acc >= PHYS_STEP && n < 8) {
        if (phase.current === "dropping" && ball.current) {
          const hit = step(board.current, ball.current, performance.now(), plink);
          if (hit !== null) land(hit);
        }
        acc -= PHYS_STEP; n++;
      }
      ctx.setTransform(canvas.width / BOARD_W, 0, 0, canvas.height / BOARD_H, 0, 0);
      drawBoard(ctx, {
        config: cfgRef.current, board: board.current, bins: bins.current, ball: ball.current,
        idle: phase.current === "idle", empty: bins.current.length === 0,
        hoverX: hover.current, now: performance.now(), images,
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [chaChing, images]);

  // Win screen closes itself (or on tap), then the board is ready again.
  const dismiss = useCallback(() => {
    setWon(null);
    ball.current = null;
    phase.current = "idle";
    rebuild();
  }, [rebuild]);
  useEffect(() => {
    if (!won) return;
    const t = setTimeout(dismiss, config.autoDismissSeconds * 1000);
    return () => clearTimeout(t);
  }, [won, config.autoDismissSeconds, dismiss]);

  useEffect(() => { for (const s of config.slots) { if (s.img) new Image().src = s.img; images(s.icon); } }, [config.slots, images]);

  const toWorldX = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return (e.clientX - r.left) * (BOARD_W / r.width);
  };
  const onDown = (e: React.PointerEvent) => {
    if (phase.current !== "idle" || bins.current.length === 0) return;
    const r = canvasRef.current!.getBoundingClientRect();
    const worldY = (e.clientY - r.top) * (BOARD_H / r.height);
    if (worldY > board.current.firstPegY || worldY < TOP_FRAME) return; // only the launch band drops a ball
    wakeAudio();
    dropBins.current = bins.current;
    ball.current = launchBall(toWorldX(e), cfgRef.current.ball.radius);
    phase.current = "dropping";
  };

  // background music (chosen file isn't persisted — browsers can't keep local files)
  useEffect(() => { bgm.loop = true; bgm.volume = config.volume; }, [bgm, config.volume]);
  useEffect(() => () => { bgm.pause(); if (trackUrl.current) URL.revokeObjectURL(trackUrl.current); }, [bgm]);
  const music = {
    hasTrack, playing: musicOn,
    load: (file: File) => {
      if (trackUrl.current) URL.revokeObjectURL(trackUrl.current);
      trackUrl.current = URL.createObjectURL(file);
      bgm.src = trackUrl.current;
      setHasTrack(true);
      void bgm.play().then(() => setMusicOn(true)).catch(() => setMusicOn(false));
    },
    toggle: () => { if (!bgm.src) return; if (bgm.paused) { void bgm.play(); setMusicOn(true); } else { bgm.pause(); setMusicOn(false); } },
  };

  const showing = !!won;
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
        </div>
        <canvas ref={canvasRef} onPointerDown={onDown}
          onPointerMove={(e) => { hover.current = toWorldX(e); }} onPointerLeave={() => { hover.current = null; }}
          className="absolute bottom-[20px] left-0 touch-none"
          style={{ width: VIEW_W, height: VIEW_H }} />
      </div>

      <PlinkoAdmin open={adminOpen} config={config} saveFailed={saveFailed} music={music}
        onSave={commit} onClose={() => setAdminOpen(false)} />
    </div>
  );
}
