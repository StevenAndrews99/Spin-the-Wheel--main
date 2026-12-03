import { useEffect, useRef, useState } from "react";
import { BoxLogo } from "../art/Art";
import { cn } from "../lib/cn";
import { GameIcon } from "./icons";
import { GAMES, type GameDef } from "./registry";
import type { HubConfig } from "./types";

export function effective(game: GameDef, cfg: HubConfig) {
  const o = cfg.games[game.id] ?? {};
  return {
    title: o.title?.trim() || game.title,
    description: o.description?.trim() || game.description,
    accent: o.accent || cfg.accent || game.accent,
    image: o.image || "",
    visible: o.visible !== false,
  };
}

/** Game picker. Tap the small LVT logo for settings (same pattern as the prize wheel). */
export function Hub({ config, onPlay, onLogo }: { config: HubConfig; onPlay: (id: string) => void; onLogo: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const bg = config.bgImage
    ? { backgroundImage: `url("${config.bgImage}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : config.bgColor
      ? { backgroundColor: config.bgColor }
      : { backgroundImage: "url(img/bg-pixel.png)", backgroundSize: "1080px 1920px" };

  // Drag-to-scroll with a little glide. The earlier hub did this by hand for the ViewSonic's browser;
  // kept, but corrected for the page being scaled to fit the screen.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let startY = 0, startTop = 0, lastY = 0, lastT = 0, vel = 0, drag = false, raf = 0;
    const ratio = () => el.offsetHeight / Math.max(1, el.getBoundingClientRect().height);
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      drag = true; startY = lastY = e.touches[0].clientY; startTop = el.scrollTop; lastT = e.timeStamp; vel = 0;
      cancelAnimationFrame(raf);
    };
    const move = (e: TouchEvent) => {
      if (!drag || e.touches.length !== 1) return;
      const y = e.touches[0].clientY, k = ratio();
      el.scrollTop = startTop - (y - startY) * k;
      const dt = e.timeStamp - lastT;
      if (dt > 0) vel = ((y - lastY) / dt) * k;
      lastY = y; lastT = e.timeStamp;
      if (e.cancelable) e.preventDefault();
    };
    const up = () => {
      drag = false;
      let v = vel * 16;
      const glide = () => { if (Math.abs(v) < 0.4) return; el.scrollTop -= v; v *= 0.94; raf = requestAnimationFrame(glide); };
      glide();
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", up, { passive: true });
    return () => { cancelAnimationFrame(raf); el.removeEventListener("touchstart", down); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", up); };
  }, []);

  const shown = GAMES.map((g) => ({ g, e: effective(g, config) })).filter(({ e }) => e.visible);

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#101318]">
      <div className="absolute inset-0" style={bg} />
      <div ref={scroller} className="absolute inset-0 overflow-y-auto overscroll-contain" style={{ scrollbarWidth: "none" }}>
        <div className="flex flex-col items-center px-14 pt-[80px] pb-[120px]">
          <BoxLogo className="h-[118px] w-[181px]" onClick={onLogo} />
          <h1 className="mt-10 text-center font-display text-[150px] uppercase leading-[0.95] tracking-[4px] text-white">{config.hubTitle}</h1>
          {config.hubSubtitle && <p className="mt-5 text-center text-[40px] font-semibold tracking-[6px] text-white/70">{config.hubSubtitle.toUpperCase()}</p>}

          <div className="mt-16 grid w-full grid-cols-2 gap-8">
            {shown.map(({ g, e }) => (
              <button key={g.id} type="button" onClick={() => onPlay(g.id)} aria-label={`Play ${e.title}`}
                className="flex flex-col overflow-hidden rounded-[32px] bg-[#101318]/85 text-left backdrop-blur-sm transition-transform duration-200 active:scale-[0.97]">
                <div className="flex h-[330px] items-center justify-center bg-black">
                  {e.image
                    ? <img src={e.image} alt="" className="h-full w-full object-contain" draggable={false} />
                    : <GameIcon kind={g.icon} className="h-[170px] w-[170px]" style={{ color: e.accent }} />}
                </div>
                <div className="flex grow flex-col gap-3 p-8">
                  <h2 className="font-display text-[68px] leading-none tracking-[2px] text-white">{e.title.toUpperCase()}</h2>
                  <p className="grow text-[26px] leading-snug text-white/70">{e.description}</p>
                  <span className={cn("mt-3 self-start rounded-full px-9 py-3 font-display text-[40px] leading-none tracking-[3px] text-white")}
                    style={{ backgroundColor: e.accent }}>PLAY</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
