import { APPROVED_PRIZES } from "../prize-wheel/defaults";
import type { PlinkoConfig, Slot } from "./types";

/** Same six approved prizes as the wheel, so the artwork and colours match across games. */
export const DEFAULT_SLOTS: Slot[] = APPROVED_PRIZES.map(({ winPerc: _w, ...p }) => ({ ...p }));

export const DEFAULT_PLINKO: PlinkoConfig = {
  version: 1,
  slots: DEFAULT_SLOTS,
  // SPIN-button red from the approved wheel
  ball: { radius: 15, color: "#EF4438", image: "" },
  passcode: "32465",
  bgColor: "",
  bgImage: "",
  frame: false,
  frameColor: "#00A19A",
  confetti: false,
  autoDismissSeconds: 8,
  volume: 0.6,
};
