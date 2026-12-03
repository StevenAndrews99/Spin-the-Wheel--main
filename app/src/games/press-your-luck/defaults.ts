import { APPROVED_PRIZES, SLICE_COLORS } from "../prize-wheel/defaults";
import type { Cell, PylConfig, PylPrize } from "./types";

export const SQUARES = 18;
/** Board is 4 columns x 7 rows; the ring of 18 squares runs clockwise from the top-left. */
export const PERIM: Array<[row: number, col: number]> = [
  [1, 1], [1, 2], [1, 3], [1, 4],
  [2, 4], [3, 4], [4, 4], [5, 4], [6, 4],
  [7, 4], [7, 3], [7, 2], [7, 1],
  [6, 1], [5, 1], [4, 1], [3, 1], [2, 1],
];

const byApproved = (id: string) => APPROVED_PRIZES.find((a) => a.id === id)!;
const spare = (id: string, label: string, color: string, file: string): PylPrize => ({
  id, label, winText: label, color, icon: `prizes/${file}-icon.svg`, img: `prizes/${file}.png`, imgSize: "contain", imgAlign: "center center", count: 0,
});
const approved = (id: string, color: string): PylPrize => {
  const { winPerc: _w, textColor: _t, ...a } = byApproved(id);
  return { ...a, color };
};

// The approved wheel's artwork and palette. Ids match the other games, so stock is shared.
const C = SLICE_COLORS;
export const DEFAULT_PRIZES: PylPrize[] = [
  spare("gun-safe", "GUN SAFE", C[0], "gun-safe"),
  spare("lvt-golf-ball", "GOLF BALLS", C[1], "lvt-golf-ball"),
  approved("divot-tool", C[2]),
  approved("air-freshener", C[3]),
  spare("lvt-flashlight", "FLASHLIGHT", C[4], "lvt-flashlight"),
  approved("lvt-lego-set", C[5]),
  approved("lvt-multi-tool", C[0]),
  approved("lvt-wallet", C[1]),
  spare("lvt-hat", "LVT HAT", C[2], "lvt-hat"),
];

const W: Cell = { type: "whammy" };
const P = (prizeId: string): Cell => ({ type: "prize", prizeId });

export const DEFAULT_LAYOUT: Cell[] = [
  P("gun-safe"), W, P("divot-tool"), P("air-freshener"), W, P("lvt-lego-set"), P("lvt-multi-tool"), W, P("lvt-wallet"),
  P("lvt-golf-ball"), P("lvt-hat"), W, P("gun-safe"), P("divot-tool"), P("air-freshener"), P("lvt-flashlight"), P("lvt-lego-set"), W,
];

export const DEFAULT_PYL: PylConfig = {
  version: 1,
  prizes: DEFAULT_PRIZES,
  layout: DEFAULT_LAYOUT,
  whammyProb: 0.28,
  tagline: "Land on a prize — dodge the Whammy!",
  spinImg: "",
  whammyIcon: "pyl/whammy-icon.png",
  whammyChar: "pyl/whammy-char.png",
  whammyColor: "#EF4438",
  bgColor: "",
  bgImage: "",
  passcode: "32465",
  confetti: false,
  autoDismissSeconds: 8,
};
