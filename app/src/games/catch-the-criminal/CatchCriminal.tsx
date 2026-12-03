import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoxLogo, HeaderArt } from "../../art/Art";
import { cn } from "../../lib/cn";
import { WinScreen } from "../../lib/WinScreen";
import { CatchAdmin } from "./CatchAdmin";
import { H, HANDOVER_MS, SPOT_LIFE, W, catchAt, spawn, step, type Criminal } from "./engine";
import { drawDark, drawScene, type Frame, type Phase, type Spot } from "./render";
import { zap, wakeAudio } from "./sound";
import { processFigure, processUnit, type Sprite } from "./sprites";
import { fetchSharedCatch, loadCatch, saveCatch, withStock } from "./store";
import type { CatchConfig, CatchPrize } from "./types";

const STEP = 1000 / 60;

export function CatchCriminal() {
  const initial = useMemo(loadCatch, []);
  const [config, setConfig] = useState<CatchConfig>(initial.config);
  const [saveFailed, setSaveFailed] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [won, setWon] = useState<CatchPrize | null>(null);
  const [tint, setTint] = useState<string>();
  const [empty, setEmpty] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [hasTrack, setHasTrack] = useState(false);

  const sceneRef = useRef<HTMLCanvasElement>(null);
  const darkRef = useRef<HTMLCanvasElement>(null);
  const cfgRef = useRef(config);
  cfgRef.current = config;
  const phase = useRef<Phase>("playing");
  const criminals = useRef<Criminal[]>([]);
  const spots = useRef<Spot[]>([]);
  const caught = useRef<Criminal | null>(null);
  const handoverStart = useRef(0);
  const figure = useRef<Sprite | null>(null);
  const unit = useRef<Sprite | null>(null);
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

  const startRound = useCallback(() => {
    const c = cfgRef.current;
    spots.current = [];
    caught.current = null;
    phase.current = "playing";
    criminals.current = spawn(c.prizes, c.maxFigures);
    setEmpty(criminals.current.length === 0);
  }, []);

  // Shared setup file (first visit only).
  useEffect(() => {
    if (initial.hadSaved) return;
    let live = true;
    void fetchSharedCatch().then((shared) => { if (live && shared) setConfig(withStock(shared)); });
    return () => { live = false; };
  }, [initial.hadSaved]);

  // Stock or prize changes re-deal the field while nobody is mid-catch.
  useEffect(() => { if (phase.current === "playing") startRound(); }, [config.prizes, config.maxFigures, startRound]);

  useEffect(() => { let live = true; void processFigure(config.figureImg).then((s) => { if (live) figure.current = s; }); return () => { live = false; }; }, [config.figureImg]);
  useEffect(() => { let live = true; void processUnit(config.unitImg).then((s) => { if (live) unit.current = s; }); return () => { live = false; }; }, [config.unitImg]);
  useEffect(() => { for (const p of config.prizes) { if (p.img) new Image().src = p.img; images(p.icon); } if (config.bgImage) images(config.bgImage); }, [config.prizes, config.bgImage, images]);

  const commit = useCallback((next: CatchConfig) => {
    setConfig(next);
    setSaveFailed(!saveCatch(next));
  }, []);

  // Canvas resolution follows the on-screen size (the stage is scaled to fit the display).
  useEffect(() => {
    const cvs = [sceneRef.current!, darkRef.current!];
    const fit = () => {
      const shown = cvs[0].getBoundingClientRect().width || W;
      const pr = Math.max(0.75, Math.min(2, (shown / W) * (window.devicePixelRatio || 1)));
      for (const c of cvs) { c.width = Math.round(W * pr); c.height = Math.round(H * pr); }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cvs[0]);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, []);

  // Game loop: fixed 60 Hz movement, drawn every frame.
  useEffect(() => {
    const sc = sceneRef.current!, dk = darkRef.current!;
    const sctx = sc.getContext("2d")!, dctx = dk.getContext("2d")!;
    let raf = 0, last = 0, acc = 0;
    const frame = (ts: number) => {
      if (!last) last = ts;
      acc = Math.min(acc + (ts - last), 250);
      last = ts;
      let n = 0;
      while (acc >= STEP && n < 8) {
        if (phase.current === "playing") step(criminals.current, cfgRef.current.speed);
        acc -= STEP; n++;
      }
      const now = performance.now();
      if (phase.current === "handover" && now - handoverStart.current >= HANDOVER_MS) {
        phase.current = "reveal";
        const p = caught.current?.prize;
        if (p) { setTint(p.color); setWon(p); }
      }
      const f: Frame = {
        config: cfgRef.current, criminals: criminals.current, spots: spots.current, caught: caught.current,
        phase: phase.current, handoverStart: handoverStart.current, now, figure: figure.current, unit: unit.current, images,
      };
      sctx.setTransform(sc.width / W, 0, 0, sc.height / H, 0, 0);
      drawScene(sctx, f);
      dctx.setTransform(dk.width / W, 0, 0, dk.height / H, 0, 0);
      drawDark(dctx, f);
      if (phase.current === "playing") spots.current = spots.current.filter((s) => now - s.born < SPOT_LIFE);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [images]);

  const catchIt = (c: Criminal) => {
    phase.current = "handover";
    caught.current = c;
    handoverStart.current = performance.now();
    spots.current = [];
    void chaChing.play().catch(() => {});
    const cur = cfgRef.current;
    const next = { ...cur, prizes: cur.prizes.map((p) => (p.id === c.prize.id ? { ...p, count: Math.max(0, p.count - 1) } : p)) };
    cfgRef.current = next;
    setConfig(next);
    setSaveFailed(!saveCatch(next));
  };

  const onDown = (e: React.PointerEvent) => {
    if (phase.current !== "playing" || criminals.current.length === 0) return;
    wakeAudio();
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height);
    spots.current.push({ x, y, born: performance.now() });
    zap();
    const hit = catchAt(criminals.current, x, y, cfgRef.current.spotlight);
    if (hit) catchIt(hit);
  };

  const dismiss = useCallback(() => { setWon(null); startRound(); }, [startRound]);
  useEffect(() => {
    if (!won) return;
    const t = setTimeout(dismiss, config.autoDismissSeconds * 1000);
    return () => clearTimeout(t);
  }, [won, config.autoDismissSeconds, dismiss]);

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
  return (
    <div className="relative h-[1920px] w-[1080px] select-none overflow-hidden">
      <WinScreen prize={won} tint={tint} confetti={config.confetti} onDismiss={dismiss} />

      <div className={cn("absolute inset-0 overflow-hidden bg-[#0a0e1a] transition-opacity duration-500 ease-in-bounce", showing ? "pointer-events-none opacity-0" : "opacity-100")}>
        <canvas ref={sceneRef} className="absolute inset-0 h-full w-full" />
        <canvas ref={darkRef} className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 touch-none" onPointerDown={onDown} />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center">
          <HeaderArt className="mt-[75px] h-[395px]" />
          <BoxLogo className="pointer-events-auto mt-[30px]" onClick={() => setAdminOpen(true)} />
          {!empty && <p className="mt-[24px] animate-pulse px-16 text-center font-sans text-[38px] font-semibold tracking-[3px] text-white [text-shadow:0_0_12px_rgba(0,0,0,.95)]">{config.hint}</p>}
        </div>

        {empty && (
          <div className="pointer-events-none absolute inset-x-0 top-[900px] text-center">
            <div className="font-display text-[120px] leading-none tracking-[6px] text-white [text-shadow:0_0_20px_rgba(0,0,0,.95)]">ALL CRIMINALS CAUGHT</div>
            <div className="mt-4 font-sans text-[34px] text-white/80 [text-shadow:0_0_12px_rgba(0,0,0,.95)]">Restock in settings</div>
          </div>
        )}
      </div>

      <CatchAdmin open={adminOpen} config={config} saveFailed={saveFailed} music={music}
        onSave={commit} onClose={() => setAdminOpen(false)} />
    </div>
  );
}
