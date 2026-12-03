import { useCallback, useEffect, useMemo, useState } from "react";
import { BoxLogo, HeaderArt } from "../../art/Art";
import { cn } from "../../lib/cn";
import { Admin } from "./Admin";
import { WinScreen } from "../../lib/WinScreen";
import { fetchSharedConfig, loadConfig, saveConfig, withStock } from "./store";
import type { Prize, WheelConfig } from "./types";
import { Wheel } from "./Wheel";

export function PrizeWheel() {
  const initial = useMemo(loadConfig, []);
  const [config, setConfig] = useState<WheelConfig>(initial.config);
  const [saveFailed, setSaveFailed] = useState(false);
  const [prize, setPrize] = useState<Prize | null>(null);
  const [tint, setTint] = useState<string>();
  const [adminOpen, setAdminOpen] = useState(false);
  const chaChing = useMemo(() => new Audio("sounds/cha-ching.mp3"), []);

  // First visit on this browser: adopt the shared setup file if one is published next to the app.
  useEffect(() => {
    if (initial.hadSaved) return;
    let live = true;
    void fetchSharedConfig().then((shared) => { if (live && shared) setConfig(withStock(shared)); });
    return () => { live = false; };
  }, [initial.hadSaved]);

  const commit = useCallback((next: WheelConfig) => {
    setConfig(next);
    setSaveFailed(!saveConfig(next));
  }, []);

  // Win screen closes itself.
  useEffect(() => {
    if (!prize) return;
    const t = setTimeout(() => setPrize(null), config.autoDismissSeconds * 1000);
    return () => clearTimeout(t);
  }, [prize, config.autoDismissSeconds]);

  // Warm the win artwork so the reveal never pops in late.
  useEffect(() => {
    for (const p of config.prizes) if (p.img) new Image().src = p.img;
  }, [config.prizes]);

  const onWin = (won: Prize) => {
    void chaChing.play().catch(() => {});
    commit({ ...config, prizes: config.prizes.map((p) => (p.id === won.id ? { ...p, count: Math.max(0, p.count - 1) } : p)) });
    setTint(won.color);
    setPrize(won);
  };

  const showing = !!prize;
  const bg = config.bgImage
    ? { backgroundImage: `url("${config.bgImage}")`, backgroundSize: "cover", backgroundPosition: "center" }
    : config.bgColor
      ? { backgroundColor: config.bgColor }
      : { backgroundImage: "url(img/bg-pixel.png)", backgroundSize: "1080px 1920px" };

  return (
    <div className="relative h-[1920px] w-[1080px] select-none overflow-hidden">
      <WinScreen prize={prize} tint={tint} confetti={config.confetti} onDismiss={() => setPrize(null)} />

      {/* ---- main screen ---- */}
      <div className={cn("absolute inset-0 overflow-hidden bg-[#101318] transition-opacity duration-500 ease-in-bounce", showing ? "pointer-events-none opacity-0" : "opacity-100")}>
        <div className="absolute inset-0" style={bg} />
        <div className={cn("absolute inset-x-0 flex flex-col items-center transition-all duration-500 ease-in-bounce", showing ? "-top-[1100px]" : "top-0")}>
          {!config.hideHeader && (config.headerImg
            ? <img src={config.headerImg} alt="" className="mt-[75px] h-[395px] object-contain" draggable={false} />
            : <HeaderArt className="mt-[75px] h-[395px]" />)}
          <BoxLogo className={cn(config.hideHeader ? "mt-[75px]" : "mt-[30px]")} onClick={() => setAdminOpen(true)} />
        </div>
        <Wheel prizes={config.prizes} prizeVisible={showing} spinImage={config.spinImg || undefined} onWin={onWin} />
      </div>

      <Admin open={adminOpen} config={config} saveFailed={saveFailed}
        onSave={commit} onClose={() => setAdminOpen(false)} />
    </div>
  );
}
