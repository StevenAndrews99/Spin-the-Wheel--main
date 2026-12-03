import { APPROVED_PRIZES } from "../prize-wheel/defaults";
import type { JumpConfig, JumpPrize, Tier } from "./types";

/** Which tier each approved prize starts in (easy → hard to reach). Change per prize in settings. */
const TIER_OF: Record<string, Tier> = {
  "air-freshener": 1, "divot-tool": 1, "lvt-wallet": 2, "lvt-multi-tool": 2, "lvt-lego-set": 3, "challenge-coin": 3,
};

export const DEFAULT_PRIZES: JumpPrize[] = APPROVED_PRIZES.map(({ winPerc: _w, textColor: _t, ...p }) => ({ ...p, tier: TIER_OF[p.id] ?? 1 }));

export const DEFAULT_JUMP: JumpConfig = {
  version: 1,
  title: "RETRO JUMP & WIN",
  hint: "Bounce up the platforms — the higher you climb, the better the prize!",
  prizes: DEFAULT_PRIZES,
  tiers: { t1: 50, t2: 150, t3: 320 },
  difficulty: "medium",
  tilt: false,
  accent: "#00A19A",
  platColor: "#995CD7",
  playerImg: "",
  platImg: "",
  bgColor: "",
  bgImage: "",
  volume: 0.6,
  passcode: "32465",
  confetti: false,
  autoDismissSeconds: 8,
};

export const MAX_PRIZES = 12;
export const TIER_META: Record<number, { name: string; color: string }> = {
  1: { name: "TIER 1", color: "#cd7f32" },
  2: { name: "TIER 2", color: "#c0c8d8" },
  3: { name: "TIER 3", color: "#ffd93d" },
};
