import { SLICE_COLORS } from "../prize-wheel/defaults";
import type { CatchConfig, CatchPrize } from "./types";

export const SPEEDS = { easy: 1.2, medium: 2.2, hard: 3.4 } as const;
/** One criminal roams for every this-many of a prize in stock (rounded up). */
export const STOCK_PER_FIGURE = 5;

const seed = (id: string, label: string, winText: string, color: number, file: string, size: string): CatchPrize => ({
  id, label, winText, color: SLICE_COLORS[color % SLICE_COLORS.length],
  icon: `prizes/${file}-icon.svg`, img: `prizes/${file}.png`, imgSize: size, imgAlign: "center center", count: 0,
});

// Same products the earlier page used (ids match the other games so stock is shared).
export const DEFAULT_PRIZES: CatchPrize[] = [
  seed("lvt-flashlight", "FLASHLIGHT", "FLASHLIGHT", 0, "lvt-flashlight", "contain"),
  seed("lvt-hat", "LVT HAT", "LVT HAT", 1, "lvt-hat", "contain"),
  seed("lvt-lego-set", "LVT LEGO", "LVT LEGO SET", 2, "lvt-lego-set", "702px 1106px"),
  seed("lvt-golf-ball", "GOLF BALLS", "GOLF BALLS", 3, "lvt-golf-ball", "contain"),
  seed("gun-safe", "GUN SAFE", "GUN SAFE", 4, "gun-safe", "contain"),
  seed("air-freshener", "AIR FRESHENER", "AIR FRESHENER", 5, "air-freshener", "711px 1184px"),
  seed("solo-stove", "SOLO STOVE", "SOLO STOVE", 0, "solo-stove", "contain"),
];

export const DEFAULT_CATCH: CatchConfig = {
  version: 1,
  prizes: DEFAULT_PRIZES,
  hint: "Tap to aim the LVT searchlight and catch a criminal!",
  speed: "medium",
  maxFigures: 12,
  spotlight: 90,
  look: "figure",
  figureImg: "ctc/figure.png",
  unitImg: "ctc/unit.png",
  bgImage: "ctc/ambient.jpg",
  bgColor: "#0A0E1A",
  accent: "#EF4438",
  passcode: "32465",
  confetti: false,
  autoDismissSeconds: 8,
  volume: 0.6,
};
