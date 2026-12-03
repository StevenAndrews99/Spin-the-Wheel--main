import { APPROVED_PRIZES } from "../prize-wheel/defaults";
import type { ShooterConfig, ShooterPrize } from "./types";

/** Catch counts for each approved prize. Equal counts share a tier; a tie is drawn at random from what's in stock. */
const MIN_OF: Record<string, number> = {
  "air-freshener": 0, "divot-tool": 0, "lvt-wallet": 5, "lvt-multi-tool": 5, "lvt-lego-set": 10, "challenge-coin": 10,
};

export const DEFAULT_PRIZES: ShooterPrize[] = APPROVED_PRIZES.map(({ winPerc: _w, textColor: _t, ...p }) => ({ ...p, minScore: MIN_OF[p.id] ?? 0 }));

export const DEFAULT_SHOOTER: ShooterConfig = {
  version: 1,
  title: "SPOT LIGHT SHOOTER",
  hint: "Sweep the LVT searchlight across the lot and catch the criminals before they duck back behind cover!",
  prizes: DEFAULT_PRIZES,
  timeLimit: 30,
  spawnInterval: 1000,
  visibleDuration: 1500,
  spotlight: 120,
  night: 0.6,
  // Kept inside the x 23-77% band that stays on screen in the portrait stage.
  spots: [
    { x: 31, y: 44 }, { x: 37, y: 52 }, { x: 43, y: 49 }, { x: 49, y: 44 }, { x: 54, y: 37 },
    { x: 59, y: 51 }, { x: 64, y: 52 }, { x: 69, y: 45 }, { x: 73, y: 43 }, { x: 46, y: 39 },
  ],
  origin: { x: 29.7, y: 14 },
  accent: "#00A19A",
  rangeImage: "ss/range.jpg",
  criminalImage: "ss/criminal.png",
  bgColor: "",
  bgImage: "",
  passcode: "32465",
  confetti: false,
  autoDismissSeconds: 8,
};

export const MAX_PRIZES = 12;
