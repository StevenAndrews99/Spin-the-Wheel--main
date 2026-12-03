import { APPROVED_PRIZES } from "../prize-wheel/defaults";
import type { MatchConfig, MatchPrize } from "./types";

/** Same six approved prizes as the other games, so artwork and colours match. */
export const DEFAULT_PRIZES: MatchPrize[] = APPROVED_PRIZES.map(({ winPerc: _w, ...p }) => ({ ...p }));

export const DEFAULT_MATCH: MatchConfig = {
  version: 1,
  prizes: DEFAULT_PRIZES,
  subhead: "Flip two cards — match a pair to win the prize!",
  backColor: "#00A19A",
  cardBack: "",
  passcode: "32465",
  bgColor: "",
  bgImage: "",
  confetti: false,
  autoDismissSeconds: 8,
};

/** One pair on the board for every this-many items in stock (at least one per stocked prize). */
export const ITEMS_PER_MATCH = 10;
/** Most pairs shown at once (50 cards). */
export const MAX_PAIRS = 25;
