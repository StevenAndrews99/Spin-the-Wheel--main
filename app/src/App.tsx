import { useCallback, useEffect, useRef, useState } from "react";
import { Hub } from "./hub/Hub";
import { HubAdmin } from "./hub/HubAdmin";
import { GAMES } from "./hub/registry";
import { Screensaver } from "./hub/Screensaver";
import { fetchSharedHub, loadHub, saveHub } from "./hub/store";
import type { HubConfig } from "./hub/types";
import { CatchCriminal } from "./games/catch-the-criminal/CatchCriminal";
import { MatchWin } from "./games/match-win/MatchWin";
import { Plinko } from "./games/plinko/Plinko";
import { PressYourLuck } from "./games/press-your-luck/PressYourLuck";
import { RetroJump } from "./games/retro-jump/RetroJump";
import { SpotlightShooter } from "./games/spotlight-shooter/SpotlightShooter";
import { PrizeWheel } from "./games/prize-wheel/PrizeWheel";
import { FitStage } from "./lib/Stage";

const findGame = (id: string) => GAMES.find((g) => g.id === id);

function HomeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Return to hub" title="Return to hub"
      className="fixed left-3 top-3 z-[80] flex h-14 w-14 items-center justify-center rounded-full border border-white/15 bg-[#101318]/70 text-white backdrop-blur active:scale-95">
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    </button>
  );
}

export default function App() {
  const initial = useRef(loadHub()).current;
  const [hub, setHub] = useState<HubConfig>(initial.config);
  const [active, setActive] = useState<string | null>(() => {
    const id = location.hash.replace("#", "");
    return findGame(id) ? id : null; // deep link, e.g. index.html#prize-wheel
  });
  const [adminOpen, setAdminOpen] = useState(false);
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);

  // Adopt the shared setup if it is newer than what this browser saved (or nothing is saved yet).
  useEffect(() => {
    let live = true;
    void fetchSharedHub().then((shared) => {
      if (!live || !shared) return;
      const local = initial.hadSaved ? initial.config.updatedAt ?? 0 : -1;
      if ((shared.updatedAt ?? 0) >= local) setHub(shared);
    });
    return () => { live = false; };
  }, [initial]);

  const commit = useCallback((next: HubConfig) => setHub(saveHub(next)), []);
  const exit = useCallback(() => {
    setActive(null);
    setFrame(null);
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }, []);

  // The earlier standalone games can ask to return to the hub.
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.data && e.data.type === "exit-game") exit(); };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [exit]);
  const game = active ? findGame(active) : undefined;

  return (
    <>
      {!game && (
        <FitStage>
          <Hub config={hub} onPlay={setActive} onLogo={() => setAdminOpen(true)} />
          <HubAdmin open={adminOpen} config={hub} onSave={commit} onClose={() => setAdminOpen(false)} />
        </FitStage>
      )}
      {game?.kind === "react" && (
        <>
          <FitStage>{game.id === "plinko" ? <Plinko /> : game.id === "catch-the-criminal" ? <CatchCriminal /> : game.id === "match-win" ? <MatchWin /> : game.id === "press-your-luck" ? <PressYourLuck /> : game.id === "retro-jump" ? <RetroJump /> : game.id === "spotlight-shooter" ? <SpotlightShooter /> : <PrizeWheel />}</FitStage>
          <HomeButton onClick={exit} />
        </>
      )}
      {game?.kind === "legacy" && (
        <>
          <iframe key={game.id} ref={setFrame} title={game.title} src={game.path} allow="autoplay; fullscreen"
            className="fixed inset-0 h-full w-full border-0 bg-black" />
          <HomeButton onClick={exit} />
        </>
      )}
      <Screensaver image={hub.screensaverImg} idleSeconds={hub.idleSeconds} watch={frame} />
    </>
  );
}
